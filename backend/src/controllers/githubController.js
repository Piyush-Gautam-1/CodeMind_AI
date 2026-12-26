import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { decryptText, encryptText } from '../utils/crypto.js';
import {
  buildGitHubOAuthUrl,
  exchangeCodeForToken,
  fetchGitHubUser,
  fetchUserRepositories,
} from '../services/githubService.js';

export async function connectGitHub(req, res, next) {
  try {
    const stateToken = jwt.sign(
      { userId: String(req.user._id), purpose: 'github_oauth' },
      env.jwtSecret,
      { expiresIn: '10m' }
    );
    const url = buildGitHubOAuthUrl(stateToken);
    res.status(200).json({
      success: true,
      data: { url },
    });
  } catch (err) {
    next(err);
  }
}

export async function githubCallback(req, res) {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(`${env.clientUrl}/settings?github=error&reason=${encodeURIComponent(String(error))}`);
    }
    if (!code || !state) {
      return res.redirect(`${env.clientUrl}/settings?github=error&reason=missing_params`);
    }

    const decoded = jwt.verify(String(state), env.jwtSecret);
    if (decoded.purpose !== 'github_oauth' || !decoded.userId) {
      return res.redirect(`${env.clientUrl}/settings?github=error&reason=invalid_state`);
    }

    const accessToken = await exchangeCodeForToken(String(code));
    const ghUser = await fetchGitHubUser(accessToken);

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.redirect(`${env.clientUrl}/settings?github=error&reason=user_not_found`);
    }

    user.githubId = ghUser.githubId;
    user.githubUsername = ghUser.githubUsername;
    user.githubAccessToken = encryptText(accessToken);
    await user.save();

    return res.redirect(`${env.clientUrl}/dashboard?github=connected`);
  } catch (err) {
    console.error('[GitHub OAuth Callback Error]', err.message);
    return res.redirect(`${env.clientUrl}/settings?github=error&reason=oauth_failed`);
  }
}

export async function disconnectGitHub(req, res, next) {
  try {
    req.user.githubId = null;
    req.user.githubUsername = null;
    req.user.githubAccessToken = null;
    await req.user.save();

    res.status(200).json({
      success: true,
      data: { user: req.user.toPublicJSON() },
    });
  } catch (err) {
    next(err);
  }
}

export async function listGitHubRepositories(req, res, next) {
  try {
    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    if (!userWithToken?.githubAccessToken) {
      throw new AppError(
        'GitHub account is not connected. Connect GitHub in Settings or Dashboard first.',
        400
      );
    }

    const accessToken = decryptText(userWithToken.githubAccessToken);
    const repos = await fetchUserRepositories(accessToken);

    res.status(200).json({
      success: true,
      data: { repositories: repos },
    });
  } catch (err) {
    next(err);
  }
}

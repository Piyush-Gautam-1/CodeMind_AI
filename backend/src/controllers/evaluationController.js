import mongoose from 'mongoose';
import { EvaluationRun } from '../models/EvaluationRun.js';
import { IndexingJob } from '../models/IndexingJob.js';
import { IssueAnalysis } from '../models/IssueAnalysis.js';
import { Repository } from '../models/Repository.js';
import { AppError } from '../utils/AppError.js';
import { runPrecisionEvalInAI } from '../services/aiServiceClient.js';

export async function getEvaluationMetrics(req, res, next) {
  try {
    const repositories = await Repository.find({ userId: req.user._id });
    const repoIds = repositories.map((r) => r._id);

    const indexingJobs = await IndexingJob.find({
      repositoryId: { $in: repoIds },
      status: 'completed',
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const issueAnalyses = await IssueAnalysis.find({
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const evaluationRuns = await EvaluationRun.find({
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .limit(20);

    const reviewedRuns = evaluationRuns.filter((r) => r.humanReview?.reviewed);
    const avgPrecisionAt5 =
      evaluationRuns.length > 0
        ? Number(
            (
              evaluationRuns.reduce((sum, r) => sum + (r.precisionAt5 || 0), 0) /
              evaluationRuns.length
            ).toFixed(4)
          )
        : null;

    const avgAnswerCorrectness =
      reviewedRuns.length > 0
        ? Number(
            (
              reviewedRuns.reduce(
                (sum, r) => sum + (r.humanReview.answerCorrectness || 0),
                0
              ) / reviewedRuns.length
            ).toFixed(4)
          )
        : null;

    const avgHallucinationRate =
      reviewedRuns.length > 0
        ? Number(
            (
              reviewedRuns.reduce(
                (sum, r) => sum + (r.humanReview.hallucinationRate || 0),
                0
              ) / reviewedRuns.length
            ).toFixed(4)
          )
        : null;

    const latestDocCoverage =
      evaluationRuns.find((r) => r.docCoverageRatio !== null)?.docCoverageRatio ?? null;

    res.status(200).json({
      success: true,
      data: {
        summary: {
          avgPrecisionAt5,
          avgAnswerCorrectness,
          avgHallucinationRate,
          latestDocCoverage,
          totalIndexingJobs: indexingJobs.length,
          totalIssueInvestigations: issueAnalyses.length,
          totalEvaluationRuns: evaluationRuns.length,
        },
        indexingJobs,
        evaluationRuns,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function runEvaluation(req, res, next) {
  try {
    const { repositoryId, dataset } = req.body;
    if (!repositoryId || !mongoose.Types.ObjectId.isValid(repositoryId)) {
      throw new AppError('Valid repositoryId is required.', 400);
    }
    if (!Array.isArray(dataset) || dataset.length === 0) {
      throw new AppError('Provide a non-empty labeled dataset array.', 400);
    }

    const repository = await Repository.findOne({
      _id: repositoryId,
      userId: req.user._id,
    });
    if (!repository) {
      throw new AppError('Repository not found.', 404);
    }
    if (repository.indexingStatus !== 'completed') {
      throw new AppError('Repository must be indexed before running evaluation.', 400);
    }

    const formattedDataset = dataset.map((item) => ({
      query: String(item.query || ''),
      expected_files: Array.isArray(item.expectedFiles) ? item.expectedFiles : [],
    }));

    const aiResult = await runPrecisionEvalInAI({
      repositoryId: repository._id,
      dataset: formattedDataset,
    });

    const docCov = aiResult.documentation_coverage || {};

    const evalRun = await EvaluationRun.create({
      userId: req.user._id,
      repositoryId: repository._id,
      precisionAt5: aiResult.average_precision_at_5,
      totalCases: aiResult.total_cases || 0,
      cases: aiResult.cases || [],
      docCoverageRatio: docCov.coverage_ratio ?? null,
      eligibleSymbols: docCov.eligible_symbols || 0,
      documentedSymbols: docCov.documented_symbols || 0,
    });

    res.status(201).json({
      success: true,
      data: { evaluationRun: evalRun },
    });
  } catch (err) {
    next(err);
  }
}

export async function submitHumanReview(req, res, next) {
  try {
    const { id } = req.params;
    const { answerCorrectness, citationAccuracy, hallucinationRate, notes } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError('Invalid evaluation run ID.', 400);
    }

    const evalRun = await EvaluationRun.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      {
        humanReview: {
          reviewed: true,
          answerCorrectness: Number(answerCorrectness ?? 0),
          citationAccuracy: Number(citationAccuracy ?? 0),
          hallucinationRate: Number(hallucinationRate ?? 0),
          notes: String(notes || ''),
        },
      },
      { new: true }
    );

    if (!evalRun) {
      throw new AppError('Evaluation run not found.', 404);
    }

    res.status(200).json({
      success: true,
      data: { evaluationRun: evalRun },
    });
  } catch (err) {
    next(err);
  }
}

import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiGithub } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { useAuth } from '../context/AuthContext';
import { githubApi } from '../api/github';

export function SettingsPage() {
  const { user, updateProfile, setUser, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [name, setName] = useState(user?.name || '');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const ghStatus = searchParams.get('github');
    if (ghStatus === 'connected') {
      refreshUser().catch(() => {});
      setStatus('GitHub account connected successfully.');
    } else if (ghStatus === 'error') {
      setError(`GitHub connection failed: ${searchParams.get('reason') || 'unknown error'}`);
    }
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setStatus('');
    setError('');
    setSaving(true);
    try {
      await updateProfile(name);
      setStatus('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleConnectGitHub = async () => {
    setError('');
    try {
      const url = await githubApi.getConnectUrl();
      window.location.href = url;
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start GitHub OAuth flow.');
    }
  };

  const handleDisconnectGitHub = async () => {
    setError('');
    try {
      const updatedUser = await githubApi.disconnect();
      setUser(updatedUser);
      setStatus('GitHub account disconnected.');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to disconnect GitHub account.');
    }
  };

  return (
    <AppShell title="Settings">
      <div className="max-w-2xl space-y-6">
        {status && (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
            {status}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}

        <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118]">
          <h2 className="text-base font-semibold text-white">Profile Information</h2>
          <p className="mt-1 text-xs text-slate-400">
            Manage your CodeMind AI account details.
          </p>

          <form onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#090b10] border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Email
              </label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#090b10]/60 border border-slate-800 text-slate-500 text-sm cursor-not-allowed"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        </div>

        <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <FiGithub /> GitHub Connection
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {user?.githubConnected
                ? `Connected as @${user.githubUsername}`
                : 'Connect your GitHub account to access private and public repositories.'}
            </p>
          </div>
          {user?.githubConnected ? (
            <button
              type="button"
              onClick={handleDisconnectGitHub}
              className="px-4 py-2 rounded-lg border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-sm font-medium transition-colors"
            >
              Disconnect
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnectGitHub}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
            >
              Connect GitHub
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

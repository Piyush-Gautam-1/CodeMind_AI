import { useEffect, useState } from 'react';
import { FiGithub, FiLink, FiLock, FiSearch, FiUnlock, FiX } from 'react-icons/fi';
import { githubApi } from '../api/github';
import { repositoriesApi } from '../api/repositories';
import { useAuth } from '../context/AuthContext';

export function ConnectRepositoryModal({ isOpen, onClose, onConnected }) {
  const { user } = useAuth();
  const [tab, setTab] = useState(user?.githubConnected ? 'github' : 'url');
  const [repoUrl, setRepoUrl] = useState('');
  const [ghRepos, setGhRepos] = useState([]);
  const [search, setSearch] = useState('');
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (user?.githubConnected && tab === 'github' && ghRepos.length === 0) {
      setLoadingRepos(true);
      githubApi
        .listRepositories()
        .then(setGhRepos)
        .catch((err) =>
          setError(err.response?.data?.error || 'Failed to load GitHub repositories.')
        )
        .finally(() => setLoadingRepos(false));
    }
  }, [isOpen, tab, user?.githubConnected]);

  if (!isOpen) return null;

  const handleGitHubOAuth = async () => {
    setError('');
    try {
      const url = await githubApi.getConnectUrl();
      window.location.href = url;
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to initiate GitHub OAuth.');
    }
  };

  const handleConnectUrl = async (e) => {
    e.preventDefault();
    setError('');
    setConnecting(true);
    try {
      const repo = await repositoriesApi.connect({ repoUrl });
      setRepoUrl('');
      onConnected(repo);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect repository.');
    } finally {
      setConnecting(false);
    }
  };

  const handleSelectRepo = async (fullName) => {
    setError('');
    setConnecting(true);
    try {
      const repo = await repositoriesApi.connect({ fullName });
      onConnected(repo);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to connect repository.');
    } finally {
      setConnecting(false);
    }
  };

  const filteredRepos = ghRepos.filter((r) =>
    r.fullName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-[#0e1118] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Connect Repository</h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <FiX />
          </button>
        </div>

        <div className="px-6 pt-4 flex gap-2 border-b border-slate-800/80">
          <button
            type="button"
            onClick={() => setTab('github')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === 'github'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <FiGithub /> GitHub Account
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('url')}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === 'url'
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <FiLink /> Public Repository URL
            </span>
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {error}
            </div>
          )}

          {tab === 'github' ? (
            !user?.githubConnected ? (
              <div className="text-center py-8">
                <FiGithub className="mx-auto text-3xl text-slate-400 mb-3" />
                <p className="text-sm text-slate-300 font-medium">
                  Connect your GitHub account to browse public and private repositories.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Your GitHub token is encrypted at rest and never exposed to the browser.
                </p>
                <button
                  type="button"
                  onClick={handleGitHubOAuth}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
                >
                  <FiGithub /> Authorize GitHub
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="relative">
                  <FiSearch className="absolute left-3.5 top-3 text-slate-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter repositories by name..."
                    className="w-full pl-10 pr-4 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                {loadingRepos ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    Loading repositories from GitHub...
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80 border border-slate-800 rounded-xl">
                    {filteredRepos.length === 0 ? (
                      <p className="p-4 text-sm text-slate-500 text-center">
                        No matching repositories found.
                      </p>
                    ) : (
                      filteredRepos.map((repo) => (
                        <div
                          key={repo.githubRepoId}
                          className="p-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/30"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-white truncate">
                                {repo.fullName}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                {repo.visibility === 'private' ? (
                                  <FiLock className="text-[10px]" />
                                ) : (
                                  <FiUnlock className="text-[10px]" />
                                )}
                                {repo.visibility}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 truncate mt-0.5">
                              {repo.description || 'No description'} • {repo.language} •{' '}
                              {repo.defaultBranch}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={connecting}
                            onClick={() => handleSelectRepo(repo.fullName)}
                            className="shrink-0 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-medium text-white"
                          >
                            Connect
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            )
          ) : (
            <form onSubmit={handleConnectUrl} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Public GitHub Repository URL
                </label>
                <input
                  type="url"
                  required
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/owner/repository"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-indigo-500"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Works for any public GitHub repository without OAuth.
                </p>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={connecting}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium"
                >
                  {connecting ? 'Connecting...' : 'Connect Repository'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

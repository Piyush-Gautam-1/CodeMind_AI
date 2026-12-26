import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiCode,
  FiDatabase,
  FiFolder,
  FiGitBranch,
  FiLayers,
  FiLock,
  FiPlay,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiUnlock,
} from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { ConnectRepositoryModal } from '../components/ConnectRepositoryModal';
import { repositoriesApi } from '../api/repositories';
import { useAuth } from '../context/AuthContext';

const statusStyles = {
  pending: 'bg-slate-800 text-slate-300 border-slate-700',
  in_progress: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  completed: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  failed: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export function DashboardPage() {
  const { refreshUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [repositories, setRepositories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [banner, setBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');
  const [syncingId, setSyncingId] = useState(null);
  const [activity, setActivity] = useState({
    recentConversations: [],
    recentIssues: [],
  });

  const loadRepositories = async () => {
    try {
      const [list, summary] = await Promise.all([
        repositoriesApi.list(),
        repositoriesApi.getActivitySummary().catch(() => ({
          recentConversations: [],
          recentIssues: [],
        })),
      ]);
      setRepositories(list);
      setActivity(summary);
    } catch {
      // Handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRepositories();
    if (searchParams.get('github') === 'connected') {
      refreshUser().catch(() => {});
      setBanner('GitHub account connected successfully.');
      setSearchParams({});
    }
  }, []);

  // Poll any repository currently in_progress
  useEffect(() => {
    const activeIds = repositories
      .filter((r) => r.indexingStatus === 'in_progress')
      .map((r) => r._id);

    if (activeIds.length === 0) return;

    const timer = setInterval(async () => {
      try {
        const updates = await Promise.all(
          activeIds.map(async (id) => ({
            id,
            status: await repositoriesApi.getStatus(id),
          }))
        );
        setRepositories((prev) =>
          prev.map((repo) => {
            const found = updates.find((u) => u.id === repo._id);
            if (!found) return repo;
            return {
              ...repo,
              indexingStatus: found.status.indexingStatus,
              lastIndexingError: found.status.lastIndexingError,
              stats: found.status.stats,
              lastIndexedCommit: found.status.lastIndexedCommit,
              lastIndexedAt: found.status.lastIndexedAt,
            };
          })
        );
      } catch {
        // Ignore transient polling errors
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [repositories]);

  const handleStartIndex = async (id) => {
    setErrorBanner('');
    try {
      await repositoriesApi.startIndex(id);
      setRepositories((prev) =>
        prev.map((r) =>
          r._id === id
            ? { ...r, indexingStatus: 'in_progress', lastIndexingError: null }
            : r
        )
      );
    } catch (err) {
      setErrorBanner(err.response?.data?.error || 'Failed to start indexing.');
    }
  };

  const handleSync = async (id) => {
    setErrorBanner('');
    setBanner('');
    setSyncingId(id);
    try {
      const res = await repositoriesApi.sync(id);
      if (res.upToDate) {
        setBanner('Repository is already up to date with the latest commit.');
      } else {
        setBanner(
          `Synced incrementally to commit ${res.commitSha?.slice(0, 7) || ''}.`
        );
        await loadRepositories();
      }
    } catch (err) {
      setErrorBanner(err.response?.data?.error || 'Failed to synchronize repository.');
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async (repo) => {
    if (!window.confirm(`Disconnect "${repo.fullName}"?`)) {
      return;
    }
    try {
      await repositoriesApi.remove(repo._id);
      setRepositories((prev) => prev.filter((r) => r._id !== repo._id));
    } catch {
      // Ignore
    }
  };

  const indexedRepos = repositories.filter((r) => r.indexingStatus === 'completed').length;
  const totalFiles = repositories.reduce((sum, r) => sum + (r.stats?.indexedFiles || 0), 0);
  const totalChunks = repositories.reduce((sum, r) => sum + (r.stats?.totalChunks || 0), 0);

  const stats = [
    { label: 'Connected Repositories', value: repositories.length, icon: FiGitBranch },
    { label: 'Indexed Repositories', value: indexedRepos, icon: FiDatabase },
    { label: 'Total Indexed Files', value: totalFiles, icon: FiFolder },
    { label: 'Total Code Chunks', value: totalChunks, icon: FiLayers },
  ];

  return (
    <AppShell title="Dashboard">
      <div className="max-w-6xl space-y-8">
        {banner && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
            {banner}
          </div>
        )}
        {errorBanner && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {errorBanner}
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-xl border border-slate-800/80 bg-gradient-to-r from-[#0e1118] to-[#131826]">
          <div>
            <h2 className="text-xl font-semibold text-white">Welcome to CodeMind AI</h2>
            <p className="mt-1 text-sm text-slate-400">
              Connect a GitHub repository to index source files, explore architecture, and
              chat with your codebase.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium transition-colors"
          >
            <FiPlus /> Connect GitHub Repository
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]"
              >
                <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                  <span>{item.label}</span>
                  <Icon className="text-indigo-400 text-base" />
                </div>
                <p className="mt-3 text-2xl font-bold text-white">{item.value}</p>
              </div>
            );
          })}
        </div>

        <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118]">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Connected Repositories</h3>
            <span className="text-xs text-slate-500">{repositories.length} total</span>
          </div>

          {loading ? (
            <p className="text-sm text-slate-400 py-4">Loading repositories...</p>
          ) : repositories.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No repositories connected yet. Click &ldquo;Connect GitHub Repository&rdquo; to
              get started.
            </p>
          ) : (
            <div className="divide-y divide-slate-800/80">
              {repositories.map((repo) => {
                const isIndexing = repo.indexingStatus === 'in_progress';
                const badgeClass =
                  statusStyles[repo.indexingStatus] || statusStyles.pending;

                return (
                  <div
                    key={repo._id}
                    className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <a
                          href={repo.htmlUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-semibold text-white hover:text-indigo-400 transition-colors"
                        >
                          {repo.fullName}
                        </a>
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          {repo.visibility === 'private' ? (
                            <FiLock className="text-[10px]" />
                          ) : (
                            <FiUnlock className="text-[10px]" />
                          )}
                          {repo.visibility}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded border ${badgeClass}`}
                        >
                          {repo.indexingStatus.replace('_', ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-400">
                        {repo.description || 'No description provided'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        <span>Language: {repo.language}</span>
                        <span>Branch: {repo.defaultBranch}</span>
                        {repo.stats?.totalFiles > 0 && (
                          <span>
                            Files: {repo.stats.indexedFiles}/{repo.stats.totalFiles} (
                            {repo.stats.skippedFiles} skipped)
                          </span>
                        )}
                        {repo.stats?.totalChunks > 0 && (
                          <span>Chunks: {repo.stats.totalChunks}</span>
                        )}
                        {repo.stats?.durationMs > 0 && (
                          <span>Duration: {(repo.stats.durationMs / 1000).toFixed(1)}s</span>
                        )}
                        {repo.lastIndexedCommit && (
                          <span>Commit: {repo.lastIndexedCommit.slice(0, 7)}</span>
                        )}
                        {repo.githubUpdatedAt && (
                          <span>
                            Updated: {new Date(repo.githubUpdatedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {repo.indexingStatus === 'failed' && repo.lastIndexingError && (
                        <p className="mt-1.5 text-xs text-rose-400">
                          Error: {repo.lastIndexingError}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {repo.indexingStatus === 'completed' && (
                        <>
                          <Link
                            to={`/explorer?repo=${repo._id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-indigo-500/40 text-slate-200 text-xs font-medium transition-colors"
                          >
                            <FiCode /> Explore
                          </Link>
                          <button
                            type="button"
                            disabled={syncingId === repo._id}
                            onClick={() => handleSync(repo._id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-emerald-500/40 text-slate-200 text-xs font-medium transition-colors disabled:opacity-50"
                          >
                            <FiRefreshCw
                              className={syncingId === repo._id ? 'animate-spin' : ''}
                            />
                            {syncingId === repo._id ? 'Syncing...' : 'Sync'}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={isIndexing}
                        onClick={() => handleStartIndex(repo._id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium transition-colors"
                      >
                        {isIndexing ? (
                          <>
                            <FiRefreshCw className="animate-spin" /> Indexing...
                          </>
                        ) : repo.indexingStatus === 'completed' ? (
                          <>
                            <FiRefreshCw /> Re-index
                          </>
                        ) : (
                          <>
                            <FiPlay /> Start Indexing
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(repo)}
                        title="Disconnect repository"
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/70 transition-colors"
                      >
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
            <h3 className="text-sm font-semibold text-white mb-3">
              Recent Repository Activity
            </h3>
            {repositories.length === 0 ? (
              <p className="text-xs text-slate-500">No repository activity yet.</p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-300">
                {repositories.slice(0, 5).map((repo) => (
                  <li key={repo._id} className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono">{repo.fullName}</span>
                    <span className="text-slate-500 shrink-0">
                      {repo.indexingStatus.replace('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
            <h3 className="text-sm font-semibold text-white mb-3">
              Recent Conversations
            </h3>
            {activity.recentConversations.length === 0 ? (
              <p className="text-xs text-slate-500">No conversations yet.</p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-300">
                {activity.recentConversations.map((conv) => (
                  <li key={conv._id} className="flex items-center justify-between gap-2">
                    <Link
                      to={`/chat?repo=${conv.repositoryId}`}
                      className="truncate hover:text-indigo-400"
                    >
                      {conv.title}
                    </Link>
                    <span className="text-slate-500 shrink-0">
                      {new Date(conv.updatedAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
            <h3 className="text-sm font-semibold text-white mb-3">
              Recent Issue Investigations
            </h3>
            {activity.recentIssues.length === 0 ? (
              <p className="text-xs text-slate-500">No issue investigations yet.</p>
            ) : (
              <ul className="space-y-2 text-xs text-slate-300">
                {activity.recentIssues.map((issue) => (
                  <li key={issue._id} className="flex items-center justify-between gap-2">
                    <Link to="/issues" className="truncate hover:text-indigo-400">
                      {issue.issueTitle}
                    </Link>
                    <span className="text-slate-500 shrink-0">
                      {new Date(issue.createdAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ConnectRepositoryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onConnected={(repo) => setRepositories((prev) => [repo, ...prev])}
      />
    </AppShell>
  );
}

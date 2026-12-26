import { useEffect, useState } from 'react';
import { FiShield } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { repositoriesApi } from '../api/repositories';
import { agentsApi } from '../api/agents';

const severityBadge = {
  critical: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  high: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  medium: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  low: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  info: 'bg-slate-700/40 text-slate-300 border-slate-600',
};

export function CodeReviewPage() {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [fileTree, setFileTree] = useState([]);
  const [selectedFilePath, setSelectedFilePath] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    repositoriesApi.list().then((list) => {
      const indexed = list.filter((r) => r.indexingStatus === 'completed');
      setRepositories(indexed);
      if (indexed.length > 0) setSelectedRepoId(indexed[0]._id);
    });
  }, []);

  useEffect(() => {
    if (!selectedRepoId) return;
    repositoriesApi
      .getTree(selectedRepoId)
      .then((data) => setFileTree(data.fileTree || []))
      .catch(() => setFileTree([]));
  }, [selectedRepoId]);

  const handleReview = async (e) => {
    e.preventDefault();
    if (!selectedRepoId) return;
    setError('');
    setLoading(true);
    try {
      const result = await agentsApi.reviewCode({
        repositoryId: selectedRepoId,
        filePath: selectedFilePath || null,
        codeSnippet: codeSnippet.trim() || null,
      });
      setReview(result);
    } catch (err) {
      setError(err.response?.data?.error || 'Code review failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell title="Code Review Agent">
      <div className="max-w-6xl space-y-6">
        <form
          onSubmit={handleReview}
          className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Repository
              </label>
              <select
                value={selectedRepoId}
                onChange={(e) => setSelectedRepoId(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-200"
              >
                {repositories.length === 0 ? (
                  <option value="">No indexed repositories</option>
                ) : (
                  repositories.map((repo) => (
                    <option key={repo._id} value={repo._id}>
                      {repo.fullName}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Select Repository File (or paste snippet below)
              </label>
              <select
                value={selectedFilePath}
                onChange={(e) => setSelectedFilePath(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-200"
              >
                <option value="">-- Optional: Select a file --</option>
                {fileTree.map((f) => (
                  <option key={f.path} value={f.path}>
                    {f.path}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Custom Code Snippet (optional if file selected)
            </label>
            <textarea
              rows={8}
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              placeholder="Paste code to inspect for bugs, security issues, or maintainability..."
              className="w-full p-3.5 rounded-lg bg-[#090b10] border border-slate-700 font-mono text-xs text-slate-100"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedRepoId || (!selectedFilePath && !codeSnippet.trim()) || loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            <FiShield /> {loading ? 'Reviewing Code...' : 'Run Code Review'}
          </button>
        </form>

        {review && (
          <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-semibold text-white">Review Summary</h2>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-200">
                Overall Risk: {review.overall_risk || 'medium'}
              </span>
            </div>
            <p className="text-sm text-slate-300">{review.summary}</p>

            <div className="space-y-3">
              {review.findings?.length === 0 ? (
                <p className="text-xs text-emerald-400">No issues flagged.</p>
              ) : (
                review.findings?.map((finding, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl border border-slate-800 bg-[#090b10] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-indigo-300">
                        {finding.file_path} • {finding.category}
                      </span>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded border uppercase ${
                          severityBadge[finding.severity] || severityBadge.info
                        }`}
                      >
                        {finding.severity}
                      </span>
                    </div>
                    {finding.relevant_code && (
                      <pre className="p-2.5 rounded bg-[#0d1017] text-xs font-mono text-slate-300 overflow-x-auto">
                        <code>{finding.relevant_code}</code>
                      </pre>
                    )}
                    <p className="text-xs text-slate-300">{finding.explanation}</p>
                    {finding.suggested_improvement && (
                      <p className="text-xs text-emerald-300">
                        Suggestion: {finding.suggested_improvement}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

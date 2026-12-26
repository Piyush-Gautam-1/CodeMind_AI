import { useEffect, useState } from 'react';
import { FiSearch } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { repositoriesApi } from '../api/repositories';
import { agentsApi } from '../api/agents';

export function IssueAnalyzerPage() {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [issueUrl, setIssueUrl] = useState('');
  const [issueTitle, setIssueTitle] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [analyses, setAnalyses] = useState([]);
  const [active, setActive] = useState(null);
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
    agentsApi
      .listIssues(selectedRepoId)
      .then((list) => {
        setAnalyses(list);
        setActive(list[0] || null);
      })
      .catch(() => setAnalyses([]));
  }, [selectedRepoId]);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!selectedRepoId) return;
    setError('');
    setLoading(true);
    try {
      const created = await agentsApi.analyzeIssue({
        repositoryId: selectedRepoId,
        issueUrl,
        issueTitle,
        issueDescription,
      });
      setAnalyses((prev) => [created, ...prev]);
      setActive(created);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to analyze issue.');
    } finally {
      setLoading(false);
    }
  };

  const report = active?.investigationReport || {};

  return (
    <AppShell title="GitHub Issue & Bug Analyzer">
      <div className="max-w-6xl space-y-6">
        <form
          onSubmit={handleAnalyze}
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
                GitHub Issue URL (optional)
              </label>
              <input
                type="url"
                value={issueUrl}
                onChange={(e) => setIssueUrl(e.target.value)}
                placeholder="https://github.com/owner/repo/issues/42"
                className="w-full px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Issue Title (optional if URL provided)
            </label>
            <input
              type="text"
              value={issueTitle}
              onChange={(e) => setIssueTitle(e.target.value)}
              placeholder="e.g. Login endpoint returns 500 when token expires"
              className="w-full px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Issue / Bug Description
            </label>
            <textarea
              rows={4}
              value={issueDescription}
              onChange={(e) => setIssueDescription(e.target.value)}
              placeholder="Paste error logs, stack trace, expected vs actual behavior..."
              className="w-full px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedRepoId || loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            <FiSearch /> {loading ? 'Investigating...' : 'Analyze Issue'}
          </button>
        </form>

        {active && (
          <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  {active.issueTitle}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Classification: {report.problem_classification || 'Bug Investigation'}
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300">
                Confidence: {report.confidence_level || 'medium'}
              </span>
            </div>

            {report.issue_summary && (
              <p className="text-sm text-slate-300">{report.issue_summary}</p>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <ReportList
                title="Verified Findings (from code)"
                items={report.verified_findings}
                tone="emerald"
              />
              <ReportList
                title="Possible Root Causes (Hypotheses)"
                items={report.possible_root_causes}
                tone="amber"
              />
              <ReportList
                title="Recommended Debugging Steps"
                items={report.recommended_debugging_steps}
              />
              <ReportList title="Suggested Tests" items={report.suggested_tests} />
            </div>

            {active.relevantFiles?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Relevant Files
                </h3>
                <div className="flex flex-wrap gap-2">
                  {active.relevantFiles.map((f) => (
                    <span
                      key={f}
                      className="px-2.5 py-1 rounded bg-slate-800 text-xs font-mono text-indigo-300"
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {analyses.length > 1 && (
          <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Previous Investigations
            </h3>
            <div className="space-y-2">
              {analyses.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setActive(item)}
                  className="w-full text-left px-3 py-2 rounded-lg bg-[#090b10] hover:bg-slate-800/60 text-xs text-slate-300 flex justify-between"
                >
                  <span className="truncate">{item.issueTitle}</span>
                  <span className="text-slate-500">
                    {new Date(item.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function ReportList({ title, items, tone = 'slate' }) {
  const border =
    tone === 'emerald'
      ? 'border-emerald-500/20'
      : tone === 'amber'
      ? 'border-amber-500/20'
      : 'border-slate-800';
  return (
    <div className={`p-4 rounded-xl border ${border} bg-[#090b10]`}>
      <h3 className="text-xs font-semibold text-white mb-2">{title}</h3>
      {items?.length > 0 ? (
        <ul className="space-y-1.5 text-xs text-slate-300">
          {items.map((it, idx) => (
            <li key={idx}>• {it}</li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">None reported</p>
      )}
    </div>
  );
}

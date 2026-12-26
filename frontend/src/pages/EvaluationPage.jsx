import { useEffect, useState } from 'react';
import { FiActivity, FiPlay } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { evaluationApi } from '../api/evaluation';
import { repositoriesApi } from '../api/repositories';

function formatPercent(val) {
  if (val === null || val === undefined) return 'Pending';
  return `${(val * 100).toFixed(1)}%`;
}

export function EvaluationPage() {
  const [metrics, setMetrics] = useState(null);
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [queryText, setQueryText] = useState('How does user login work?');
  const [expectedFilesText, setExpectedFilesText] = useState('auth/login.py');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      const [m, repos] = await Promise.all([
        evaluationApi.getMetrics(),
        repositoriesApi.list(),
      ]);
      setMetrics(m);
      const indexed = repos.filter((r) => r.indexingStatus === 'completed');
      setRepositories(indexed);
      if (!selectedRepoId && indexed.length > 0) {
        setSelectedRepoId(indexed[0]._id);
      }
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunEval = async (e) => {
    e.preventDefault();
    if (!selectedRepoId || !queryText.trim()) return;
    setError('');
    setRunning(true);
    try {
      const expectedFiles = expectedFilesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await evaluationApi.runPrecisionEval({
        repositoryId: selectedRepoId,
        dataset: [{ query: queryText.trim(), expectedFiles }],
      });
      await loadData();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to run evaluation.');
    } finally {
      setRunning(false);
    }
  };

  const summary = metrics?.summary || {};
  const indexingJobs = metrics?.indexingJobs || [];
  const evaluationRuns = metrics?.evaluationRuns || [];

  const cards = [
    {
      label: 'Avg Retrieval Precision@5',
      value: formatPercent(summary.avgPrecisionAt5),
      ratio: summary.avgPrecisionAt5,
    },
    {
      label: 'Answer Correctness (Human)',
      value: formatPercent(summary.avgAnswerCorrectness),
      ratio: summary.avgAnswerCorrectness,
    },
    {
      label: 'Hallucination Rate (Human)',
      value: formatPercent(summary.avgHallucinationRate),
      ratio: summary.avgHallucinationRate,
    },
    {
      label: 'Documentation Coverage',
      value: formatPercent(summary.latestDocCoverage),
      ratio: summary.latestDocCoverage,
    },
  ];

  return (
    <AppShell title="Evaluation & Performance Metrics">
      <div className="max-w-6xl space-y-6">
        {/* Metric Cards with Bar Indicators */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((c) => (
            <div
              key={c.label}
              className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{c.label}</span>
                <FiActivity className="text-indigo-400" />
              </div>
              <p className="mt-2.5 text-2xl font-bold text-white">{c.value}</p>
              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-indigo-500 transition-all"
                  style={{
                    width:
                      c.ratio !== null && c.ratio !== undefined
                        ? `${Math.min(100, c.ratio * 100)}%`
                        : '0%',
                  }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Run Precision@5 Evaluation */}
        <form
          onSubmit={handleRunEval}
          className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] space-y-4"
        >
          <h2 className="text-sm font-semibold text-white">
            Run Retrieval Precision@5 Evaluation
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-200"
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

            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Evaluation question..."
              className="px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100"
            />

            <input
              type="text"
              value={expectedFilesText}
              onChange={(e) => setExpectedFilesText(e.target.value)}
              placeholder="Expected files (comma-separated)"
              className="px-3.5 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-sm text-slate-100 font-mono"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!selectedRepoId || running}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-medium"
          >
            <FiPlay /> {running ? 'Running...' : 'Run Evaluation'}
          </button>
        </form>

        {/* Indexing Performance Table */}
        <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118]">
          <h3 className="text-sm font-semibold text-white mb-4">
            Measured Repository Indexing Runs
          </h3>
          {indexingJobs.length === 0 ? (
            <p className="text-xs text-slate-500">
              No completed indexing runs recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Commit</th>
                    <th className="py-2 pr-4">Total Files</th>
                    <th className="py-2 pr-4">Indexed</th>
                    <th className="py-2 pr-4">Skipped</th>
                    <th className="py-2 pr-4">Chunks</th>
                    <th className="py-2 pr-4">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {indexingJobs.map((job) => (
                    <tr key={job._id}>
                      <td className="py-2.5 pr-4 font-mono">
                        {job.commitSha ? job.commitSha.slice(0, 7) : '—'}
                      </td>
                      <td className="py-2.5 pr-4">{job.totalFiles}</td>
                      <td className="py-2.5 pr-4">{job.processedFiles}</td>
                      <td className="py-2.5 pr-4">{job.skippedFiles}</td>
                      <td className="py-2.5 pr-4">{job.totalChunks}</td>
                      <td className="py-2.5 pr-4">
                        {(job.durationMs / 1000).toFixed(2)}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Evaluation Runs Table */}
        <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118]">
          <h3 className="text-sm font-semibold text-white mb-4">
            Precision@5 &amp; Documentation Coverage Runs
          </h3>
          {evaluationRuns.length === 0 ? (
            <p className="text-xs text-slate-500">
              No evaluation runs recorded yet. Run a labeled evaluation above to measure
              Precision@5.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Cases</th>
                    <th className="py-2 pr-4">Precision@5</th>
                    <th className="py-2 pr-4">Doc Coverage</th>
                    <th className="py-2 pr-4">Human Reviewed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {evaluationRuns.map((run) => (
                    <tr key={run._id}>
                      <td className="py-2.5 pr-4">
                        {new Date(run.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4">{run.totalCases}</td>
                      <td className="py-2.5 pr-4 font-semibold text-indigo-300">
                        {formatPercent(run.precisionAt5)}
                      </td>
                      <td className="py-2.5 pr-4">
                        {formatPercent(run.docCoverageRatio)}
                      </td>
                      <td className="py-2.5 pr-4">
                        {run.humanReview?.reviewed ? 'Yes' : 'Pending'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

import { useEffect, useState } from 'react';
import { FiCpu, FiGitBranch } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { MermaidDiagram } from '../components/MermaidDiagram';
import { repositoriesApi } from '../api/repositories';
import { agentsApi } from '../api/agents';

export function ArchitecturePage() {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [architecture, setArchitecture] = useState(null);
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
    setError('');
    agentsApi
      .getArchitecture(selectedRepoId)
      .then((arch) => setArchitecture(arch))
      .catch(() => setArchitecture(null));
  }, [selectedRepoId]);

  const handleAnalyze = async () => {
    if (!selectedRepoId) return;
    setError('');
    setLoading(true);
    try {
      const arch = await agentsApi.analyzeArchitecture(selectedRepoId);
      setArchitecture(arch);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to analyze repository architecture.');
    } finally {
      setLoading(false);
    }
  };

  const r = architecture?.report || {};

  return (
    <AppShell title="Architecture Explorer">
      <div className="max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <select
            value={selectedRepoId}
            onChange={(e) => setSelectedRepoId(e.target.value)}
            className="px-3.5 py-2 rounded-lg bg-[#0e1118] border border-slate-800 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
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

          <button
            type="button"
            disabled={!selectedRepoId || loading}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            <FiCpu /> {loading ? 'Analyzing Architecture...' : 'Analyze Architecture'}
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}

        {!architecture ? (
          <div className="p-8 rounded-xl border border-slate-800/80 bg-[#0e1118] text-center">
            <FiGitBranch className="mx-auto text-3xl text-indigo-400 mb-3" />
            <p className="text-sm text-slate-300">
              Select an indexed repository and click &ldquo;Analyze Architecture&rdquo; to
              generate a grounded system report and Mermaid diagram.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {architecture.mermaidDiagram && (
              <div className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] space-y-3">
                <h2 className="text-sm font-semibold text-white">Architecture Diagram</h2>
                <MermaidDiagram chart={architecture.mermaidDiagram} />
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SectionCard title="Project Overview" body={r.project_overview} />
              <SectionCard title="Folder Structure" body={r.folder_structure} />
              <SectionCard title="Frontend Architecture" body={r.frontend_architecture} />
              <SectionCard title="Backend Architecture" body={r.backend_architecture} />
              <SectionCard title="Authentication Flow" body={r.auth_flow} />
              <SectionCard title="Data Flow" body={r.data_flow} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <ListCard title="Entry Points" items={r.entry_points} />
              <ListCard title="API Routes" items={r.api_routes} />
              <ListCard title="Database Models" items={r.database_models} />
              <ListCard title="Key Dependencies" items={r.important_dependencies} />
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

function SectionCard({ title, body }) {
  if (!body) return null;
  return (
    <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
      <h3 className="text-sm font-semibold text-white mb-2">{title}</h3>
      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">{body}</p>
    </div>
  );
}

function ListCard({ title, items }) {
  return (
    <div className="p-5 rounded-xl border border-slate-800/80 bg-[#0e1118]">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
        {title}
      </h3>
      {items?.length > 0 ? (
        <ul className="space-y-1.5 text-xs font-mono text-indigo-300">
          {items.map((item, i) => (
            <li key={i} className="break-all">
              • {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-slate-500">None detected</p>
      )}
    </div>
  );
}

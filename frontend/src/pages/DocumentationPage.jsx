import { useEffect, useState } from 'react';
import { FiBookOpen, FiDownload, FiSave } from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { repositoriesApi } from '../api/repositories';
import { agentsApi } from '../api/agents';

const CATEGORIES = [
  { value: 'readme', label: 'Repository README' },
  { value: 'architecture', label: 'Project Architecture' },
  { value: 'folders', label: 'Folder Documentation' },
  { value: 'api', label: 'API Documentation' },
  { value: 'functions', label: 'Function Documentation' },
  { value: 'classes', label: 'Class Documentation' },
  { value: 'setup', label: 'Setup Instructions' },
  { value: 'database', label: 'Database Schema' },
];

export function DocumentationPage() {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState('');
  const [category, setCategory] = useState('readme');
  const [docs, setDocs] = useState([]);
  const [activeDoc, setActiveDoc] = useState(null);
  const [draft, setDraft] = useState('');
  const [mode, setMode] = useState('preview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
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
      .getDocs(selectedRepoId)
      .then((list) => {
        setDocs(list);
        const match = list.find((d) => d.category === category);
        setActiveDoc(match || null);
        setDraft(match?.content || '');
      })
      .catch(() => setDocs([]));
  }, [selectedRepoId]);

  useEffect(() => {
    const match = docs.find((d) => d.category === category);
    setActiveDoc(match || null);
    setDraft(match?.content || '');
  }, [category, docs]);

  const handleGenerate = async () => {
    if (!selectedRepoId) return;
    setError('');
    setLoading(true);
    try {
      const doc = await agentsApi.generateDocs({
        repositoryId: selectedRepoId,
        category,
      });
      setDocs((prev) => [doc, ...prev.filter((d) => d.category !== category)]);
      setActiveDoc(doc);
      setDraft(doc.content);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to generate documentation.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!activeDoc) return;
    setSaving(true);
    try {
      const updated = await agentsApi.updateDoc(activeDoc._id, draft);
      setActiveDoc(updated);
      setDocs((prev) => prev.map((d) => (d._id === updated._id ? updated : d)));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save edits.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([draft], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${category}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell title="Documentation Generator">
      <div className="max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={selectedRepoId}
              onChange={(e) => setSelectedRepoId(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-[#0e1118] border border-slate-800 text-sm text-slate-200"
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

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3.5 py-2 rounded-lg bg-[#0e1118] border border-slate-800 text-sm text-slate-200"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!selectedRepoId || loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium"
            >
              <FiBookOpen /> {loading ? 'Generating...' : 'Generate Docs'}
            </button>
            {draft && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-700 hover:border-slate-500 text-slate-200 text-sm font-medium"
              >
                <FiDownload /> Export .md
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-slate-800/80 bg-[#0e1118] overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  mode === 'preview'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  mode === 'edit'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Edit Markdown
              </button>
            </div>
            {activeDoc && mode === 'edit' && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveEdits}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                <FiSave /> {saving ? 'Saving...' : 'Save Edits'}
              </button>
            )}
          </div>

          <div className="p-6">
            {!draft ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Select a documentation category and click &ldquo;Generate Docs&rdquo;.
              </p>
            ) : mode === 'preview' ? (
              <MarkdownMessage content={draft} />
            ) : (
              <textarea
                rows={22}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                className="w-full p-4 rounded-lg bg-[#090b10] border border-slate-800 font-mono text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

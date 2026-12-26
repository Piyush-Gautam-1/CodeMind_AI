import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FiCode,
  FiMessageSquare,
  FiPlus,
  FiSend,
  FiTrash2,
  FiX,
} from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { MarkdownMessage } from '../components/MarkdownMessage';
import { repositoriesApi } from '../api/repositories';
import { chatApi } from '../api/chat';

const SUGGESTED_QUESTIONS = [
  'Explain the overall architecture of this repository.',
  'Where is authentication implemented and how does it work?',
  'What are the main API routes or entry points?',
  'Which external dependencies or databases does this project use?',
];

export function ChatPage() {
  const [searchParams] = useSearchParams();
  const initialRepo = searchParams.get('repo') || '';
  const initialFile = searchParams.get('file') || '';

  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState(initialRepo);
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [input, setInput] = useState(
    initialFile ? `Explain the purpose and key functions in ${initialFile}.` : ''
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [activeSource, setActiveSource] = useState(null);

  useEffect(() => {
    repositoriesApi.list().then((list) => {
      const indexed = list.filter((r) => r.indexingStatus === 'completed');
      setRepositories(indexed);
      if (!selectedRepoId && indexed.length > 0) {
        setSelectedRepoId(indexed[0]._id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedRepoId) {
      setConversations([]);
      setActiveConversation(null);
      return;
    }
    chatApi
      .getHistory(selectedRepoId)
      .then((list) => {
        setConversations(list);
        setActiveConversation(list[0] || null);
      })
      .catch(() => setConversations([]));
  }, [selectedRepoId]);

  const handleSend = async (promptText = null) => {
    const text = (promptText ?? input).trim();
    if (!text || !selectedRepoId || sending) return;

    setError('');
    setSending(true);
    if (!promptText) setInput('');

    try {
      const { conversation } = await chatApi.ask({
        repositoryId: selectedRepoId,
        conversationId: activeConversation?._id || null,
        message: text,
        fileFilter: initialFile || null,
      });

      setActiveConversation(conversation);
      setConversations((prev) => {
        const exists = prev.some((c) => c._id === conversation._id);
        if (exists) {
          return [conversation, ...prev.filter((c) => c._id !== conversation._id)];
        }
        return [conversation, ...prev];
      });
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to get AI response.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await chatApi.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c._id !== id));
      if (activeConversation?._id === id) {
        setActiveConversation(null);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <AppShell title="AI Code Chat">
      <div className="h-[calc(100vh-8.5rem)] grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Sidebar */}
        <div className="lg:col-span-3 rounded-xl border border-slate-800/80 bg-[#0e1118] p-4 flex flex-col min-h-0">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Repository
          </label>
          <select
            value={selectedRepoId}
            onChange={(e) => setSelectedRepoId(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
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
            onClick={() => setActiveConversation(null)}
            disabled={!selectedRepoId}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-indigo-600/20 border border-indigo-500/30 hover:bg-indigo-600/30 disabled:opacity-50 text-indigo-300 text-xs font-medium transition-colors"
          >
            <FiPlus /> New Conversation
          </button>

          <div className="mt-4 flex-1 overflow-y-auto space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              History
            </p>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500">No conversations yet.</p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv._id}
                  onClick={() => setActiveConversation(conv)}
                  className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                    activeConversation?._id === conv._id
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <span className="truncate flex items-center gap-2">
                    <FiMessageSquare className="shrink-0 text-slate-500" />
                    <span className="truncate">{conv.title}</span>
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(conv._id, e)}
                    className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-rose-400"
                  >
                    <FiTrash2 />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="lg:col-span-9 rounded-xl border border-slate-800/80 bg-[#0e1118] flex flex-col min-h-0">
          {error && (
            <div className="m-4 mb-0 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="max-w-2xl mx-auto text-center py-10">
                <h2 className="text-lg font-semibold text-white">
                  Ask CodeMind AI about your codebase
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Answers are grounded in indexed repository chunks with clickable source
                  references.
                </p>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={!selectedRepoId || sending}
                      onClick={() => handleSend(q)}
                      className="p-3.5 rounded-xl border border-slate-800 bg-[#090b10] hover:border-indigo-500/40 text-xs text-slate-300 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConversation.messages.map((msg, idx) => (
                <div
                  key={msg._id || idx}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-3xl rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-indigo-600 text-white text-sm'
                        : 'bg-[#090b10] border border-slate-800/90 w-full'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <>
                        <MarkdownMessage content={msg.content} />
                        {msg.sources?.length > 0 && (
                          <div className="mt-4 pt-3 border-t border-slate-800/80">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                              Sources
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {msg.sources.map((src, sIdx) => (
                                <button
                                  key={sIdx}
                                  type="button"
                                  onClick={() => setActiveSource(src)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-indigo-500/20 border border-slate-700 hover:border-indigo-500/40 text-[11px] font-mono text-indigo-300 transition-colors"
                                >
                                  <FiCode className="text-xs" />
                                  {src.file_path}
                                  {src.symbol_name && ` • ${src.symbol_name}()`}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
                Retrieving relevant code chunks and generating grounded answer...
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="p-4 border-t border-slate-800/80 flex gap-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!selectedRepoId || sending}
              placeholder={
                selectedRepoId
                  ? 'Ask about architecture, auth flow, endpoints, or functions...'
                  : 'Index a repository first to start chatting'
              }
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#090b10] border border-slate-700 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!selectedRepoId || !input.trim() || sending}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <FiSend /> Send
            </button>
          </form>
        </div>
      </div>

      {/* Source Snippet Viewer Modal */}
      {activeSource && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-[#0e1118] shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-sm font-mono text-white truncate">
                  {activeSource.file_path}
                </p>
                <p className="text-xs text-slate-400">
                  Symbol: {activeSource.symbol_name} • Lines {activeSource.start_line}–
                  {activeSource.end_line} • Score: {activeSource.score}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSource(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <FiX />
              </button>
            </div>
            <pre className="p-5 max-h-[65vh] overflow-auto bg-[#090b10] text-xs font-mono text-slate-200 leading-5">
              <code>{activeSource.snippet}</code>
            </pre>
          </div>
        </div>
      )}
    </AppShell>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  FiChevronDown,
  FiChevronRight,
  FiFileText,
  FiFolder,
  FiMessageSquare,
  FiSearch,
} from 'react-icons/fi';
import { AppShell } from '../components/AppShell';
import { repositoriesApi } from '../api/repositories';
import { chatApi } from '../api/chat';

function buildTree(files) {
  const root = { name: '', children: {}, files: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let cur = root;
    for (let i = 0; i < parts.length - 1; i++) {
      const folder = parts[i];
      if (!cur.children[folder]) {
        cur.children[folder] = { name: folder, children: {}, files: [] };
      }
      cur = cur.children[folder];
    }
    cur.files.push({ ...file, name: parts[parts.length - 1] });
  }
  return root;
}

function FolderNode({ node, selectedPath, onSelect, depth = 0 }) {
  const [open, setOpen] = useState(depth < 1);
  const childFolders = Object.values(node.children).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
  const sortedFiles = [...node.files].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div>
      {node.name && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
          className="w-full flex items-center gap-1.5 py-1 pr-2 text-xs text-slate-300 hover:bg-slate-800/60 rounded text-left"
        >
          {open ? (
            <FiChevronDown className="shrink-0 text-slate-500" />
          ) : (
            <FiChevronRight className="shrink-0 text-slate-500" />
          )}
          <FiFolder className="shrink-0 text-indigo-400" />
          <span className="truncate">{node.name}</span>
        </button>
      )}
      {(open || !node.name) && (
        <div>
          {childFolders.map((folder) => (
            <FolderNode
              key={folder.name}
              node={folder}
              selectedPath={selectedPath}
              onSelect={onSelect}
              depth={node.name ? depth + 1 : depth}
            />
          ))}
          {sortedFiles.map((file) => (
            <button
              key={file.path}
              type="button"
              onClick={() => onSelect(file)}
              style={{ paddingLeft: `${(node.name ? depth + 1 : depth) * 12 + 20}px` }}
              className={`w-full flex items-center gap-1.5 py-1 pr-2 text-xs rounded text-left transition-colors ${
                selectedPath === file.path
                  ? 'bg-indigo-500/20 text-indigo-300'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <FiFileText className="shrink-0 text-slate-500" />
              <span className="truncate">{file.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function RepositoryExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [repositories, setRepositories] = useState([]);
  const [selectedRepoId, setSelectedRepoId] = useState(searchParams.get('repo') || '');
  const [fileTree, setFileTree] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContent, setFileContent] = useState('');
  const [loadingTree, setLoadingTree] = useState(false);
  const [loadingFile, setLoadingFile] = useState(false);
  const [rightTab, setRightTab] = useState('details');
  const [fnQuery, setFnQuery] = useState('');
  const [fnResults, setFnResults] = useState([]);
  const [searchingFn, setSearchingFn] = useState(false);

  useEffect(() => {
    repositoriesApi.list().then((list) => {
      setRepositories(list);
      if (!selectedRepoId && list.length > 0) {
        setSelectedRepoId(list[0]._id);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedRepoId) return;
    setLoadingTree(true);
    setSelectedFile(null);
    setFileContent('');
    repositoriesApi
      .getTree(selectedRepoId)
      .then((data) => setFileTree(data.fileTree || []))
      .catch(() => setFileTree([]))
      .finally(() => setLoadingTree(false));
  }, [selectedRepoId]);

  const handleSelectFile = async (file) => {
    setSelectedFile(file);
    setLoadingFile(true);
    try {
      const res = await repositoriesApi.getFile(selectedRepoId, file.path);
      setFileContent(res.content);
    } catch {
      setFileContent('// Failed to load file content from GitHub.');
    } finally {
      setLoadingFile(false);
    }
  };

  const handleFunctionSearch = async (e) => {
    e.preventDefault();
    if (!selectedRepoId || !fnQuery.trim()) return;
    setSearchingFn(true);
    try {
      const results = await chatApi.searchFunctions({
        repositoryId: selectedRepoId,
        query: fnQuery.trim(),
        topK: 8,
      });
      setFnResults(results);
    } catch {
      setFnResults([]);
    } finally {
      setSearchingFn(false);
    }
  };

  const treeRoot = useMemo(() => buildTree(fileTree), [fileTree]);
  const lines = useMemo(() => fileContent.split('\n'), [fileContent]);

  return (
    <AppShell title="Repository Explorer">
      <div className="h-[calc(100vh-8.5rem)] flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <select
            value={selectedRepoId}
            onChange={(e) => {
              setSelectedRepoId(e.target.value);
              setSearchParams({ repo: e.target.value });
            }}
            className="px-3.5 py-2 rounded-lg bg-[#0e1118] border border-slate-800 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="">Select a repository...</option>
            {repositories.map((repo) => (
              <option key={repo._id} value={repo._id}>
                {repo.fullName} ({repo.indexingStatus})
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500">{fileTree.length} indexed files</span>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: File Tree */}
          <div className="lg:col-span-3 rounded-xl border border-slate-800/80 bg-[#0e1118] p-3 overflow-y-auto">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2 px-2">
              Files
            </h3>
            {loadingTree ? (
              <p className="text-xs text-slate-400 px-2">Loading file tree...</p>
            ) : fileTree.length === 0 ? (
              <p className="text-xs text-slate-500 px-2">
                No indexed files found. Index this repository from the Dashboard first.
              </p>
            ) : (
              <FolderNode
                node={treeRoot}
                selectedPath={selectedFile?.path}
                onSelect={handleSelectFile}
              />
            )}
          </div>

          {/* Center: Code Viewer */}
          <div className="lg:col-span-6 rounded-xl border border-slate-800/80 bg-[#090b10] flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#0e1118] rounded-t-xl flex items-center justify-between">
              <span className="text-xs font-mono text-slate-300 truncate">
                {selectedFile ? selectedFile.path : 'Select a file to inspect'}
              </span>
              {selectedFile && (
                <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                  {selectedFile.language}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-auto p-4 font-mono text-xs leading-5">
              {loadingFile ? (
                <p className="text-slate-400">Loading source code...</p>
              ) : !selectedFile ? (
                <p className="text-slate-500">
                  Choose any file from the left panel to view its source code.
                </p>
              ) : (
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/30">
                        <td className="select-none pr-4 text-right text-slate-600 w-10 align-top">
                          {idx + 1}
                        </td>
                        <td className="whitespace-pre text-slate-200">{line}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          {/* Right: File Insights & Function Finder */}
          <div className="lg:col-span-3 rounded-xl border border-slate-800/80 bg-[#0e1118] p-4 flex flex-col min-h-0">
            <div className="flex gap-2 border-b border-slate-800 pb-2.5 mb-3">
              <button
                type="button"
                onClick={() => setRightTab('details')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  rightTab === 'details'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                File Details
              </button>
              <button
                type="button"
                onClick={() => setRightTab('finder')}
                className={`px-2.5 py-1 rounded text-xs font-medium ${
                  rightTab === 'finder'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Function Finder
              </button>
            </div>

            {rightTab === 'details' ? (
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  {selectedFile ? (
                    <div className="space-y-3 text-xs">
                      <div>
                        <span className="text-slate-500 block">Path</span>
                        <span className="text-slate-200 font-mono break-all">
                          {selectedFile.path}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Language</span>
                        <span className="text-slate-200 capitalize">
                          {selectedFile.language}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Size</span>
                        <span className="text-slate-200">{selectedFile.size} bytes</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Lines</span>
                        <span className="text-slate-200">{lines.length}</span>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Select a file to view metadata and ask AI questions about it.
                    </p>
                  )}
                </div>

                {selectedFile && (
                  <Link
                    to={`/chat?repo=${selectedRepoId}&file=${encodeURIComponent(
                      selectedFile.path
                    )}`}
                    className="mt-4 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors"
                  >
                    <FiMessageSquare /> Ask AI About File
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col min-h-0">
                <form onSubmit={handleFunctionSearch} className="flex gap-1.5 mb-3">
                  <input
                    type="text"
                    value={fnQuery}
                    onChange={(e) => setFnQuery(e.target.value)}
                    placeholder="Find function, route, class..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#090b10] border border-slate-700 text-xs text-slate-100"
                  />
                  <button
                    type="submit"
                    disabled={searchingFn || !selectedRepoId}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs"
                  >
                    <FiSearch />
                  </button>
                </form>

                <div className="flex-1 overflow-y-auto space-y-2">
                  {searchingFn ? (
                    <p className="text-xs text-slate-400">Searching...</p>
                  ) : fnResults.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Search functions, classes, or endpoints across this repo.
                    </p>
                  ) : (
                    fnResults.map((res, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          handleSelectFile({
                            path: res.file_path,
                            language: res.language,
                            size: res.snippet?.length || 0,
                          })
                        }
                        className="w-full text-left p-2.5 rounded-lg border border-slate-800 bg-[#090b10] hover:border-indigo-500/40"
                      >
                        <p className="text-xs font-mono text-indigo-300 truncate">
                          {res.symbol_name}()
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          {res.file_path} • L{res.start_line}-{res.end_line}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

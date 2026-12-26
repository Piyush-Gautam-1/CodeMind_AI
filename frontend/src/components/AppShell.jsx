import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  FiActivity,
  FiBookOpen,
  FiCode,
  FiCpu,
  FiGitBranch,
  FiHome,
  FiLogOut,
  FiMessageSquare,
  FiSearch,
  FiSettings,
  FiShield,
} from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: FiHome },
  { to: '/explorer', label: 'Repo Explorer', icon: FiCode },
  { to: '/chat', label: 'AI Code Chat', icon: FiMessageSquare },
  { to: '/architecture', label: 'Architecture', icon: FiGitBranch },
  { to: '/issues', label: 'Issue Analyzer', icon: FiSearch },
  { to: '/docs', label: 'Documentation', icon: FiBookOpen },
  { to: '/review', label: 'Code Review', icon: FiShield },
  { to: '/evaluation', label: 'Evaluation', icon: FiActivity },
  { to: '/settings', label: 'Settings', icon: FiSettings },
];

export function AppShell({ title, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex">
      <aside className="w-64 shrink-0 border-r border-slate-800/80 bg-[#0d1017] flex flex-col">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800/80">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <FiCpu className="text-white text-base" />
            </div>
            <div>
              <span className="font-semibold tracking-tight text-white">CodeMind</span>
              <span className="ml-1 text-xs font-medium text-indigo-400">AI</span>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/25'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="text-base" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-200 truncate">{user?.name}</p>
              <p className="text-xs text-slate-500 truncate">{user?.email}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Sign out"
              className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/70 transition-colors"
            >
              <FiLogOut />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 px-8 border-b border-slate-800/80 bg-[#0b0e14]/80 backdrop-blur-sm flex items-center justify-between">
          <h1 className="text-lg font-semibold text-white">{title}</h1>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/70 border border-slate-700/60">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              GitHub: {user?.githubConnected ? user.githubUsername : 'Not Connected'}
            </span>
          </div>
        </header>

        <main className="flex-1 p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}

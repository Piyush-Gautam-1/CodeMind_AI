import { Link } from 'react-router-dom';
import {
  FiArrowRight,
  FiCode,
  FiCpu,
  FiGitBranch,
  FiSearch,
  FiShield,
} from 'react-icons/fi';

const features = [
  {
    icon: FiCode,
    title: 'Grounded Codebase Q&A',
    description:
      'Ask architectural or implementation questions and receive answers backed by exact file paths, functions, and code snippets.',
  },
  {
    icon: FiGitBranch,
    title: 'Architecture Explorer',
    description:
      'Automatically map entry points, dependencies, API routes, database models, and visual Mermaid diagrams.',
  },
  {
    icon: FiSearch,
    title: 'Issue & Bug Investigation',
    description:
      'Paste a GitHub issue URL or bug report to trace execution paths, locate suspicious logic, and get debugging steps.',
  },
  {
    icon: FiShield,
    title: 'AI Code Review & Docs',
    description:
      'Detect security risks and maintainability issues, or generate grounded Markdown documentation for any module.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-[#090b10] text-slate-100 flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#090b10]/90 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center">
              <FiCpu className="text-white" />
            </div>
            <span className="font-semibold text-lg tracking-tight">
              CodeMind <span className="text-indigo-400">AI</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/25 text-indigo-300 text-xs font-medium mb-6">
            Senior-Engineer Intelligence for Your Repositories
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight text-white max-w-4xl mx-auto leading-tight">
            Understand any codebase.{' '}
            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
              Debug faster. Ship smarter.
            </span>
          </h1>
          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            Connect your GitHub repositories, index source code into semantic vector
            embeddings, and collaborate with specialized LangGraph AI agents grounded in
            your actual codebase.
          </p>
          <div className="mt-10 flex items-center justify-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium transition-colors shadow-lg shadow-indigo-600/20"
            >
              Start Analyzing Code <FiArrowRight />
            </Link>
            <Link
              to="/login"
              className="px-6 py-3 rounded-lg border border-slate-700 hover:border-slate-600 bg-slate-900/60 text-slate-200 font-medium transition-colors"
            >
              Sign In
            </Link>
          </div>
        </section>

        <section className="max-w-6xl mx-auto px-6 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="p-6 rounded-xl border border-slate-800/80 bg-[#0e1118] hover:border-indigo-500/30 transition-colors"
                >
                  <div className="h-10 w-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mb-4">
                    <Icon className="text-lg" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                    {f.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-6 text-center text-xs text-slate-500">
        CodeMind AI — Production Full-Stack Code Intelligence Platform
      </footer>
    </div>
  );
}

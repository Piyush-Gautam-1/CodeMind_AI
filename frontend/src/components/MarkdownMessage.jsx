export function MarkdownMessage({ content }) {
  if (!content) return null;

  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-200">
      {segments.map((segment, idx) => {
        if (segment.startsWith('```') && segment.endsWith('```')) {
          const inner = segment.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline > -1 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline > -1 ? inner.slice(firstNewline + 1) : inner;

          return (
            <div
              key={idx}
              className="rounded-lg border border-slate-800 bg-[#090b10] overflow-hidden"
            >
              {lang && (
                <div className="px-3 py-1 text-[11px] font-mono text-slate-400 border-b border-slate-800 bg-[#0d1017]">
                  {lang}
                </div>
              )}
              <pre className="p-3 overflow-x-auto text-xs font-mono text-slate-200">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={idx} className="whitespace-pre-wrap">
            {segment}
          </div>
        );
      })}
    </div>
  );
}

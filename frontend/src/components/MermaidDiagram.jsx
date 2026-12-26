import { useEffect, useId, useRef, useState } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'strict',
});

export function MermaidDiagram({ chart }) {
  const containerRef = useRef(null);
  const rawId = useId().replace(/:/g, '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!chart || !containerRef.current) return;
    setError('');

    let cancelled = false;
    mermaid
      .render(`mermaid-${rawId}`, chart)
      .then(({ svg }) => {
        if (!cancelled && containerRef.current) {
          containerRef.current.innerHTML = svg;
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not render Mermaid diagram; showing raw definition.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [chart, rawId]);

  if (!chart) return null;

  return (
    <div className="rounded-xl border border-slate-800 bg-[#090b10] p-4 overflow-x-auto">
      {error ? (
        <pre className="text-xs font-mono text-slate-400 whitespace-pre-wrap">{chart}</pre>
      ) : (
        <div ref={containerRef} className="flex justify-center" />
      )}
    </div>
  );
}

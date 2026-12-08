import React from 'react';
import { Sparkles, Terminal } from 'lucide-react';

export default function SourceBadge({ source, size = 'sm' }) {
  const isAg = source === 'antigravity';
  const sizeClass =
    size === 'xs'
      ? 'px-1.5 py-0.5 text-[11px] gap-1'
      : 'px-2.5 py-0.5 text-xs gap-1.5';

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${sizeClass} ${
        isAg
          ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
      }`}
    >
      {isAg ? <Sparkles className="w-3 h-3" /> : <Terminal className="w-3 h-3" />}
      {isAg ? 'Antigravity' : 'Codex'}
    </span>
  );
}

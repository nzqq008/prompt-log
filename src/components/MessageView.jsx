import React, { useState } from 'react';
import {
  User,
  Bot,
  Brain,
  Wrench,
  TerminalSquare,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function CompactDetailRow({ title, icon: Icon, tone = 'slate', badge, children }) {
  const [open, setOpen] = useState(false);
  const toneStyles = {
    amber: 'border-amber-200/70 bg-amber-50/50 text-amber-800',
    sky: 'border-sky-200/70 bg-sky-50/40 text-sky-800',
    slate: 'border-slate-200/80 bg-slate-50/80 text-slate-600',
  };

  return (
    <div className={`rounded-xl border ${toneStyles[tone]} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3 py-1.5 text-left text-xs font-medium hover:bg-black/[0.02] transition-colors"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        {badge && <span className="text-[11px] opacity-70 shrink-0 ml-2">{badge}</span>}
      </button>
      {open && (
        <div className="px-3 pb-2.5 pt-1.5 border-t border-black/5">
          {children}
        </div>
      )}
    </div>
  );
}

export default function MessageView({
  message,
  showThinking = false,
  showTools = false,
}) {
  // Tool output message: only shown when showTools is enabled
  if (message.role === 'tool') {
    if (!showTools) return null;
    const outputText = message.toolOutput || message.content || '';
    const lineCount = outputText.split('\n').length;
    return (
      <div className="flex justify-start pl-10 pr-4 sm:pr-12">
        <div className="w-full max-w-2xl">
          <CompactDetailRow
            title={`工具输出 · ${message.toolName || 'output'}`}
            icon={TerminalSquare}
            tone="slate"
            badge={`${lineCount} 行`}
          >
            <pre className="text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg p-2.5 overflow-x-auto max-h-72 whitespace-pre-wrap break-all">
              {outputText}
            </pre>
          </CompactDetailRow>
        </div>
      </div>
    );
  }

  // User message: right-aligned chat bubble
  if (message.role === 'user') {
    return (
      <div className="flex justify-end items-start gap-2.5 pl-8 sm:pl-16">
        <div className="max-w-[85%] sm:max-w-[78%] bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 shadow-sm">
          <div className="flex items-center justify-end gap-2 mb-1 text-[11px] text-indigo-100/90">
            <span className="font-medium">我</span>
            {message.timestamp && <span>{formatTime(message.timestamp)}</span>}
          </div>
          <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
            {message.content}
          </div>
        </div>
        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0 mt-0.5">
          <User className="w-4 h-4" />
        </div>
      </div>
    );
  }

  // Assistant message: left-aligned
  const hasText = Boolean(message.content && message.content.trim());
  const hasThinking = showThinking && Boolean(message.thinking && message.thinking.trim());
  const hasTools =
    showTools && Array.isArray(message.toolCalls) && message.toolCalls.length > 0;

  // Hide empty intermediate turns (e.g. tool-only steps) when tools/thinking are off
  if (!hasText && !hasThinking && !hasTools) return null;

  // If this turn ONLY has thinking/tools and no actual text reply, render compactly
  if (!hasText) {
    return (
      <div className="flex justify-start pl-10 pr-4 sm:pr-12">
        <div className="w-full max-w-2xl space-y-1.5">
          {hasThinking && (
            <CompactDetailRow
              title="思考过程"
              icon={Brain}
              tone="amber"
              badge={`${message.thinking.length} 字`}
            >
              <div className="text-xs text-amber-950/90 whitespace-pre-wrap leading-relaxed">
                {message.thinking}
              </div>
            </CompactDetailRow>
          )}
          {hasTools &&
            message.toolCalls.map((tc, idx) => (
              <CompactDetailRow
                key={tc.callId || idx}
                title={`调用工具 · ${tc.name}`}
                icon={Wrench}
                tone="sky"
              >
                <pre className="text-xs font-mono text-slate-800 bg-white border border-sky-100 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap break-all">
                  {typeof tc.args === 'string'
                    ? tc.args
                    : JSON.stringify(tc.args, null, 2)}
                </pre>
              </CompactDetailRow>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start items-start gap-2.5 pr-4 sm:pr-12">
      <div className="w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
        <Bot className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0 max-w-[92%] sm:max-w-[86%] bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-4 py-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-800">Assistant</span>
            {message.model && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-mono">
                {message.model}
              </span>
            )}
          </div>
          {message.timestamp && (
            <span className="text-[11px] text-slate-400">
              {formatTime(message.timestamp)}
            </span>
          )}
        </div>

        {hasThinking && (
          <div className="mb-2.5">
            <CompactDetailRow
              title="思考过程"
              icon={Brain}
              tone="amber"
              badge={`${message.thinking.length} 字`}
            >
              <div className="text-xs text-amber-950/90 whitespace-pre-wrap leading-relaxed">
                {message.thinking}
              </div>
            </CompactDetailRow>
          </div>
        )}

        <MarkdownRenderer content={message.content} />

        {hasTools && (
          <div className="mt-2.5 space-y-1.5">
            {message.toolCalls.map((tc, idx) => (
              <CompactDetailRow
                key={tc.callId || idx}
                title={`调用工具 · ${tc.name}`}
                icon={Wrench}
                tone="sky"
              >
                <pre className="text-xs font-mono text-slate-800 bg-white border border-sky-100 rounded-lg p-2 overflow-x-auto whitespace-pre-wrap break-all">
                  {typeof tc.args === 'string'
                    ? tc.args
                    : JSON.stringify(tc.args, null, 2)}
                </pre>
              </CompactDetailRow>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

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
    second: '2-digit',
  });
}

function CollapsibleBlock({ title, icon: Icon, accentClass, defaultOpen = false, badge, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`rounded-xl border ${accentClass} overflow-hidden my-2`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-3.5 py-2 text-left text-xs font-medium hover:bg-black/[0.02] transition-colors"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
          )}
          <Icon className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{title}</span>
        </span>
        {badge && <span className="text-[11px] opacity-75 shrink-0 ml-2">{badge}</span>}
      </button>
      {open && <div className="px-3.5 pb-3 pt-1 border-t border-black/5">{children}</div>}
    </div>
  );
}

export default function MessageView({
  message,
  showThinking = true,
  showTools = true,
  expandDetailsByDefault = false,
}) {
  if (message.role === 'tool') {
    if (!showTools) return null;
    const outputText = message.toolOutput || message.content || '';
    const lineCount = outputText.split('\n').length;
    return (
      <div className="pl-2 sm:pl-10">
        <CollapsibleBlock
          title={`工具输出 · ${message.toolName || 'output'}`}
          icon={TerminalSquare}
          accentClass="border-slate-200 bg-slate-50/90 text-slate-700"
          defaultOpen={expandDetailsByDefault && lineCount <= 20}
          badge={`${lineCount} 行 · ${formatTime(message.timestamp)}`}
        >
          <pre className="text-xs font-mono text-slate-700 bg-white border border-slate-200 rounded-lg p-3 overflow-x-auto max-h-96 whitespace-pre-wrap break-all">
            {outputText}
          </pre>
        </CollapsibleBlock>
      </div>
    );
  }

  if (message.role === 'user') {
    return (
      <div className="flex gap-3 items-start">
        <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
          <User className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0 bg-indigo-50/70 border border-indigo-100 rounded-2xl px-4 py-3.5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-semibold text-indigo-800">User</span>
            {message.timestamp && (
              <span className="text-[11px] text-indigo-500/80">
                {formatTime(message.timestamp)}
              </span>
            )}
          </div>
          <MarkdownRenderer content={message.content} />
        </div>
      </div>
    );
  }

  // assistant message
  const hasVisibleContent =
    Boolean(message.content) ||
    (showThinking && Boolean(message.thinking)) ||
    (showTools && Array.isArray(message.toolCalls) && message.toolCalls.length > 0);

  if (!hasVisibleContent) return null;

  return (
    <div className="flex gap-3 items-start">
      <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm mt-0.5">
        <Bot className="w-4 h-4" />
      </div>
      <div className="flex-1 min-w-0 bg-white border border-slate-200/90 rounded-2xl px-4 py-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-800">Assistant</span>
            {message.model && (
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-mono">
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

        {showThinking && message.thinking && (
          <CollapsibleBlock
            title="思考过程 (Thinking)"
            icon={Brain}
            accentClass="border-amber-200/80 bg-amber-50/60 text-amber-900"
            defaultOpen={expandDetailsByDefault}
            badge={`${message.thinking.length} 字`}
          >
            <div className="text-xs sm:text-sm text-amber-950/90 whitespace-pre-wrap leading-relaxed font-normal">
              {message.thinking}
            </div>
          </CollapsibleBlock>
        )}

        {message.content && (
          <div className="mt-1">
            <MarkdownRenderer content={message.content} />
          </div>
        )}

        {showTools && Array.isArray(message.toolCalls) && message.toolCalls.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {message.toolCalls.map((tc, idx) => (
              <CollapsibleBlock
                key={tc.callId || idx}
                title={`调用工具 · ${tc.name}`}
                icon={Wrench}
                accentClass="border-sky-200/80 bg-sky-50/50 text-sky-900"
                defaultOpen={expandDetailsByDefault}
              >
                <pre className="text-xs font-mono text-slate-800 bg-white border border-sky-100 rounded-lg p-2.5 overflow-x-auto whitespace-pre-wrap break-all">
                  {typeof tc.args === 'string'
                    ? tc.args
                    : JSON.stringify(tc.args, null, 2)}
                </pre>
              </CollapsibleBlock>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

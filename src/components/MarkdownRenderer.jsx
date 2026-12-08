import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy } from 'lucide-react';

function CodeBlock({ children, ...props }) {
  const [copied, setCopied] = useState(false);

  const extractText = (node) => {
    if (typeof node === 'string') return node;
    if (Array.isArray(node)) return node.map(extractText).join('');
    if (node?.props?.children) return extractText(node.props.children);
    return '';
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(extractText(children));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative group my-3">
      <button
        type="button"
        onClick={handleCopy}
        className="absolute right-2.5 top-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md bg-slate-800/90 text-slate-200 hover:bg-slate-700 opacity-0 group-hover:opacity-100 transition-opacity"
        title="复制代码"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            已复制
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            复制
          </>
        )}
      </button>
      <pre {...props}>{children}</pre>
    </div>
  );
}

export default function MarkdownRenderer({ content }) {
  if (!content) return null;
  return (
    <div className="prose prose-slate prose-sm sm:prose-base max-w-none break-words">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: true, ignoreMissing: true }]]}
        components={{
          pre: CodeBlock,
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300"
              {...props}
            >
              {children}
            </a>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

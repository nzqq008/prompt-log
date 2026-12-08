import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  UploadCloud,
  Check,
  Share2,
  Brain,
  Wrench,
  ShieldCheck,
} from 'lucide-react';
import SourceBadge from '../components/SourceBadge';
import MessageView from '../components/MessageView';

function formatDateTime(iso) {
  if (!iso) return '未知';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '未知';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

export default function SessionPage() {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showThinking, setShowThinking] = useState(false);
  const [showTools, setShowTools] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch(`./data/sessions/${encodeURIComponent(id)}.json?t=${Date.now()}`)
      .then((res) => {
        if (!res.ok) throw new Error('未找到该对话记录，可能尚未发布或已被移除。');
        return res.json();
      })
      .then((json) => {
        if (active) setSession(json);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center text-slate-400 text-sm">
        正在加载对话详情...
      </main>
    );
  }

  if (error || !session) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
        <p className="text-slate-700 font-medium">{error || '无法加载对话'}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-4 h-4" />
          返回时间线
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          返回列表
        </Link>

        <button
          type="button"
          onClick={handleCopyShareLink}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 transition-colors shadow-sm"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              链接已复制
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5" />
              复制分享链接
            </>
          )}
        </button>
      </div>

      {/* Session Header Card */}
      <header className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-sm mb-6">
        <div className="flex flex-wrap items-center gap-2 mb-2.5">
          <SourceBadge source={session.source} />
          {session.model && (
            <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono">
              {session.model}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-slate-600">
            <Clock className="w-3.5 h-3.5 text-indigo-500" />
            对话最近更新：{formatDateTime(session.updatedAt || session.createdAt)}
          </span>
          {session.publishedAt && (
            <span className="inline-flex items-center gap-1 text-xs text-slate-400">
              <UploadCloud className="w-3.5 h-3.5" />
              推送时间：{formatDateTime(session.publishedAt)}
            </span>
          )}
          {session.redactionStats?.totalRedactions > 0 && (
            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              已自动脱敏 {session.redactionStats.totalRedactions} 处敏感信息
            </span>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">
          {session.title}
        </h1>

        {session.summary && (
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">{session.summary}</p>
        )}

        {(session.tags || []).length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {session.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {/* View Controls */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowThinking((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showThinking
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
            }`}
          >
            <Brain className="w-3.5 h-3.5" />
            {showThinking ? '思考过程：已展开' : '显示思考过程'}
          </button>

          <button
            type="button"
            onClick={() => setShowTools((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              showTools
                ? 'bg-sky-50 border-sky-200 text-sky-800'
                : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            {showTools ? '工具调用：已展开' : '显示工具调用与输出'}
          </button>
        </div>
      </header>

      {/* Conversation Stream */}
      <div className="space-y-4">
        {(session.messages || []).map((msg) => (
          <MessageView
            key={msg.id}
            message={msg}
            showThinking={showThinking}
            showTools={showTools}
          />
        ))}
      </div>
    </main>
  );
}

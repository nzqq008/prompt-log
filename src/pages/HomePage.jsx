import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Calendar,
  MessageSquare,
  Wrench,
  Brain,
  ShieldCheck,
  Tag,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import SourceBadge from '../components/SourceBadge';

export default function HomePage({ studioAvailable }) {
  const [data, setData] = useState({ updatedAt: null, sessions: [] });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [selectedTag, setSelectedTag] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`./data/index.json?t=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : { updatedAt: null, sessions: [] }))
      .then((json) => {
        if (active) {
          setData({
            updatedAt: json.updatedAt || null,
            sessions: Array.isArray(json.sessions) ? json.sessions : [],
          });
        }
      })
      .catch(() => {
        if (active) setData({ updatedAt: null, sessions: [] });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const allTags = useMemo(() => {
    const counts = new Map();
    for (const s of data.sessions) {
      for (const t of s.tags || []) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [data.sessions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.sessions.filter((s) => {
      if (sourceFilter !== 'all' && s.source !== sourceFilter) return false;
      if (selectedTag && !(s.tags || []).includes(selectedTag)) return false;
      if (!q) return true;
      const hay = `${s.title} ${s.summary || ''} ${s.model || ''} ${(s.tags || []).join(' ')} ${s.date || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [data.sessions, query, sourceFilter, selectedTag]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const s of filtered) {
      const d = s.date || '未知日期';
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(s);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const stats = useMemo(() => {
    const total = data.sessions.length;
    const ag = data.sessions.filter((s) => s.source === 'antigravity').length;
    const codex = data.sessions.filter((s) => s.source === 'codex').length;
    const days = new Set(data.sessions.map((s) => s.date).filter(Boolean)).size;
    return { total, ag, codex, days };
  }, [data.sessions]);

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero & Stats */}
      <section className="mb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              AI 对话精选时间线
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              记录与分享每日精选的 Antigravity &amp; Codex 实战对话、思考过程与工具调用
            </p>
          </div>
          {data.updatedAt && (
            <span className="text-xs text-slate-400">
              最近更新：{new Date(data.updatedAt).toLocaleString('zh-CN')}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-sm">
            <div className="text-xs text-slate-500">已分享对话</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.total}</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-sm">
            <div className="text-xs text-indigo-600">Antigravity</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.ag}</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-sm">
            <div className="text-xs text-emerald-600">Codex</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.codex}</div>
          </div>
          <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-sm">
            <div className="text-xs text-slate-500">记录天数</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.days}</div>
          </div>
        </div>
      </section>

      {/* Search & Filter Bar */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm mb-8 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、摘要、模型、标签或日期..."
              className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
            />
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start">
            {[
              { key: 'all', label: '全部' },
              { key: 'antigravity', label: 'Antigravity' },
              { key: 'codex', label: 'Codex' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSourceFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  sourceFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <Tag className="w-3.5 h-3.5 text-slate-400 mr-1" />
            <button
              type="button"
              onClick={() => setSelectedTag('')}
              className={`px-2.5 py-1 text-xs rounded-full transition-colors ${
                selectedTag === ''
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              全部标签
            </button>
            {allTags.map(([tag, count]) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? '' : tag)}
                className={`px-2.5 py-1 text-xs rounded-full transition-colors ${
                  selectedTag === tag
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                #{tag} <span className="opacity-70">{count}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Timeline Content */}
      {loading ? (
        <div className="text-center py-20 text-slate-400 text-sm">正在加载对话列表...</div>
      ) : groupedByDate.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <p className="text-slate-700 font-medium text-base">
            {data.sessions.length === 0 ? '还没有发布任何公开对话' : '没有匹配的对话记录'}
          </p>
          <p className="text-slate-500 text-sm mt-1.5">
            {data.sessions.length === 0
              ? '运行本地管理台即可扫描 Antigravity 和 Codex 对话并选择性发布到 GitHub Pages。'
              : '试试清空搜索关键词或切换筛选条件。'}
          </p>
          {studioAvailable && data.sessions.length === 0 && (
            <Link
              to="/admin"
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <SlidersHorizontal className="w-4 h-4" />
              前往本地管理台筛选发布
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByDate.map(([date, sessions]) => (
            <section key={date}>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-semibold">
                  <Calendar className="w-3.5 h-3.5" />
                  {date}
                </span>
                <span className="text-xs text-slate-400">{sessions.length} 条对话</span>
                <div className="flex-1 h-px bg-slate-200/80" />
              </div>

              <div className="grid grid-cols-1 gap-3.5">
                {sessions.map((s) => (
                  <Link
                    key={s.id}
                    to={`/session/${encodeURIComponent(s.id)}`}
                    className="group block bg-white border border-slate-200/80 hover:border-indigo-300 rounded-2xl p-5 shadow-sm hover:shadow-md transition-all"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <SourceBadge source={s.source} />
                        {s.model && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-mono">
                            {s.model}
                          </span>
                        )}
                        {s.redactionCount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3" />
                            已脱敏 {s.redactionCount} 处
                          </span>
                        )}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
                        阅读全文
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug">
                      {s.title}
                    </h2>

                    {s.summary && (
                      <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">
                        {s.summary}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 mt-3.5 pt-3 border-t border-slate-100">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(s.tags || []).map((tag) => (
                          <span
                            key={tag}
                            className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-3.5 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1" title="用户提问 / AI 回复">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {s.stats?.userMessages || 0} 问 / {s.stats?.assistantMessages || 0} 答
                        </span>
                        {(s.stats?.thinkingBlocks || 0) > 0 && (
                          <span className="inline-flex items-center gap-1" title="思考过程">
                            <Brain className="w-3.5 h-3.5" />
                            {s.stats.thinkingBlocks}
                          </span>
                        )}
                        {(s.stats?.toolCalls || 0) > 0 && (
                          <span className="inline-flex items-center gap-1" title="工具调用">
                            <Wrench className="w-3.5 h-3.5" />
                            {s.stats.toolCalls}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}

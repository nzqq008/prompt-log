import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MessageSquare,
  Wrench,
  Brain,
  ShieldCheck,
  Tag,
  ArrowRight,
  SlidersHorizontal,
  UploadCloud,
} from 'lucide-react';
import SourceBadge from '../components/SourceBadge';

function toLocalDateStr(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatDateTime(iso) {
  if (!iso) return '未知';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '未知';
  const date = toLocalDateStr(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${date} ${hh}:${mm}`;
}

function getPublishedDate(session) {
  return session.publishedDate || toLocalDateStr(session.publishedAt) || session.date || '未知日期';
}

export default function HomePage({ studioAvailable }) {
  const [data, setData] = useState({ updatedAt: null, sessions: [] });
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState('all'); // all | today | 7d | 30d
  const [selectedDate, setSelectedDate] = useState('');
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

  const allPublishDates = useMemo(() => {
    const set = new Set();
    for (const s of data.sessions) {
      const d = getPublishedDate(s);
      if (d && d !== '未知日期') set.add(d);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data.sessions]);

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
    const now = new Date();
    const todayStr = toLocalDateStr(now.toISOString());

    return data.sessions.filter((s) => {
      if (sourceFilter !== 'all' && s.source !== sourceFilter) return false;
      if (selectedTag && !(s.tags || []).includes(selectedTag)) return false;

      const pubDate = getPublishedDate(s);
      if (selectedDate) {
        return pubDate === selectedDate;
      }

      if (timeRange === 'today') {
        return pubDate === todayStr;
      }
      if (timeRange === '7d' || timeRange === '30d') {
        const days = timeRange === '7d' ? 7 : 30;
        const pubTime = new Date(s.publishedAt || s.createdAt || 0).getTime();
        if (!pubTime) return false;
        return now.getTime() - pubTime <= days * 24 * 60 * 60 * 1000;
      }
      return true;
    });
  }, [data.sessions, timeRange, selectedDate, sourceFilter, selectedTag]);

  const groupedByPublishDate = useMemo(() => {
    const map = new Map();
    for (const s of filtered) {
      const d = getPublishedDate(s);
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(s);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const stats = useMemo(() => {
    const total = data.sessions.length;
    const ag = data.sessions.filter((s) => s.source === 'antigravity').length;
    const codex = data.sessions.filter((s) => s.source === 'codex').length;
    const days = allPublishDates.length;
    return { total, ag, codex, days };
  }, [data.sessions, allPublishDates]);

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
              按推送时间归档的 Antigravity &amp; Codex 实战对话记录
            </p>
          </div>
          {data.updatedAt && (
            <span className="text-xs text-slate-400">
              站点最近推送：{formatDateTime(data.updatedAt)}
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
            <div className="text-xs text-slate-500">推送天数</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.days}</div>
          </div>
        </div>
      </section>

      {/* Time & Source Filter Bar (by publish time) */}
      <section className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm mb-8 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 mr-1">
              <Calendar className="w-3.5 h-3.5" />
              按推送时间：
            </span>
            <div className="inline-flex p-1 bg-slate-100 rounded-xl">
              {[
                { key: 'all', label: '全部' },
                { key: 'today', label: '今天' },
                { key: '7d', label: '近 7 天' },
                { key: '30d', label: '近 30 天' },
              ].map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setTimeRange(item.key);
                    setSelectedDate('');
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                    !selectedDate && timeRange === item.key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {allPublishDates.length > 0 && (
              <select
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="text-xs px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-indigo-400"
              >
                <option value="">指定推送日期…</option>
                {allPublishDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="inline-flex p-1 bg-slate-100 rounded-xl self-start">
            {[
              { key: 'all', label: '全部来源' },
              { key: 'antigravity', label: 'Antigravity' },
              { key: 'codex', label: 'Codex' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSourceFilter(tab.key)}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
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
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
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
      ) : groupedByPublishDate.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <p className="text-slate-700 font-medium text-base">
            {data.sessions.length === 0 ? '还没有发布任何公开对话' : '该时间段内暂无推送的对话记录'}
          </p>
          <p className="text-slate-500 text-sm mt-1.5">
            {data.sessions.length === 0
              ? '运行本地管理台即可扫描 Antigravity 和 Codex 对话并选择性发布到 GitHub Pages。'
              : '可以切换上方推送时间范围或来源筛选。'}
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
          {groupedByPublishDate.map(([pubDate, sessions]) => (
            <section key={pubDate}>
              <div className="flex items-center gap-2.5 mb-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-semibold">
                  <UploadCloud className="w-3.5 h-3.5" />
                  推送日期：{pubDate}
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
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1" title="该对话最后一次交流的时间">
                          <Clock className="w-3.5 h-3.5 text-indigo-500" />
                          对话最近更新：{formatDateTime(s.updatedAt || s.createdAt)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <UploadCloud className="w-3.5 h-3.5" />
                          推送：{formatDateTime(s.publishedAt)}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {s.stats?.userMessages || 0} 问 / {s.stats?.assistantMessages || 0} 答
                        </span>
                        {(s.stats?.thinkingBlocks || 0) > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Brain className="w-3.5 h-3.5" />
                            {s.stats.thinkingBlocks}
                          </span>
                        )}
                        {(s.stats?.toolCalls || 0) > 0 && (
                          <span className="inline-flex items-center gap-1">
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

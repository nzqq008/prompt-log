import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  Settings,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Send,
  Trash2,
  ExternalLink,
  Search,
  Calendar,
  Layers,
} from 'lucide-react';
import SourceBadge from '../components/SourceBadge';
import MessageView from '../components/MessageView';
import AdminSettingsModal from '../components/AdminSettingsModal';
import GitPushBar from '../components/GitPushBar';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function formatShortDateTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${m}-${day} ${hh}:${mm}`;
}

function groupMessagesIntoTurns(messages) {
  const turns = [];
  let current = null;
  for (const msg of messages || []) {
    if (msg.role === 'user') {
      current = { index: turns.length, messages: [msg] };
      turns.push(current);
    } else {
      if (!current) {
        current = { index: turns.length, messages: [] };
        turns.push(current);
      }
      current.messages.push(msg);
    }
  }
  return turns;
}

export default function AdminPage({ studioAvailable }) {
  const [config, setConfig] = useState(null);
  const [sourcesInfo, setSourcesInfo] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [gitStatus, setGitStatus] = useState(null);
  const [loadingList, setLoadingList] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Filters
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState('all'); // all | today | unpublished | published
  const [sourceFilter, setSourceFilter] = useState('all');
  const [checkedIds, setCheckedIds] = useState(new Set());

  // Selected session preview + editor
  const [activeItem, setActiveItem] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editDate, setEditDate] = useState('');
  const [selectedTurns, setSelectedTurns] = useState(new Set());
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const loadGitStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/git/status');
      if (res.ok) setGitStatus(await res.json());
    } catch {
      // ignore
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoadingList(true);
    try {
      const [cfgRes, listRes] = await Promise.all([
        fetch('/api/config'),
        fetch('/api/local/sessions'),
      ]);
      if (cfgRes.ok) setConfig(await cfgRes.json());
      if (listRes.ok) {
        const json = await listRes.json();
        setSourcesInfo(json.sources);
        setSessions(json.sessions || []);
      }
      await loadGitStatus();
    } catch (err) {
      showToast('error', `扫描失败：${err.message}`);
    } finally {
      setLoadingList(false);
    }
  }, [loadGitStatus]);

  useEffect(() => {
    if (studioAvailable) loadAll();
  }, [studioAvailable, loadAll]);

  const openPreview = async (item) => {
    setActiveItem(item);
    setLoadingPreview(true);
    setPreviewData(null);
    try {
      const res = await fetch('/api/local/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: item.source,
          sourceId: item.sourceId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '预览加载失败');
      setPreviewData(json);
      setEditTitle(item.publishedTitle || json.session.title || '');
      setEditSummary(item.publishedSummary || json.session.summary || '');
      setEditTags((item.publishedTags || json.session.tags || []).join(', '));
      setEditDate(json.session.date || todayStr());

      const turns = groupMessagesIntoTurns(json.session.messages);
      if (Array.isArray(item.publishedSelectedTurns) && item.publishedSelectedTurns.length > 0) {
        const nextSet = new Set(item.publishedSelectedTurns);
        const prevTotal = item.publishedTotalTurns ?? turns.length;
        for (let i = prevTotal; i < turns.length; i += 1) {
          nextSet.add(i);
        }
        setSelectedTurns(nextSet);
      } else {
        setSelectedTurns(new Set(turns.map((t) => t.index)));
      }
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setLoadingPreview(true);
    try {
      const content = await file.text();
      const res = await fetch('/api/local/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: file.name, content, sourceHint: 'auto' }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '解析上传文件失败');
      setActiveItem({
        id: json.session.id,
        source: json.session.source,
        sourceId: json.session.sourceId,
        isUploaded: true,
        published: false,
      });
      setPreviewData(json);
      setEditTitle(json.session.title || file.name);
      setEditSummary('');
      setEditTags((json.session.tags || []).join(', '));
      setEditDate(json.session.date || todayStr());
      const turns = groupMessagesIntoTurns(json.session.messages);
      setSelectedTurns(new Set(turns.map((t) => t.index)));
      showToast('success', `已解析 ${file.name}，确认后点击「发布到站点」即可`);
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setLoadingPreview(false);
    }
  };

  const previewTurns = useMemo(
    () => groupMessagesIntoTurns(previewData?.session?.messages || []),
    [previewData]
  );

  const toggleTurn = (turnIdx) => {
    setSelectedTurns((prev) => {
      const next = new Set(prev);
      if (next.has(turnIdx)) next.delete(turnIdx);
      else next.add(turnIdx);
      return next;
    });
  };

  const handlePublishSingle = async () => {
    if (!activeItem || !previewData) return;
    if (previewTurns.length > 0 && selectedTurns.size === 0) {
      showToast('error', '请至少勾选 1 轮对话再发布');
      return;
    }
    setPublishing(true);
    try {
      const tags = editTags
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean);

      const selectedTurnIndices = Array.from(selectedTurns).sort((a, b) => a - b);

      const body = activeItem.isUploaded
        ? {
            uploadedSession: previewData.session,
            selectedTurnIndices,
            overrides: { title: editTitle, summary: editSummary, tags, date: editDate },
          }
        : {
            source: activeItem.source,
            sourceId: activeItem.sourceId,
            selectedTurnIndices,
            overrides: { title: editTitle, summary: editSummary, tags, date: editDate },
          };

      const res = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || '发布失败');

      showToast(
        'success',
        `已保存选中的 ${selectedTurnIndices.length}/${previewTurns.length} 轮对话！点击上方「一键推送到 GitHub」即可上线。`
      );
      setActiveItem((prev) =>
        prev
          ? {
              ...prev,
              published: true,
              hasUpdates: false,
              publishedSelectedTurns: selectedTurnIndices,
              publishedTotalTurns: previewTurns.length,
              id: json.published.id,
            }
          : prev
      );
      await loadAll();
    } catch (err) {
      showToast('error', err.message);
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async (id) => {
    try {
      const res = await fetch(`/api/published/${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('取消发布失败');
      showToast('success', '已从公开站点移除该对话');
      if (activeItem?.id === id) {
        setActiveItem((prev) => (prev ? { ...prev, published: false } : prev));
      }
      await loadAll();
    } catch (err) {
      showToast('error', err.message);
    }
  };

  const handleBatchPublish = async () => {
    const targets = sessions.filter((s) => checkedIds.has(s.id));
    if (targets.length === 0) return;
    setPublishing(true);
    let okCount = 0;
    try {
      for (const item of targets) {
        const res = await fetch('/api/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: item.source, sourceId: item.sourceId }),
        });
        if (res.ok) okCount += 1;
      }
      setCheckedIds(new Set());
      showToast('success', `批量发布完成（${okCount}/${targets.length} 条），可点击上方一键推送到 GitHub。`);
      await loadAll();
    } finally {
      setPublishing(false);
    }
  };

  const updatedSessions = useMemo(
    () => sessions.filter((s) => s.published && s.hasUpdates),
    [sessions]
  );

  const handleSyncAllUpdates = async () => {
    if (updatedSessions.length === 0) return;
    setPublishing(true);
    let okCount = 0;
    try {
      for (const item of updatedSessions) {
        const res = await fetch('/api/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: item.source, sourceId: item.sourceId }),
        });
        if (res.ok) okCount += 1;
      }
      showToast(
        'success',
        `已同步 ${okCount}/${updatedSessions.length} 条有新追加的对话，点击上方「一键推送到 GitHub」即可更新公开网页。`
      );
      await loadAll();
    } finally {
      setPublishing(false);
    }
  };

  const filteredSessions = useMemo(() => {
    const today = todayStr();
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (sourceFilter !== 'all' && s.source !== sourceFilter) return false;
      if (tab === 'today' && s.date !== today) return false;
      if (tab === 'updates' && !(s.published && s.hasUpdates)) return false;
      if (tab === 'unpublished' && s.published) return false;
      if (tab === 'published' && !s.published) return false;
      if (!q) return true;
      return `${s.title} ${s.model || ''} ${s.date || ''} ${s.sourceId}`.toLowerCase().includes(q);
    });
  }, [sessions, query, tab, sourceFilter]);

  const toggleCheck = (id, e) => {
    e.stopPropagation();
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  if (!studioAvailable) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="text-xl font-bold text-slate-900">本地管理台仅在本地运行模式下可用</h1>
        <p className="text-sm text-slate-500 mt-2">
          请在项目目录运行 <code className="px-1.5 py-0.5 bg-slate-100 rounded">npm run studio</code> 后访问本地地址。
        </p>
        <Link
          to="/"
          className="mt-5 inline-block px-4 py-2 text-sm font-medium bg-indigo-600 text-white rounded-xl"
        >
          返回公开分享页
        </Link>
      </main>
    );
  }

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">本地管理台 · 每日筛选与发布</h1>
          {sourcesInfo && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span>
                Antigravity:{' '}
                <strong className="text-indigo-700">{sourcesInfo.antigravity.count}</strong> 条
                {!sourcesInfo.antigravity.exists && ' (目录不存在)'}
              </span>
              <span>
                Codex:{' '}
                <strong className="text-emerald-700">{sourcesInfo.codex.count}</strong> 条
                {!sourcesInfo.codex.exists && ' (目录不存在)'}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".jsonl,.json,.txt"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="w-3.5 h-3.5" />
            导入 JSONL
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings className="w-3.5 h-3.5" />
            路径与脱敏设置
          </button>
          <button
            type="button"
            onClick={loadAll}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-medium hover:bg-indigo-100"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? 'animate-spin' : ''}`} />
            刷新扫描
          </button>
        </div>
      </div>

      {toast && (
        <div
          className={`mb-4 px-4 py-2.5 rounded-xl text-xs font-medium border ${
            toast.type === 'error'
              ? 'bg-rose-50 text-rose-800 border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      <GitPushBar gitStatus={gitStatus} onRefreshGit={loadGitStatus} />

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Scanned Local Sessions */}
        <section className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden flex flex-col max-h-[75vh]">
          <div className="p-3.5 border-b border-slate-100 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选本地对话标题或日期..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex bg-slate-100 p-0.5 rounded-lg text-[11px]">
                {[
                  { k: 'all', l: '全部' },
                  { k: 'today', l: '今天' },
                  {
                    k: 'updates',
                    l: updatedSessions.length > 0 ? `有新追加 (${updatedSessions.length})` : '有新追加',
                  },
                  { k: 'unpublished', l: '未发布' },
                  { k: 'published', l: '已发布' },
                ].map((t) => (
                  <button
                    key={t.k}
                    type="button"
                    onClick={() => setTab(t.k)}
                    className={`px-2 py-1 rounded-md font-medium ${
                      tab === t.k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t.l}
                  </button>
                ))}
              </div>

              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white text-slate-700"
              >
                <option value="all">全部来源</option>
                <option value="antigravity">Antigravity</option>
                <option value="codex">Codex</option>
              </select>
            </div>

            {updatedSessions.length > 0 && (
              <div className="flex items-center justify-between gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                <span className="text-xs text-amber-900 font-medium">
                  发现 {updatedSessions.length} 条已发布对话有新追加内容
                </span>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handleSyncAllUpdates}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-medium hover:bg-amber-700 disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className="w-3 h-3" />
                  一键全部同步
                </button>
              </div>
            )}

            {checkedIds.size > 0 && (
              <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
                <span className="text-xs text-indigo-800 font-medium">
                  已勾选 {checkedIds.size} 条对话
                </span>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={handleBatchPublish}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Layers className="w-3.5 h-3.5" />
                  批量发布
                </button>
              </div>
            )}
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {loadingList ? (
              <div className="p-8 text-center text-xs text-slate-400">正在扫描本地日志...</div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                暂无符合条件的本地对话记录
              </div>
            ) : (
              filteredSessions.map((item) => {
                const isSelected = activeItem?.id === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => openPreview(item)}
                    className={`p-3.5 cursor-pointer transition-colors ${
                      isSelected ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={checkedIds.has(item.id)}
                        onChange={(e) => toggleCheck(item.id, e)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-1 rounded border-slate-300 text-indigo-600"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5">
                            <SourceBadge source={item.source} size="xs" />
                            <span className="text-[11px] text-slate-400 inline-flex items-center gap-0.5">
                              <Calendar className="w-3 h-3" />
                              {item.date}
                            </span>
                          </div>
                          <div className="flex items-center gap-1">
                            {item.published && item.hasUpdates && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded-full">
                                有新追加
                                {item.newUserMessages > 0 ? ` +${item.newUserMessages}问` : ''}
                              </span>
                            )}
                            {item.published && !item.hasUpdates && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                                <CheckCircle2 className="w-3 h-3" />
                                已发布
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 line-clamp-2 leading-snug">
                          {item.publishedTitle || item.title}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-2.5">
                          <span>更新于 {formatShortDateTime(item.updatedAt)}</span>
                          <span>{item.stats?.userMessages || 0} 问 / {item.stats?.assistantMessages || 0} 答</span>
                          {item.model && <span className="font-mono truncate">{item.model}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Preview & Publish Editor */}
        <section className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
          {!activeItem ? (
            <div className="p-16 text-center text-slate-400 text-sm">
              点击左侧任意一条对话，即可预览脱敏后的完整内容并编辑发布
            </div>
          ) : loadingPreview ? (
            <div className="p-16 text-center text-slate-400 text-sm">正在解析并自动脱敏...</div>
          ) : previewData ? (
            <div className="flex flex-col max-h-[75vh]">
              {/* Metadata Form */}
              <div className="p-4 border-b border-slate-100 bg-slate-50/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SourceBadge source={previewData.session.source} />
                    <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      已自动脱敏 {previewData.redactionStats?.totalRedactions || 0} 处
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeItem.published && (
                      <>
                        <Link
                          to={`/session/${encodeURIComponent(activeItem.id)}`}
                          target="_blank"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          查看公开页
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleUnpublish(activeItem.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          取消发布
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={publishing}
                      onClick={handlePublishSingle}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50 shadow-sm"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {publishing
                        ? '保存中...'
                        : activeItem.hasUpdates
                        ? '同步追加新内容'
                        : activeItem.published
                        ? '更新已发布内容'
                        : '发布到站点'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-slate-500 mb-0.5">分享标题</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">展示日期</label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      简短备注 / 摘要（可选）
                    </label>
                    <input
                      type="text"
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      placeholder="比如：用 Antigravity 解决某个 Bug 的完整思路"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">
                      标签（逗号分隔）
                    </label>
                    <input
                      type="text"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder="Antigravity, React, Debug"
                      className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
              </div>

              {/* Turn Selection Toolbar */}
              {previewTurns.length > 0 && (
                <div className="px-4 py-2 border-b border-slate-200/80 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600">
                    选择要上传的对话轮次：
                    <strong className="text-indigo-700 ml-1">
                      已选 {selectedTurns.size} / {previewTurns.length} 轮
                    </strong>
                    <span className="text-slate-400 ml-2">（未勾选的轮次不会上传到 GitHub）</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTurns(new Set(previewTurns.map((t) => t.index)))}
                      className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                    >
                      全选
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedTurns(new Set())}
                      className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium"
                    >
                      全不选
                    </button>
                  </div>
                </div>
              )}

              {/* Live Redacted Preview by Turn */}
              <div className="p-4 overflow-y-auto space-y-4 flex-1 bg-slate-50/40">
                {previewTurns.map((turn) => {
                  const checked = selectedTurns.has(turn.index);
                  const isNewTurn =
                    activeItem.published &&
                    typeof activeItem.publishedTotalTurns === 'number' &&
                    turn.index >= activeItem.publishedTotalTurns;

                  return (
                    <div
                      key={turn.index}
                      className={`rounded-2xl border p-3 transition-all ${
                        checked
                          ? 'bg-white/70 border-slate-200/90'
                          : 'bg-slate-100/70 border-dashed border-slate-300 opacity-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-slate-100">
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleTurn(turn.index)}
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          <span className="text-xs font-semibold text-slate-700">
                            第 {turn.index + 1} 轮
                          </span>
                          {isNewTurn && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium">
                              新增
                            </span>
                          )}
                        </label>
                        <span className="text-[11px] text-slate-400">
                          {checked ? '将发布此轮' : '已跳过（不上传）'}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {turn.messages.map((msg) => (
                          <MessageView key={msg.id} message={msg} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <AdminSettingsModal
        open={settingsOpen}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => loadAll()}
      />
    </main>
  );
}

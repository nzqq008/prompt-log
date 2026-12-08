import React, { useState } from 'react';
import { GitBranch, UploadCloud, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';

export default function GitPushBar({ gitStatus, onRefreshGit }) {
  const [commitMsg, setCommitMsg] = useState('');
  const [pushing, setPushing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handlePush = async () => {
    setPushing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/git/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: commitMsg }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: json.error || '推送失败' });
      } else if (!json.pushed) {
        setFeedback({ type: 'info', text: json.message || '没有需要推送的新变更' });
      } else {
        setFeedback({
          type: 'success',
          text: `已推送到 GitHub（${json.commitMessage}），GitHub Actions 将自动更新网页。`,
        });
        setCommitMsg('');
      }
      onRefreshGit();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setPushing(false);
    }
  };

  const dataChanges = (gitStatus?.changedFiles || []).filter((f) =>
    f.includes('public/data')
  ).length;

  return (
    <div className="bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm mb-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
            <GitBranch className="w-4 h-4 text-indigo-600" />
            GitHub 同步
          </span>
          {!gitStatus?.isGitRepo ? (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              尚未初始化 Git 仓库
            </span>
          ) : !gitStatus?.remoteUrl ? (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
              分支 {gitStatus.branch} · 未关联 origin 远程仓库
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono">
              {gitStatus.branch} · 待推送数据变更 {dataChanges} 项
            </span>
          )}
          <button
            type="button"
            onClick={onRefreshGit}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
            title="刷新 Git 状态"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={commitMsg}
            onChange={(e) => setCommitMsg(e.target.value)}
            placeholder="可选 Commit 说明（默认 publish: update AI chat logs）"
            className="flex-1 lg:w-72 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            disabled={pushing || !gitStatus?.isGitRepo || !gitStatus?.remoteUrl}
            onClick={handlePush}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 disabled:opacity-40 transition-colors shrink-0"
          >
            <UploadCloud className="w-3.5 h-3.5" />
            {pushing ? '推送中...' : '一键推送到 GitHub'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-3 px-3 py-2 rounded-xl text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : feedback.type === 'error'
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : 'bg-slate-50 text-slate-700 border border-slate-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}

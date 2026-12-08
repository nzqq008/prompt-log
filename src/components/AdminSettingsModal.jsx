import React, { useState, useEffect } from 'react';
import { X, Save, FolderOpen, Shield } from 'lucide-react';

export default function AdminSettingsModal({ open, config, onClose, onSaved }) {
  const [antigravityDir, setAntigravityDir] = useState('');
  const [codexDir, setCodexDir] = useState('');
  const [redactSecrets, setRedactSecrets] = useState(true);
  const [redactPaths, setRedactPaths] = useState(true);
  const [redactEmails, setRedactEmails] = useState(false);
  const [customTermsText, setCustomTermsText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setAntigravityDir(config.antigravityDir || '');
    setCodexDir(config.codexDir || '');
    setRedactSecrets(config.redaction?.redactSecrets ?? true);
    setRedactPaths(config.redaction?.redactPaths ?? true);
    setRedactEmails(config.redaction?.redactEmails ?? false);
    setCustomTermsText((config.redaction?.customTerms || []).join('\n'));
  }, [config, open]);

  if (!open) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const customTerms = customTermsText
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          antigravityDir: antigravityDir.trim(),
          codexDir: codexDir.trim(),
          redaction: {
            redactSecrets,
            redactPaths,
            redactEmails,
            customTerms,
          },
        }),
      });
      const updated = await res.json();
      onSaved(updated);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">本地扫描路径与脱敏规则</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <FolderOpen className="w-3.5 h-3.5 text-indigo-600" />
              日志目录
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Antigravity Brain 目录
              </label>
              <input
                type="text"
                value={antigravityDir}
                onChange={(e) => setAntigravityDir(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Codex Sessions 目录
              </label>
              <input
                type="text"
                value={codexDir}
                onChange={(e) => setCodexDir(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Shield className="w-3.5 h-3.5 text-emerald-600" />
              自动脱敏默认设置
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={redactSecrets}
                onChange={(e) => setRedactSecrets(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              自动隐藏 API Key、Token、JWT、私钥等密钥信息
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={redactPaths}
                onChange={(e) => setRedactPaths(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              自动将本机用户路径（如 C:\Users\xxx）替换为 &lt;HOME&gt;
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={redactEmails}
                onChange={(e) => setRedactEmails(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              自动隐藏邮箱地址
            </label>

            <div>
              <label className="block text-xs text-slate-500 mb-1">
                自定义敏感词（每行一个，如公司名、内部域名、项目代号）
              </label>
              <textarea
                rows={3}
                value={customTermsText}
                onChange={(e) => setCustomTermsText(e.target.value)}
                placeholder={'my-internal-domain.com\nsecret-project-name'}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? '保存中...' : '保存并重新扫描'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

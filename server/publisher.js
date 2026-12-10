import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { toLocalDateString } from './parsers/common.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'public', 'data');
export const SESSIONS_DIR = path.join(DATA_DIR, 'sessions');
export const INDEX_FILE = path.join(DATA_DIR, 'index.json');

function ensureDataDirs() {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

export function readPublishedIndex() {
  ensureDataDirs();
  if (!fs.existsSync(INDEX_FILE)) {
    return { updatedAt: null, sessions: [] };
  }
  try {
    const raw = fs.readFileSync(INDEX_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      updatedAt: parsed.updatedAt || null,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return { updatedAt: null, sessions: [] };
  }
}

export function writePublishedIndex(indexData) {
  ensureDataDirs();
  const payload = {
    updatedAt: new Date().toISOString(),
    sessions: indexData.sessions,
  };
  fs.writeFileSync(INDEX_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  return payload;
}

export function publishSession(session, redactionStats = null) {
  ensureDataDirs();
  const safeId = String(session.id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const publishedAt = new Date().toISOString();
  const publishedDate = toLocalDateString(publishedAt);

  const fullPayload = {
    ...session,
    id: safeId,
    publishedAt,
    publishedDate,
    redactionStats: redactionStats || session.redactionStats || null,
  };

  const sessionPath = path.join(SESSIONS_DIR, `${safeId}.json`);
  fs.writeFileSync(sessionPath, JSON.stringify(fullPayload, null, 2) + '\n', 'utf8');

  const indexData = readPublishedIndex();
  const summaryItem = {
    id: safeId,
    source: fullPayload.source,
    sourceId: fullPayload.sourceId,
    title: fullPayload.title,
    summary: fullPayload.summary || '',
    tags: Array.isArray(fullPayload.tags) ? fullPayload.tags : [],
    model: fullPayload.model || '',
    date: fullPayload.date,
    createdAt: fullPayload.createdAt,
    updatedAt: fullPayload.updatedAt,
    publishedAt,
    publishedDate,
    stats: fullPayload.stats,
    sourceStats: fullPayload.sourceStats || fullPayload.stats,
    selectedTurnIndices: fullPayload.selectedTurnIndices || null,
    totalSourceTurns: fullPayload.totalSourceTurns || null,
    redactionCount: redactionStats?.totalRedactions || 0,
  };

  const existingIdx = indexData.sessions.findIndex((s) => s.id === safeId);
  if (existingIdx >= 0) {
    indexData.sessions[existingIdx] = summaryItem;
  } else {
    indexData.sessions.push(summaryItem);
  }

  indexData.sessions.sort((a, b) => {
    return new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt);
  });

  writePublishedIndex(indexData);
  return summaryItem;
}

export function unpublishSession(id) {
  ensureDataDirs();
  const safeId = String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
  const sessionPath = path.join(SESSIONS_DIR, `${safeId}.json`);
  if (fs.existsSync(sessionPath)) {
    fs.unlinkSync(sessionPath);
  }
  const indexData = readPublishedIndex();
  indexData.sessions = indexData.sessions.filter((s) => s.id !== safeId);
  writePublishedIndex(indexData);
  return { removed: safeId };
}

async function runGit(args) {
  const { stdout, stderr } = await execFileAsync('git', args, {
    cwd: ROOT_DIR,
    windowsHide: true,
  });
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

export async function getGitStatus() {
  try {
    await runGit(['rev-parse', '--is-inside-work-tree']);
  } catch {
    return {
      isGitRepo: false,
      branch: null,
      remoteUrl: null,
      hasChanges: false,
      changedFiles: [],
    };
  }

  let branch = '';
  let remoteUrl = '';
  let changedFiles = [];

  try {
    const b = await runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
    branch = b.stdout;
  } catch {
    branch = 'main';
  }

  try {
    const r = await runGit(['remote', 'get-url', 'origin']);
    remoteUrl = r.stdout;
  } catch {
    remoteUrl = '';
  }

  try {
    const s = await runGit(['status', '--porcelain']);
    changedFiles = s.stdout
      ? s.stdout.split(/\r?\n/).filter(Boolean)
      : [];
  } catch {
    changedFiles = [];
  }

  return {
    isGitRepo: true,
    branch,
    remoteUrl,
    hasChanges: changedFiles.length > 0,
    changedFiles,
  };
}

export async function pushPublishedData(customMessage) {
  const status = await getGitStatus();
  if (!status.isGitRepo) {
    throw new Error('当前目录尚未初始化 Git 仓库，请先运行 git init 并关联 GitHub 远程仓库。');
  }
  if (!status.remoteUrl) {
    throw new Error('尚未配置 GitHub 远程仓库 (origin)，请先运行 git remote add origin <你的仓库URL>。');
  }

  await runGit(['add', 'public/data']);
  const staged = await runGit(['diff', '--cached', '--name-only']);
  if (!staged.stdout) {
    return {
      pushed: false,
      message: 'public/data 没有新的变更需要提交。',
    };
  }

  const today = new Date().toISOString().slice(0, 10);
  const msg = (customMessage && customMessage.trim()) || `publish: update AI chat logs (${today})`;

  await runGit(['commit', '-m', msg]);
  const pushResult = await runGit(['push', '-u', 'origin', status.branch || 'main']);

  return {
    pushed: true,
    commitMessage: msg,
    output: pushResult.stdout || pushResult.stderr || '已成功推送到 GitHub！',
  };
}

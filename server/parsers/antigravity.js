import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  toLocalDateString,
  generateTitleFromMessages,
  computeSessionStats,
  tryParseJson,
} from './common.js';

export function getDefaultAntigravityDir() {
  return (
    process.env.ANTIGRAVITY_BRAIN_DIR ||
    path.join(os.homedir(), '.gemini', 'antigravity', 'brain')
  );
}

function cleanUserInput(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const reqMatch = raw.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  if (reqMatch) {
    return reqMatch[1].trim();
  }
  return raw
    .replace(/<ADDITIONAL_METADATA>[\s\S]*?<\/ADDITIONAL_METADATA>/gi, '')
    .replace(/<USER_SETTINGS_CHANGE>[\s\S]*?<\/USER_SETTINGS_CHANGE>/gi, '')
    .replace(/<SYSTEM_[^>]*>[\s\S]*?<\/SYSTEM_[^>]*>/gi, '')
    .trim();
}

function normalizeToolCalls(toolCalls) {
  if (!Array.isArray(toolCalls) || toolCalls.length === 0) return undefined;
  return toolCalls.map((tc, idx) => {
    let args = tc.args ?? tc.arguments ?? {};
    if (args && typeof args === 'object' && !Array.isArray(args)) {
      const parsedArgs = {};
      for (const [k, v] of Object.entries(args)) {
        parsedArgs[k] = typeof v === 'string' ? tryParseJson(v) : v;
      }
      args = parsedArgs;
    } else if (typeof args === 'string') {
      args = tryParseJson(args);
    }
    return {
      callId: tc.id || tc.call_id || `tc-${idx}`,
      name: tc.name || 'unknown_tool',
      args,
    };
  });
}

export function parseAntigravityJsonl(rawText, sourceId = 'uploaded') {
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const messages = [];
  let model = '';
  let createdAt = '';
  let updatedAt = '';
  let totalTokens = 0;

  for (let i = 0; i < lines.length; i += 1) {
    let entry;
    try {
      entry = JSON.parse(lines[i]);
    } catch {
      continue;
    }

    const ts = entry.created_at || entry.timestamp || '';
    if (ts) {
      if (!createdAt) createdAt = ts;
      updatedAt = ts;
    }
    if (entry.model && !model) model = entry.model;
    if (typeof entry.input_tokens === 'number') totalTokens += entry.input_tokens;
    if (typeof entry.output_tokens === 'number') totalTokens += entry.output_tokens;

    const type = String(entry.type || '').toUpperCase();
    const source = String(entry.source || '').toUpperCase();

    if (type === 'USER_INPUT' || source === 'USER_EXPLICIT') {
      const content = cleanUserInput(entry.content || '');
      if (!content) continue;
      messages.push({
        id: `m-${messages.length}`,
        role: 'user',
        timestamp: ts,
        content,
      });
    } else if (type === 'PLANNER_RESPONSE') {
      const thinking = typeof entry.thinking === 'string' ? entry.thinking.trim() : '';
      const content = typeof entry.content === 'string' ? entry.content.trim() : '';
      const toolCalls = normalizeToolCalls(entry.tool_calls);
      if (!thinking && !content && !toolCalls) continue;
      messages.push({
        id: `m-${messages.length}`,
        role: 'assistant',
        timestamp: ts,
        model: entry.model || model || undefined,
        content,
        thinking: thinking || undefined,
        toolCalls,
      });
    } else if (entry.content && typeof entry.content === 'string') {
      const trimmed = entry.content.trim();
      if (!trimmed) continue;
      messages.push({
        id: `m-${messages.length}`,
        role: 'tool',
        timestamp: ts,
        toolName: entry.tool_name || (type && type !== 'GENERIC' ? type.toLowerCase() : 'tool_output'),
        toolOutput: trimmed,
      });
    }
  }

  const fallbackIso = new Date().toISOString();
  const finalCreatedAt = createdAt || fallbackIso;
  const finalUpdatedAt = updatedAt || finalCreatedAt;

  return {
    id: `ag-${sourceId}`,
    source: 'antigravity',
    sourceId,
    title: generateTitleFromMessages(messages, `Antigravity 对话 ${sourceId.slice(0, 8)}`),
    summary: '',
    tags: ['Antigravity'],
    model: model || 'Antigravity',
    createdAt: finalCreatedAt,
    updatedAt: finalUpdatedAt,
    date: toLocalDateString(finalCreatedAt),
    stats: computeSessionStats(messages, totalTokens),
    messages,
  };
}

function findTranscriptFile(convDir) {
  const compact = path.join(convDir, '.system_generated', 'logs', 'transcript.jsonl');
  if (fs.existsSync(compact)) return compact;
  const full = path.join(convDir, '.system_generated', 'logs', 'transcript_full.jsonl');
  if (fs.existsSync(full)) return full;
  return null;
}

export function scanAntigravitySessions(baseDir) {
  const dir = baseDir || getDefaultAntigravityDir();
  if (!dir || !fs.existsSync(dir)) {
    return { dir, exists: false, sessions: [] };
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const sessions = [];

  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const convDir = path.join(dir, ent.name);
    const transcriptFile = findTranscriptFile(convDir);
    if (!transcriptFile) continue;

    try {
      const stat = fs.statSync(transcriptFile);
      if (stat.size === 0) continue;
      const raw = fs.readFileSync(transcriptFile, 'utf8');
      const parsed = parseAntigravityJsonl(raw, ent.name);
      if (parsed.messages.length === 0) continue;

      sessions.push({
        id: parsed.id,
        source: 'antigravity',
        sourceId: ent.name,
        title: parsed.title,
        model: parsed.model,
        createdAt: parsed.createdAt,
        updatedAt: parsed.updatedAt || stat.mtime.toISOString(),
        date: parsed.date,
        stats: parsed.stats,
        filePath: transcriptFile,
        fileSize: stat.size,
      });
    } catch {
      // Skip unreadable directories
    }
  }

  sessions.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return { dir, exists: true, sessions };
}

export function loadAntigravitySession(sourceId, baseDir) {
  const dir = baseDir || getDefaultAntigravityDir();
  const convDir = path.join(dir, sourceId);
  const transcriptFile = findTranscriptFile(convDir);
  if (!transcriptFile) {
    throw new Error(`Transcript not found for Antigravity session: ${sourceId}`);
  }
  const raw = fs.readFileSync(transcriptFile, 'utf8');
  return parseAntigravityJsonl(raw, sourceId);
}

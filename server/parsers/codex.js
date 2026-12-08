import fs from 'fs';
import path from 'path';
import os from 'os';
import {
  toLocalDateString,
  generateTitleFromMessages,
  computeSessionStats,
  tryParseJson,
} from './common.js';

export function getDefaultCodexDir() {
  return (
    process.env.CODEX_SESSIONS_DIR ||
    path.join(os.homedir(), '.codex', 'sessions')
  );
}

function extractTextFromContent(content) {
  if (!content) return '';
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (!part || typeof part !== 'object') return '';
        return part.text || part.output_text || part.input_text || part.summary_text || '';
      })
      .filter(Boolean)
      .join('\n')
      .trim();
  }
  return '';
}

function isSystemInjectedUserText(text) {
  if (!text) return true;
  const trimmed = text.trim();
  if (
    trimmed.startsWith('<environment_context>') ||
    trimmed.startsWith('# AGENTS.md instructions') ||
    trimmed.startsWith('<INSTRUCTIONS>') ||
    trimmed.startsWith('<permissions instructions>')
  ) {
    return true;
  }
  return false;
}

export function parseCodexJsonl(rawText, sourceId = 'uploaded') {
  const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const messages = [];
  let model = '';
  let createdAt = '';
  let updatedAt = '';
  let cwd = '';
  let totalTokens = 0;
  let lastUserText = '';
  let lastAssistantText = '';
  let pendingThinking = '';
  const callNameById = new Map();

  function pushAssistantPart({ timestamp, content, thinking, toolCall }) {
    const last = messages[messages.length - 1];
    if (last && last.role === 'assistant' && !content && (thinking || toolCall)) {
      if (thinking) {
        last.thinking = last.thinking ? `${last.thinking}\n\n${thinking}` : thinking;
      }
      if (toolCall) {
        last.toolCalls = last.toolCalls || [];
        last.toolCalls.push(toolCall);
      }
      return;
    }

    const msg = {
      id: `m-${messages.length}`,
      role: 'assistant',
      timestamp,
      model: model || undefined,
      content: content || '',
    };
    if (thinking) msg.thinking = thinking;
    if (toolCall) msg.toolCalls = [toolCall];
    messages.push(msg);
  }

  for (const line of lines) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = entry.timestamp || entry.created_at || '';
    if (ts) {
      if (!createdAt) createdAt = ts;
      updatedAt = ts;
    }

    const topType = entry.type;
    const payload = entry.payload || entry;

    if (topType === 'session_meta') {
      if (payload.cwd) cwd = payload.cwd;
      if (payload.model) model = payload.model;
      if (payload.timestamp && !createdAt) createdAt = payload.timestamp;
      continue;
    }

    if (topType === 'turn_context') {
      if (payload.model) model = payload.model;
      if (payload.cwd && !cwd) cwd = payload.cwd;
      continue;
    }

    if (topType === 'event_msg') {
      const evType = payload.type;
      if (evType === 'token_count' && payload.info?.total_token_usage?.total_tokens) {
        totalTokens = Math.max(totalTokens, payload.info.total_token_usage.total_tokens);
      } else if (evType === 'agent_reasoning' && payload.text) {
        pendingThinking = pendingThinking
          ? `${pendingThinking}\n\n${payload.text.trim()}`
          : payload.text.trim();
      } else if (evType === 'user_message' && payload.message) {
        const text = String(payload.message).trim();
        if (text && text !== lastUserText && !isSystemInjectedUserText(text)) {
          lastUserText = text;
          messages.push({
            id: `m-${messages.length}`,
            role: 'user',
            timestamp: ts,
            content: text,
          });
        }
      } else if (evType === 'agent_message' && payload.message) {
        const text = String(payload.message).trim();
        if (text && text !== lastAssistantText) {
          lastAssistantText = text;
          pushAssistantPart({
            timestamp: ts,
            content: text,
            thinking: pendingThinking || undefined,
          });
          pendingThinking = '';
        }
      }
      continue;
    }

    // Modern response_item or legacy top-level items
    const item = topType === 'response_item' ? payload : entry;
    const itemType = item.type;

    if (itemType === 'message') {
      const role = item.role;
      const text = extractTextFromContent(item.content);
      if (!text) continue;

      if (role === 'user') {
        if (isSystemInjectedUserText(text) || text === lastUserText) continue;
        lastUserText = text;
        messages.push({
          id: `m-${messages.length}`,
          role: 'user',
          timestamp: ts,
          content: text,
        });
      } else if (role === 'assistant') {
        if (text === lastAssistantText) continue;
        lastAssistantText = text;
        pushAssistantPart({
          timestamp: ts,
          content: text,
          thinking: pendingThinking || undefined,
        });
        pendingThinking = '';
      }
    } else if (itemType === 'reasoning') {
      const summaryText = extractTextFromContent(item.summary);
      const bodyText = extractTextFromContent(item.content);
      const reasoning = summaryText || bodyText;
      if (reasoning) {
        pendingThinking = pendingThinking
          ? `${pendingThinking}\n\n${reasoning}`
          : reasoning;
      }
    } else if (itemType === 'function_call' || itemType === 'custom_tool_call') {
      const name = item.name || 'tool_call';
      const callId = item.call_id || item.id || `tc-${messages.length}`;
      callNameById.set(callId, name);
      const rawArgs = item.arguments ?? item.input ?? {};
      const args = typeof rawArgs === 'string' ? tryParseJson(rawArgs) : rawArgs;
      pushAssistantPart({
        timestamp: ts,
        thinking: pendingThinking || undefined,
        toolCall: { callId, name, args },
      });
      pendingThinking = '';
    } else if (
      itemType === 'function_call_output' ||
      itemType === 'custom_tool_call_output'
    ) {
      const callId = item.call_id || item.id || '';
      const output =
        typeof item.output === 'string'
          ? item.output.trim()
          : JSON.stringify(item.output ?? '', null, 2);
      if (!output) continue;
      messages.push({
        id: `m-${messages.length}`,
        role: 'tool',
        timestamp: ts,
        toolName: callNameById.get(callId) || 'tool_output',
        toolOutput: output,
      });
    }
  }

  if (pendingThinking) {
    pushAssistantPart({
      timestamp: updatedAt || createdAt,
      thinking: pendingThinking,
    });
  }

  const fallbackIso = new Date().toISOString();
  const finalCreatedAt = createdAt || fallbackIso;
  const finalUpdatedAt = updatedAt || finalCreatedAt;

  return {
    id: `codex-${sourceId}`,
    source: 'codex',
    sourceId,
    title: generateTitleFromMessages(messages, `Codex 对话 ${sourceId.slice(0, 8)}`),
    summary: '',
    tags: ['Codex'],
    model: model || 'Codex',
    cwd: cwd || undefined,
    createdAt: finalCreatedAt,
    updatedAt: finalUpdatedAt,
    date: toLocalDateString(finalCreatedAt),
    stats: computeSessionStats(messages, totalTokens),
    messages,
  };
}

function walkJsonlFiles(dir, results = []) {
  if (!fs.existsSync(dir)) return results;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkJsonlFiles(full, results);
    } else if (ent.isFile() && ent.name.endsWith('.jsonl')) {
      results.push(full);
    }
  }
  return results;
}

function filePathToSourceId(filePath) {
  const base = path.basename(filePath, '.jsonl');
  return base.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function scanCodexSessions(baseDir) {
  const dir = baseDir || getDefaultCodexDir();
  if (!dir || !fs.existsSync(dir)) {
    return { dir, exists: false, sessions: [] };
  }

  const files = walkJsonlFiles(dir);
  const sessions = [];

  for (const filePath of files) {
    try {
      const stat = fs.statSync(filePath);
      if (stat.size === 0) continue;
      const sourceId = filePathToSourceId(filePath);
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseCodexJsonl(raw, sourceId);
      if (parsed.messages.length === 0) continue;

      sessions.push({
        id: parsed.id,
        source: 'codex',
        sourceId,
        title: parsed.title,
        model: parsed.model,
        createdAt: parsed.createdAt,
        updatedAt: parsed.updatedAt || stat.mtime.toISOString(),
        date: parsed.date,
        stats: parsed.stats,
        filePath,
        fileSize: stat.size,
      });
    } catch {
      // Skip unreadable files
    }
  }

  sessions.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return { dir, exists: true, sessions };
}

export function loadCodexSession(sourceId, baseDir) {
  const dir = baseDir || getDefaultCodexDir();
  const files = walkJsonlFiles(dir);
  const match = files.find((f) => filePathToSourceId(f) === sourceId);
  if (!match) {
    throw new Error(`Codex session file not found for: ${sourceId}`);
  }
  const raw = fs.readFileSync(match, 'utf8');
  return parseCodexJsonl(raw, sourceId);
}

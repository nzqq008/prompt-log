export function toLocalDateString(isoOrMs) {
  const date = isoOrMs ? new Date(isoOrMs) : new Date();
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return formatDateParts(now);
  }
  return formatDateParts(date);
}

function formatDateParts(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateTitleFromMessages(messages, fallback = '未命名对话') {
  const firstUser = (messages || []).find(
    (m) => m.role === 'user' && m.content && m.content.trim().length > 0
  );
  if (!firstUser) return fallback;
  const cleaned = firstUser.content
    .replace(/```[\s\S]*?```/g, '[代码]')
    .replace(/[#>*`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  return cleaned.length > 64 ? `${cleaned.slice(0, 64)}…` : cleaned;
}

export function computeSessionStats(messages, extraTokens = 0) {
  let userMessages = 0;
  let assistantMessages = 0;
  let toolCalls = 0;
  let thinkingBlocks = 0;

  for (const m of messages || []) {
    if (m.role === 'user') userMessages += 1;
    if (m.role === 'assistant') {
      assistantMessages += 1;
      if (m.thinking && m.thinking.trim()) thinkingBlocks += 1;
      if (Array.isArray(m.toolCalls)) toolCalls += m.toolCalls.length;
    }
  }

  return {
    userMessages,
    assistantMessages,
    toolCalls,
    thinkingBlocks,
    totalTokens: extraTokens || 0,
  };
}

export function tryParseJson(str) {
  if (typeof str !== 'string') return str;
  const trimmed = str.trim();
  if (
    (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
    (trimmed.startsWith('[') && trimmed.endsWith(']')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return str;
    }
  }
  return str;
}

export function groupMessagesIntoTurns(messages) {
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

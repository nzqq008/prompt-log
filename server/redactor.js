import os from 'os';

const SECRET_PATTERNS = [
  {
    category: 'privateKeys',
    regex: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
    replacement: '[REDACTED_PRIVATE_KEY]',
  },
  {
    category: 'apiKeys',
    regex: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
    replacement: '[REDACTED_API_KEY]',
  },
  {
    category: 'apiKeys',
    regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
    replacement: '[REDACTED_GITHUB_TOKEN]',
  },
  {
    category: 'apiKeys',
    regex: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g,
    replacement: '[REDACTED_GITHUB_PAT]',
  },
  {
    category: 'apiKeys',
    regex: /\bAIza[0-9A-Za-z_-]{35}\b/g,
    replacement: '[REDACTED_GOOGLE_API_KEY]',
  },
  {
    category: 'apiKeys',
    regex: /\bAKIA[0-9A-Z]{16}\b/g,
    replacement: '[REDACTED_AWS_KEY]',
  },
  {
    category: 'apiKeys',
    regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
    replacement: '[REDACTED_SLACK_TOKEN]',
  },
  {
    category: 'tokens',
    regex: /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}\b/gi,
    replacement: 'Bearer [REDACTED_TOKEN]',
  },
  {
    category: 'tokens',
    regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
    replacement: '[REDACTED_JWT]',
  },
  {
    category: 'tokens',
    regex: /((?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|password|passwd|client[_-]?secret)\s*[:=]\s*["']?)([^\s"',;}{]{8,})(["']?)/gi,
    replacement: '$1[REDACTED_SECRET]$3',
  },
];

const PATH_PATTERNS = [
  {
    category: 'paths',
    regex: /[A-Za-z]:\\Users\\[^\\/"'\s<>|]+/g,
    replacement: '<HOME>',
  },
  {
    category: 'paths',
    regex: /[A-Za-z]:\/Users\/[^\\/"'\s<>|]+/g,
    replacement: '<HOME>',
  },
  {
    category: 'paths',
    regex: /\/Users\/[^/"'\s<>|]+/g,
    replacement: '<HOME>',
  },
  {
    category: 'paths',
    regex: /\/home\/[^/"'\s<>|]+/g,
    replacement: '<HOME>',
  },
];

const EMAIL_PATTERN = {
  category: 'emails',
  regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  replacement: '[REDACTED_EMAIL]',
};

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function createRedactor(options = {}) {
  const {
    redactSecrets = true,
    redactPaths = true,
    redactEmails = false,
    customTerms = [],
  } = options;

  const stats = {
    totalRedactions: 0,
    byCategory: {
      apiKeys: 0,
      tokens: 0,
      privateKeys: 0,
      paths: 0,
      emails: 0,
      custom: 0,
    },
  };

  const rules = [];
  if (redactSecrets) rules.push(...SECRET_PATTERNS);
  if (redactPaths) {
    rules.push(...PATH_PATTERNS);
    try {
      const username = os.userInfo().username;
      if (username && username.length >= 3) {
        rules.push({
          category: 'paths',
          regex: new RegExp(`\\\\${escapeRegExp(username)}\\\\`, 'gi'),
          replacement: '\\<USER>\\',
        });
      }
    } catch {
      // Ignore os.userInfo errors
    }
  }
  if (redactEmails) rules.push(EMAIL_PATTERN);

  for (const term of customTerms) {
    const cleaned = String(term || '').trim();
    if (cleaned.length > 0) {
      rules.push({
        category: 'custom',
        regex: new RegExp(escapeRegExp(cleaned), 'gi'),
        replacement: '[REDACTED]',
      });
    }
  }

  function redactString(input) {
    if (typeof input !== 'string' || !input) return input;
    let out = input;
    for (const rule of rules) {
      rule.regex.lastIndex = 0;
      out = out.replace(rule.regex, (...args) => {
        stats.totalRedactions += 1;
        stats.byCategory[rule.category] = (stats.byCategory[rule.category] || 0) + 1;
        if (typeof rule.replacement === 'string' && rule.replacement.includes('$1')) {
          return rule.replacement
            .replace('$1', args[1] || '')
            .replace('$3', args[3] || '');
        }
        return rule.replacement;
      });
    }
    return out;
  }

  function redactValue(val) {
    if (typeof val === 'string') return redactString(val);
    if (Array.isArray(val)) return val.map(redactValue);
    if (val && typeof val === 'object') {
      const result = {};
      for (const [k, v] of Object.entries(val)) {
        result[k] = redactValue(v);
      }
      return result;
    }
    return val;
  }

  function redactSession(session) {
    const cloned = JSON.parse(JSON.stringify(session));
    cloned.title = redactString(cloned.title);
    cloned.summary = redactString(cloned.summary);
    if (cloned.cwd) cloned.cwd = redactString(cloned.cwd);
    if (Array.isArray(cloned.messages)) {
      cloned.messages = cloned.messages.map((msg) => ({
        ...msg,
        content: redactString(msg.content),
        thinking: redactString(msg.thinking),
        toolOutput: redactString(msg.toolOutput),
        toolCalls: Array.isArray(msg.toolCalls)
          ? msg.toolCalls.map((tc) => ({
              ...tc,
              args: redactValue(tc.args),
            }))
          : undefined,
      }));
    }
    return {
      session: cloned,
      stats,
    };
  }

  return { redactString, redactValue, redactSession, stats };
}

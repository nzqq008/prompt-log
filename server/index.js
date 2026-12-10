import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  getDefaultAntigravityDir,
  scanAntigravitySessions,
  loadAntigravitySession,
  parseAntigravityJsonl,
} from './parsers/antigravity.js';
import {
  getDefaultCodexDir,
  scanCodexSessions,
  loadCodexSession,
  parseCodexJsonl,
} from './parsers/codex.js';
import { computeSessionStats, groupMessagesIntoTurns } from './parsers/common.js';
import { createRedactor } from './redactor.js';
import {
  readPublishedIndex,
  publishSession,
  unpublishSession,
  getGitStatus,
  pushPublishedData,
} from './publisher.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_FILE = path.join(__dirname, 'config.local.json');

function loadConfig() {
  const defaults = {
    antigravityDir: getDefaultAntigravityDir(),
    codexDir: getDefaultCodexDir(),
    redaction: {
      redactSecrets: true,
      redactPaths: true,
      redactEmails: false,
      customTerms: [],
    },
  };
  if (!fs.existsSync(CONFIG_FILE)) return defaults;
  try {
    const saved = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return {
      ...defaults,
      ...saved,
      redaction: {
        ...defaults.redaction,
        ...(saved.redaction || {}),
      },
    };
  } catch {
    return defaults;
  }
}

function saveConfig(next) {
  const merged = { ...loadConfig(), ...next };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  return merged;
}

const app = express();
app.use(express.json({ limit: '50mb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: 'local-studio' });
});

app.get('/api/config', (_req, res) => {
  res.json(loadConfig());
});

app.post('/api/config', (req, res) => {
  try {
    const updated = saveConfig(req.body || {});
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/local/sessions', (_req, res) => {
  try {
    const config = loadConfig();
    const ag = scanAntigravitySessions(config.antigravityDir);
    const codex = scanCodexSessions(config.codexDir);
    const published = readPublishedIndex();
    const publishedMap = new Map(published.sessions.map((s) => [s.id, s]));

    const all = [...ag.sessions, ...codex.sessions]
      .map((s) => {
        const pub = publishedMap.get(s.id);
        let hasUpdates = false;
        let newUserMessages = 0;
        let newAssistantMessages = 0;

        if (pub) {
          const localTime = new Date(s.updatedAt || 0).getTime();
          const pubTime = new Date(pub.updatedAt || 0).getTime();
          const baselineStats = pub.sourceStats || pub.stats || {};
          newUserMessages = Math.max(
            0,
            (s.stats?.userMessages || 0) - (baselineStats.userMessages || 0)
          );
          newAssistantMessages = Math.max(
            0,
            (s.stats?.assistantMessages || 0) - (baselineStats.assistantMessages || 0)
          );
          hasUpdates =
            localTime > pubTime + 1000 ||
            newUserMessages > 0 ||
            newAssistantMessages > 0;
        }

        return {
          ...s,
          published: Boolean(pub),
          publishedAt: pub?.publishedAt || null,
          publishedUpdatedAt: pub?.updatedAt || null,
          publishedTitle: pub?.title || null,
          publishedSummary: pub?.summary || '',
          publishedTags: pub?.tags || null,
          publishedSelectedTurns: pub?.selectedTurnIndices || null,
          publishedTotalTurns: pub?.totalSourceTurns || null,
          hasUpdates,
          newUserMessages,
          newAssistantMessages,
        };
      })
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

    res.json({
      sources: {
        antigravity: { dir: ag.dir, exists: ag.exists, count: ag.sessions.length },
        codex: { dir: codex.dir, exists: codex.exists, count: codex.sessions.length },
      },
      sessions: all,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/local/preview', (req, res) => {
  try {
    const { source, sourceId, redaction } = req.body || {};
    const config = loadConfig();
    let session;
    if (source === 'antigravity') {
      session = loadAntigravitySession(sourceId, config.antigravityDir);
    } else if (source === 'codex') {
      session = loadCodexSession(sourceId, config.codexDir);
    } else {
      return res.status(400).json({ error: `Unsupported source: ${source}` });
    }

    const redactOpts = { ...config.redaction, ...(redaction || {}) };
    const redactor = createRedactor(redactOpts);
    const { session: redacted, stats } = redactor.redactSession(session);

    res.json({ session: redacted, redactionStats: stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/local/upload', (req, res) => {
  try {
    const { filename = 'upload.jsonl', content = '', sourceHint = 'auto', redaction } = req.body || {};
    if (!content.trim()) {
      return res.status(400).json({ error: '文件内容为空' });
    }

    const hash = crypto.createHash('sha1').update(content).digest('hex').slice(0, 12);
    let detectedSource = sourceHint;
    if (detectedSource === 'auto') {
      if (content.includes('"PLANNER_RESPONSE"') || content.includes('"USER_INPUT"')) {
        detectedSource = 'antigravity';
      } else {
        detectedSource = 'codex';
      }
    }

    const parsed =
      detectedSource === 'antigravity'
        ? parseAntigravityJsonl(content, `upload-${hash}`)
        : parseCodexJsonl(content, `upload-${hash}`);

    if (!parsed.messages || parsed.messages.length === 0) {
      return res.status(400).json({
        error: `未能从 ${filename} 解析出有效对话记录，请确认文件是 Antigravity 或 Codex 的 JSONL 日志。`,
      });
    }

    const config = loadConfig();
    const redactor = createRedactor({ ...config.redaction, ...(redaction || {}) });
    const { session: redacted, stats } = redactor.redactSession(parsed);
    res.json({ session: redacted, redactionStats: stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/published', (_req, res) => {
  res.json(readPublishedIndex());
});

app.post('/api/publish', (req, res) => {
  try {
    const {
      source,
      sourceId,
      uploadedSession,
      overrides = {},
      redaction,
      selectedTurnIndices,
    } = req.body || {};
    const config = loadConfig();
    let rawSession;

    if (uploadedSession) {
      rawSession = uploadedSession;
    } else if (source === 'antigravity') {
      rawSession = loadAntigravitySession(sourceId, config.antigravityDir);
    } else if (source === 'codex') {
      rawSession = loadCodexSession(sourceId, config.codexDir);
    } else {
      return res.status(400).json({ error: 'Missing source/sourceId or uploadedSession' });
    }

    const existingPub = readPublishedIndex().sessions.find((s) => s.id === rawSession.id);
    const allTurns = groupMessagesIntoTurns(rawSession.messages);
    const totalSourceTurns = allTurns.length;
    const sourceStats = rawSession.stats;

    let finalMessages = rawSession.messages;
    let finalSelectedTurns = null;

    if (Array.isArray(selectedTurnIndices)) {
      const validSet = new Set(
        selectedTurnIndices
          .map((n) => Number(n))
          .filter((n) => Number.isInteger(n) && n >= 0 && n < totalSourceTurns)
      );
      if (validSet.size === 0 && totalSourceTurns > 0) {
        return res.status(400).json({ error: '请至少选择 1 轮对话再发布' });
      }
      finalSelectedTurns = Array.from(validSet).sort((a, b) => a - b);
      finalMessages = finalSelectedTurns.flatMap((idx) => allTurns[idx].messages);
    }

    const merged = {
      ...rawSession,
      title: overrides.title?.trim() || existingPub?.title || rawSession.title,
      summary:
        overrides.summary !== undefined
          ? overrides.summary.trim()
          : existingPub?.summary || rawSession.summary,
      tags: Array.isArray(overrides.tags)
        ? overrides.tags
        : existingPub?.tags || rawSession.tags,
      date: overrides.date || rawSession.date,
      messages: finalMessages,
      stats: Array.isArray(selectedTurnIndices)
        ? computeSessionStats(finalMessages, rawSession.stats?.totalTokens || 0)
        : rawSession.stats,
      sourceStats,
      selectedTurnIndices: finalSelectedTurns,
      totalSourceTurns,
    };

    const redactor = createRedactor({ ...config.redaction, ...(redaction || {}) });
    const { session: redacted, stats } = redactor.redactSession(merged);
    const saved = publishSession(redacted, stats);

    res.json({ published: saved, redactionStats: stats });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/published/:id', (req, res) => {
  try {
    const result = unpublishSession(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/git/status', async (_req, res) => {
  try {
    const status = await getGitStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/git/push', async (req, res) => {
  try {
    const { message } = req.body || {};
    const result = await pushPublishedData(message);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = Number(process.env.PORT) || 3456;
app.listen(PORT, '127.0.0.1', () => {
  console.log(`[PromptLog Studio API] listening on http://127.0.0.1:${PORT}`);
});

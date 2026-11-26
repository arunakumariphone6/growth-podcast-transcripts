import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStudioEngine, DEFAULT_REPO_ROOT } from './lib/engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function serveStatic(res, filePath) {
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
}

export function createServer(engine) {
  return http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = url.pathname;

    if (pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, bootMs: engine.bootMs, episodes: engine.stats.episodeCount });
    }

    if (pathname === '/api/overview') {
      return sendJson(res, 200, {
        bootMs: engine.bootMs,
        stats: engine.stats,
        auditIssues: engine.auditIssues,
        debateTopics: engine.debateTopics,
        toolRadar: {
          episodesPerYear: engine.toolRadar.episodesPerYear,
          tools: engine.toolRadar.tools,
        },
      });
    }

    if (pathname === '/api/search') {
      const q = url.searchParams.get('q') || '';
      const year = url.searchParams.get('year') || '';
      const guest = url.searchParams.get('guest') || '';
      const includeHost = url.searchParams.get('includeHost') === 'true';
      const includeSponsors = url.searchParams.get('includeSponsors') === 'true';
      const limit = Math.min(Number(url.searchParams.get('limit') || 25), 60);
      const results = engine.search(q, { year, guest, includeHost, includeSponsors, limit });
      return sendJson(res, 200, { query: q, count: results.length, results });
    }

    if (pathname === '/api/recommend') {
      const q = url.searchParams.get('q') || '';
      const year = url.searchParams.get('year') || '';
      const limit = Math.min(Number(url.searchParams.get('limit') || 8), 20);
      const episodes = engine.recommend(q, { year, limit });
      return sendJson(res, 200, { query: q, episodes });
    }

    if (pathname === '/api/frameworks') {
      const domain = url.searchParams.get('domain') || '';
      const q = url.searchParams.get('q') || '';
      const limit = Math.min(Number(url.searchParams.get('limit') || 45), 120);
      const items = engine.getFrameworks({ domain, query: q, limit });
      return sendJson(res, 200, { count: items.length, items });
    }

    if (pathname === '/api/debates') {
      const topicId = url.searchParams.get('topicId') || '';
      const customTopic = url.searchParams.get('custom') || '';
      const view = engine.getDebate({ topicId, customTopic });
      return sendJson(res, 200, { topics: engine.debateTopics, view });
    }

    if (pathname === '/api/flashcards') {
      return sendJson(res, 200, { cards: engine.flashcards });
    }

    if (pathname === '/api/quiz') {
      return sendJson(res, 200, { questions: engine.quizPool });
    }

    if (pathname === '/api/episodes') {
      const year = url.searchParams.get('year') || '';
      const q = (url.searchParams.get('q') || '').trim().toLowerCase();
      const confidence = url.searchParams.get('confidence') || '';
      const list = engine.episodes.filter((ep) => {
        if (year && ep.year !== year) return false;
        if (confidence && ep.speakerConfidence !== confidence) return false;
        if (q) {
          const hay = `${ep.title} ${ep.subtitle} ${ep.guestDisplay}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      return sendJson(res, 200, { count: list.length, episodes: list });
    }

    if (pathname.startsWith('/api/episodes/')) {
      const slug = decodeURIComponent(pathname.slice('/api/episodes/'.length));
      const includeSponsors = url.searchParams.get('includeSponsors') === 'true';
      const episode = engine.getEpisode(slug, { includeSponsors });
      if (!episode) return sendJson(res, 404, { error: 'Episode not found' });
      return sendJson(res, 200, { episode });
    }

    // Static assets (prevent directory traversal including URL-encoded ..)
    let rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    try {
      rel = decodeURIComponent(rel);
    } catch {
      res.writeHead(400);
      return res.end('Bad Request');
    }
    const safePath = path.normalize(path.join(PUBLIC_DIR, rel));
    if (!safePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }
    return serveStatic(res, safePath);
  });
}

// Run when executed directly
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT || 4173);
  const host = process.env.HOST || '127.0.0.1';
  const engine = createStudioEngine(DEFAULT_REPO_ROOT);
  const server = createServer(engine);
  server.listen(port, host, () => {
    console.log(
      `Growth Pod Studio ready in ${engine.bootMs}ms -> http://${host}:${port} (${engine.stats.episodeCount} episodes, ${engine.stats.turnCount} turns)`
    );
  });
}

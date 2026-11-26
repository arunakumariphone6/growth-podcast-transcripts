import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import {
  timestampToSeconds,
  buildYoutubeTimestampUrl,
  resolveGuestDisplay,
  parseEpisodeMarkdown,
} from '../lib/parser.mjs';
import { createStudioEngine, DEFAULT_REPO_ROOT } from '../lib/engine.mjs';
import { createServer } from '../server.mjs';

function dispatchRequest(server, urlPath) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.url = urlPath;
    req.method = 'GET';
    req.headers = {};

    let statusCode = 200;
    let headers = {};
    const chunks = [];
    const res = {
      writeHead(code, hdrs = {}) {
        statusCode = code;
        headers = hdrs;
      },
      end(data) {
        if (data) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)));
        resolve({
          status: statusCode,
          headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      },
    };
    server.emit('request', req, res);
  });
}

test('timestampToSeconds and buildYoutubeTimestampUrl handle standard and edge cases', () => {
  assert.equal(timestampToSeconds('00:00:00'), 0);
  assert.equal(timestampToSeconds('00:01:30'), 90);
  assert.equal(timestampToSeconds('01:02:03'), 3723);
  assert.equal(
    buildYoutubeTimestampUrl('https://www.youtube.com/watch?v=g9TazVBxCzM', 90),
    'https://www.youtube.com/watch?v=g9TazVBxCzM&t=90s'
  );
  assert.equal(buildYoutubeTimestampUrl('', 90), '');
});

test('resolveGuestDisplay repairs known "Messy Reality" metadata quirk', () => {
  assert.equal(
    resolveGuestDisplay({
      guests: 'Messy Reality',
      title: 'Dealing with the Messy Reality of B2B Product Management with Jason Knight | Interim CPO',
    }),
    'Jason Knight'
  );
  assert.equal(resolveGuestDisplay({ guests: '', title: 'Live with Aakash Gupta' }), 'Solo (Aakash Gupta)');
});

test('parseEpisodeMarkdown strips marked sponsor turns and detects unmarked promo reads', () => {
  const sample = `---
title: "Sample"
---

<!-- sponsor -->
**Aakash Gupta** (00:01:00)

This episode is brought to you by Acme.

**Jane Doe** (00:02:00)

Pricing AI features requires looking at value metrics and unit margins.

**Aakash Gupta** (00:03:00)

Join my bundle at bundle.aakashg.com for free AI tools.
`;
  const turns = parseEpisodeMarkdown(sample, {
    slug: 'sample',
    title: 'Sample',
    date: '2026-01-01',
    year: '2026',
    guestDisplay: 'Jane Doe',
    speakerConfidence: 'substack',
    youtube_url: 'https://www.youtube.com/watch?v=abc',
    substack_url: 'https://www.news.aakashg.com/p/sample',
  });

  assert.equal(turns.length, 3);
  assert.equal(turns[0].isSponsor, true);
  assert.equal(turns[1].isSponsor, false);
  assert.equal(turns[1].isProbablePromo, false);
  assert.equal(turns[1].speakerRole, 'guest');
  assert.equal(turns[1].youtubeUrl, 'https://www.youtube.com/watch?v=abc&t=120s');
  assert.equal(turns[2].isProbablePromo, true);
});

test('full archive engine loads all 166 episodes with high-signal insights and serves all HTTP routes', async () => {
  const engine = createStudioEngine(DEFAULT_REPO_ROOT);
  assert.equal(engine.stats.episodeCount, 166);
  assert.ok(engine.stats.turnCount > 24000);
  assert.ok(engine.stats.sponsorTurnCount >= 1051);

  // Search
  const searchHits = engine.search('positioning homepage category', { includeHost: false, limit: 5 });
  assert.ok(searchHits.length > 0);
  assert.ok(searchHits[0].youtubeUrl.includes('t='));

  // Recommender
  const recs = engine.recommend('AI evals agents', { limit: 3 });
  assert.equal(recs.length, 3);
  assert.ok(recs[0].moments.length > 0);

  // Tool Radar
  const claudeTool = engine.toolRadar.tools.find((t) => t.id === 'claude');
  assert.ok(claudeTool);
  assert.ok(claudeTool.pctByYear['2026'] > claudeTool.pctByYear['2024']);

  // Quality invariants on Quiz & Flashcards
  assert.ok(engine.quizPool.length >= 20);
  for (const q of engine.quizPool) {
    assert.match(q.quote, /^[A-Z].*[.!?"]$/);
    assert.equal(q.choices.length, 4);
    assert.ok(q.choices.includes(q.correctSpeaker));
  }
  assert.ok(engine.flashcards.length >= 20);
  for (const card of engine.flashcards) {
    assert.match(card.answer, /^[A-Z]/);
  }

  const server = createServer(engine);

  const routes = [
    ['/api/health', 200],
    ['/api/overview', 200],
    ['/api/search?q=pricing', 200],
    ['/api/recommend?q=evals', 200],
    ['/api/frameworks?domain=Pricing+%26+Monetization', 200],
    ['/api/debates?topicId=prds-vs-prototypes', 200],
    ['/api/flashcards', 200],
    ['/api/quiz', 200],
    ['/api/episodes?year=2026', 200],
    ['/api/episodes/2024-08-19-ultimate-guide-positioning', 200],
    ['/api/episodes/does-not-exist', 404],
    ['/', 200],
    ['/styles.css', 200],
    ['/app.js', 200],
    ['/..%2fpackage.json', 403],
    ['/../package.json', 404],
  ];

  for (const [route, expectedStatus] of routes) {
    const res = await dispatchRequest(server, route);
    assert.equal(res.status, expectedStatus, `Expected ${expectedStatus} on ${route}, got ${res.status}`);
  }
});

import { createStudioEngine, DEFAULT_REPO_ROOT } from './lib/engine.mjs';

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { command: positional[0] || 'help', rest: positional.slice(1), flags };
}

function printHelp() {
  console.log(`
Growth Pod Studio CLI — built on The Growth Podcast with Aakash Gupta (https://www.news.aakashg.com)

Usage:
  node studio/cli.mjs search "<query>" [--year 2026] [--guest "Name"] [--limit 5]
  node studio/cli.mjs recommend "<problem or topic>" [--year 2026] [--limit 5]
  node studio/cli.mjs tools [--top 15]
  node studio/cli.mjs frameworks ["<query>"] [--domain "Pricing & Monetization"] [--limit 10]
  node studio/cli.mjs debate [<topicId>] [--custom "<topic>"]
  node studio/cli.mjs audit
`);
}

const { command, rest, flags } = parseArgs(process.argv.slice(2));
if (command === 'help' || flags.help) {
  printHelp();
  process.exit(0);
}

const engine = createStudioEngine(DEFAULT_REPO_ROOT);

if (command === 'search') {
  const query = rest.join(' ');
  const results = engine.search(query, {
    year: flags.year || '',
    guest: flags.guest || '',
    includeHost: Boolean(flags.host),
    limit: Number(flags.limit || 5),
  });
  console.log(`\nSearch: "${query}" (${results.length} results)\n`);
  for (const r of results) {
    console.log(`[${r.episodeDate}] ${r.speaker} (${r.timestamp}) — ${r.episodeTitle}`);
    console.log(`  "${r.excerpt}"`);
    console.log(`  Watch: ${r.youtubeUrl || r.substackUrl}\n`);
  }
} else if (command === 'recommend') {
  const query = rest.join(' ');
  const eps = engine.recommend(query, { year: flags.year || '', limit: Number(flags.limit || 5) });
  console.log(`\nRecommended Episodes for "${query}":\n`);
  for (const ep of eps) {
    console.log(`• ${ep.title} (${ep.date}, ${ep.duration}) — Guests: ${ep.guests}`);
    for (const m of ep.moments) {
      console.log(`   [${m.timestamp}] ${m.speaker}: ${m.youtubeUrl}`);
    }
    console.log('');
  }
} else if (command === 'tools') {
  const top = Number(flags.top || 15);
  console.log('\nAI & PM Tool Radar (% of non-sponsor episodes mentioning each tool):\n');
  for (const t of engine.toolRadar.tools.slice(0, top)) {
    const delta = `${t.delta2024To2026Pct >= 0 ? '+' : ''}${t.delta2024To2026Pct}%`;
    console.log(
      `${t.name.padEnd(28)} | 2024: ${String(t.pctByYear['2024']).padStart(5)}% | 2025: ${String(t.pctByYear['2025']).padStart(5)}% | 2026: ${String(t.pctByYear['2026']).padStart(5)}% | Δ ${delta}`
    );
  }
} else if (command === 'frameworks') {
  const query = rest.join(' ');
  const items = engine.getFrameworks({ domain: flags.domain || '', query, limit: Number(flags.limit || 8) });
  console.log(`\nFrameworks (${items.length}):\n`);
  for (const f of items) {
    console.log(`[${f.domain}] ${f.speaker} (${f.episodeDate} ${f.timestamp}) — ${f.episodeTitle}`);
    console.log(`  ${f.excerpt}`);
    console.log(`  Watch: ${f.youtubeUrl || f.substackUrl}\n`);
  }
} else if (command === 'debate') {
  const view = engine.getDebate({ topicId: rest[0] || '', customTopic: flags.custom || '' });
  console.log(`\n${view.title}\n${view.question}\n`);
  console.log(`--- ${view.sideA.label} ---`);
  for (const q of view.sideA.quotes) {
    console.log(`• ${q.speaker} (${q.episodeDate} ${q.timestamp}): "${q.excerpt}"\n  ${q.youtubeUrl}`);
  }
  console.log(`\n--- ${view.sideB.label} ---`);
  for (const q of view.sideB.quotes) {
    console.log(`• ${q.speaker} (${q.episodeDate} ${q.timestamp}): "${q.excerpt}"\n  ${q.youtubeUrl}`);
  }
} else if (command === 'audit') {
  console.log('\nArchive Summary:', engine.stats);
  console.log(`\nAudit Findings (${engine.auditIssues.length}):`);
  for (const item of engine.auditIssues) {
    console.log(`- [${item.severity}] ${item.file}: ${item.issue}`);
  }
} else {
  printHelp();
}

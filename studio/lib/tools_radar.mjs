/**
 * Tracks AI & PM tool mentions across 2024, 2025, and 2026 episodes,
 * excluding sponsor reads and unmarked promo blocks.
 */

const TOOL_CATALOG = [
  {
    id: 'claude-code',
    name: 'Claude Code',
    category: 'AI Coding & Agents',
    pattern: /\bclaude\s+code\b/gi,
  },
  {
    id: 'claude',
    name: 'Claude',
    category: 'LLMs & Assistants',
    // Matches "Claude" when not immediately followed by "Code"
    pattern: /\bclaude(?!\s+code)\b/gi,
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    category: 'LLMs & Assistants',
    pattern: /\bchat\s*gpt\b/gi,
  },
  {
    id: 'cursor',
    name: 'Cursor',
    category: 'AI Coding & Agents',
    // Avoid mouse/SQL cursor false positives by checking coding/AI context
    pattern: /\bcursor\b/gi,
    contextRequired: /\b(ide|code|coding|editor|ai|copilot|windsurf|vibe|claude|autocomplete|composer|agent|replit|lovable|build|prototyp|engineer|pm)\b/i,
  },
  {
    id: 'lovable',
    name: 'Lovable',
    category: 'AI Prototyping',
    pattern: /\blovable\b/gi,
    contextRequired: /\b(ai|app|build|built|vibe|prototyp|bolt|v0|replit|cursor|tool|code|product|website|mvp)\b/i,
  },
  {
    id: 'v0',
    name: 'v0 (Vercel)',
    category: 'AI Prototyping',
    pattern: /\bv0(?:\.dev)?\b/gi,
    contextRequired: /\b(vercel|ui|prototyp|build|lovable|bolt|cursor|replit|generate|code|app|ai|frontend|design)\b/i,
  },
  {
    id: 'bolt',
    name: 'Bolt.new',
    category: 'AI Prototyping',
    pattern: /\bbolt(?:\.new|\s+that\s+new|\s+new)\b|\bbolt\b(?=.{0,40}\b(?:lovable|v0|replit|cursor|prototyp|vibe|stackblitz)\b)/gi,
  },
  {
    id: 'replit',
    name: 'Replit',
    category: 'AI Prototyping',
    pattern: /\breplit\b/gi,
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    category: 'AI Coding & Agents',
    pattern: /\bwindsurf\b/gi,
  },
  {
    id: 'copilot',
    name: 'GitHub Copilot',
    category: 'AI Coding & Agents',
    pattern: /\b(?:github\s+)?copilot\b/gi,
  },
  {
    id: 'perplexity',
    name: 'Perplexity',
    category: 'LLMs & Assistants',
    pattern: /\bperplexity\b/gi,
  },
  {
    id: 'gemini',
    name: 'Gemini',
    category: 'LLMs & Assistants',
    pattern: /\bgemini\b/gi,
    contextRequired: /\b(google|ai|model|llm|chatgpt|claude|studio|flash|pro|deep\s*research|notebook)\b/i,
  },
  {
    id: 'notebooklm',
    name: 'NotebookLM',
    category: 'LLMs & Assistants',
    pattern: /\bnotebook\s*lm\b/gi,
  },
  {
    id: 'mcp',
    name: 'MCP (Model Context Protocol)',
    category: 'AI Agents & Evals',
    pattern: /\b(?:mcp|model\s+context\s+protocol)\b/gi,
  },
  {
    id: 'arize',
    name: 'Arize',
    category: 'AI Agents & Evals',
    pattern: /\barize\b/gi,
  },
  {
    id: 'braintrust',
    name: 'Braintrust',
    category: 'AI Agents & Evals',
    pattern: /\bbraintrust\b/gi,
  },
  {
    id: 'langsmith',
    name: 'LangSmith',
    category: 'AI Agents & Evals',
    pattern: /\blang\s*smith\b/gi,
  },
  {
    id: 'langchain',
    name: 'LangChain',
    category: 'AI Agents & Evals',
    pattern: /\blang\s*chain\b/gi,
  },
  {
    id: 'n8n',
    name: 'n8n',
    category: 'Workflow & Automation',
    pattern: /\bn8n\b/gi,
  },
  {
    id: 'zapier',
    name: 'Zapier',
    category: 'Workflow & Automation',
    pattern: /\bzapier\b/gi,
  },
  {
    id: 'granola',
    name: 'Granola',
    category: 'Workflow & Automation',
    pattern: /\bgranola\b/gi,
    contextRequired: /\b(meeting|note|notes|transcript|ai|call|record|summary)\b/i,
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'Product & Design',
    pattern: /\bfigma\b/gi,
  },
  {
    id: 'linear',
    name: 'Linear',
    category: 'Product & Design',
    // Case-sensitive capitalized Linear OR coding/PM context to avoid "linear growth"
    pattern: /\bLinear\b|\blinear\b(?=.{0,45}\b(?:jira|issue|ticket|roadmap|product|asana|shortcut)\b)/g,
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Product & Design',
    pattern: /\bNotion\b|\bnotion\b(?=.{0,45}\b(?:doc|docs|wiki|prd|workspace|ai|coda|confluence)\b)/g,
  },
  {
    id: 'amplitude',
    name: 'Amplitude',
    category: 'Analytics & Experimentation',
    pattern: /\bamplitude\b/gi,
    contextRequired: /\b(analytics|data|funnel|event|retention|product|mixpanel|posthog|chart|cohort|metric|dashboard)\b/i,
  },
  {
    id: 'mixpanel',
    name: 'Mixpanel',
    category: 'Analytics & Experimentation',
    pattern: /\bmixpanel\b/gi,
  },
  {
    id: 'posthog',
    name: 'PostHog',
    category: 'Analytics & Experimentation',
    pattern: /\bpost\s*hog\b/gi,
  },
  {
    id: 'statsig',
    name: 'Statsig',
    category: 'Analytics & Experimentation',
    pattern: /\bstatsig\b/gi,
  },
  {
    id: 'dovetail',
    name: 'Dovetail',
    category: 'Product & Design',
    pattern: /\bdovetail\b/gi,
  },
  {
    id: 'devin',
    name: 'Devin',
    category: 'AI Coding & Agents',
    pattern: /\bDevin\b/g,
    contextRequired: /\b(cognition|agent|coding|engineer|ai|code|pr|cursor|claude)\b/i,
  },
  {
    id: 'codex',
    name: 'Codex',
    category: 'AI Coding & Agents',
    pattern: /\bcodex\b/gi,
    contextRequired: /\b(openai|claude|cursor|agent|cli|code|coding|model)\b/i,
  },
];

/**
 * Analyze tool adoption across years 2024, 2025, 2026 from archive turns.
 */
export function buildToolRadar(archive) {
  const { episodes, turns } = archive;
  const years = ['2024', '2025', '2026'];
  const episodesPerYear = {};
  for (const yr of years) {
    episodesPerYear[yr] = episodes.filter((e) => e.year === yr).length;
  }

  const tools = [];

  for (const def of TOOL_CATALOG) {
    const byYearEpisodes = { 2024: new Set(), 2025: new Set(), 2026: new Set() };
    const byYearMentions = { 2024: 0, 2025: 0, 2026: 0 };
    const sampleQuotes = [];

    for (const turn of turns) {
      if (turn.isSponsor || turn.isProbablePromo) continue;
      if (!years.includes(turn.episodeYear)) continue;

      def.pattern.lastIndex = 0;
      const matches = turn.text.match(def.pattern);
      if (!matches || matches.length === 0) continue;

      if (def.contextRequired && !def.contextRequired.test(turn.text)) {
        continue;
      }

      byYearEpisodes[turn.episodeYear].add(turn.episodeSlug);
      byYearMentions[turn.episodeYear] += matches.length;

      if (turn.speakerRole === 'guest' && turn.wordCount >= 22) {
        const matchIdx = turn.text.search(new RegExp(def.pattern.source, def.pattern.flags.replace('g', '')));
        let excerpt = turn.text;
        if (turn.text.length > 360) {
          const start = matchIdx > 100 ? Math.max(0, matchIdx - 100) : 0;
          const slice = turn.text.slice(start, start + 360);
          excerpt =
            (start > 0 ? '…' : '') +
            slice.replace(start > 0 ? /^\S*\s+/ : /^/, '').replace(/\s+\S*$/, '') +
            '…';
        }
        sampleQuotes.push({
          episodeSlug: turn.episodeSlug,
          episodeTitle: turn.episodeTitle,
          episodeDate: turn.episodeDate,
          episodeYear: turn.episodeYear,
          speaker: turn.speaker,
          speakerConfidence: turn.speakerConfidence,
          timestamp: turn.timestamp,
          youtubeUrl: turn.youtubeUrl,
          substackUrl: turn.substackUrl,
          mentions: matches.length,
          excerpt,
          citation: `${turn.speaker} on The Growth Podcast with Aakash Gupta ("${turn.episodeTitle}", ${turn.timestamp}) — ${turn.youtubeUrl || turn.substackUrl} | https://www.news.aakashg.com`,
        });
      }
    }

    const totalEpisodes =
      byYearEpisodes['2024'].size + byYearEpisodes['2025'].size + byYearEpisodes['2026'].size;
    const totalMentions =
      byYearMentions['2024'] + byYearMentions['2025'] + byYearMentions['2026'];

    if (totalEpisodes === 0) continue;

    const pct = {};
    for (const yr of years) {
      const denom = episodesPerYear[yr] || 1;
      pct[yr] = Number(((byYearEpisodes[yr].size / denom) * 100).toFixed(1));
    }

    // Deduplicate quotes to at most 1 per episode, prioritizing newest & highest mention count
    sampleQuotes.sort((a, b) => b.mentions - a.mentions || b.episodeDate.localeCompare(a.episodeDate));
    const dedupedQuotes = [];
    const seenEps = new Set();
    for (const q of sampleQuotes) {
      if (seenEps.has(q.episodeSlug)) continue;
      seenEps.add(q.episodeSlug);
      dedupedQuotes.push(q);
      if (dedupedQuotes.length >= 12) break;
    }

    const deltaPct = Number((pct['2026'] - pct['2024']).toFixed(1));

    tools.push({
      id: def.id,
      name: def.name,
      category: def.category,
      totalEpisodes,
      totalMentions,
      episodesByYear: {
        2024: byYearEpisodes['2024'].size,
        2025: byYearEpisodes['2025'].size,
        2026: byYearEpisodes['2026'].size,
      },
      pctByYear: pct,
      mentionsByYear: byYearMentions,
      delta2024To2026Pct: deltaPct,
      trend: deltaPct >= 8 ? 'surging' : deltaPct <= -4 ? 'cooling' : 'steady',
      quotes: dedupedQuotes,
    });
  }

  tools.sort((a, b) => b.totalEpisodes - a.totalEpisodes);

  return {
    episodesPerYear,
    tools,
  };
}

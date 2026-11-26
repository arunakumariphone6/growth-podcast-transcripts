const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'here',
  'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'like',
  'me', 'more', 'most', 'my', 'no', 'not', 'of', 'on', 'or', 'our', 'out', 'really',
  'said', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their',
  'them', 'then', 'there', 'these', 'they', 'this', 'those', 'to', 'too', 'up',
  'us', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'who',
  'why', 'will', 'with', 'would', 'you', 'your', 'yeah', 'um', 'uh', 'know', 'think',
]);

// Light query expansion for common PM phrasing (plain words + jargon)
const SYNONYMS = {
  pricing: ['price', 'monetization', 'monetize', 'packaging', 'willingness', 'freemium', 'tier'],
  price: ['pricing', 'monetization', 'monetize', 'packaging', 'tier'],
  monetization: ['pricing', 'price', 'revenue', 'packaging'],
  evals: ['eval', 'evaluation', 'evaluations', 'benchmark', 'judge'],
  eval: ['evals', 'evaluation', 'evaluations'],
  plg: ['product-led', 'self-serve', 'freemium', 'onboarding', 'activation'],
  activation: ['onboarding', 'aha', 'plg', 'retention'],
  interview: ['interviews', 'hiring', 'candidate', 'rubric', 'product sense', 'loop'],
  hiring: ['hire', 'interview', 'recruiting', 'candidate', 'bar'],
  positioning: ['messaging', 'category', 'differentiation', 'homepage', 'icp'],
  retention: ['churn', 'cohort', 'engage', 'engagement', 'stickiness'],
  agents: ['agent', 'agentic', 'workflow', 'mcp', 'autonomous'],
  agent: ['agents', 'agentic', 'workflow'],
};

export function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function extractPhrases(query) {
  const phrases = [];
  const re = /"([^"]+)"/g;
  let m;
  while ((m = re.exec(query)) !== null) {
    if (m[1].trim()) phrases.push(m[1].trim().toLowerCase());
  }
  return phrases;
}

/**
 * Build an in-memory BM25 inverted index over all transcript turns.
 */
export function createSearchIndex(archive) {
  const { turns, episodes, episodesBySlug } = archive;
  const N = turns.length;
  const postings = new Map(); // term -> Array<{ idx, tf }>
  const docLengths = new Uint16Array(N);
  let totalLen = 0;

  for (let i = 0; i < N; i++) {
    const turn = turns[i];
    const tokens = tokenize(turn.text);
    docLengths[i] = tokens.length;
    totalLen += tokens.length;

    const counts = new Map();
    for (const tok of tokens) {
      counts.set(tok, (counts.get(tok) || 0) + 1);
    }
    for (const [tok, tf] of counts.entries()) {
      let list = postings.get(tok);
      if (!list) {
        list = [];
        postings.set(tok, list);
      }
      list.push({ idx: i, tf });
    }
  }

  const avgdl = N > 0 ? totalLen / N : 1;
  const k1 = 1.4;
  const b = 0.75;

  function scoreTurnQuery(query, options = {}) {
    const {
      includeHost = true,
      includeSponsors = false,
      year = '',
      guest = '',
      limit = 20,
    } = options;

    const phrases = extractPhrases(query);
    const baseTokens = tokenize(query.replace(/"[^"]+"/g, ' '));
    if (baseTokens.length === 0 && phrases.length === 0) {
      return [];
    }

    const expandedWeights = new Map();
    for (const tok of baseTokens) {
      expandedWeights.set(tok, 1.0);
      const syns = SYNONYMS[tok];
      if (syns) {
        for (const s of syns) {
          for (const st of tokenize(s)) {
            if (!expandedWeights.has(st)) expandedWeights.set(st, 0.35);
          }
        }
      }
    }
    for (const phrase of phrases) {
      for (const tok of tokenize(phrase)) {
        expandedWeights.set(tok, Math.max(expandedWeights.get(tok) || 0, 1.2));
      }
    }

    const scores = new Map();
    for (const [term, weight] of expandedWeights.entries()) {
      const list = postings.get(term);
      if (!list) continue;
      const df = list.length;
      const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
      for (let j = 0; j < list.length; j++) {
        const { idx, tf } = list[j];
        const dl = docLengths[idx];
        const bm25 = idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (dl / avgdl))));
        scores.set(idx, (scores.get(idx) || 0) + bm25 * weight);
      }
    }

    const guestFilter = guest.trim().toLowerCase();
    const results = [];
    for (const [idx, baseScore] of scores.entries()) {
      const turn = turns[idx];
      if (!includeSponsors && (turn.isSponsor || turn.isProbablePromo)) continue;
      if (!includeHost && turn.speakerRole === 'host') continue;
      if (year && turn.episodeYear !== year) continue;
      if (guestFilter && !turn.guests.toLowerCase().includes(guestFilter) && !turn.speaker.toLowerCase().includes(guestFilter)) {
        continue;
      }

      // Skip ultra-short filler turns unless exact phrase matches
      if (turn.wordCount < 18 && phrases.length === 0) continue;

      let score = baseScore;
      const lowerText = turn.text.toLowerCase();

      // Boost guest insights slightly over host questions
      if (turn.speakerRole === 'guest') score *= 1.18;
      // Slight penalty to opening teaser clips (< 90s) which are stitched previews
      if (turn.seconds < 90) score *= 0.85;
      // Exact phrase match bonus
      for (const p of phrases) {
        if (lowerText.includes(p)) score *= 1.85;
      }

      results.push({ idx, turn, score });
    }

    results.sort((a, b) => b.score - a.score);
    const sliced = results.slice(0, limit);
    return sliced.map(({ turn, score }) => formatTurnResult(turn, score, [...expandedWeights.keys()], phrases));
  }

  /**
   * Recommend top episodes for a problem/question, with top 3 jump-in moments per episode.
   */
  function recommendEpisodes(query, options = {}) {
    const { year = '', limit = 8 } = options;
    const rawTurns = scoreTurnQuery(query, {
      includeHost: false,
      includeSponsors: false,
      year,
      limit: 240,
    });

    const queryTokens = tokenize(query);
    const byEpisode = new Map();

    for (const item of rawTurns) {
      let bucket = byEpisode.get(item.episodeSlug);
      if (!bucket) {
        const ep = episodesBySlug.get(item.episodeSlug);
        bucket = {
          episode: ep,
          totalScore: 0,
          moments: [],
        };
        byEpisode.set(item.episodeSlug, bucket);
      }
      bucket.totalScore += item.score;
      if (bucket.moments.length < 3) {
        bucket.moments.push(item);
      }
    }

    // Add title & subtitle relevance boost
    for (const ep of episodes) {
      if (year && ep.year !== year) continue;
      const titleLower = `${ep.title} ${ep.subtitle} ${ep.guestDisplay}`.toLowerCase();
      let titleHits = 0;
      for (const tok of queryTokens) {
        if (titleLower.includes(tok)) titleHits++;
      }
      if (titleHits > 0) {
        let bucket = byEpisode.get(ep.slug);
        if (!bucket) {
          bucket = { episode: ep, totalScore: 0, moments: [] };
          byEpisode.set(ep.slug, bucket);
        }
        bucket.totalScore += titleHits * 8.5;
      }
    }

    const ranked = [...byEpisode.values()]
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit)
      .map((entry) => ({
        slug: entry.episode.slug,
        title: entry.episode.title,
        subtitle: entry.episode.subtitle,
        date: entry.episode.date,
        year: entry.episode.year,
        guests: entry.episode.guestDisplay,
        duration: entry.episode.duration,
        wordCount: entry.episode.word_count,
        speakerConfidence: entry.episode.speakerConfidence,
        youtubeUrl: entry.episode.youtube_url,
        substackUrl: entry.episode.substack_url,
        score: Number(entry.totalScore.toFixed(2)),
        moments: entry.moments,
      }));

    return ranked;
  }

  return {
    search: scoreTurnQuery,
    recommendEpisodes,
  };
}

function buildExcerpt(text, terms, phrases, maxLen = 380) {
  if (text.length <= maxLen) return text;
  const lower = text.toLowerCase();
  let bestPos = -1;
  for (const p of phrases) {
    const pos = lower.indexOf(p);
    if (pos !== -1) {
      bestPos = pos;
      break;
    }
  }
  if (bestPos === -1) {
    for (const t of terms) {
      const pos = lower.indexOf(t);
      if (pos !== -1) {
        bestPos = pos;
        break;
      }
    }
  }
  if (bestPos <= 90) {
    return text.slice(0, maxLen).replace(/\s+\S*$/, '') + '…';
  }
  const start = Math.max(0, bestPos - 90);
  const sliced = text.slice(start, start + maxLen);
  return (start > 0 ? '…' : '') + sliced.replace(/^\S*\s+/, '').replace(/\s+\S*$/, '') + '…';
}

function formatTurnResult(turn, score, terms, phrases) {
  const excerpt = buildExcerpt(turn.text, terms, phrases);
  const citation = `${turn.speaker} on The Growth Podcast with Aakash Gupta ("${turn.episodeTitle}", ${turn.timestamp}) — ${turn.youtubeUrl || turn.substackUrl} | https://www.news.aakashg.com`;
  return {
    id: turn.id,
    episodeSlug: turn.episodeSlug,
    episodeTitle: turn.episodeTitle,
    episodeDate: turn.episodeDate,
    episodeYear: turn.episodeYear,
    guests: turn.guests,
    speaker: turn.speaker,
    speakerRole: turn.speakerRole,
    speakerConfidence: turn.speakerConfidence,
    timestamp: turn.timestamp,
    seconds: turn.seconds,
    youtubeUrl: turn.youtubeUrl,
    substackUrl: turn.substackUrl,
    excerpt,
    fullText: turn.text,
    score: Number(score.toFixed(2)),
    citation,
  };
}

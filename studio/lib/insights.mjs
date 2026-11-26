/**
 * Extracts grounded PM frameworks, guest debate perspectives,
 * PM interview flashcards, and interactive quote-quiz challenges.
 */

const DOMAIN_RULES = [
  { domain: 'Pricing & Monetization', re: /\b(pric(?:e|ing)|monetiz\w*|willingness to pay|freemium|tier|value metric|packaging|seat-based|usage-based)\b/gi },
  { domain: 'Positioning & GTM', re: /\b(position(?:ing)?|messaging|category|homepage|icp|differenti\w*|go-to-market|gtm|narrative)\b/gi },
  { domain: 'Growth & PLG', re: /\b(plg|product-led|activation|onboarding|retention|churn|viral|loop|funnel|aha moment|conversion)\b/gi },
  { domain: 'AI Agents & Evals', re: /\b(evals?|evaluation|agents?|agentic|prompt\w*|llm|claude|cursor|mcp|rag|hallucinat\w*|prototyp\w*|vibe cod\w*)\b/gi },
  { domain: 'Product Strategy', re: /\b(strateg\w*|roadmap|vision|north star|moat|tradeoff|prioritiz\w*|bet|portfolio)\b/gi },
  { domain: 'Hiring & Interviews', re: /\b(interviews?|hiring|candidates?|red flags?|product sense|take-home|rubric|resume)\b/gi },
  { domain: 'Discovery & Research', re: /\b(discovery|customer interview|user research|feedback|problem space|jobs to be done|jtbd|pain point)\b/gi },
];

const FRAMEWORK_RE = /\b(framework|rule of thumb|mental model|playbook|flywheel|three things|four things|three steps|four steps|three pillars|two-by-two|2x2|formula|principle)\b/i;

// Must specifically be about job interviews / hiring / candidate evaluation (not "customer interviews")
const INTERVIEW_CORE_RE = /\b(hiring manager|job interview|interview loop|pm interview|product sense|red flag|what i look for|case study|take-home|resume|candidates?|recruiter|hiring bar)\b/i;
const CUSTOMER_INTERVIEW_NOISE_RE = /\b(customer interview|user interview|discovery interview)\b/i;

export const DEBATE_TOPICS = [
  {
    id: 'prds-vs-prototypes',
    title: 'PRDs vs. AI Prototypes',
    question: 'Should PMs still write detailed PRDs, or jump straight into AI prototypes?',
    angleA: { label: 'Prototype-First / Show Don’t Tell', query: 'prototype instead of PRD vibe code show rather than tell' },
    angleB: { label: 'Structured Thinking / Written Clarity', query: 'write PRD problem statement clarity alignment strategy doc' },
  },
  {
    id: 'freemium-vs-paid',
    title: 'Free Tier vs. Paid Upfront',
    question: 'When does a free tier fuel growth versus destroy unit economics (especially with AI costs)?',
    angleA: { label: 'Case for Free / PLG Trials', query: 'freemium free trial reverse trial self-serve activation' },
    angleB: { label: 'Case for Charging / AI COGS', query: 'kill free tier AI costs margin willingness to pay charge' },
  },
  {
    id: 'evals-timing',
    title: 'When to Invest in AI Evals',
    question: 'Should teams build formal evals from day one or ship first and add evals from real traces?',
    angleA: { label: 'Ship & Watch Real Traces First', query: 'look at traces ship real user data before formal evals' },
    angleB: { label: 'Systematic Eval Flywheel Early', query: 'build evals golden dataset LLM judge regression test' },
  },
  {
    id: 'pm-vs-engineer',
    title: 'PM vs. Engineer Boundaries in AI Teams',
    question: 'Are PMs becoming builders/engineers, or is product taste and customer obsession the real edge?',
    angleA: { label: 'PMs Shipping Code & Agents', query: 'PM engineer indistinguishable shipping code Claude Code Cursor' },
    angleB: { label: 'Taste, Distribution & Judgment', query: 'product taste customer problem judgment distribution over code' },
  },
  {
    id: 'plg-vs-sales',
    title: 'PLG Motion vs. Enterprise Sales',
    question: 'Can bottom-up PLG still win B2B, or do AI products need high-touch sales earlier?',
    angleA: { label: 'Bottom-Up PLG Wedge', query: 'bottom-up PLG self-serve wedge champions inside' },
    angleB: { label: 'Forward-Deployed / Sales-Led', query: 'enterprise sales forward deployed pilot contract ACV' },
  },
];

function classifyDomain(text, episodeTitle = '') {
  let bestDomain = 'Product Craft';
  let bestScore = 0;

  for (const rule of DOMAIN_RULES) {
    rule.re.lastIndex = 0;
    const textMatches = text.match(rule.re) || [];
    rule.re.lastIndex = 0;
    const titleMatches = episodeTitle.match(rule.re) || [];
    const score = textMatches.length + titleMatches.length * 2;
    if (score > bestScore) {
      bestScore = score;
      bestDomain = rule.domain;
    }
  }
  return bestScore >= 1 ? bestDomain : 'Product Craft';
}

function makeCitation(turn) {
  return `${turn.speaker} on The Growth Podcast with Aakash Gupta ("${turn.episodeTitle}", ${turn.timestamp}) — ${turn.youtubeUrl || turn.substackUrl} | https://www.news.aakashg.com`;
}

/**
 * Extract concrete frameworks and mental models explained by guests.
 */
export function extractFrameworks(archive, { domain = '', query = '', limit = 40 } = {}) {
  const candidates = [];
  const qLower = query.trim().toLowerCase();

  for (const turn of archive.turns) {
    if (turn.isSponsor || turn.isProbablePromo) continue;
    if (turn.speakerRole === 'host') continue;
    if (turn.speakerRole === 'unseparated' && turn.seconds < 180) continue;
    if (turn.wordCount < 50 || turn.wordCount > 450) continue;
    if (turn.seconds < 90) continue;
    if (!FRAMEWORK_RE.test(turn.text)) continue;

    const detectedDomain = classifyDomain(turn.text, turn.episodeTitle);
    if (domain && detectedDomain.toLowerCase() !== domain.toLowerCase()) continue;
    if (qLower && !turn.text.toLowerCase().includes(qLower) && !turn.episodeTitle.toLowerCase().includes(qLower)) {
      continue;
    }

    const matches = turn.text.match(new RegExp(FRAMEWORK_RE.source, 'gi')) || [];
    const confidenceBonus = turn.speakerConfidence === 'substack' ? 2 : 0;
    const domainBonus = detectedDomain !== 'Product Craft' ? 2 : 0;
    const score = matches.length * 3 + Math.min(turn.wordCount / 60, 4) + confidenceBonus + domainBonus;

    candidates.push({
      id: turn.id,
      domain: detectedDomain,
      episodeSlug: turn.episodeSlug,
      episodeTitle: turn.episodeTitle,
      episodeDate: turn.episodeDate,
      episodeYear: turn.episodeYear,
      speaker: turn.speaker,
      speakerConfidence: turn.speakerConfidence,
      timestamp: turn.timestamp,
      youtubeUrl: turn.youtubeUrl,
      substackUrl: turn.substackUrl,
      matchedTerms: [...new Set(matches.map((m) => m.toLowerCase()))],
      excerpt: turn.text.length > 480 ? turn.text.slice(0, 475).replace(/\s+\S*$/, '') + '…' : turn.text,
      fullText: turn.text,
      score: Number(score.toFixed(2)),
      citation: makeCitation(turn),
    });
  }

  candidates.sort((a, b) => b.score - a.score || b.episodeDate.localeCompare(a.episodeDate));
  const perEpisode = new Map();
  const output = [];
  for (const item of candidates) {
    const cnt = perEpisode.get(item.episodeSlug) || 0;
    if (cnt >= 2) continue;
    perEpisode.set(item.episodeSlug, cnt + 1);
    output.push(item);
    if (output.length >= limit) break;
  }

  return output;
}

/**
 * Build side-by-side guest perspectives for a curated debate topic or custom question.
 */
export function getDebateViews(searchIndex, { topicId = '', customTopic = '' } = {}) {
  if (customTopic.trim()) {
    const hits = searchIndex.search(customTopic, { includeHost: false, limit: 30 });
    const distinct = pickDistinctEpisodes(hits, 6);
    const midpoint = Math.ceil(distinct.length / 2);
    return {
      id: 'custom',
      title: `Guest Perspectives: "${customTopic.trim()}"`,
      question: `What different guests on The Growth Podcast said about ${customTopic.trim()}`,
      sideA: { label: 'Perspective Cluster A', quotes: distinct.slice(0, midpoint) },
      sideB: { label: 'Perspective Cluster B', quotes: distinct.slice(midpoint) },
    };
  }

  const topic = DEBATE_TOPICS.find((t) => t.id === topicId) || DEBATE_TOPICS[0];
  const rawA = searchIndex.search(topic.angleA.query, { includeHost: false, limit: 24 });
  const rawB = searchIndex.search(topic.angleB.query, { includeHost: false, limit: 24 });

  const sideAQuotes = pickDistinctEpisodes(rawA, 3);
  const usedSlugs = new Set(sideAQuotes.map((q) => q.episodeSlug));
  const sideBQuotes = pickDistinctEpisodes(
    rawB.filter((q) => !usedSlugs.has(q.episodeSlug)),
    3
  );

  return {
    id: topic.id,
    title: topic.title,
    question: topic.question,
    sideA: { label: topic.angleA.label, quotes: sideAQuotes },
    sideB: { label: topic.angleB.label, quotes: sideBQuotes },
  };
}

function pickDistinctEpisodes(results, maxCount) {
  const seen = new Set();
  const out = [];
  for (const r of results) {
    if (seen.has(r.episodeSlug)) continue;
    seen.add(r.episodeSlug);
    out.push(r);
    if (out.length >= maxCount) break;
  }
  return out;
}

/**
 * Extract PM interview flashcards grounded in hiring manager & interviewer quotes.
 */
export function buildFlashcards(archive, { limit = 30 } = {}) {
  const cards = [];
  const seenEpisodes = new Map();

  for (const turn of archive.turns) {
    if (turn.isSponsor || turn.isProbablePromo) continue;
    if (turn.speakerRole === 'host') continue;
    if (turn.speakerRole === 'unseparated' && turn.seconds < 180) continue;
    if (turn.wordCount < 40 || turn.wordCount > 360) continue;
    if (turn.seconds < 90) continue;
    if (!INTERVIEW_CORE_RE.test(turn.text)) continue;
    if (CUSTOMER_INTERVIEW_NOISE_RE.test(turn.text) && !/\b(hiring|candidate|resume|rubric|product sense)\b/i.test(turn.text)) {
      continue;
    }
    // Skip turns starting mid-sentence
    if (/^[a-z]/.test(turn.text)) continue;

    let kind = 'Hiring Bar';
    if (/red flag/i.test(turn.text)) kind = 'Red Flag';
    else if (/product sense/i.test(turn.text)) kind = 'Product Sense';
    else if (/take-home|case study/i.test(turn.text)) kind = 'Case Study';
    else if (/what i look for|stand out|hiring bar/i.test(turn.text)) kind = 'What Stands Out';

    const titleHiringBoost = /\b(interview|hiring|job|recruiter|product sense|case|resume)\b/i.test(turn.episodeTitle) ? 4 : 0;
    const prompt = buildFlashcardPrompt(kind, turn.speaker, turn.episodeTitle);
    const score =
      (turn.speakerConfidence === 'substack' ? 3 : 1) +
      (kind !== 'Hiring Bar' ? 2 : 0) +
      titleHiringBoost +
      Math.min(turn.wordCount / 80, 3);

    cards.push({
      id: turn.id,
      kind,
      prompt,
      answer: turn.text,
      speaker: turn.speaker,
      speakerConfidence: turn.speakerConfidence,
      episodeSlug: turn.episodeSlug,
      episodeTitle: turn.episodeTitle,
      episodeDate: turn.episodeDate,
      timestamp: turn.timestamp,
      youtubeUrl: turn.youtubeUrl,
      substackUrl: turn.substackUrl,
      citation: makeCitation(turn),
      score,
    });
  }

  cards.sort((a, b) => b.score - a.score || b.episodeDate.localeCompare(a.episodeDate));
  const out = [];
  for (const c of cards) {
    const cnt = seenEpisodes.get(c.episodeSlug) || 0;
    if (cnt >= 2) continue;
    seenEpisodes.set(c.episodeSlug, cnt + 1);
    out.push(c);
    if (out.length >= limit) break;
  }
  return out;
}

function buildFlashcardPrompt(kind, speaker, episodeTitle) {
  switch (kind) {
    case 'Red Flag':
      return `What interview red flag does ${speaker} warn candidates against?`;
    case 'Product Sense':
      return `How does ${speaker} evaluate Product Sense in an interview?`;
    case 'Case Study':
      return `What makes a PM case study or take-home stand out according to ${speaker}?`;
    case 'What Stands Out':
      return `What separates top candidates from average ones for ${speaker}?`;
    default:
      return `What hiring lesson does ${speaker} share in "${episodeTitle.slice(0, 68)}${episodeTitle.length > 68 ? '…' : ''}"?`;
  }
}

/**
 * Generate a pool of verifiable "Who Said It / Which Year" quiz questions.
 */
export function buildQuizPool(archive, { count = 25 } = {}) {
  const candidates = [];
  const allGuests = [...new Set(
    archive.episodes
      .filter((e) => e.speakerConfidence === 'substack' && !e.guestDisplay.startsWith('Solo'))
      .map((e) => e.guestDisplay.split(',')[0].trim())
      .filter((g) => g.length >= 4 && !g.includes('&'))
  )];

  for (const turn of archive.turns) {
    if (turn.isSponsor || turn.isProbablePromo) continue;
    if (turn.speakerRole !== 'guest' || turn.speakerConfidence !== 'substack') continue;
    if (turn.seconds < 120) continue;
    if (turn.wordCount < 32 || turn.wordCount > 110) continue;
    // Must start cleanly with a capital letter and end cleanly
    if (!/^[A-Z]/.test(turn.text) || !/[.!?"]$/.test(turn.text)) continue;

    const firstName = turn.speaker.split(/\s+/)[0]?.toLowerCase() || '';
    const lastName = turn.speaker.split(/\s+/).slice(-1)[0]?.toLowerCase() || '';
    const lower = turn.text.toLowerCase();
    if (firstName.length > 2 && lower.includes(firstName)) continue;
    if (lastName.length > 2 && lower.includes(lastName)) continue;
    if (/^(Yeah|Yes|No|Right|Totally|Exactly|Um|Uh|Thanks|Thank you|And|But|So|Oh)\b/.test(turn.text)) continue;

    const punchy = /\b(product|growth|pricing|strategy|customer|user|metric|interview|eval|founder|team|roadmap)\b/i.test(turn.text);
    if (!punchy) continue;

    candidates.push(turn);
  }

  const step = Math.max(1, Math.floor(candidates.length / count));
  const picked = [];
  const usedEpisodes = new Set();
  for (let i = 0; i < candidates.length && picked.length < count; i += step) {
    const turn = candidates[i];
    if (usedEpisodes.has(turn.episodeSlug)) continue;
    usedEpisodes.add(turn.episodeSlug);

    const distractors = [];
    let offset = (i * 7 + 3) % allGuests.length;
    while (distractors.length < 3 && distractors.length < allGuests.length - 1) {
      const g = allGuests[offset % allGuests.length];
      if (g !== turn.speaker && !distractors.includes(g)) {
        distractors.push(g);
      }
      offset += 5;
    }

    const choices = [turn.speaker, ...distractors].sort((a, b) => a.localeCompare(b));
    picked.push({
      id: turn.id,
      quote: turn.text,
      correctSpeaker: turn.speaker,
      correctYear: turn.episodeYear,
      choices,
      episodeTitle: turn.episodeTitle,
      episodeDate: turn.episodeDate,
      timestamp: turn.timestamp,
      youtubeUrl: turn.youtubeUrl,
      substackUrl: turn.substackUrl,
    });
  }

  return picked;
}

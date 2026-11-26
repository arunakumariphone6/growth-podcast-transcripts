import fs from 'node:fs';
import path from 'node:path';

const TURN_HEADER_RE = /^\*\*([^*]+)\*\*\s+\((\d{2}:\d{2}:\d{2})\)\s*$/;
const HOST_NAMES = new Set(['aakash gupta', 'akash gupta', 'aakash']);

// Unmarked promo / sponsor read patterns (when <!-- sponsor --> tag is absent)
const UNMARKED_PROMO_RE = new RegExp(
  [
    'bundle\\.a?akashg\\.com',
    'aakashg\\.com\\/bundle',
    'productfaculty\\.com',
    'ai builder fellowship',
    'this episode is brought to you by',
    'brought to you by .{2,40} where you can',
    'slash product growth',
    'get \\d+% off your first',
    'double-check that you are subscribed on youtube, apple, and spotify',
    'aakashg\\.com\\/subscribe',
    'the loop between knowing and doing closes on its own',
    'get a free year of my favorite ai tools',
  ].join('|'),
  'i'
);

/**
 * Convert hh:mm:ss string to integer seconds.
 */
export function timestampToSeconds(ts) {
  const parts = String(ts || '0:0:0').split(':').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

/**
 * Build a YouTube link jumping to the exact timestamp in seconds.
 */
export function buildYoutubeTimestampUrl(youtubeUrl, seconds) {
  if (!youtubeUrl) return '';
  try {
    const url = new URL(youtubeUrl);
    if (seconds > 0) {
      url.searchParams.set('t', `${seconds}s`);
    }
    return url.toString();
  } catch {
    return youtubeUrl;
  }
}

/**
 * Normalize speaker_names confidence category.
 */
export function normalizeSpeakerConfidence(raw) {
  const val = String(raw || '').toLowerCase();
  if (val.includes('substack')) return 'substack';
  if (val.includes('inferred')) return 'inferred';
  return 'none';
}

/**
 * Check if a speaker name refers to the host (Aakash Gupta).
 */
export function isHostSpeaker(speakerName) {
  const clean = String(speakerName || '').trim().toLowerCase();
  return HOST_NAMES.has(clean);
}

/**
 * Resolve clean guest display name, correcting known metadata quirks
 * (e.g., "Messy Reality" in 2024-08-26-messy-reality-of-b2b-pm.md).
 */
export function resolveGuestDisplay(ep) {
  const raw = String(ep.guests || '').trim();
  if (raw && raw !== 'Messy Reality') return raw;
  const titleMatch = String(ep.title || '').match(/\bwith\s+([A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,3})/);
  if (titleMatch && !titleMatch[1].toLowerCase().includes('aakash')) {
    return titleMatch[1].trim();
  }
  return raw || 'Solo (Aakash Gupta)';
}

/**
 * Parse a single episode markdown file into frontmatter metadata + speaker turns.
 */
export function parseEpisodeMarkdown(content, epMeta) {
  const lines = content.split(/\r?\n/);
  let i = 0;

  // Skip YAML frontmatter
  if (lines[0]?.trim() === '---') {
    i = 1;
    while (i < lines.length && lines[i].trim() !== '---') i++;
    i++;
  }

  const turns = [];
  let currentTurn = null;
  let nextIsMarkedSponsor = false;

  const flushTurn = () => {
    if (!currentTurn) return;
    currentTurn.text = currentTurn.lines.join(' ').replace(/\s+/g, ' ').trim();
    delete currentTurn.lines;
    if (currentTurn.text.length > 0) {
      currentTurn.isProbablePromo = !currentTurn.isSponsor && UNMARKED_PROMO_RE.test(currentTurn.text);
      currentTurn.wordCount = currentTurn.text.split(/\s+/).length;
      turns.push(currentTurn);
    }
    currentTurn = null;
  };

  for (; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '<!-- sponsor -->') {
      flushTurn();
      nextIsMarkedSponsor = true;
      continue;
    }

    const match = trimmed.match(TURN_HEADER_RE);
    if (match) {
      flushTurn();
      const speaker = match[1].trim();
      const timestamp = match[2];
      const seconds = timestampToSeconds(timestamp);
      const isSeparated = !speaker.toLowerCase().includes('not separated');
      currentTurn = {
        id: `${epMeta.slug}#${turns.length}`,
        episodeSlug: epMeta.slug,
        episodeTitle: epMeta.title,
        episodeDate: epMeta.date,
        episodeYear: epMeta.year,
        guests: epMeta.guestDisplay,
        speaker,
        speakerRole: !isSeparated ? 'unseparated' : isHostSpeaker(speaker) ? 'host' : 'guest',
        speakerConfidence: epMeta.speakerConfidence,
        timestamp,
        seconds,
        youtubeUrl: buildYoutubeTimestampUrl(epMeta.youtube_url, seconds),
        substackUrl: epMeta.substack_url || '',
        isSponsor: nextIsMarkedSponsor,
        isProbablePromo: false,
        lines: [],
      };
      nextIsMarkedSponsor = false;
      continue;
    }

    if (currentTurn) {
      if (trimmed.length > 0) {
        currentTurn.lines.push(trimmed);
      }
    }
  }
  flushTurn();
  return turns;
}

/**
 * Load the full podcast archive from a repo root containing index.json and episodes/.
 */
export function loadArchive(repoRoot) {
  const indexPath = path.join(repoRoot, 'index.json');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`index.json not found at ${indexPath}`);
  }
  const rawIndex = JSON.parse(fs.readFileSync(indexPath, 'utf8'));

  const episodes = [];
  const allTurns = [];
  const auditIssues = [];

  for (const row of rawIndex) {
    const slug = path.basename(row.file, '.md');
    const filePath = path.join(repoRoot, row.file);
    const speakerConfidence = normalizeSpeakerConfidence(row.speaker_names);
    const guestDisplay = resolveGuestDisplay(row);

    if (row.guests === 'Messy Reality') {
      auditIssues.push({
        severity: 'bug',
        file: row.file,
        issue: `index.json guests field is "Messy Reality" instead of "${guestDisplay}"`,
      });
    }
    if (!row.youtube_url) {
      auditIssues.push({
        severity: 'missing',
        file: row.file,
        issue: 'Missing youtube_url (only Substack URL available)',
      });
    }
    if (speakerConfidence === 'none') {
      auditIssues.push({
        severity: 'quality',
        file: row.file,
        issue: `Speakers are not separated (${row.speaker_names})`,
      });
    }

    const epMeta = {
      ...row,
      slug,
      year: String(row.date || '').slice(0, 4),
      durationSeconds: timestampToSeconds(row.duration),
      speakerConfidence,
      guestDisplay,
      rawGuests: row.guests,
      turnCount: 0,
      sponsorTurnCount: 0,
      promoTurnCount: 0,
    };

    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf8');
      const turns = parseEpisodeMarkdown(content, epMeta);
      epMeta.turnCount = turns.length;
      epMeta.sponsorTurnCount = turns.filter((t) => t.isSponsor).length;
      epMeta.promoTurnCount = turns.filter((t) => t.isProbablePromo).length;
      for (const t of turns) {
        allTurns.push(t);
      }
    } else {
      auditIssues.push({
        severity: 'error',
        file: row.file,
        issue: 'Episode markdown file missing on disk',
      });
    }

    episodes.push(epMeta);
  }

  // Sort newest first by default
  episodes.sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const stats = computeArchiveStats(episodes, allTurns);
  return {
    repoRoot,
    episodes,
    episodesBySlug: new Map(episodes.map((e) => [e.slug, e])),
    turns: allTurns,
    auditIssues,
    stats,
  };
}

function computeArchiveStats(episodes, turns) {
  const byYear = {};
  const speakerBreakdown = { substack: 0, inferred: 0, none: 0 };
  const uniqueGuests = new Set();
  let totalWords = 0;
  let totalDurationSeconds = 0;

  for (const ep of episodes) {
    byYear[ep.year] = (byYear[ep.year] || 0) + 1;
    speakerBreakdown[ep.speakerConfidence] = (speakerBreakdown[ep.speakerConfidence] || 0) + 1;
    totalWords += ep.word_count || 0;
    totalDurationSeconds += ep.durationSeconds || 0;
    if (ep.guestDisplay && !ep.guestDisplay.startsWith('Solo')) {
      for (const g of ep.guestDisplay.split(/,|&|\band\b/i)) {
        const clean = g.trim();
        if (clean) uniqueGuests.add(clean);
      }
    }
  }

  return {
    episodeCount: episodes.length,
    turnCount: turns.length,
    sponsorTurnCount: turns.filter((t) => t.isSponsor).length,
    promoTurnCount: turns.filter((t) => t.isProbablePromo).length,
    guestTurnCount: turns.filter((t) => t.speakerRole === 'guest' && !t.isSponsor && !t.isProbablePromo).length,
    totalWords,
    totalHours: Number((totalDurationSeconds / 3600).toFixed(1)),
    uniqueGuestCount: uniqueGuests.size,
    byYear,
    speakerBreakdown,
    dateRange: {
      min: episodes[episodes.length - 1]?.date || '',
      max: episodes[0]?.date || '',
    },
  };
}

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadArchive } from './parser.mjs';
import { createSearchIndex } from './search.mjs';
import { buildToolRadar } from './tools_radar.mjs';
import {
  DEBATE_TOPICS,
  buildFlashcards,
  buildQuizPool,
  extractFrameworks,
  getDebateViews,
} from './insights.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_REPO_ROOT = path.resolve(__dirname, '../..');

/**
 * Initialize the full Growth Pod Studio engine from a repository root.
 */
export function createStudioEngine(repoRoot = DEFAULT_REPO_ROOT) {
  const startedAt = performance.now();
  const archive = loadArchive(repoRoot);
  const searchIndex = createSearchIndex(archive);
  const toolRadar = buildToolRadar(archive);
  const allFrameworks = extractFrameworks(archive, { limit: 400 });
  const flashcards = buildFlashcards(archive, { limit: 40 });
  const quizPool = buildQuizPool(archive, { count: 30 });
  const bootMs = Math.round(performance.now() - startedAt);

  return {
    bootMs,
    stats: archive.stats,
    auditIssues: archive.auditIssues,
    episodes: archive.episodes,
    toolRadar,
    debateTopics: DEBATE_TOPICS.map(({ id, title, question }) => ({ id, title, question })),
    flashcards,
    quizPool,

    search(query, opts) {
      return searchIndex.search(query, opts);
    },

    recommend(query, opts) {
      return searchIndex.recommendEpisodes(query, opts);
    },

    getFrameworks({ domain = '', query = '', limit = 40 } = {}) {
      const q = query.trim().toLowerCase();
      return allFrameworks
        .filter((f) => (!domain || f.domain.toLowerCase() === domain.toLowerCase()))
        .filter((f) => (!q || f.fullText.toLowerCase().includes(q) || f.episodeTitle.toLowerCase().includes(q) || f.speaker.toLowerCase().includes(q)))
        .slice(0, limit);
    },

    getDebate({ topicId = '', customTopic = '' } = {}) {
      return getDebateViews(searchIndex, { topicId, customTopic });
    },

    getEpisode(slug, { includeSponsors = false } = {}) {
      const ep = archive.episodesBySlug.get(slug);
      if (!ep) return null;
      const turns = archive.turns.filter(
        (t) => t.episodeSlug === slug && (includeSponsors || (!t.isSponsor && !t.isProbablePromo))
      );
      return {
        ...ep,
        turns,
      };
    },
  };
}

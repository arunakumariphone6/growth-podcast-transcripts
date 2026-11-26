# Growth Pod Studio — Architecture & Design Notes

Growth Pod Studio is built as a self-contained, zero-dependency Node.js (`>= 18`) module under `studio/` that indexes the entire `growth-podcast-transcripts` archive directly in memory on startup (~2.3s for 166 episodes / 2.30M words).

## Directory Layout

```text
studio/
├── README.md               # Quickstart, features, CLI reference, attribution
├── ARCHITECTURE.md         # System design, indexing pipeline, API endpoints
├── SHOW_AND_TELL.md        # Ready-to-post GitHub Discussions writeup
├── package.json            # Scripts (`start`, `cli`, `test`)
├── .gitignore
├── server.mjs              # Native `node:http` API + static file server
├── cli.mjs                 # CLI entrypoint (`search`, `recommend`, `tools`, `frameworks`, `debate`, `audit`)
├── lib/
│   ├── parser.mjs          # Parses `index.json` + `episodes/*.md`, filters sponsors/promos, builds `&t=Xs` URLs
│   ├── search.mjs          # In-memory BM25 inverted index + phrase boosting + episode recommender
│   ├── tools_radar.mjs     # Context-disambiguated 2024–2026 AI & PM tool adoption tracker
│   ├── insights.mjs        # Framework extractor, debate perspective matcher, interview flashcards, quiz pool
│   └── engine.mjs          # Unified facade initialized once per process
├── public/
│   ├── index.html          # Single-page studio UI (zero external CDNs)
│   ├── styles.css          # Editorial studio stylesheet
│   └── app.js              # Interactive frontend for all 6 studio tabs
└── test/
    └── studio.test.mjs     # Node `node:test` unit + HTTP route + archive invariant tests
```

## HTTP API Endpoints

| Endpoint | Description |
|---|---|
| `GET /api/health` | Boot timing and episode count |
| `GET /api/overview` | Archive stats, audit issues, debate topics, and 2024→2026 tool radar |
| `GET /api/search?q=...` | BM25 turn search with `year`, `guest`, `includeHost`, `includeSponsors`, `limit` |
| `GET /api/recommend?q=...` | Ranked episode recommendations with top 3 timestamp moments |
| `GET /api/frameworks?domain=...&q=...` | Extracted frameworks filtered by PM domain or keyword |
| `GET /api/debates?topicId=...&custom=...` | Side-by-side guest perspectives on curated or custom topics |
| `GET /api/flashcards` | PM interview flashcards from hiring manager & recruiter turns |
| `GET /api/quiz` | Verified `substack` quote quiz pool |
| `GET /api/episodes` | Filterable list of all 166 episodes |
| `GET /api/episodes/:slug` | Full episode metadata, sponsor credits, and non-sponsor turns |

## Data Integrity & Attribution

- **Sponsor & promo filtering:** Strips all `1,051` turns marked with `<!-- sponsor -->` plus unmarked mid-roll bundle/fellowship promos before computing search rankings, tool radar percentages, frameworks, flashcards, and quiz questions.
- **Speaker confidence:** Preserves `substack`, `inferred`, and `none` labels from frontmatter so users know when to double-check a quote against the linked YouTube audio.
- **License compliance:** Credits *The Growth Podcast with Aakash Gupta*, links back to `https://www.news.aakashg.com`, attaches `&t=<seconds>s` YouTube links, and never re-hosts raw files as a standalone dataset.

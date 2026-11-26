# Growth Pod Studio

A zero-dependency local intelligence studio and CLI built on **The Growth Podcast with Aakash Gupta** (`166` episodes, `24,391` speaker turns, `2.30M` words, `218.4` hours).

## What it does

- **Ask & Search**: BM25 search across all transcripts with `<!-- sponsor -->` and unmarked promo reads filtered out by default, speaker confidence badges (`substack`, `inferred`, `none`), exact YouTube timestamp deep links (`&t=Xs`), and 1-click formatted citations.
- **AI & PM Tool Radar (2024 → 2025 → 2026)**: Context-aware tracker showing how AI & PM tool adoption evolved across 2024, 2025, and 2026 (normalized by episode count per year), with clickable timestamped guest quotes.
- **Episode Recommender**: Describe a product problem and get the top ranked episodes plus the 3 highest-signal jump-in timestamps.
- **Framework Library & Guest Debate Explorer**: Extracts named frameworks and rules of thumb by PM domain, plus side-by-side guest perspectives on debates like *PRDs vs. AI Prototypes*, *Free Tier vs. Paid*, and *When to Invest in AI Evals*.
- **PM Interview Flashcards & Quote Quiz**: Grounded hiring-manager flashcards + a "Who Said It?" quiz built from verified `substack` speaker turns.
- **Episode Atlas & Data Quality Audit**: Browse all 166 episodes in a sponsor-cleaned reader and inspect metadata audit findings.

## Run locally (Node.js 18+, zero `npm install` needed)

Start the web studio:

```bash
node studio/server.mjs
```

Then open [http://127.0.0.1:4173](http://127.0.0.1:4173).

Or use the CLI:

```bash
node studio/cli.mjs search "how should I price AI" --limit 5
node studio/cli.mjs tools --top 15
node studio/cli.mjs recommend "AI evals for agents"
node studio/cli.mjs frameworks "pricing"
node studio/cli.mjs debate prds-vs-prototypes
node studio/cli.mjs audit
```

Run tests:

```bash
node --test studio/test/*.test.mjs
```

## Screenshots

### AI & PM Tool Radar (2024 → 2026)
![AI and PM Tool Radar](screenshots/tool-radar.png)

### Ask & Search (with YouTube Timestamp Deep Links)
![Ask and Search](screenshots/ask-and-search.png)

### Episode Recommender
![Episode Recommender](screenshots/episode-recommender.png)

## Attribution

All transcript content belongs to **The Growth Podcast with Aakash Gupta** ([news.aakashg.com](https://www.news.aakashg.com)) and the speakers who said it, used under the terms of [`LICENSE`](../LICENSE). Transcripts are machine-made; verify quotes against the linked YouTube timestamps before publishing.

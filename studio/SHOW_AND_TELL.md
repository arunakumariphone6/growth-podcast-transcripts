# Show & Tell Draft: Growth Pod Studio

> **Post target:** [Discussions → Show and tell](https://github.com/aakashg/growth-podcast-transcripts/discussions/categories/show-and-tell)

---

### Title
**Growth Pod Studio — Zero-Dependency Local Search, 2024→2026 AI Tool Radar, Episode Recommender & PM Interview Studio**

### Body

I built **Growth Pod Studio**, a local web app + CLI that turns the entire [`growth-podcast-transcripts`](https://github.com/aakashg/growth-podcast-transcripts) archive (**166 episodes · 24,391 turns · 2.30M words · 218.4 hours**) into an instant, sponsor-cleaned research & practice workspace—with **zero `npm install`, zero API keys, and ~2.5s cold start** on Node.js.

#### What’s inside
1. **Ask & Search (`BM25` + Phrase Boosting)** — Searches across 24,391 speaker turns while filtering out the 1,051 `<!-- sponsor -->` reads (plus 45 unmarked mid-roll promo reads). Every result carries speaker-map confidence (`substack`, `inferred`, `none`), a direct `youtube_url&t=Xs` link to the exact second, and 1-click attribution copy.
2. **AI & PM Tool Radar (2024 → 2025 → 2026)** — Normalized (% of non-sponsor episodes per year) tracker with context-disambiguated matching. Some highlights straight from the 166 episodes:
   - **Claude**: `21.6%` (2024) → `51.9%` (2025) → **`86.0%`** (2026) (`+64.4%`)
   - **MCP (Model Context Protocol)**: `0%` (2024) → `20.3%` (2025) → **`60.0%`** (2026) (`+60.0%`)
   - **Cursor**: `5.4%` (2024) → `45.6%` (2025) → **`62.0%`** (2026) (`+56.6%`)
   - **Claude Code**: `0%` (2024) → `8.9%` (2025) → **`48.0%`** (2026) (`+48.0%`)
   - **Lovable**: `0%` (2024) → `40.5%` (2025) → `34.0%` (2026) (`+34.0%`)
   - **ChatGPT**: steady across all three years (`59.5%` → `62.0%` → `64.0%`)
   Click any tool in the UI to read timestamped guest quotes explaining how they use it.
3. **"Which Episode Should I Watch?" Recommender** — Ranks episodes by guest-turn density + title/subtitle relevance and surfaces the top 3 jump-in timestamps per episode.
4. **Framework Library & Guest Debate Explorer** — Extracts named PM frameworks and rules of thumb by domain (*Pricing*, *Positioning*, *Growth & PLG*, *AI Agents & Evals*, *Strategy*, *Hiring*), plus side-by-side guest perspectives on debates like *PRDs vs. AI Prototypes* or *Free Tier vs. Paid*.
5. **PM Interview Flashcards & Quote Quiz** — Interactive hiring-manager flashcards + a *"Who Said It?"* quiz drawn from verified `substack` turns.
6. **Episode Atlas & Repo Audit** — Full sponsor-cleaned transcript reader and an automated metadata audit (surfacing small upstream quirks like `guests: "Messy Reality"` on `2024-08-26-messy-reality-of-b2b-pm.md` and 1 episode missing `youtube_url`).

#### Try it locally

```bash
git clone https://github.com/arunakumariphone6/growth-podcast-transcripts
cd growth-podcast-transcripts
node studio/server.mjs
# -> http://127.0.0.1:4173
```

Or via CLI:

```bash
node studio/cli.mjs search "how should I price AI" --limit 5
node studio/cli.mjs tools --top 15
node studio/cli.mjs recommend "AI evals for agents"
node studio/cli.mjs audit
```

---
Built on **The Growth Podcast with Aakash Gupta** ([news.aakashg.com](https://www.news.aakashg.com)).

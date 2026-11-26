const state = {
  overview: null,
  selectedToolId: null,
  flashcards: [],
  flashcardIdx: 0,
  flashcardRevealed: false,
  quizQuestions: [],
  quizIdx: 0,
  quizCorrect: 0,
  quizAnswered: 0,
  quizLocked: false,
  atlasEpisodes: [],
  selectedSlug: null,
};

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function highlightText(text, query) {
  let safe = esc(text);
  const terms = String(query || '')
    .replace(/"/g, '')
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  if (terms.length === 0) return safe;
  const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return safe.replace(pattern, '<mark>$1</mark>');
}

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2200);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied quote + attribution');
  } catch {
    showToast('Copy failed — select manually');
  }
}

function confidenceBadge(conf) {
  if (conf === 'substack') return '<span class="badge substack" title="Speaker names from Substack map">substack verified</span>';
  if (conf === 'inferred') return '<span class="badge inferred" title="Speaker inferred from intro; verify audio">inferred speaker</span>';
  return '<span class="badge" title="YouTube captions; speakers not separated">unseparated captions</span>';
}

function renderQuoteCard(item, query = '') {
  const speakerLabel =
    item.speaker === 'Speakers (not separated)' && item.guests
      ? `${item.guests} (unseparated)`
      : item.speaker;
  const ytBtn = item.youtubeUrl
    ? `<a class="yt-link" href="${esc(item.youtubeUrl)}" target="_blank" rel="noreferrer">▶ Watch ${esc(item.timestamp)}</a>`
    : `<a class="yt-link" href="${esc(item.substackUrl)}" target="_blank" rel="noreferrer">Substack ↗</a>`;

  return `
    <article class="quote-card">
      <div class="quote-meta">
        <div>
          <span class="speaker-tag">${esc(speakerLabel)}</span>
          <span class="muted" style="margin-left:0.4rem;">${esc(item.episodeDate)}</span>
        </div>
        <div class="badges">
          ${confidenceBadge(item.speakerConfidence)}
          ${item.score !== undefined ? `<span class="badge">score ${esc(item.score)}</span>` : ''}
        </div>
      </div>
      <div class="quote-body">${highlightText(item.excerpt, query)}</div>
      <div class="quote-footer">
        <span>${esc(item.episodeTitle)}</span>
        <div class="actions-inline">
          ${ytBtn}
          <button type="button" class="btn-secondary copy-btn" data-copy="${esc(`"${item.excerpt}" — ${item.citation}`)}">Copy Citation</button>
        </div>
      </div>
    </article>
  `;
}

// Navigation tabs
document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

// Delegated copy handler
document.body.addEventListener('click', (e) => {
  const copyBtn = e.target.closest('.copy-btn');
  if (copyBtn) {
    copyText(copyBtn.dataset.copy || '');
  }
});

// 1. SEARCH
async function runSearch(query) {
  const q = query ?? document.getElementById('search-input').value;
  const year = document.getElementById('search-year').value;
  const guest = document.getElementById('search-guest').value;
  const includeHost = document.getElementById('search-include-host').checked;
  const includeSponsors = document.getElementById('search-include-sponsors').checked;

  const container = document.getElementById('search-results');
  if (!q.trim()) {
    container.innerHTML = '<div class="card"><p class="muted">Enter a question or pick one of the topic chips above.</p></div>';
    return;
  }
  container.innerHTML = '<div class="card"><p class="muted">Searching 24,391 speaker turns…</p></div>';

  const params = new URLSearchParams({ q, year, guest, includeHost, includeSponsors, limit: '25' });
  const res = await fetch(`/api/search?${params}`);
  const data = await res.json();

  if (!data.results.length) {
    container.innerHTML = '<div class="card"><p class="muted">No matching passages found. Try simpler plain words a guest would say out loud.</p></div>';
    return;
  }
  container.innerHTML = data.results.map((r) => renderQuoteCard(r, q)).join('');
}

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  runSearch();
});

document.querySelectorAll('#search-chips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.getElementById('search-input').value = chip.dataset.q;
    runSearch(chip.dataset.q);
  });
});

// 2. TOOL RADAR
function renderToolRadar() {
  const catFilter = document.getElementById('tool-category-filter').value;
  const tools = state.overview.toolRadar.tools.filter((t) => !catFilter || t.category === catFilter);
  const listEl = document.getElementById('tools-table');

  listEl.innerHTML = tools
    .map((t) => {
      const deltaLabel = `${t.delta2024To2026Pct > 0 ? '+' : ''}${t.delta2024To2026Pct}% vs '24`;
      return `
        <div class="tool-row ${state.selectedToolId === t.id ? 'active' : ''}" data-tool-id="${esc(t.id)}">
          <div class="tool-row-top">
            <div>
              <strong>${esc(t.name)}</strong>
              <span class="badge" style="margin-left:0.35rem;">${esc(t.category)}</span>
            </div>
            <div class="badges">
              <span class="badge">${t.totalEpisodes} eps</span>
              <span class="badge ${t.trend}">${esc(deltaLabel)}</span>
            </div>
          </div>
          <div class="bars">
            ${['2024', '2025', '2026']
              .map(
                (yr) => `
              <div class="bar-line">
                <span>${yr}</span>
                <div class="bar-track"><div class="bar-fill y${yr}" style="width:${Math.min(100, t.pctByYear[yr])}%"></div></div>
                <span>${t.pctByYear[yr]}%</span>
              </div>`
              )
              .join('')}
          </div>
        </div>
      `;
    })
    .join('');

  listEl.querySelectorAll('.tool-row').forEach((row) => {
    row.addEventListener('click', () => {
      state.selectedToolId = row.dataset.toolId;
      renderToolRadar();
      renderToolDetail();
    });
  });
}

function renderToolDetail() {
  const detailEl = document.getElementById('tool-detail');
  const tool = state.overview.toolRadar.tools.find((t) => t.id === state.selectedToolId);
  if (!tool) {
    detailEl.innerHTML = '<p class="muted">Select a tool on the left to inspect guest quotes and YouTube timestamps.</p>';
    return;
  }
  detailEl.innerHTML = `
    <h3>${esc(tool.name)}</h3>
    <p class="muted">
      Mentioned in <strong>${tool.totalEpisodes}</strong> episodes (${tool.totalMentions} non-sponsor mentions):
      2024: ${tool.episodesByYear['2024']} eps (${tool.pctByYear['2024']}%) ·
      2025: ${tool.episodesByYear['2025']} eps (${tool.pctByYear['2025']}%) ·
      2026: ${tool.episodesByYear['2026']} eps (${tool.pctByYear['2026']}%)
    </p>
    <div class="results-list">
      ${tool.quotes.map((q) => renderQuoteCard(q, tool.name)).join('')}
    </div>
  `;
}

document.getElementById('tool-category-filter').addEventListener('change', renderToolRadar);

// 3. RECOMMENDER
async function runRecommend(query) {
  const q = query ?? document.getElementById('recommend-input').value;
  const year = document.getElementById('recommend-year').value;
  const container = document.getElementById('recommend-results');
  if (!q.trim()) return;
  container.innerHTML = '<div class="card"><p class="muted">Finding best episodes…</p></div>';

  const params = new URLSearchParams({ q, year, limit: '8' });
  const res = await fetch(`/api/recommend?${params}`);
  const data = await res.json();

  if (!data.episodes.length) {
    container.innerHTML = '<div class="card"><p class="muted">No matching episodes found.</p></div>';
    return;
  }

  container.innerHTML = data.episodes
    .map(
      (ep, i) => `
      <article class="quote-card">
        <div class="quote-meta">
          <div>
            <span class="badge steady">#${i + 1} Match</span>
            <strong style="margin-left:0.4rem;">${esc(ep.title)}</strong>
          </div>
          <div class="badges">
            ${confidenceBadge(ep.speakerConfidence)}
            <span class="badge">${esc(ep.date)} · ${esc(ep.duration)}</span>
          </div>
        </div>
        <p class="muted">${esc(ep.subtitle || '')} — Guest: <strong>${esc(ep.guests)}</strong></p>
        <div style="display:grid; gap:0.5rem;">
          ${ep.moments
            .map(
              (m) => `
            <div class="card-inset" style="padding:0.65rem 0.8rem;">
              <div style="display:flex; justify-content:space-between; gap:0.5rem; margin-bottom:0.25rem; font-size:0.84rem;">
                <strong>${esc(m.speaker)}</strong>
                ${m.youtubeUrl ? `<a class="yt-link" href="${esc(m.youtubeUrl)}" target="_blank" rel="noreferrer">▶ ${esc(m.timestamp)}</a>` : ''}
              </div>
              <div style="font-size:0.88rem;">${highlightText(m.excerpt, q)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </article>
    `
    )
    .join('');
}

document.getElementById('recommend-form').addEventListener('submit', (e) => {
  e.preventDefault();
  runRecommend();
});

document.querySelectorAll('#recommend-chips .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    document.getElementById('recommend-input').value = chip.dataset.q;
    runRecommend(chip.dataset.q);
  });
});

// 4. FRAMEWORKS & DEBATES
async function loadFrameworks() {
  const q = document.getElementById('fw-query').value;
  const domain = document.getElementById('fw-domain').value;
  const params = new URLSearchParams({ q, domain, limit: '25' });
  const res = await fetch(`/api/frameworks?${params}`);
  const data = await res.json();
  const el = document.getElementById('frameworks-list');
  el.innerHTML = data.items
    .map(
      (f) => `
      <article class="card-inset">
        <div class="quote-meta">
          <strong>${esc(f.speaker)} <span class="muted">(${esc(f.episodeDate)})</span></strong>
          <span class="badge steady">${esc(f.domain)}</span>
        </div>
        <div class="quote-body">${highlightText(f.excerpt, q)}</div>
        <div class="quote-footer">
          <span>${esc(f.episodeTitle)}</span>
          <div class="actions-inline">
            ${f.youtubeUrl ? `<a class="yt-link" href="${esc(f.youtubeUrl)}" target="_blank" rel="noreferrer">▶ ${esc(f.timestamp)}</a>` : ''}
            <button type="button" class="btn-secondary copy-btn" data-copy="${esc(`"${f.excerpt}" — ${f.citation}`)}">Copy</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

document.getElementById('fw-query').addEventListener('input', loadFrameworks);
document.getElementById('fw-domain').addEventListener('change', loadFrameworks);

async function loadDebate() {
  const topicId = document.getElementById('debate-select').value;
  const custom = document.getElementById('debate-custom').value;
  const params = new URLSearchParams({ topicId, custom });
  const res = await fetch(`/api/debates?${params}`);
  const data = await res.json();
  const v = data.view;
  document.getElementById('debate-view').innerHTML = `
    <p style="font-weight:600; margin:0.5rem 0 0.75rem;">${esc(v.question)}</p>
    <div class="debate-columns">
      <div class="debate-side">
        <h4>${esc(v.sideA.label)}</h4>
        <div class="results-list">${v.sideA.quotes.map((q) => renderQuoteCard(q)).join('')}</div>
      </div>
      <div class="debate-side">
        <h4>${esc(v.sideB.label)}</h4>
        <div class="results-list">${v.sideB.quotes.map((q) => renderQuoteCard(q)).join('')}</div>
      </div>
    </div>
  `;
}

document.getElementById('debate-select').addEventListener('change', () => {
  document.getElementById('debate-custom').value = '';
  loadDebate();
});
document.getElementById('debate-go').addEventListener('click', loadDebate);

// 5. FLASHCARDS & QUIZ
function renderFlashcard() {
  const stage = document.getElementById('flashcard-stage');
  const cards = state.flashcards;
  if (!cards.length) return;
  const card = cards[state.flashcardIdx];
  document.getElementById('fc-counter').textContent = `${state.flashcardIdx + 1} / ${cards.length}`;

  stage.innerHTML = `
    <div>
      <div class="badges" style="margin-bottom:0.6rem;">
        <span class="badge steady">${esc(card.kind)}</span>
        ${confidenceBadge(card.speakerConfidence)}
      </div>
      <h3>${esc(card.prompt)}</h3>
      ${
        state.flashcardRevealed
          ? `<div class="quote-body" style="background:#fff; padding:0.85rem; border-radius:8px; border:1px solid var(--border); margin-top:0.75rem;">
               ${esc(card.answer)}
             </div>`
          : `<p class="muted" style="margin-top:1rem;">Think through your answer, then reveal what ${esc(card.speaker)} said.</p>`
      }
    </div>
    <div class="quote-footer">
      <span>${esc(card.episodeTitle)} (${esc(card.episodeDate)})</span>
      <div class="actions-inline">
        <button id="fc-toggle" type="button" class="btn-primary">${state.flashcardRevealed ? 'Hide Answer' : 'Reveal Guest Answer'}</button>
        ${card.youtubeUrl ? `<a class="yt-link" href="${esc(card.youtubeUrl)}" target="_blank" rel="noreferrer">▶ ${esc(card.timestamp)}</a>` : ''}
      </div>
    </div>
  `;
  document.getElementById('fc-toggle').addEventListener('click', () => {
    state.flashcardRevealed = !state.flashcardRevealed;
    renderFlashcard();
  });
}

document.getElementById('fc-prev').addEventListener('click', () => {
  state.flashcardIdx = (state.flashcardIdx - 1 + state.flashcards.length) % state.flashcards.length;
  state.flashcardRevealed = false;
  renderFlashcard();
});
document.getElementById('fc-next').addEventListener('click', () => {
  state.flashcardIdx = (state.flashcardIdx + 1) % state.flashcards.length;
  state.flashcardRevealed = false;
  renderFlashcard();
});

function renderQuiz() {
  const stage = document.getElementById('quiz-stage');
  const qs = state.quizQuestions;
  if (!qs.length) return;
  const q = qs[state.quizIdx];
  document.getElementById('quiz-score').textContent = `Score: ${state.quizCorrect} / ${state.quizAnswered}`;

  stage.innerHTML = `
    <div class="card-inset">
      <div class="badges" style="margin-bottom:0.5rem;">
        <span class="badge">Question ${state.quizIdx + 1} of ${qs.length}</span>
        <span class="badge">${esc(q.correctYear)}</span>
      </div>
      <blockquote style="margin:0; font-size:0.95rem; font-style:italic;">“${esc(q.quote)}”</blockquote>
    </div>
    <div class="quiz-choices">
      ${q.choices
        .map((c) => `<button type="button" class="quiz-choice" data-choice="${esc(c)}">${esc(c)}</button>`)
        .join('')}
    </div>
    <div id="quiz-feedback"></div>
  `;

  stage.querySelectorAll('.quiz-choice').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.quizLocked) return;
      state.quizLocked = true;
      state.quizAnswered++;
      const picked = btn.dataset.choice;
      const isRight = picked === q.correctSpeaker;
      if (isRight) state.quizCorrect++;

      stage.querySelectorAll('.quiz-choice').forEach((b) => {
        b.disabled = true;
        if (b.dataset.choice === q.correctSpeaker) b.classList.add('correct');
        else if (b === btn) b.classList.add('wrong');
      });

      document.getElementById('quiz-score').textContent = `Score: ${state.quizCorrect} / ${state.quizAnswered}`;
      document.getElementById('quiz-feedback').innerHTML = `
        <div class="quote-footer" style="margin-top:0.5rem;">
          <span>${isRight ? 'Correct!' : `Actually: <strong>${esc(q.correctSpeaker)}</strong>`} — ${esc(q.episodeTitle)}</span>
          <div class="actions-inline">
            ${q.youtubeUrl ? `<a class="yt-link" href="${esc(q.youtubeUrl)}" target="_blank" rel="noreferrer">▶ ${esc(q.timestamp)}</a>` : ''}
            <button type="button" id="quiz-next" class="btn-primary">Next Quote →</button>
          </div>
        </div>
      `;
      document.getElementById('quiz-next').addEventListener('click', () => {
        state.quizIdx = (state.quizIdx + 1) % qs.length;
        state.quizLocked = false;
        renderQuiz();
      });
    });
  });
}

// 6. ATLAS & AUDIT
function renderAudit() {
  const s = state.overview.stats;
  document.getElementById('audit-summary').innerHTML = `
    <div class="audit-stat"><strong>${s.episodeCount}</strong><span class="muted">Episodes (${s.dateRange.min} → ${s.dateRange.max})</span></div>
    <div class="audit-stat"><strong>${s.turnCount.toLocaleString()}</strong><span class="muted">Speaker Turns (${s.guestTurnCount.toLocaleString()} clean guest)</span></div>
    <div class="audit-stat"><strong>${s.sponsorTurnCount + s.promoTurnCount}</strong><span class="muted">Sponsor/Promo Turns Filtered (${s.sponsorTurnCount} tagged + ${s.promoTurnCount} detected)</span></div>
    <div class="audit-stat"><strong>${s.speakerBreakdown.substack} / ${s.speakerBreakdown.inferred} / ${s.speakerBreakdown.none}</strong><span class="muted">substack / inferred / unseparated</span></div>
  `;
  document.getElementById('audit-issues').innerHTML = state.overview.auditIssues
    .map((i) => `<div><span class="badge ${i.severity === 'bug' ? 'cooling' : 'inferred'}">${esc(i.severity)}</span> <code>${esc(i.file)}</code> — ${esc(i.issue)}</div>`)
    .join('');
}

async function loadAtlas() {
  const q = document.getElementById('atlas-search').value;
  const year = document.getElementById('atlas-year').value;
  const confidence = document.getElementById('atlas-confidence').value;
  const params = new URLSearchParams({ q, year, confidence });
  const res = await fetch(`/api/episodes?${params}`);
  const data = await res.json();
  state.atlasEpisodes = data.episodes;

  const listEl = document.getElementById('atlas-list');
  listEl.innerHTML = data.episodes
    .map(
      (ep) => `
      <div class="atlas-item ${state.selectedSlug === ep.slug ? 'active' : ''}" data-slug="${esc(ep.slug)}">
        <div style="display:flex; justify-content:space-between; gap:0.5rem;">
          <strong>${esc(ep.title)}</strong>
          <span class="badge">${esc(ep.date)}</span>
        </div>
        <div class="muted" style="margin:0.2rem 0 0;">
          Guest: ${esc(ep.guestDisplay)} · ${esc(ep.duration)} · ${confidenceBadge(ep.speakerConfidence)}
        </div>
      </div>
    `
    )
    .join('');

  listEl.querySelectorAll('.atlas-item').forEach((item) => {
    item.addEventListener('click', () => loadEpisodeReader(item.dataset.slug));
  });
}

async function loadEpisodeReader(slug) {
  state.selectedSlug = slug;
  const reader = document.getElementById('episode-reader');
  reader.innerHTML = '<p class="muted">Loading transcript…</p>';
  const res = await fetch(`/api/episodes/${encodeURIComponent(slug)}`);
  const data = await res.json();
  const ep = data.episode;
  const sponsorsHtml = Array.isArray(ep.sponsors) && ep.sponsors.length
    ? `<p class="muted" style="margin-top:-0.35rem;">Sponsors: ${ep.sponsors.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noreferrer">${esc(s.name)}</a>`).join(' · ')}</p>`
    : '';
  reader.innerHTML = `
    <h3>${esc(ep.title)}</h3>
    <p class="muted">${esc(ep.date)} · Guest: <strong>${esc(ep.guestDisplay)}</strong> · ${ep.turns.length} non-sponsor turns
      ${ep.youtube_url ? `· <a href="${esc(ep.youtube_url)}" target="_blank" rel="noreferrer">YouTube ↗</a>` : ''}
      ${ep.substack_url ? `· <a href="${esc(ep.substack_url)}" target="_blank" rel="noreferrer">Substack ↗</a>` : ''}
    </p>
    ${sponsorsHtml}
    ${ep.turns
      .map(
        (t) => `
      <div class="turn-block">
        <div style="display:flex; justify-content:space-between; font-size:0.84rem; margin-bottom:0.2rem;">
          <strong>${esc(t.speaker)}</strong>
          ${t.youtubeUrl ? `<a class="yt-link" href="${esc(t.youtubeUrl)}" target="_blank" rel="noreferrer">▶ ${esc(t.timestamp)}</a>` : `<span>${esc(t.timestamp)}</span>`}
        </div>
        <div style="font-size:0.9rem;">${esc(t.text)}</div>
      </div>
    `
      )
      .join('')}
  `;
}

document.getElementById('atlas-search').addEventListener('input', loadAtlas);
document.getElementById('atlas-year').addEventListener('change', loadAtlas);
document.getElementById('atlas-confidence').addEventListener('change', loadAtlas);

// INIT
async function init() {
  const [overviewRes, fcRes, quizRes] = await Promise.all([
    fetch('/api/overview'),
    fetch('/api/flashcards'),
    fetch('/api/quiz'),
  ]);
  state.overview = await overviewRes.json();
  state.flashcards = (await fcRes.json()).cards;
  state.quizQuestions = (await quizRes.json()).questions;

  const s = state.overview.stats;
  document.getElementById('hero-stats').innerHTML = `
    <span class="stat-pill">${s.episodeCount} episodes</span>
    <span class="stat-pill">${s.totalHours} hrs</span>
    <span class="stat-pill">${(s.totalWords / 1e6).toFixed(2)}M words</span>
    <span class="stat-pill">${s.uniqueGuestCount} guests</span>
  `;

  // Categories for tool radar
  const cats = [...new Set(state.overview.toolRadar.tools.map((t) => t.category))];
  const catSel = document.getElementById('tool-category-filter');
  for (const c of cats) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    catSel.appendChild(opt);
  }
  state.selectedToolId = state.overview.toolRadar.tools[1]?.id || state.overview.toolRadar.tools[0]?.id;
  renderToolRadar();
  renderToolDetail();

  // Debates dropdown
  const debSel = document.getElementById('debate-select');
  for (const t of state.overview.debateTopics) {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.title;
    debSel.appendChild(opt);
  }

  runSearch('how should I price AI');
  document.getElementById('search-input').value = 'how should I price AI';
  runRecommend('AI evals observability traces agents');
  document.getElementById('recommend-input').value = 'AI evals observability traces agents';
  loadFrameworks();
  loadDebate();
  renderFlashcard();
  renderQuiz();
  renderAudit();
  loadAtlas();
}

init();

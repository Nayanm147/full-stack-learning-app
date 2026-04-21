/* ════════════════════════════════════════════════
   PrepMaster — app.js
   Full quiz engine with all learning features
════════════════════════════════════════════════ */

// ── Topic metadata ─────────────────────────────
const TOPICS = {
  devops:     { label: 'DevOps',               icon: '⚙️',  color: '#f97316' },
  html_css:   { label: 'HTML & CSS',           icon: '🎨',  color: '#ec4899' },
  java:       { label: 'Java',                 icon: '☕',  color: '#f59e0b' },
  javascript: { label: 'JavaScript & Node.js', icon: '🟡',  color: '#facc15' },
  mongodb:    { label: 'MongoDB',              icon: '🍃',  color: '#4ade80' },
  spring:     { label: 'Spring Boot',          icon: '🌱',  color: '#22d3ee' },
  typescript: { label: 'TypeScript',           icon: '🔷',  color: '#6366f1' },
};

// ── State ──────────────────────────────────────
let state = {
  topic: null,
  mode: 'practice',         // practice | timed | exam
  questions: [],            // shuffled question list
  currentIdx: 0,
  score: 0,
  streak: 0,
  bestStreak: 0,
  answers: [],              // {q, chosen, correct, isCorrect, skipped}
  timerInterval: null,
  timerSecs: 20,
  timerLeft: 20,
  sessionStart: null,
};

// ── Storage helpers ───────────────────────────
const LS = {
  get(k, def = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

function getStats()     { return LS.get('pm_stats', {}); }
function saveStats(s)   { LS.set('pm_stats', s); }
function getBookmarks() { return LS.get('pm_bookmarks', []); }
function saveBookmarks(b){ LS.set('pm_bookmarks', b); }
function getHistory()   { return LS.get('pm_history', []); }
function saveHistory(h) { LS.set('pm_history', h); }
function getWrong()     { return LS.get('pm_wrong', []); }
function saveWrong(w)   { LS.set('pm_wrong', w); }

// ── Utilities ─────────────────────────────────
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById(id);
  if (el) { el.classList.add('active'); el.scrollTop = 0; }
  if (id === 'screen-home')      renderHome();
  if (id === 'screen-stats')     renderStats();
  if (id === 'screen-bookmarks') renderBookmarks();
  if (id === 'screen-flashcards') renderFlashcardConfig();
}

// ── HOME RENDER ───────────────────────────────
function renderHome() {
  const grid = document.getElementById('topics-grid');
  const stats = getStats();
  grid.innerHTML = Object.entries(TOPICS).map(([key, meta]) => {
    const qs = QUESTIONS_DB[key] || [];
    const topicStats = stats[key] || { attempted: 0, correct: 0 };
    const pct = topicStats.attempted ? Math.round((topicStats.correct / topicStats.attempted) * 100) : 0;
    return `
      <div class="topic-card" onclick="openConfig('${key}')"
           style="--tc-color:${meta.color}">
        <div class="topic-icon">${meta.icon}</div>
        <div class="topic-name">${meta.label}</div>
        <div class="topic-count">${qs.length} questions</div>
        <div class="topic-prog-bar">
          <div class="topic-prog-fill" style="width:${pct}%;background:${meta.color}"></div>
        </div>
        <div class="topic-prog-pct">${pct ? pct + '% accuracy' : 'Not started'}</div>
      </div>`;
  }).join('');
}

// ── CONFIG SCREEN ─────────────────────────────
function openConfig(topicKey) {
  state.topic = topicKey;
  const meta = TOPICS[topicKey];
  const qs = QUESTIONS_DB[topicKey] || [];
  document.getElementById('config-title').textContent = meta.label + ' Quiz';
  document.getElementById('config-icon').textContent = meta.icon;
  document.getElementById('config-name').textContent = meta.label;
  document.getElementById('config-count').textContent = qs.length + ' questions available';
  document.getElementById('config-banner').style.background =
    `linear-gradient(135deg, ${meta.color}22, ${meta.color}08)`;
  document.getElementById('config-banner').style.border = `1px solid ${meta.color}44`;

  const slider = document.getElementById('q-count-slider');
  slider.max = Math.min(qs.length, 50);
  slider.value = Math.min(10, qs.length);
  updateQCount(slider.value);

  // reset mode buttons
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('[data-mode="practice"]').classList.add('active');
  state.mode = 'practice';

  showScreen('screen-config');
}

function updateQCount(v) {
  document.getElementById('q-count-val').textContent = v;
}

function selectMode(btn) {
  document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  state.mode = btn.dataset.mode;
}

// ── START QUIZ ────────────────────────────────
function startQuiz() {
  const count = parseInt(document.getElementById('q-count-slider').value);
  const doShuffle = document.getElementById('shuffle-toggle').checked;
  let qs = [...(QUESTIONS_DB[state.topic] || [])];
  if (doShuffle) qs = shuffle(qs);
  qs = qs.slice(0, count);
  launchQuiz(qs, state.topic, state.mode);
}

function startRandomMixed() {
  let all = [];
  Object.entries(QUESTIONS_DB).forEach(([key, qs]) => {
    qs.forEach(q => all.push({ ...q, _topic: key }));
  });
  all = shuffle(all).slice(0, 30);
  state.topic = 'mixed';
  state.mode = 'practice';
  launchQuiz(all, 'mixed', 'practice');
}

function startWeakSpots() {
  const wrong = getWrong();
  if (!wrong.length) {
    alert('No wrong answers recorded yet. Complete some quizzes first!');
    return;
  }
  state.topic = 'weakspots';
  state.mode = 'practice';
  launchQuiz(shuffle(wrong).slice(0, 20), 'weakspots', 'practice');
}

function startTimedChallenge() {
  let all = [];
  Object.entries(QUESTIONS_DB).forEach(([key, qs]) => {
    qs.forEach(q => all.push({ ...q, _topic: key }));
  });
  all = shuffle(all).slice(0, 30);
  state.topic = 'timed_challenge';
  state.mode = 'timed';
  launchQuiz(all, 'timed_challenge', 'timed');
}

function launchQuiz(questions, topicKey, mode) {
  clearTimer();
  state.questions = questions;
  state.currentIdx = 0;
  state.score = 0;
  state.streak = 0;
  state.bestStreak = 0;
  state.answers = [];
  state.mode = mode;
  state.topic = topicKey;
  state.sessionStart = Date.now();

  document.getElementById('timer-bar-wrap').style.display = mode === 'timed' ? 'block' : 'none';
  document.getElementById('feedback-panel').style.display = 'none';
  document.getElementById('exam-next-wrap').style.display = 'none';

  showScreen('screen-quiz');
  renderQuestion();
}

// ── RENDER QUESTION ────────────────────────────
function renderQuestion() {
  clearTimer();
  const q = state.questions[state.currentIdx];
  const total = state.questions.length;
  const idx = state.currentIdx;

  // Progress
  document.getElementById('quiz-meta').textContent = `Q ${idx + 1} of ${total}`;
  document.getElementById('progress-bar').style.width = `${((idx) / total) * 100}%`;
  document.getElementById('quiz-score-badge').textContent = `✓ ${state.score}`;

  // Streak
  const streakEl = document.getElementById('streak-badge');
  if (state.streak >= 3) {
    streakEl.style.display = 'inline-flex';
    document.getElementById('streak-count').textContent = state.streak;
  } else {
    streakEl.style.display = 'none';
  }

  // Bookmark state
  const bmarks = getBookmarks();
  const isBookmarked = bmarks.some(b => b.question === q.question);
  const bBtn = document.getElementById('bookmark-btn');
  bBtn.classList.toggle('bookmarked', isBookmarked);
  bBtn.title = isBookmarked ? 'Remove bookmark' : 'Bookmark this question';

  // Question text
  document.getElementById('q-num').textContent = `Question ${idx + 1}`;
  document.getElementById('q-text').textContent = q.question;

  // Options
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const optList = document.getElementById('options-list');
  optList.innerHTML = q.options.map((opt, i) => `
    <button class="option-btn" onclick="selectAnswer(${i})" data-idx="${i}">
      <span class="opt-letter">${letters[i]}</span>
      <span class="opt-text">${escapeHtml(opt)}</span>
    </button>
  `).join('');

  // Hide feedback / exam-next
  document.getElementById('feedback-panel').style.display = 'none';
  document.getElementById('exam-next-wrap').style.display = 'none';

  // Question card animation
  const card = document.getElementById('question-card');
  card.style.animation = 'none';
  requestAnimationFrame(() => { card.style.animation = 'slideIn 0.3s ease'; });

  // Start timer if timed
  if (state.mode === 'timed') startTimer();
}

// ── TIMER ─────────────────────────────────────
function startTimer() {
  state.timerLeft = 20;
  const bar = document.getElementById('timer-bar');
  const count = document.getElementById('timer-count');
  bar.style.transition = 'none';
  bar.style.width = '100%';
  bar.className = 'timer-bar';

  requestAnimationFrame(() => {
    bar.style.transition = 'width 1s linear, background 1s linear';
    state.timerInterval = setInterval(() => {
      state.timerLeft--;
      const pct = (state.timerLeft / 20) * 100;
      bar.style.width = pct + '%';
      count.textContent = state.timerLeft;
      if (state.timerLeft <= 7) bar.className = 'timer-bar danger';
      else if (state.timerLeft <= 12) bar.className = 'timer-bar warning';
      if (state.timerLeft <= 0) {
        clearTimer();
        timeUp();
      }
    }, 1000);
  });
}

function clearTimer() {
  if (state.timerInterval) { clearInterval(state.timerInterval); state.timerInterval = null; }
}

function timeUp() {
  const q = state.questions[state.currentIdx];
  state.answers.push({ q: q.question, chosen: null, correct: q.correct, isCorrect: false, skipped: true, topic: q._topic || state.topic });
  state.streak = 0;
  recordWrong(q);
  disableOptions();
  highlightCorrect(q.correct, q.options);
  if (state.mode === 'practice') {
    showFeedback(false, null, q.correct);
  } else {
    showExamNext();
  }
}

// ── SELECT ANSWER ──────────────────────────────
function selectAnswer(idx) {
  clearTimer();
  const q = state.questions[state.currentIdx];
  const chosen = q.options[idx];
  const isCorrect = chosen.trim() === q.correct.trim();

  disableOptions();
  highlightAnswer(idx, isCorrect, q.correct, q.options);

  if (isCorrect) {
    state.score++;
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
  } else {
    state.streak = 0;
    recordWrong(q);
  }

  // Update streak badge
  const streakEl = document.getElementById('streak-badge');
  if (state.streak >= 3) {
    streakEl.style.display = 'inline-flex';
    document.getElementById('streak-count').textContent = state.streak;
  } else {
    streakEl.style.display = 'none';
  }

  document.getElementById('quiz-score-badge').textContent = `✓ ${state.score}`;

  state.answers.push({
    q: q.question, chosen, correct: q.correct,
    isCorrect, skipped: false,
    topic: q._topic || state.topic
  });

  if (state.mode === 'practice') {
    showFeedback(isCorrect, chosen, q.correct);
  } else if (state.mode === 'exam') {
    showExamNext();
  } else {
    // timed: short delay then auto-advance
    setTimeout(nextQuestion, 1200);
  }
}

function disableOptions() {
  document.querySelectorAll('.option-btn').forEach(b => b.disabled = true);
}

function highlightAnswer(chosenIdx, isCorrect, correct, options) {
  const btns = document.querySelectorAll('.option-btn');
  btns.forEach((btn, i) => {
    if (options[i].trim() === correct.trim()) btn.classList.add('correct');
    else if (i === chosenIdx && !isCorrect) btn.classList.add('wrong');
    else btn.classList.add('dimmed');
  });
}

function highlightCorrect(correct, options) {
  document.querySelectorAll('.option-btn').forEach((btn, i) => {
    if (options[i].trim() === correct.trim()) btn.classList.add('correct');
    else btn.classList.add('dimmed');
  });
}

function showFeedback(isCorrect, chosen, correct) {
  const panel = document.getElementById('feedback-panel');
  const inner = document.getElementById('feedback-inner');
  let html = '';
  if (isCorrect) {
    html = `<div class="feedback-correct">✓ Correct!</div>`;
  } else if (chosen === null) {
    html = `<div class="feedback-wrong">⏰ Time's up!</div>
            <div class="feedback-explanation">Correct answer: <strong style="color:var(--green)">${escapeHtml(correct)}</strong></div>`;
  } else {
    html = `<div class="feedback-wrong">✗ Incorrect</div>
            <div class="feedback-explanation">Correct answer: <strong style="color:var(--green)">${escapeHtml(correct)}</strong></div>`;
  }
  inner.innerHTML = html;
  panel.style.display = 'block';
}

function showExamNext() {
  document.getElementById('exam-next-wrap').style.display = 'flex';
}

// ── NEXT QUESTION ──────────────────────────────
function nextQuestion() {
  state.currentIdx++;
  if (state.currentIdx >= state.questions.length) {
    finishQuiz();
  } else {
    renderQuestion();
  }
}

// ── BOOKMARK ──────────────────────────────────
function toggleBookmark() {
  const q = state.questions[state.currentIdx];
  let bmarks = getBookmarks();
  const idx = bmarks.findIndex(b => b.question === q.question);
  if (idx >= 0) {
    bmarks.splice(idx, 1);
  } else {
    bmarks.push({ question: q.question, correct: q.correct, topic: q._topic || state.topic });
  }
  saveBookmarks(bmarks);
  const bBtn = document.getElementById('bookmark-btn');
  bBtn.classList.toggle('bookmarked', idx < 0);
}

// ── RECORD WRONG ──────────────────────────────
function recordWrong(q) {
  let wrong = getWrong();
  const exists = wrong.find(w => w.question === q.question);
  if (!exists) wrong.push({ ...q });
  // cap at 200
  if (wrong.length > 200) wrong = wrong.slice(-200);
  saveWrong(wrong);
}

// ── FINISH QUIZ ────────────────────────────────
function finishQuiz() {
  clearTimer();
  const total = state.questions.length;
  const correct = state.answers.filter(a => a.isCorrect).length;
  const wrong = state.answers.filter(a => !a.isCorrect && !a.skipped).length;
  const skipped = state.answers.filter(a => a.skipped).length;
  const pct = Math.round((correct / total) * 100);

  // Emoji
  let emoji = pct >= 80 ? '🏆' : pct >= 60 ? '💪' : pct >= 40 ? '📚' : '😤';

  document.getElementById('results-emoji').textContent = emoji;
  document.getElementById('results-title').textContent =
    pct >= 80 ? 'Excellent Work!' : pct >= 60 ? 'Good Effort!' : pct >= 40 ? 'Keep Practicing!' : 'Room to Grow!';

  document.getElementById('ring-pct').textContent = pct + '%';
  document.getElementById('rstat-correct').textContent = correct;
  document.getElementById('rstat-wrong').textContent = wrong;
  document.getElementById('rstat-skipped').textContent = skipped;
  document.getElementById('rstat-streak').textContent = state.bestStreak;

  // Animate ring
  const circumference = 326.7;
  const offset = circumference - (pct / 100) * circumference;
  setTimeout(() => {
    const circle = document.getElementById('score-ring-circle');
    circle.style.transition = 'stroke-dashoffset 1.2s ease';
    circle.style.strokeDashoffset = offset;
  }, 300);

  // Update per-topic stats
  let stats = getStats();
  const topicKey = state.topic;
  if (!stats[topicKey]) stats[topicKey] = { attempted: 0, correct: 0 };
  stats[topicKey].attempted += total;
  stats[topicKey].correct += correct;

  // Also update per-topic for mixed
  state.answers.forEach(ans => {
    if (ans.topic && ans.topic !== topicKey && ans.topic !== 'mixed') {
      if (!stats[ans.topic]) stats[ans.topic] = { attempted: 0, correct: 0 };
      stats[ans.topic].attempted++;
      if (ans.isCorrect) stats[ans.topic].correct++;
    }
  });
  saveStats(stats);

  // Overall history
  let hist = getHistory();
  hist.unshift({
    topic: topicKey,
    topicLabel: TOPICS[topicKey]?.label || topicKey,
    correct, total, pct,
    mode: state.mode,
    date: new Date().toLocaleDateString(),
    duration: Math.round((Date.now() - state.sessionStart) / 1000),
  });
  if (hist.length > 50) hist = hist.slice(0, 50);
  saveHistory(hist);

  // Remove correct ones from wrong-answers list
  const correctQs = state.answers.filter(a => a.isCorrect).map(a => a.q);
  let wrongList = getWrong();
  wrongList = wrongList.filter(w => !correctQs.includes(w.question));
  saveWrong(wrongList);

  document.getElementById('review-list').style.display = 'none';
  showScreen('screen-results');
}

// ── REVIEW ─────────────────────────────────────
function reviewAnswers() {
  const reviewEl = document.getElementById('review-list');
  const showing = reviewEl.style.display !== 'none';
  if (showing) { reviewEl.style.display = 'none'; return; }

  reviewEl.innerHTML = state.answers.map((ans, i) => {
    const cls = ans.skipped ? 'review-skipped' : ans.isCorrect ? 'review-correct' : 'review-wrong';
    let ansHtml = '';
    if (ans.skipped) {
      ansHtml = `<div class="review-ans" style="color:var(--amber)">⏰ Timed out</div>
                 <div class="review-ans review-correct-ans">✓ ${escapeHtml(ans.correct)}</div>`;
    } else if (!ans.isCorrect) {
      ansHtml = `<div class="review-ans review-your">✗ You answered: ${escapeHtml(ans.chosen)}</div>
                 <div class="review-ans review-correct-ans">✓ Correct: ${escapeHtml(ans.correct)}</div>`;
    } else {
      ansHtml = `<div class="review-ans review-correct-ans">✓ ${escapeHtml(ans.correct)}</div>`;
    }
    return `
      <div class="review-item ${cls}">
        <div class="review-q">Q${i+1}. ${escapeHtml(ans.q)}</div>
        ${ansHtml}
      </div>`;
  }).join('');
  reviewEl.style.display = 'flex';
  reviewEl.scrollIntoView({ behavior: 'smooth' });
}

function retryWrong() {
  const wrongAnswers = state.answers.filter(a => !a.isCorrect);
  if (!wrongAnswers.length) { alert('No wrong answers to retry! 🎉'); return; }
  const qs = wrongAnswers.map(a => {
    // find original question object
    return state.questions.find(q => q.question === a.q) || { question: a.q, correct: a.correct, options: [] };
  }).filter(q => q.options.length);
  launchQuiz(shuffle(qs), state.topic, 'practice');
}

// ── STATS SCREEN ──────────────────────────────
function renderStats() {
  const stats = getStats();
  const hist = getHistory();

  // Overall
  let totalAttempted = 0, totalCorrect = 0;
  Object.values(stats).forEach(s => { totalAttempted += s.attempted; totalCorrect += s.correct; });
  const overallPct = totalAttempted ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const bestTopic = Object.entries(stats).sort((a,b) => {
    const pa = a[1].attempted ? a[1].correct/a[1].attempted : 0;
    const pb = b[1].attempted ? b[1].correct/b[1].attempted : 0;
    return pb - pa;
  })[0];

  document.getElementById('overall-stats').innerHTML = `
    <div class="ostat"><div class="ostat-val">${totalAttempted}</div><div class="ostat-label">Questions Answered</div></div>
    <div class="ostat"><div class="ostat-val">${totalCorrect}</div><div class="ostat-label">Correct</div></div>
    <div class="ostat"><div class="ostat-val">${overallPct}%</div><div class="ostat-label">Overall Accuracy</div></div>
    <div class="ostat"><div class="ostat-val">${hist.length}</div><div class="ostat-label">Sessions</div></div>
    ${bestTopic ? `<div class="ostat"><div class="ostat-val">${TOPICS[bestTopic[0]]?.icon || '⭐'}</div><div class="ostat-label">Best Topic: ${TOPICS[bestTopic[0]]?.label || bestTopic[0]}</div></div>` : ''}
    <div class="ostat"><div class="ostat-val">${getWrong().length}</div><div class="ostat-label">In Weak Spots</div></div>
  `;

  // Per topic
  document.getElementById('topic-stats-grid').innerHTML = Object.entries(TOPICS).map(([key, meta]) => {
    const ts = stats[key] || { attempted: 0, correct: 0 };
    const pct = ts.attempted ? Math.round((ts.correct / ts.attempted) * 100) : 0;
    return `
      <div class="topic-stat-row">
        <div class="tsr-name">${meta.icon} ${meta.label}</div>
        <div class="tsr-bar-outer"><div class="tsr-bar-fill" style="width:${pct}%;background:${meta.color}"></div></div>
        <div class="tsr-pct">${pct}%</div>
      </div>`;
  }).join('');

  // History
  document.getElementById('history-list').innerHTML = hist.slice(0, 15).map(h => {
    const scoreClass = h.pct >= 70 ? 'good' : h.pct >= 50 ? 'ok' : 'bad';
    const label = TOPICS[h.topic]?.label || h.topicLabel || h.topic;
    const icon = TOPICS[h.topic]?.icon || '📝';
    return `
      <div class="history-item">
        <span class="history-topic">${icon} ${label}</span>
        <span class="history-date">${h.date} · ${h.mode}</span>
        <span class="history-score ${scoreClass}">${h.pct}% (${h.correct}/${h.total})</span>
      </div>`;
  }).join('') || '<p class="empty-state">No sessions yet.</p>';
}

function clearStats() {
  if (!confirm('Reset all stats and history? This cannot be undone.')) return;
  localStorage.removeItem('pm_stats');
  localStorage.removeItem('pm_history');
  localStorage.removeItem('pm_wrong');
  renderStats();
}

// ── BOOKMARKS SCREEN ──────────────────────────
function renderBookmarks() {
  const bmarks = getBookmarks();
  const body = document.getElementById('bookmarks-body');
  if (!bmarks.length) {
    body.innerHTML = `<div class="empty-state"><div class="empty-icon">🔖</div><p>No bookmarks yet.<br>Press the 🔖 button during a quiz to save questions.</p></div>`;
    return;
  }
  body.innerHTML = bmarks.map((b, i) => {
    const meta = TOPICS[b.topic] || {};
    return `
      <div class="bookmark-item">
        <div class="bookmark-topic">${meta.icon || '📝'} ${meta.label || b.topic}</div>
        <div class="bookmark-q">${escapeHtml(b.question)}</div>
        <div class="bookmark-ans">✓ ${escapeHtml(b.correct)}</div>
        <button class="bookmark-remove" onclick="removeBookmark(${i})" title="Remove">✕</button>
      </div>`;
  }).join('');
}

function removeBookmark(idx) {
  let bmarks = getBookmarks();
  bmarks.splice(idx, 1);
  saveBookmarks(bmarks);
  renderBookmarks();
}

function clearBookmarks() {
  if (!confirm('Clear all bookmarks?')) return;
  saveBookmarks([]);
  renderBookmarks();
}

// ── FLASHCARDS ─────────────────────────────────
let fcState = { questions: [], idx: 0, know: 0, wrong: 0, flipped: false };

function renderFlashcardConfig() {
  document.getElementById('flashcard-config').style.display = 'block';
  document.getElementById('flashcard-area').style.display = 'none';
  const grid = document.getElementById('fc-topic-grid');
  grid.innerHTML = Object.entries(TOPICS).map(([key, meta]) =>
    `<button class="fc-topic-btn" onclick="startFlashcards('${key}')">
      <span class="fc-topic-icon">${meta.icon}</span>${meta.label}
     </button>`
  ).join('') +
  `<button class="fc-topic-btn" onclick="startFlashcards('mixed')">
    <span class="fc-topic-icon">🎲</span>Random Mix
   </button>`;
}

function startFlashcards(topicKey) {
  let qs;
  if (topicKey === 'mixed') {
    qs = [];
    Object.values(QUESTIONS_DB).forEach(arr => qs.push(...arr));
    qs = shuffle(qs).slice(0, 30);
  } else {
    qs = shuffle([...(QUESTIONS_DB[topicKey] || [])]).slice(0, 20);
  }
  fcState = { questions: qs, idx: 0, know: 0, wrong: 0, flipped: false };
  document.getElementById('flashcard-config').style.display = 'none';
  document.getElementById('flashcard-area').style.display = 'block';
  renderFlashcard();
}

function renderFlashcard() {
  if (fcState.idx >= fcState.questions.length) {
    document.getElementById('flashcard-area').innerHTML = `
      <div style="text-align:center;padding:4rem 1.5rem">
        <div style="font-size:3rem;margin-bottom:1rem">🎉</div>
        <h3 style="font-size:1.4rem;margin-bottom:0.5rem">Deck Complete!</h3>
        <p style="color:var(--text2);margin-bottom:1.5rem">✓ Got it: <strong style="color:var(--green)">${fcState.know}</strong> &nbsp; ✗ Still learning: <strong style="color:var(--red)">${fcState.wrong}</strong></p>
        <div style="display:flex;gap:0.75rem;justify-content:center">
          <button class="btn-outline" onclick="renderFlashcardConfig();document.getElementById('flashcard-config').style.display='block';document.getElementById('flashcard-area').style.display='none'">Choose Topic</button>
          <button class="btn-primary" onclick="startFlashcards('mixed')">New Mix</button>
        </div>
      </div>`;
    return;
  }
  const q = fcState.questions[fcState.idx];
  fcState.flipped = false;
  document.getElementById('fc-progress').textContent =
    `Card ${fcState.idx + 1} of ${fcState.questions.length} · ✓ ${fcState.know} · ✗ ${fcState.wrong}`;
  document.getElementById('fc-front').textContent = q.question;
  document.getElementById('fc-back').textContent = q.correct;
  const card = document.getElementById('fc-card');
  card.classList.remove('flipped');
}

function flipCard() {
  fcState.flipped = !fcState.flipped;
  document.getElementById('fc-card').classList.toggle('flipped', fcState.flipped);
}

function fcRate(rating) {
  if (rating === 'know') fcState.know++;
  else if (rating === 'wrong') fcState.wrong++;
  fcState.idx++;
  renderFlashcard();
}

// ── QUIT MODAL ─────────────────────────────────
function confirmQuit() {
  document.getElementById('quit-modal').style.display = 'flex';
}
function closeQuitModal() {
  document.getElementById('quit-modal').style.display = 'none';
}
function quitQuiz() {
  clearTimer();
  closeQuitModal();
  showScreen('screen-home');
}

// ── ESCAPE HTML ────────────────────────────────
function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ── INIT ───────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  renderHome();
  showScreen('screen-home');
});

// Keyboard shortcuts
document.addEventListener('keydown', e => {
  const quizActive = document.getElementById('screen-quiz').classList.contains('active');
  if (quizActive) {
    if (['1','2','3','4'].includes(e.key)) {
      const idx = parseInt(e.key) - 1;
      const btns = document.querySelectorAll('.option-btn:not(:disabled)');
      if (btns[idx]) btns[idx].click();
    }
    if (e.key === 'Enter' || e.key === 'ArrowRight') {
      const nextBtn = document.getElementById('btn-next');
      if (nextBtn && document.getElementById('feedback-panel').style.display !== 'none') nextBtn.click();
    }
    if (e.key === 'b' || e.key === 'B') toggleBookmark();
    if (e.key === 'Escape') confirmQuit();
  }
  // Flashcard
  const fcActive = document.getElementById('screen-flashcards').classList.contains('active');
  if (fcActive && document.getElementById('flashcard-area').style.display !== 'none') {
    if (e.key === ' ') { e.preventDefault(); flipCard(); }
    if (e.key === '1') fcRate('wrong');
    if (e.key === '2') fcRate('skip');
    if (e.key === '3') fcRate('know');
  }
});

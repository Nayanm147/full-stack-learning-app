# ⚡ PrepMaster — Tech Interview Quiz App

A fully offline, browser-based quiz application with **764 MCQs** across 7 technology topics. Zero dependencies, no server required — just open `index.html`.

---

## 🚀 How to Run

**Option 1 — Direct Open**
```
Double-click index.html
```

**Option 2 — Local Server (recommended, avoids any browser restrictions)**
```bash
# Python
python3 -m http.server 8080
# then open http://localhost:8080

# Node.js
npx serve .
# then open the shown URL
```

---

## 📚 Topics & Question Count

| Topic | Questions |
|---|---|
| ⚙️ DevOps | 108 |
| 🎨 HTML & CSS | 140 |
| ☕ Java | 162 |
| 🟡 JavaScript & Node.js | 153 |
| 🍃 MongoDB | 50 |
| 🌱 Spring Boot | 101 |
| 🔷 TypeScript | 50 |
| **Total** | **764** |

---

## ✨ Features

### Quiz Modes
- **Practice Mode** — Answer at your own pace with instant feedback after each question
- **Timed Mode** — 20 seconds per question; auto-advances with answer revealed
- **Exam Mode** — No hints during the quiz; full score revealed at the end

### Study Tools
- **🎲 Random Mix** — 30 shuffled questions from all topics
- **🎯 Weak Spots** — Automatically queues questions you've gotten wrong
- **⏱ Timed Challenge** — 30 questions, 20 sec each, all topics mixed
- **🃏 Flashcards** — Flip-card style Q&A for active recall practice

### Progress Tracking
- Per-topic accuracy bars on the home screen
- Streak counter (fire badge at 3+)
- Full session results with correct / wrong / skipped breakdown
- Score ring animation
- Review every answer after a quiz
- Retry wrong answers instantly

### My Stats Screen
- Total questions answered & overall accuracy
- Per-topic accuracy bar chart
- Best topic highlight
- Last 15 session history

### Bookmarks
- Bookmark any question mid-quiz (🔖 button or press **B**)
- Review bookmarked questions with correct answers anytime

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| `1` `2` `3` `4` | Select option A/B/C/D |
| `Enter` / `→` | Next question (after answering) |
| `B` | Bookmark current question |
| `Esc` | Quit quiz (confirm dialog) |
| `Space` | Flip flashcard |
| `1` / `2` / `3` | Flashcard: Still Learning / Skip / Got It |

---

## 🗂 Project Structure

```
quiz-app/
├── index.html          # App shell & all screens
├── css/
│   └── style.css       # Dark theme, animations, responsive
├── js/
│   ├── questions.js    # All 764 MCQs as JS constant
│   └── app.js          # Full quiz engine & UI logic
└── README.md
```

---

## 💾 Data Storage

All progress is saved in **localStorage** in your browser:
- `pm_stats` — per-topic accuracy stats
- `pm_history` — session history (last 50)
- `pm_bookmarks` — bookmarked questions
- `pm_wrong` — wrong answer bank for Weak Spots mode

To reset, use the **Reset** button in the Stats screen, or clear your browser's localStorage for this site.

---

## 📱 Responsive

Works on desktop, tablet, and mobile browsers. No installation, no internet required after opening the file.

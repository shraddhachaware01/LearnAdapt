# LearnAdapt AI — Personalized Learning Platform

LearnAdapt AI is an AI-based adaptive learning platform designed to help students identify their weak concepts and follow a personalized learning path.

The project initially focuses on **JavaScript learning**, helping students understand their current knowledge level through a diagnostic quiz and receive a roadmap based on their performance.

## Live Demo

**Try it live:** https://learn-adapt-nine.vercel.app

Register, take the diagnostic quiz, and see your weakest-first roadmap on the dashboard. The frontend (Vercel), backend and AI service (Render free tier) are all deployed; free-tier services sleep when idle, so the first request after a pause can be slow — that is expected, not a bug.

## Architecture

```mermaid
flowchart LR
  Student -->|React/Vite on Vercel| Frontend
  Frontend -->|JWT REST| Backend[Node/Express on Render]
  Backend --> MongoDB[(MongoDB Atlas)]
  Backend -->|quiz bank + scoring| Quiz[Server-side diagnostic]
  Backend -->|TF-IDF retrieval| Notes[Notes Assistant]
  Backend -->|shared-secret header| AI[Python/FastAPI on Render]
  AI --> Gemini[Gemini tutor]
  AI --> Analyser[Rule-based analyser]
```

The analyser is threshold rules over quiz scores, not a trained model.
The Notes Assistant is TF-IDF keyword retrieval, not semantic search
and not an LLM. The Gemini chat is the only LLM feature.

## Problem Statement

Students learn at different speeds and have different levels of understanding. Traditional learning approaches often provide the same content to everyone, making it difficult for students to identify their knowledge gaps and decide what to study next.

LearnAdapt AI aims to address this problem through concept-wise performance analysis and personalized learning recommendations.

## Current Features

- **Interactive Quiz:** Answer JavaScript questions to assess your understanding. The question bank and scoring are server-side — answers never ship to the browser.
- **Instant Feedback:** See whether your selected answer is correct.
- **Score Calculation:** View your overall quiz score and percentage.
- **Concept-wise Analysis:** Identify strong, medium, and weak concepts.
- **Personalized Learning Roadmap:** Receive an ordered list of concepts to review, weakest topic first (one rule everywhere; prerequisite order is learning guidance in the notes, not used to reorder the roadmap).
- **Progress Visualization:** View concept-level scores using progress bars.
- **Retake Quiz:** Attempt the quiz again to reassess your knowledge.
- **AI Tutor:** Chat with a Gemini-backed tutor (via the Python AI service), with saved conversation history, at `/ai-tutor`.
- **Course Notes Assistant (RAG):** Ask doubts from the Notes page panel (`/notes#notes-assistant`, also `/assistant`) or the AI Tutor "Course Notes (RAG)" mode, and get answers quoted from the JavaScript course notes, with citations — or an honest "not in your notes" when they do not cover the question. See below.

## How It Works

1. The student attempts a JavaScript diagnostic quiz.
2. The application records answers and calculates the score.
3. Performance is analyzed separately for each concept.
4. Concepts are classified as strong, medium, or weak.
5. A learning roadmap is generated weakest-topic-first (one rule on
   the quiz page, dashboard and Python analyser).
6. The student can retake the quiz to reassess their understanding.

## Course Notes Assistant (Grounded RAG)

The AI Tutor page has two modes. **AI Tutor** is the general Gemini chat.
**Course Notes (RAG)** is a retrieval-augmented doubt assistant grounded in
the JavaScript notes already in this repo (the 12 topics from Introduction
to Error Handling in `src/pages/notes/`).

How it works — extractive TF-IDF RAG, no LLM and no API key:

1. **Corpus:** `backend/notesCorpus.js` holds original short summaries of
   the 12 notes topics, split into small sections (chunks). Topic ids and
   titles mirror the notes pages so citations point back to a real note.
2. **Retrieval:** `backend/rag.js` builds TF-IDF vectors for every chunk
   and ranks them against the question with cosine similarity. This is
   keyword matching, not semantic/embedding search — a question needs to
   share vocabulary with the notes.
3. **Answer:** the reply is assembled only from sentences in the retrieved
   chunks (plus a notes code example when one exists). Nothing is
   generated, so the assistant cannot invent facts beyond the notes.
4. **Citations:** every answer lists its sources as
   `[n] Topic title — Section heading (match score)`.
5. **Refusal:** if the best chunk's similarity is below the threshold, or
   most of the question's content words do not appear in the retrieved
   notes at all, the assistant declines instead of guessing — for example,
   closures and hoisting are not in the notes yet, so it says so.

API (authenticated, same JWT as the rest of the backend):

```http
POST /api/rag-chat
{ "question": "What are the three states of a promise?" }
```

```json
{
  "success": true,
  "mode": "extractive-tfidf-rag",
  "answer": "From your course notes:\n\n- A promise is always in one of three states: pending ... [1]",
  "grounded": true,
  "refused": false,
  "citations": [
    { "topicId": "promises", "title": "JavaScript Promises",
      "heading": "The three promise states", "score": 0.585 }
  ]
}
```

`GET /api/rag-topics` lists the topics/sections the assistant can answer
from. RAG exchanges are stateless and are not saved as conversations.

Retrieval is unit-tested with Node's built-in test runner (no extra
dependencies):

```bash
cd backend
npm test
```

Honest limits: TF-IDF matches words, not meaning, so heavily reworded
questions can miss relevant notes; answers are quoted note sentences, not
a tutor's explanation; and coverage is exactly the 12 JavaScript topics in
the corpus. Natural next steps would be embeddings for semantic retrieval
and an LLM that phrases answers from the retrieved chunks while keeping
the same citations and refusal rule.

## Analyser Evaluation (measured, not claimed)

`ai-service/evaluate_analyzer.py` checks the Python analyser on 16
labelled student score profiles: is the first roadmap topic
(`roadmap[0]`) the student's weakest topic? The analyser reads quiz
scores only — it does not read free-text doubts, and it is not a
TF-IDF/embedding model (TF-IDF is the separate notes assistant above).

```bash
cd ai-service
python3 evaluate_analyzer.py          # per-example pass/fail + accuracy
python3 -m unittest test_evaluate_analyzer test_analyzer_roadmap -v
python3 -m unittest test_analyzer_edges -v   # boundary/edge cases
```

Measured result, same 16 profiles before and after the fix:

| Roadmap ordering | Top-topic accuracy |
| --- | --- |
| Before: weak topics in input (curriculum) order | **8/16 = 50.0%** |
| After: weakest topic first | **16/16 = 100.0%** |

The roadmap is now sorted by exact score (`correct / total`), weakest
first. Equal scores keep curriculum/input order, so two equally weak
topics are still taught in the order they were assessed. Strong topics
(80%+) stay off the roadmap; developing topics (50-79%) follow weak
topics, also weakest-first.

Honest limits: 16/16 is an ordering check (weakest topic first) on
synthetic profiles, not a measure of learning or accuracy. 16 hand-written profiles are a small, synthetic check,
not real student data, and 16/16 on them does not prove the roadmap is
pedagogically perfect — for example, the Python roadmap does not model
prerequisite order between topics, and the analyser still only reads
quiz scores, never the student's doubt text. The examples were not
edited to inflate the number; only the ordering changed. Classmate
testing with real students has not been done yet.

## Deployment & Live Test Results (2026-12-29)

Live app: **https://learn-adapt-nine.vercel.app** (Vercel frontend,
Render backend + AI service, MongoDB Atlas). An earlier Vercel address
returned `404 DEPLOYMENT_NOT_FOUND`; it has been replaced by the link
above. A `vercel.json` SPA rewrite means direct routes like `/login`
load instead of 404ing on refresh. Backend and AI service health
endpoints were verified live on 2026-12-29. Free-tier cold starts are
expected: the first request after idle can take a while.

End-to-end live test with a test account on 2026-12-29:

| Flow | Result |
| --- | --- |
| Register | ✅ Pass |
| Login (incl. CORS from the Vercel origin) | ✅ Pass |
| Dashboard | ✅ Pass — roadmap weakest-first (weakest topic, 33%, listed first) |
| Diagnostic quiz (15 questions) | ✅ Pass — results saved (the 73.33% that day came from always picking option A; see quiz-validity fix below) |
| Practice / Learn / Videos / Notes library / Profile | ✅ Pass |
| Notes Assistant UI | ✅ **Live-verified 2026-12-29** at https://learn-adapt-nine.vercel.app/notes — panel visible with honest TF-IDF label; sidebar link and `/assistant` redirect pass. Grounded question "What are the three states of a promise?" answered extractively with citation [1] Promise States (score 0.59). Out-of-scope "What is the capital of France?" correctly refused ("Not covered in your notes") with no citations |

Quiz-validity fix (2026-12-30): a review found the correct answer was
option A in 11 of 15 questions (never D) with options never shuffled,
so always picking A scored 73.33% without knowing anything, and one
question was duplicated. Options are now shuffled once per attempt
(stable during the attempt, reshuffled on retake), the duplicate was
replaced with a distinct `.finally()` question, and guard tests
(`npm test`) check there are no duplicate questions, shuffling
preserves every option and the correct answer, and an always-A
simulation over 2,000 seeded shuffles averages near 25%. Scores from
before this fix are not comparable with scores after it. Later the same day the bank grew to 6 questions per concept (30 total);
the diagnostic draws 3 per concept at random, so a retake can show
different questions. Guard tests cover bank/draw counts.

| Always-pick-A strategy | Score |
| --- | --- |
| Before fix (live run, 2026-12-29) | 73.33% |
| After shuffle (2,000 seeded simulations) | 25.04% |
| After shuffle (live run, 2026-12-30) | 13.33% (2/15, one run) |

Server-side scoring (2027-01-01): the bank moved to
`backend/quizBank.js`; `GET /api/quiz/diagnostic` returns 15 drawn
questions with shuffled options and **no answers or explanations**,
`POST /api/quiz/diagnostic/check` gives instant feedback after a
question is answered, and `POST /api/quiz/diagnostic/submit` scores
and saves the result on the server. The old route that saved a
browser-claimed score now returns 410. Honest limit: instant
feedback reveals each answer after that question is attempted —
that is the learning feature; what is gone is reading all answers
before attempting or faking a saved score.

Honest notes from that test: there is no explicit topic-selection
step before the quiz. The quiz result page and dashboard roadmap
order were made consistent (weakest-first everywhere) on 2026-12-30,
and the rule-based analyser is no longer labelled "AI Powered".

### Notes Assistant evaluation (frozen sets, measured)

50 questions were frozen on 2026-12-30 before any tuning
(`backend/eval/notes-assistant-questions.json`: 30 direct notes
questions, 10 reworded, 10 off-topic that must be refused).

Measured run (Claude review, 2027-01-01, same frozen set and script):

| Measure | Result |
| --- | --- |
| Right section first | **38/40** (direct 30/30, reworded 8/10) |
| Wrong refusals | 1/40 |
| Wrong section | 1/40 |
| Off-topic refused | **10/10** |

Read this honestly: direct questions reuse the notes' own wording and
the off-topic questions are easy (capital of France style), so 38/40
alone overstates real student performance. A harder set was therefore
frozen on 2027-01-01 before any tuning to it
(`backend/eval/notes-assistant-questions-harder.json`: 20 grounded
questions in student words avoiding notes headings, 10 near-JavaScript
topics the notes do not cover — closures, hoisting, DOM, classes —
that must be refused). Its results will be published here from a real
run; neither set may be edited to inflate numbers.

```bash
cd backend
node eval/evaluate-notes-assistant.js              # original 50
node eval/evaluate-notes-assistant.js --set harder # harder 30
node eval/evaluate-notes-assistant.js --set both
```

It reports right-section-first, wrong refusals, wrong answers,
correct refusals and false answers, scored by shared code in
`backend/eval/evaluate.js` so future methods are judged identically.

### API security (2026-12-30)

- `/api/analyze-performance` now requires login (401 unauthenticated),
  like the other student endpoints.
- Rate limits (in-memory, per instance, reset on restart): register
  10/hour/IP, login 30/hour/IP, AI Tutor chat 30/hour/user, notes
  assistant 60/hour/user, quiz 300/hour/user — 429 with
  `Retry-After` after the limit. Behind Render's proxy the backend
  trusts exactly one proxy hop (`backend/proxyConfig.js`, override
  with `TRUST_PROXY_HEADERS`) so per-IP limits count each visitor
  separately instead of sharing one bucket; trusting all hops would
  let clients spoof their address, so it never does that.
- Backend no longer sends raw internal error text to clients.
- AI service shared-secret lock, safe rollout: backend sends
  `x-ai-service-secret` only when `AI_SERVICE_SECRET` is set, and the
  AI service enforces it only when its own `AI_SERVICE_SECRET` is set
  (otherwise both behave as before and log a warning). **To turn the
  lock ON:** set the same `AI_SERVICE_SECRET` value in Render for both
  the backend and AI service, then redeploy both. Until then the AI
  service URL must not be published.
- AI Tutor model: default `gemini-4-hydrogen` was checked against
  current Gemini model listings on 2026-12-30 and is a real model with
  a free tier; a `GEMINI_MODEL` value set in Render overrides it and
  should be checked there. Live Tutor reply verified 2026-12-30.

### Known limits / next fixes

- **TF-IDF is keyword matching, not semantic search**, and the notes
  assistant uses no LLM (see Course Notes Assistant section).
- **Analyser 16/16 is synthetic:** 16 hand-written profiles, not real
  students (analyser/evaluator tests 16/16). Classmate testing with
  10–20 real students has **not** been done yet; results, including
  negative ones, will be published here when it is.
- **Free-tier hosting:** cold starts and sleep-when-idle are expected.
- **Rough diagnostic:** 3 questions per concept, so one answer moves a
  concept by about 33 points. It is a screening step combined with
  practice, not a precise measurement.
- **Rate limits reset on restart** and count per instance (in-memory);
  they stop casual abuse, not a distributed attack.
- **Embeddings comparison pending:** harness ready
  (`backend/eval/compare-retrieval.js`, mock-tested), measured run
  needs a Gemini key in the runner's own environment. No embeddings
  numbers are claimed yet.
- **Harder notes set pending results:** frozen 2027-01-01, not yet run.
- **CI not green yet:** workflow prepared, push blocked by GitHub
  workflow-file permission; no badge is claimed until a real green run.
- **ESLint:** a review reported 59 errors (2027-01-01); not yet fixed,
  lint is not in CI until it passes honestly.

## Technology Stack

- **Frontend:** React.js
- **Build Tool:** Vite
- **Language:** JavaScript
- **Backend:** Node.js + Express + MongoDB (auth, results, chat history)
- **AI service:** Python (FastAPI) for performance analysis and the Gemini tutor
- **Notes RAG:** TF-IDF retrieval in plain Node.js (`backend/rag.js`), no extra dependencies
- **Version Control:** Git and GitHub

## Getting Started

### Prerequisites

Install Node.js and npm before running the project.

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/shraddhachaware01/LearnAdapt.git
   ```

2. Navigate to the project directory:

   ```bash
   cd LearnAdapt
   ```

3. Install the dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL displayed in your terminal, usually `http://localhost:5173`.

## Project Structure

```text
LearnAdapt/
├── src/                  React frontend (Vite)
│   ├── engine/           display helpers (scoring is server-side)
│   ├── pages/            Home, Learn, Practice, Notes, Videos, AI Tutor
│   ├── components/       dashboard components
│   ├── Quiz.jsx          diagnostic quiz
│   └── Dashboard.jsx
├── backend/              Node/Express API, MongoDB, TF-IDF notes RAG
│   ├── quizBank.js       diagnostic bank (server-side only)
│   ├── quizEngine.js     draw/check/score + guard tests
│   ├── eval/             frozen evaluation sets, TF-IDF vs embeddings harness
│   └── test/             Node test-runner tests
├── ai-service/           Python FastAPI analyser + Gemini tutor
├── vercel.json           SPA rewrite for direct routes
└── README.md
```

## Future Enhancements

- Classmate study with 10–20 real students, honest results published
- Harder Notes Assistant set results + measured embeddings comparison
- Screenshots and a short demo video in this README
- Green CI run, then badge; fix ESLint errors and add lint to CI
- Before-and-after assessment to measure improvement

## Project Goal

The long-term goal of LearnAdapt AI is to make learning more personalized by helping students understand their strengths, improve weak concepts, and follow a learning path suited to their needs.
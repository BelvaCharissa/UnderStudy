<p align="center"><img src="public/studdy/hero.webp" alt="Studdy, the orange book mascot" width="180"></p>

<h1 align="center"><img src="public/brand/wordmark.webp" alt="Understudy" width="360"></h1>
<p align="center"><b>Understand your notes, not just memorise them.</b></p>
<p align="center">
  <a href="https://understudy-azure-seven.vercel.app">Live app</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="public/sample/intro-to-machine-learning.pdf">Sample document</a> ·
  <a href="#test-it-in-5-minutes">Test it in 5 minutes</a> ·
  <a href="#run-it-locally">Run it locally</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs" alt="Next.js 16">
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/AI-Google%20Gemini-8e75ff?logo=googlegemini&logoColor=white" alt="Google Gemini">
  <img src="https://img.shields.io/badge/Data-Supabase-3ecf8e?logo=supabase&logoColor=white" alt="Supabase">
</p>

<img src="docs/screenshots/landing.webp" alt="Landing page: understand your notes, not just memorise them">

Understudy turns a learner's **own** study material into a personal tutor. Add a PDF, notes, a web page or a photo. It becomes a book on your shelf and a map of topics. You read or listen to a topic, answer questions in your own words, and get marked with a quote from your own pages as proof.

Built for the **Edvinci AI Hackathon 2026**, problem statement **PS-01: Turn any study material into a tutor that checks real understanding** (track: AI for learning).

## The problem, and who it is for

Re-reading feels like learning, but many students find out in the exam that they only recognised the words. Testing yourself works better, yet writing good questions and marking your own answers is slow and hard. General chatbots answer from the whole internet, can make things up, and don't check whether you understood.

Understudy is for any student or professional who studies from slides, notes or articles, including people who study in a language that isn't their first. They come back because the app remembers what they found hard and brings it back on the right day before their exam.

## What makes it different

### Studdy calls: a spoken exam on the phone

Pick a topic and Studdy calls. You pick up and explain the topic out loud. Studdy listens, reacts to what you actually said, and asks next about **exactly the part you missed**. After four answers you hang up and get a report: a score, what you explained well, what to work on, and a quote from your material.

- It checks understanding: you have to explain in your own words, with follow-up questions you can't prepare for.
- It is hands-free. A short silence sends your answer, and you can type instead at any moment.
- It works in English, Hindi and Bahasa Indonesia, and the result counts towards the topic's status.

| The phone rings | Studdy reacts to your answer | The report, with proof |
|---|---|---|
| <img src="docs/screenshots/call-ringing.webp" alt="Incoming call from Studdy"> | <img src="docs/screenshots/call.webp" alt="Studdy corrects a wrong answer and asks a follow-up question"> | <img src="docs/screenshots/call-report.webp" alt="Call report with score, strengths, gaps and a checked quote"> |

### Teach Studdy: catch the mistake

Most AI tutors explain and the learner listens. In **Teach Studdy** the roles are swapped. Studdy explains a topic from your material and gets **exactly one thing wrong**. You find the wrong line, then teach Studdy the right version in your own words.

- It checks understanding: you can't spot a believable mistake by recognising words.
- It builds a healthy habit: don't trust an AI answer until you have checked the source.
- It stays grounded: the mistake has to contradict a sentence in your material, and that sentence is shown as proof.

<img src="docs/screenshots/teach.webp" alt="Teach Studdy: the wrong line is caught and the learner explains the right version">

### Twist test: does it still work when things change?

Studdy asks about one idea twice: in a situation like the ones in your material, and in one you have never seen. You get both scores side by side, and the gap shows whether you understood the idea or only remember the example.

## Screenshots

All answers, marks and quotes in these pictures came from the running app with Gemini.

| **Home:** what to study next, streak, goal and bookshelf | **Learn:** every topic is a level on the map |
|---|---|
| <img src="docs/screenshots/home.webp" alt="Home screen"> | <img src="docs/screenshots/learn.webp" alt="Learning map"> |

| **Practise:** questions about understanding, typed or spoken | **Feedback:** score, gaps, claims not counted, and the quote |
|---|---|
| <img src="docs/screenshots/question.webp" alt="Practice question with a typed answer"> | <img src="docs/screenshots/practice.webp" alt="Feedback with score and checked quote"> |

| **Ask Studdy:** says so when something is not covered | **Read or listen:** a spoken explanation with its sources |
|---|---|
| <img src="docs/screenshots/ask.webp" alt="Tutor says transformers are not covered in the material"> | <img src="docs/screenshots/listen.webp" alt="Audio explanation with transcript"> |

| **Add material:** PDF, photo, text or web page | **Exam plan:** topics spread over the days that are left |
|---|---|
| <img src="docs/screenshots/add.webp" alt="Add material screen"> | <img src="docs/screenshots/plan.webp" alt="Exam plan calendar"> |

| **Guided tour:** lights up each part for new learners | **Notifications:** with a chime when a topic needs work |
|---|---|
| <img src="docs/screenshots/tour.webp" alt="Guided tour highlighting Studdy calls"> | <img src="docs/screenshots/notification.webp" alt="Notification about a weak topic"> |

| **Hindi:** the whole interface changes, book titles too | **Studdy calls:** choose a topic and the phone rings |
|---|---|
| <img src="docs/screenshots/hindi.webp" alt="Home screen in Hindi"> | <img src="docs/screenshots/call-topics.webp" alt="Choosing a topic for a call"> |

**On a phone**

<img src="docs/screenshots/phone.webp" alt="Home, map, incoming call and exam plan on a phone">

## Test it in 5 minutes

Open the [live app](https://understudy-azure-seven.vercel.app) and choose **Try without an account**. A private guest account is made for you, with nothing to fill in. A short setup follows.

| # | Judge's test | What to do | What you should see |
|---|---|---|---|
| 1 | Sample document, five answers | **Add material → PDF → Try a 29-slide example**, or upload [`intro-to-machine-learning.pdf`](public/sample/intro-to-machine-learning.pdf) yourself. Press **Start learning**, read the topic, then practise. | Topics with page ranges. Each answer gets a score, what was right, what was missing, and a quote with its page. |
| 2 | Your own 10–20 page PDF | **Add material → PDF** and drop the file in. | Topics and questions about your document. Scanned pages are detected and can be read with AI. |
| 3 | Something not in the document | Open a book, choose **Ask about this material**, and ask for example "How do transformers use self-attention?" | "This isn't covered in your material.", with the closest topics. |
| 4 | Switch the language | Use the language picker during practice, or **Settings**. | The question on screen is translated, and the next questions and feedback follow. Quotes stay in the original language, with a translate button. |
| 5 | Two wrong answers on one topic | Answer two questions on the same topic badly, or skip them. | The topic turns weak straight away, and **Practise weak topics** appears. |
| ★ | A spoken exam | **Studdy calls**, choose a topic, **Pick up**, and answer out loud. Use Chrome or Edge, or press **Type**. | Each question follows from your last answer. Hanging up gives a report with a checked quote. |

## Features

### Must-haves

| PS-01 asks for | In Understudy |
|---|---|
| Upload or paste material, processed into topics | PDF (up to 50 pages / 20 MB, read in the browser), pasted text, a web page, photos, or a Wikipedia article found by topic. The AI splits it into topics with page ranges, shown as levels on a map. |
| Questions that test understanding | Why, what if, explain in your own words, spot the mistake, and apply it. |
| Free-text marking with a score and a reference | Score, what was right, what was missing and what was mixed up, each point with a quote and page that is checked against the text. |
| Weak-topics view and practice | Updates after every answer. **Practise weak topics** asks only about those. |
| Honest "not covered" answer | The tutor answers only with a quote it can prove; otherwise it says the material doesn't cover it. |
| Choice of language | English, Hindi and Bahasa Indonesia, switchable at any time. The whole interface changes, including book titles, dates and notifications. |

### Bonus points

- **Adaptive difficulty:** weak topics get easier questions, strong ones get harder questions.
- **Spoken answers:** speech to text in practice, in the tutor, in Teach Studdy and during a call.
- **Scans and handwriting:** photos and scanned PDF pages are transcribed with Gemini vision.
- **Spaced repetition:** weak topics return after 1, 3 and 7 days.

### After you answer

- **Explain it another way:** every missed point can be explained again, each time from a different side: step by step, with an everyday comparison, from your own answer, or as a short conversation.
- **Mixed up:** when an answer contradicts the material, you see what you said next to what the material says.
- **"I don't agree with this mark":** say why, and the same answer is read again with your reason next to it. A second look never lowers a mark.
- **Swap a question** that is unclear.
- **Progress and report:** scores over time, the reason behind every topic's status, recent mix-ups, and a study report to download.

### Guardrails

- **"Mixed up" needs proof.** That box only appears with a real line from the material, and such an answer gets 75 at most.
- **Strong is earned.** It takes good answers to two different questions. Doing well before a review is due doesn't push the review away.
- **Never marked wrong with outside facts.** Claims the material doesn't discuss go into a separate "not counted" list and don't lower the score. Code checks that list against the text, because the model sometimes misses a passage.
- **Every answer shows its source.** Open the quote to see it highlighted on its page.
- **You can delete your material.** Delete one book, or everything, from Settings.

### Reasons to come back

- **Read or listen first:** a new topic opens with the text and a spoken explanation before practice.
- **Guided tour:** a short step-by-step introduction for new learners. It can be skipped, and replayed from Settings.
- **Notifications with a chime** when an exam is close or a topic needs work, and a tune when a lesson is finished. Sounds can be turned off.
- **Exam plan:** a desk calendar that spreads topics over the days before each exam. Drag an exam to another day and the plan follows, or export it to your own calendar (`.ics`).
- **Daily goal, streak, XP and levels,** on a bookshelf that fills up as you add material.
- **Comfort:** dyslexia-friendly font, text sizes, read aloud, reduced motion, keyboard support, and layouts for phone and desktop.

## How it uses AI

```mermaid
flowchart LR
  A[PDF, text, web, photo] --> B[Pages with numbers]
  B --> C[Topics]
  C --> D[Question, reference answer, rubric]
  D --> E[Learner's answer]
  E --> F[Marking against the rubric]
  F --> G{Is the quote really<br/>in the material?}
  G -->|yes| H[Show it as checked]
  G -->|no| I[Not shown as checked]
  F --> J[Weak topics, difficulty, review dates]
  J --> D
```

Every call goes through a stateless route in `src/app/api`, using the **Vercel AI SDK** with **Google Gemini**. Answers come back as structured objects validated with Zod.

| Route | Job | What keeps it grounded |
|---|---|---|
| `/api/topics` | Split material into topics | Text is sent with page markers |
| `/api/questions` | Write a question with a reference answer, rubric and quote | Uses the pages of that topic and avoids earlier questions |
| `/api/grade` | Mark a typed or spoken answer | Each rubric point is judged; code works out the score |
| `/api/second-look` | Mark an answer again with the learner's reason | Marks the answer, not the reason; the same quote checks |
| `/api/retell` | Explain a missed point in another way | Carries a quote from the material |
| `/api/twist` | Write a familiar and a new situation for one idea | Both answers rest on a quote from the material |
| `/api/ask` | Answer a question, or say it isn't covered | Whole material; when it is very long, BM25 retrieval with search words in the material's language. Needs a verified quote |
| `/api/teach` | Write an explanation with one planted mistake | The correction carries a quote from the material |
| `/api/call` | Lead a spoken exam: judge the last answer, find the gap, ask the next question, then write the report | Uses only the topic's pages; the report carries a checked quote |
| `/api/explain` | Write the spoken explanation | Every part points to a page |
| `/api/translate` | Translate the question on screen and book titles | Translates existing text only |
| `/api/ocr` | Read photos and scanned pages | Gemini vision |

**When the AI gets it wrong or is slow**

- **Made-up quotes:** the server looks for every quote in the material (`verifyQuote` in `src/lib/text.ts`). Only quotes it finds are shown as checked. An "answer" from the tutor without one becomes "not covered".
- **Uneven marking:** the model says yes, partly or no for each rubric point, and code turns that into the score.
- **Slow or failing model:** if the first model hasn't answered in 4 seconds, a second one starts and the first good answer wins. Eight Gemini models are tried in order, and a model over its quota is skipped for a while.
- **No AI at all:** topics are made by page, earlier questions come back, you tick the key points to mark yourself, and **Ask Studdy** shows the closest passages.
- **No API key:** the app runs in a clearly labelled demo mode, so it can still be explored.

## Architecture

```
src/
  app/               pages and API routes
  components/        shell, UI kit, mascot, calendar, source drawer
  components/views/  one file per screen
  lib/               mastery and spaced repetition, learning path, exam plan, PDF, speech, quote check
  lib/i18n/          interface texts in Hindi and Bahasa Indonesia (English is the key)
  lib/server/        model fallback chain, prompts (engine.ts), demo mode, rate limits
  lib/supabase/      sign-in and saved progress
supabase/migrations/ database table and its access rules
tests/               learning rules, quote check, and a check that every interface text is translated
docs/screenshots/    pictures used in this README
public/sample/       sample document and handwritten notes
```

**Data and privacy.** With Supabase configured, books, answers and progress are saved to the learner's account, protected by row-level security, with a copy in the browser so screens open quickly. Without it, everything stays in the browser. PDFs are read in the browser and only their text is sent on. Text needed for a question is sent to the Gemini API. API routes validate input and are rate limited, and the web importer refuses private network addresses.

## Run it locally

You need Node.js 22.18 or newer.

```bash
git clone https://github.com/BelvaCharissa/understudy.git
cd understudy
npm install
cp .env.example .env.local    # add your Gemini API key
npm run dev                   # http://localhost:3000
```

| Variable | Needed? | What it is |
|---|---|---|
| `GOOGLE_GENERATIVE_AI_API_KEY` | For real AI | Free key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | For accounts | From your Supabase project's API settings |
| `SUPABASE_SECRET_KEY` | For accounts | Server only; creates guest and email accounts |
| `GEMINI_MODELS`, `AI_HEDGE_MS` | Optional | Change the model order or the 4-second wait |

To turn on accounts, run [`supabase/migrations/0001_user_state.sql`](supabase/migrations/0001_user_state.sql) in the Supabase SQL editor and fill in the three Supabase variables.

```bash
npm test         # learning rules, quote check, translations
npm run lint
npm run build
```

To deploy, import the repo in Vercel and add the same variables.

## What I used

- **Framework:** Next.js 16, React 19, TypeScript, Tailwind CSS 4. Started from Create Next App.
- **AI:** Vercel AI SDK 7, `@ai-sdk/google`, Google Gemini API
- **Data:** Supabase (`@supabase/ssr`, `@supabase/supabase-js`), idb-keyval, Zod
- **Reading material:** pdf.js, Mozilla Readability, linkedom
- **Public APIs:** Wikipedia (MediaWiki) search and articles, Web Speech API in the browser
- **Fonts:** Nunito, Lexend and Baloo 2 from Google Fonts
- **Illustrations:** the mascot, scenes and icons were generated with Google Gemini, then cut out and optimised for the web
- **Hosting:** Vercel

### AI coding assistants

I used **Claude Code** as a coding assistant throughout the hackathon. I chose the problem, the features and the design direction, and reviewed and tested the app as it grew. Claude Code wrote most of the code from that direction, and helped with debugging, the tests and this README.

## Known limits

- PDFs are read up to 50 pages. For a longer book, add one chapter at a time.
- Speech to text depends on the browser; Chrome and Edge work best.
- AI marking can still be wrong. That is why each mark comes with its source.
- The free Gemini tier has daily limits, so a busy day can slow answers down.

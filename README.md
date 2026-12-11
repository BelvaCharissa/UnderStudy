# Understudy

**Your material. Your tutor. Real understanding.**

Understudy is a web app for learners (responsive, works on phones) that turns *your own* study material into a tutor. Add a PDF, notes, a web page or a photo of your notes. Understudy then:

- splits it into **topics** you can see and practise one by one;
- asks **understanding questions**: *why*, *what would happen if*, *explain in your own words*, *spot the mistake*, *apply it*;
- **marks your free-text answers** with a score, what you got right, what was missing, and a **quote with the page number** from your material, checked against the text;
- keeps a **live weak-topics view** that changes as you answer, and a **"Practise my weak topics"** mode;
- answers questions about the material and says **"This isn't covered in your material."** when the answer isn't in it;
- works in **10 languages** for questions and feedback. You can switch in the middle of a question.

Built for Edvinci AI Hackathon 2026, problem statement **PS-01: AI for learning**.

- **Live app:** https://understudy-belvahave-8996.vercel.app (see the deployment note at the end)
- **Sample document:** [`public/sample/intro-to-machine-learning.pdf`](public/sample/intro-to-machine-learning.pdf), 29 lecture slides on machine learning basics. Also available in the app via **Try the sample**.

---

## How judges can test it (about 5 minutes)

| Test | What to do | What you should see |
|---|---|---|
| 1. Sample document | Open the app, choose **Try the sample**, then **Practise**. Answer 5 questions. | Eight topics with page ranges. Each answer gets a score, right/missing points and a checked quote. **Open page N** shows the page with the quote highlighted. |
| 2. Your own PDF | **Add material → PDF**, then drop a 10–20 page PDF, then **Make my topics**. | The PDF is read in the browser in a few seconds, topics appear, and practice works on them. Scanned pages are detected and can be read with AI. |
| 3. Out of scope | **Ask about it**, then ask something the material doesn't cover (for the sample: "How do transformers use self-attention?"). | A clearly different card: *"This isn't covered in your material."* plus the closest topics. No answer from general knowledge. |
| 4. Switch language | Use the language picker (top bar, also during practice). | The question on screen and its feedback are translated in place. New questions, feedback and tutor answers use the new language. Quotes stay in the original language and have a **Translate quote** button. |
| 5. Weak topics | Practise one topic (**Practise this topic**) and answer 2 questions badly (or press **I don't know** twice). | The side panel (desktop) or **Weak topics** bar (mobile) turns that topic **Weak**. A banner explains the change, **Practise my weak topics** becomes available, and the topic is scheduled for review tomorrow. |

---

## Features

### Must-haves (PS-01)
1. **Add material:** PDF (text extracted in the browser with pdf.js, up to 50 pages / 20 MB), pasted text, a web page URL (article text extracted with Readability), or photos.
2. **Visible topics:** the AI splits the material into 3–10 topics with page ranges, shown as a topic map with status for each topic.
3. **Understanding questions:** five question types that need reasoning, not recall. Questions never ask for definitions to be recited or for trivia.
4. **Free-text marking:** the model checks each rubric point (yes / partly / no) and the score is computed from that in code, so marks stay consistent across models. The marker sees the whole material, so a correct point from another section is never called "not in your material". Feedback lists *what you got right*, *what was missing*, and a **quote + page** that is verified on the server against the material text.
5. **Weak topics:** mastery is a recency-weighted average of the last 5 answers. A topic needs at least 2 answers before it can be called Weak (2 low scores) or Strong. The weak list updates live during practice.
6. **"This isn't covered in your material"**: the tutor answers only from the material. Any answer it claims is covered must come with a quote that is found in the material, or it is turned into "not covered".
7. **Language choice:** English, Bahasa Indonesia, Hindi, Spanish, French, Portuguese, Arabic, Chinese, Japanese, Malay.

### Bonus
- **Adaptive difficulty:** each question's difficulty is chosen when it is fetched, from the topic's current status (weak → easy, learning/new → medium, strong → hard). So the next question already reflects the answer you just gave.
- **Speech-to-text answers:** a **Speak** button (Web Speech API) in practice and in the tutor.
- **Scanned and handwritten material:** photos and image-only PDF pages are transcribed by Gemini vision.
- **Spaced repetition:** a topic that has been weak comes back after **1, 3 and 7 days**. A low-scoring review resets it to 1 day. The schedule is on the **Progress** screen and in a "due today" card in the library.

### Guardrails
- **Never marked wrong using outside facts:** the marking prompt puts claims the material doesn't discuss into a separate *"Not in your material, so not counted"* list, which doesn't lower the score.
- **Every answer shows its source:** feedback and tutor answers carry a quote with a page number. Each quote is matched on the server (normalised exact match, then a sentence-window similarity check) and only shows **Quote checked** if it is really in the material.
- **Learner can delete material:** you can delete each material from its page or from Settings, or use **Delete all my data**. Nothing is stored on the server.

### Accessibility and UX
- Dyslexia-friendly font (Lexend + spacing), three text sizes, read-aloud for questions and answers, reduced motion. Colour is never the only signal: statuses use an icon plus a word.
- Keyboard and screen-reader friendly: skip link, labelled controls, `aria-live` feedback, visible focus, Ctrl/⌘+Enter to submit.
- One question per screen, a progress bar, and encouraging feedback from the mascot.

---

## How it uses AI

All AI calls go through stateless API routes (`src/app/api/*`) using the **Vercel AI SDK** (`generateText` with structured `Output.object` + Zod schemas) and **Google Gemini**:

| Route | Job | Grounding |
|---|---|---|
| `/api/topics` | Split material into topics with page ranges | Whole material with `[[page n]]` markers |
| `/api/questions` | One question of a given type and difficulty, with reference answer, rubric and quote | Only the pages of that topic; avoids repeating earlier questions |
| `/api/grade` | Score + right / missing / not-covered + explanation + quote | Topic pages, reference answer and rubric; outside claims are not penalised |
| `/api/ask` | Tutor answer or "not covered" | Whole material (or BM25-retrieved passages for very large material); an answer it says is covered needs a verified quote |
| `/api/translate` | Translate the visible question/feedback when the language changes | n/a |
| `/api/ocr` | Transcribe photos and scanned pages | Gemini vision |

**Reliability:**
- Models: `gemini-3.5-flash` first, with `gemini-3.5-flash-lite` and `gemini-flash-lite-latest` as fallbacks. Configure with `GEMINI_MODELS`.
- Requests are *hedged*: if the first model hasn't answered in 4 s, the next one starts too, and the first good answer wins.
- `reasoning: "low"` keeps latency at a few seconds.
- If no key is configured, the app runs in a clearly labelled **demo mode** with simple deterministic stand-ins (`src/lib/server/mock.ts`), so the flow can still be explored.

## Privacy and architecture

- **No accounts, one role (Learner).** Materials, answers and progress live in the browser's IndexedDB (`src/lib/store.ts`).
- PDFs are parsed in the browser. Only the text the AI needs for a request is sent, and the server stores nothing.
- Basic per-IP rate limiting and input validation on every API route. The URL importer refuses private/internal hosts.

```
src/
  app/            routes: / (welcome + library), /add, /material, /practice, /ask, /progress, /settings, /api/*
  components/     shell (sidebar + mobile tab bar), ui kit, icons, mascot, quote/source drawer, views/*
  lib/            types, store (IndexedDB), mastery + spaced repetition, pdf, speech, text (BM25, quote check)
  lib/server/     ai (model chain + hedging), engine (prompts), mock (demo mode), http helpers
public/sample/    the sample document
public/mascot/    mascot illustrations
```

## Run locally

Requirements: Node.js 22+.

```bash
npm install
cp .env.example .env.local   # then add your Gemini API key
npm run dev                  # http://localhost:3000
```

`.env.local`:

```
GOOGLE_GENERATIVE_AI_API_KEY=your-gemini-api-key   # https://aistudio.google.com/apikey
# optional
GEMINI_MODELS=gemini-3.5-flash,gemini-3.5-flash-lite,gemini-flash-lite-latest
AI_HEDGE_MS=4000
```

Without a key the app still runs, in demo mode.

## Tools used

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4
- Vercel AI SDK 7 + `@ai-sdk/google` (Gemini)
- pdf.js (in-browser PDF text), Mozilla Readability + linkedom (web pages), idb-keyval (IndexedDB), Zod
- Web Speech API (speech-to-text and read-aloud)
- Fonts: Fredoka, Nunito, Lexend (Google Fonts)
- Mascot and hero illustrations generated with Figma AI image generation, then cut out and optimised to WebP
- Hosted on Vercel

## Limitations

- Progress is stored per browser. Opening the app in another browser starts fresh, which is the cost of not keeping data on a server.
- Speech-to-text depends on browser support (Chrome, Edge, Safari).
- Very long documents are capped at 50 PDF pages to keep requests fast. For longer books, add one chapter at a time.

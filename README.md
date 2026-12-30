# VeriDoc

VeriDoc answers questions from your own PDF documents. It answers only from the document, shows the exact source lines on the page, and says so clearly when the answer is not there. A 3D teacher explains the document on a whiteboard, and three small games ask questions about it. Words from your own document drift slowly behind every page.

| Page | What you can do |
|---|---|
| **Chat** | Add a PDF with the **+** button, ask by text or voice, see the confidence level, and click a source to see it highlighted |
| **AI Teacher** | Ask anything at Child, Student or Expert level. The teacher walks in, explains and fills the board. Then explain it back and get feedback |
| **Games** | Answer Drive, Answer Catch and Sky Archer: eight questions, three lives. Weak topics lead back to the teacher |

![Chat with the source highlighted](docs/chat.png)

| AI Teacher | Games |
|---|---|
| ![AI Teacher](docs/teacher.png) | ![Answer Drive](docs/games.png) |

The teacher and the game show real AI replies. The chat picture was taken with a scripted test model, so the wording of real answers will be different.

## Quick run

The first time, do steps 1 and 2 below. After that, open two PowerShell windows in the project folder and keep both open.

**Backend** (window 1):

```powershell
cd backend
.venv\Scripts\python -m uvicorn app.main:app --port 8000
```

**Frontend** (window 2):

```powershell
cd frontend
npm.cmd run dev
```

Then open <http://localhost:5173>. To stop, press `Ctrl + C` in each window.

## 1. Set up (Windows, first time only)

Install these first:

- [Python](https://www.python.org/downloads/) 3.11 or newer
- [Node.js](https://nodejs.org/) 22 or newer
- [Git](https://git-scm.com/downloads)

You also need about 3 GB of free disk space and an internet connection. Open PowerShell and run:

```powershell
git clone https://github.com/Kinza12-javed/ai-project-.git veridoc
cd veridoc

cd backend
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt

cd ..\frontend
npm.cmd install

cd ..
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

## 2. Add your AI key

Answers, explanations and game questions are written by an online AI model. Uploading and searching work without it.

1. Get a free key from [Google AI Studio](https://aistudio.google.com/apikey) or [Groq](https://console.groq.com/keys).
2. Open the file `.env` in Notepad.
3. Paste the key after `LLM_API_KEY=`, without spaces or quotes.
4. For Groq, also change the provider line to `LLM_PROVIDER=groq`.
5. Save the file. Restart the backend if it is running.

`LLM_MODEL` can stay empty. VeriDoc then uses `gemini-3.5-flash-lite` for Gemini or `openai/gpt-oss-20b` for Groq. Both were listed with a free tier in December 2026.

Never share your `.env` file. Git ignores it.

## 3. Run

Start the backend and the frontend as shown in [Quick run](#quick-run), and use Chrome or Edge. On the first start the backend downloads two small AI models (about 200 MB) and the voice of the teacher (about 60 MB), so the first upload can take a few minutes. The voice then runs on your own computer. Three sample PDFs are in `evaluation\samples`.

## If something does not work

| Problem | What to do |
|---|---|
| "Server offline" | Start the backend (window 1) and wait a few seconds |
| "AI key missing" | Do step 2 again, save `.env`, and restart the backend |
| "The free limit of the AI service is reached" | Wait a minute. Free keys also have a daily limit |
| "The AI model was not found" | The provider changed its models. Put a current model name after `LLM_MODEL=` |
| "This looks like a scanned PDF" | Use a PDF with real text. Scanned pages are not supported |
| The teacher has a robotic voice | The natural voice is not ready, so the voice of the browser is used. Check your internet connection and restart the backend |
| The teacher is a flat drawing | The browser cannot show 3D. Turn on hardware acceleration in its settings |
| The microphone does not work | Use Chrome or Edge and allow the microphone, or type instead |

## How it works

```mermaid
flowchart LR
    PDF --> Read[Read text and positions<br>PyMuPDF]
    Read --> Chunk[Chunks of up to 220 tokens]
    Chunk --> Chroma[(ChromaDB<br>embeddings)]
    Chunk --> SQLite[(SQLite<br>text, topics, scores)]
    Q[Question] --> Dense[Meaning search]
    Q --> BM25[Keyword search]
    Chroma --> Dense
    SQLite --> BM25
    Dense --> RRF[Rank fusion]
    BM25 --> RRF
    RRF --> Rerank[Re-ranking]
    Rerank --> LLM[LLM writes the answer<br>with quotes]
    LLM --> Check[Check citations<br>and support]
    Check --> Answer[Answer, confidence<br>and highlighted source]
```

1. **Reading.** Every line keeps its page and position, so it can be highlighted later.
2. **Searching.** Four methods are available: `dense`, `bm25`, `hybrid` and `hybrid_rerank`. Choose one with `RETRIEVAL_METHOD` in `.env`.
3. **Answering.** The model sees only the five best chunks and must quote its source. The document text is marked as data, so instructions hidden in a PDF are not followed.
4. **Checking.** Sources that do not exist are removed. A second request asks whether the cited text really supports each statement. If nothing is left, the reply is "I could not find this in the document."
5. **Confidence.** High, Medium or Low comes from the search score, the exact quotes and the support check.

6. **Teaching.** The teacher uses the same search and the same source rules. Piper turns the text into speech and gives the time of every sound, which moves her mouth. The board adds a line when she says it.
7. **Playing.** One AI request writes 12 questions, which are saved and used again. The backend checks every answer, so the right answer is not sent to the browser before you choose.

Chunks are 220 tokens, not the 300 to 500 of the original plan, because the embedding model reads at most 256 tokens.

| Folder | Content |
|---|---|
| `backend/app` | API: `ingestion`, `retrieval`, `generation`, `teacher`, `speech`, `game` |
| `backend/tests` | Automated tests |
| `frontend/src` | React pages, components and theme |
| `evaluation` | Sample PDFs, 56 questions, scripts and results |

## Evaluation

Real results from 30 answerable test questions on the three sample documents joined together:

| Method | Hit Rate@5 | Recall@5 | Precision@5 | MRR | Median time |
|---|---|---|---|---|---|
| Dense | 0.967 | 0.967 | 0.200 | 0.821 | 33 ms |
| BM25 | 0.900 | 0.900 | 0.187 | 0.828 | 10 ms |
| Hybrid (RRF) | 1.000 | 1.000 | 0.207 | 0.821 | 41 ms |
| **Hybrid + re-ranking** | 1.000 | 1.000 | 0.207 | **0.903** | 1184 ms |

![Retrieval comparison](evaluation/results/retrieval.png)

Hybrid search with re-ranking puts the right passage highest, so it is the default. It is also the slowest. The test is small, so small differences may be chance. Details are in [evaluation/results/RESULTS.md](evaluation/results/RESULTS.md).

Run the comparison again from the `veridoc` folder:

```powershell
backend\.venv\Scripts\python evaluation\run_evaluation.py
```

Answer quality (faithfulness, relevance, correct refusals, response time) has not been measured yet, because it needs an AI key. This command measures it. It uses up to 400 AI requests, so a free key may need more than one day. It saves its progress and continues when you run it again:

```powershell
backend\.venv\Scripts\python evaluation\run_evaluation.py --answers
```

## Tests

```powershell
cd backend
.venv\Scripts\python -m pytest
```

The tests use a scripted model in place of the real one, so they need no key.

## Limitations

- The AI can still make mistakes, and the support check does not catch all of them. In one test with the real AI, the teacher turned a rule about unused leave around. Check the highlighted source.
- The free Groq key allows about 8,000 tokens a minute. New questions for a game need most of that, so wait a minute when VeriDoc says that the limit is reached.
- The confidence level is an estimate, not a guarantee.
- Parts of your document are sent to the online AI provider. Do not upload private documents.
- Scanned PDFs and DOCX files are not supported.
- Each question is answered on its own. The chat does not use earlier questions as context.
- Topics come from the headings of the PDF. Without clear headings, VeriDoc uses groups of pages.
- VeriDoc has no user accounts. Run it only on your own computer.
- The model and the voice of the teacher may not be used commercially. See the next section.

## Art, voice and licences

| Part | Source | Licence |
|---|---|---|
| 3D teacher, `frontend/public/avatar/teacher.glb` | `brunette.glb`, an example of [TalkingHead](https://github.com/met4citizen/TalkingHead), made with Ready Player Me. Changed here: colours of the clothes and hair, no glasses | CC BY-NC 4.0, **not for commercial use** |
| Speech | [Piper](https://github.com/OHF-Voice/piper1-gpl) | GPL-3.0 |
| Voice `en_US-hfc_female-medium` | [Piper voices](https://huggingface.co/rhasspy/piper-voices) | Data set CC BY-NC-SA 4.0, **not for commercial use** |
| Fonts Bricolage Grotesque and Figtree | [Fontsource](https://fontsource.org) | SIL Open Font License 1.1 |
| [Three.js](https://threejs.org), [Phaser](https://phaser.io) | npm | MIT |

The movements of the teacher, the pictures of the games and all game sounds are made by the code of this project. For a voice without this limit, set `VOICE=en_US-kristin-medium` in `.env`. It comes from public domain recordings.

## Future work

Scanned PDF support (OCR), DOCX files, Urdu language and user accounts.

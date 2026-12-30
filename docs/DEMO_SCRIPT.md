# VeriDoc demo script (5 minutes)

## Before you start

- Start the backend and the frontend. No message about the server or the AI key may be on the page.
- Open Edge or Chrome, allow the microphone and turn on the sound.
- Add `evaluation/samples/staff_handbook.pdf` with the **+** button.
- Ask the teacher the question of the demo once, and start one game once. Explanations and game questions are saved, so they open quickly in the demo.
- Try every question below once with your own AI key. Real answers can differ in wording.

## Script

| Time | Do | Say |
|---|---|---|
| 0:00 | Show the Chat page | "Long documents are hard to read, and chatbots can be confidently wrong. VeriDoc answers only from your document and shows the proof." |
| 0:20 | Add `plant_biology_notes.pdf` with **+**, then choose the staff handbook again | "The words behind the page come from the document. They change with every document." |
| 0:45 | Ask: "How many days of paid annual leave do full-time staff get?" | "The answer has a source and a confidence level." |
| 1:05 | Click the page button | "This is the original page. The exact lines are highlighted." |
| 1:25 | Ask: "Which pension scheme does the Trust use?" | "This is not in the handbook. VeriDoc says so and does not guess." |
| 1:45 | Open AI Teacher, choose Child, ask: "How does annual leave work?" | "I can ask the teacher anything. She walks in, explains it with her voice and hands, and the board fills while she speaks." |
| 2:40 | Press **Let me explain it back** and type a mistake, for example: "Staff get 20 days of leave." | "Now I am the teacher. VeriDoc shows what was correct, what was wrong and what I missed." |
| 3:15 | Open Games, start Answer Drive and give one wrong answer | "The questions come from the document. A wrong answer costs a life and shows the right answer with its page." |
| 3:55 | Finish the round and press **Teach me this** on a weak topic | "The game finds my weak topics and sends me straight back to the teacher." |
| 4:15 | Show `evaluation/results/retrieval.png` | "I compared four search methods on the same 30 questions. Hybrid search with re-ranking placed the right passage highest, with an MRR of 0.903. The next best was 0.828. It is slower, about 1.2 seconds on my laptop." |
| 4:45 | Finish | "The AI can still make mistakes. That is why VeriDoc always shows the source." |

## Questions you may be asked

- **Why not send the whole PDF to the AI?** Long documents cost more, and it is harder to check where an answer came from.
- **How do you stop wrong answers?** The model must quote the document. The program checks that the source exists, and a second request checks that it supports the answer.
- **Is the confidence level a probability?** No. It is an estimate from the search score, the exact quotes and the support check.
- **How strong is the evaluation?** It is small: 30 answerable questions on three short documents written for this test. Small differences may be chance.
- **Did you make the 3D teacher yourself?** The 3D model is a free one for non-commercial use, and the README names its source. The walking, pointing, eye contact and mouth movements are made by the code of this project.

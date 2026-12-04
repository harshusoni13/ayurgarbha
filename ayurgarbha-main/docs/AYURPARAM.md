# AyurParam integration (`docs/AYURPARAM.md`)

## Model
`bharatgenai/AyurParam` — ~2.9B-parameter bilingual (Hindi/English) Ayurveda language model by BharatGen, Apache-2.0, gated on Hugging Face. Context window 2048 tokens; prompt format `<context> … <user> … <assistant>`. Paper: arXiv:2511.02374. Naming: https://bharatgen.com/licence/#names

## How the app uses it
1. The app answers from **verified records** (client-side BM25) by default — zero third-party requests.
2. If `frontend/ai-config.json` points to a reachable AI server, the app sends `{question, context}` (context = ≤2 relevant verified records, ≤800 chars, in the question's language). Nothing else leaves the device.
3. The server (`ai-server/`) generates ≤160 tokens, then applies filters; a flagged answer is dropped and the app shows the verified answer instead.
4. 25-second timeout; any failure → silent fallback.

## Hosting used for demonstrations
The model runs on the presenter's laptop GPU (8 GB VRAM, fp16 ≈ 5.8 GB) and is exposed through an ngrok tunnel with a fixed domain. Earlier hosting attempts (Modal, Hugging Face Spaces, Kaggle) were dropped because they need a payment card or are not permitted for serving; their files were removed.

## Files
`ai-server/server.py`, `ai-server/helpers.py`, `ai-server/test_helpers.py`, `frontend/ai-config.json`, `frontend/js/ai-link.js`, `frontend/js/query-normalize.js`, `frontend/data/aliases.json`.

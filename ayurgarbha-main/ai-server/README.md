# AyurGarbha AI server (optional)

Runs **AyurParam** (`bharatgenai/AyurParam`, Apache-2.0, gated on Hugging Face) on a local GPU and exposes `POST /ask` and `GET /health`. The web app uses it only when this server is reachable; otherwise it answers from verified records.

- `server.py` — FastAPI app; CORS restricted to the app's Vercel origin (and localhost); one generation at a time; global rate limit; **never logs or stores questions, context or answers**.
- `helpers.py` — prompt building (≤2048-token window), language gate, safety filters (dose/frequency, risky terms, echo, mixed language, ungrounded, novel food/herb names).
- `test_helpers.py` — unit tests for the helpers (`python test_helpers.py`).
- `start_ayurparam.bat` — Windows helper that starts the server and the tunnel (paths and tunnel domain are examples; edit for your machine).

**Secrets:** no tokens are stored in this repository. Log in once with `hf auth login` (the token stays in your own Hugging Face cache). The tunnel auth token lives in the tunnel client's own config.

Quick start (Windows, NVIDIA GPU with ≥8 GB):
```
py -3.11 -m venv venv && venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cu124
pip install "transformers==4.46.3" "huggingface_hub<1.0" accelerate sentencepiece fastapi uvicorn
hf auth login
python server.py
```
Model: A. Pundalik et al., *AyurParam: A State-of-the-Art Bilingual Language Model for Ayurveda*, arXiv:2511.02374 (BharatGen).

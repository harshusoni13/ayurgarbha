"""AyurGarbha - AyurParam server for the presenter's own laptop (RTX GPU).

Run:  python server.py        (uses the saved Hugging Face login: run `hf auth login` once;
      the token is never put in code or files)
Privacy: question/context are never printed, logged or stored.
"""
import os
import threading
import traceback
import time
from collections import defaultdict, deque

import torch
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from transformers import AutoModelForCausalLM, AutoTokenizer

from helpers import (UNGROUNDED_MAX, build_prompt, clean_question, echoes_prompt, grounded_ratio,
                     is_flagged, language_mismatch, looks_copied,
                     novel_terms, risky_answer, says_unavailable, script_kind,
                     style_suffix, trim_to_sentence)

MODEL_ID = "bharatgenai/AyurParam"
HF_TOKEN = os.environ.get("HF_TOKEN")
ALLOWED_ORIGINS = [
    "https://ayurgarbha-frontend.vercel.app",
    "http://localhost:3000", "http://127.0.0.1:3000",
    "http://localhost:5500", "http://127.0.0.1:5500",
    "http://localhost:8000", "http://127.0.0.1:8000",
]
RATE_LIMIT = 6          # requests per minute per client
PORT = int(os.environ.get("PORT", "8787"))
GEN_TOKENS = 160        # shorter answers = faster + less rambling

device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.float16 if device == "cuda" else torch.float32
print(f"[server] loading model on {device} ...")
try:
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, token=HF_TOKEN, trust_remote_code=False)
except Exception:
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, token=HF_TOKEN, trust_remote_code=True)
# low_cpu_mem_usage + device_map: weights go shard-by-shard straight to the GPU,
# so the 16 GB of system RAM is not exhausted (checkpoint is ~11 GB in fp32).
model = AutoModelForCausalLM.from_pretrained(
    MODEL_ID, token=HF_TOKEN, trust_remote_code=True, torch_dtype=dtype,
    low_cpu_mem_usage=True, device_map=device,
).eval()
print("[server] model ready")
if device == "cuda":
    print(f"[server] GPU memory used by model: {torch.cuda.memory_allocated()/1e9:.1f} GB")

gen_lock = threading.Lock()          # one generation at a time (8 GB VRAM)
hits = defaultdict(lambda: deque())

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.add_middleware(
    CORSMiddleware, allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "ngrok-skip-browser-warning"],
)


class AskIn(BaseModel):
    question: str
    context: str = ""


def _generate(prompt: str) -> str:
    t0 = time.time()
    enc = tokenizer(prompt, return_tensors="pt")
    enc = {k: v.to(device) for k, v in enc.items() if k in ("input_ids", "attention_mask")}
    n_in = enc["input_ids"].shape[1]
    kw = dict(max_new_tokens=GEN_TOKENS, do_sample=True, top_k=50, top_p=0.95,
              temperature=0.6, eos_token_id=tokenizer.eos_token_id,
              pad_token_id=tokenizer.eos_token_id)
    cache_used = True
    with torch.no_grad():
        try:
            out = model.generate(**enc, use_cache=True, **kw)
        except Exception as e:
            cache_used = False
            tb = traceback.format_exc().strip().splitlines()
            print(f"[gen] use_cache=True failed: {tb[-1]}")   # error text only, no user content
            print("[gen]   at: " + (tb[-3].strip() if len(tb) >= 3 else ""))
            print("[gen] retrying without cache (slow)")
            out = model.generate(**enc, use_cache=False, **kw)
    n_new = out.shape[1] - n_in
    dt = time.time() - t0
    # timing only - never prints the question, context or answer
    print(f"[gen] in={n_in} new={n_new} tokens, {dt:.1f}s, {n_new/max(dt,0.01):.1f} tok/s, cache={cache_used}")
    text = tokenizer.decode(out[0][n_in:], skip_special_tokens=True).strip()
    return trim_to_sentence(text) if n_new >= GEN_TOKENS - 2 else text


@app.get("/health")
def health():
    return {"ok": True, "model": "AyurParam", "device": device}


@app.post("/ask")
def ask(body: AskIn):
    now = time.time()
    q = hits["all"]                       # global limit: no client identity is stored
    while q and now - q[0] > 60:
        q.popleft()
    if len(q) >= RATE_LIMIT:
        return {"ok": False, "error": "rate_limited"}
    q.append(now)
    if not body.question.strip():
        return {"ok": False, "error": "empty_question"}
    q = clean_question(body.question)[:240]
    if script_kind(q) not in ("hindi", "english"):
        return {"ok": False, "error": "unsupported_language"}   # Hinglish etc.: no generation
    with gen_lock:
        text = _generate(build_prompt(tokenizer, q + style_suffix(q), body.context))
    reasons = []
    if is_flagged(text): reasons.append("dose_or_short")
    if looks_copied(q, text): reasons.append("copied")
    if risky_answer(text): reasons.append("risky")
    if says_unavailable(text): reasons.append("unavailable")
    if novel_terms(text, body.context): reasons.append("novel_term")
    if echoes_prompt(q, text): reasons.append("echo")
    if language_mismatch(q, text): reasons.append("mixed_language")
    ov = grounded_ratio(text, body.context)
    if ov < UNGROUNDED_MAX: reasons.append("ungrounded")
    print(f"[gen] flagged={reasons or 'no'} overlap={ov:.2f}")  # no content
    return {"ok": True, "answer": text, "flagged": bool(reasons)}


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning", access_log=False)

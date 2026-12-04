# 🪷 AyurGarbha (आयुर्गर्भ) — Ayurveda Pregnancy Care Companion

> **संक्षिप्त सार:** आयुर्गर्भ गर्भवती माताओं के लिए चरक व सुश्रुत संहिता (NIIMH e-Samhita) तथा WHO / MoHFW दिशानिर्देशों पर आधारित द्विभाषी (हिन्दी/अंग्रेज़ी) शैक्षिक मार्गदर्शन ऐप है। इसमें कोई खाता नहीं है, आपका व्यक्तिगत विवरण केवल आपके फ़ोन/ब्राउज़र में रहता है, और यह औषधि-मात्रा या चिकित्सीय निदान नहीं देता। किसी भी लक्षण या उपचार से पहले योग्य चिकित्सक से परामर्श करें।

**Live app:** https://ayurgarbha-frontend.vercel.app · **License:** MIT

AyurGarbha is a bilingual (Hindi default, English toggle) web app that gives **educational** pregnancy guidance grounded in the **Charaka Samhita** and **Sushruta Samhita**, alongside modern public-health guidance (WHO, MoHFW/NHM). It is account-less, privacy-first and works from the phone browser. It is **not** a medical device and gives no diagnosis or drug doses.

## What the app contains (9 sections)
1. **Garbhini Lakshana** — early, manifest and abnormal symptoms.
2. **Do's & Don'ts** — general Ahara-Vihara rules and month-wise (Masanumasika) diet.
3. **Psychology Boost** — Dauhrida guidance, Lotus-Om breathing practice, EPDS self-check with Tele-MANAS link.
4. **Minor Discomforts** — gentle lifestyle guidance for common complaints.
5. **High-Risk Signs** — rule-based red-flag checker with immediate hospital / 108 referral message.
6. **Know Your Fetus (months 1–9)** — Samhita descriptions, modern developmental notes, Baby's Growth tab (size and weight *ranges*), 2D illustrations and an interactive 3D viewer.
7. **Investigations & Immunization** — ANC visit schedule and trimester-wise tests, with sonography months highlighted.
8. **FAQs** — 140 searchable bilingual FAQs.
9. **Mother's Weight** — private weight log with gentle notices (stored only on the device) and a "where the weight goes" chart.

Home screen: animated mother illustration with a 3D mother-and-womb viewer, month-wise "this month" card (baby / mother).

## Ask AyurGarbha
Type a question in Hindi, English or Hinglish. The app
1. runs a **red-flag check first** (bleeding, reduced movements, etc. → "see a doctor now"),
2. understands months / trimesters and topics through a search vocabulary (`aliases.json`),
3. searches **49 verified Samhita records** with a client-side BM25 engine, ranking the record whose *main topic* matches above incidental mentions,
4. shows the matching verified source(s); if nothing relevant is found it says so and shows related information instead of guessing.

### Optional AI answers (AyurParam) — off unless a presenter server is running
When the presenter's own computer is running the AI server, the Ask page can add a short **AI-generated** answer (labelled "AI द्वारा बना / AI-generated") written by **AyurParam** (BharatGen, 2.9B bilingual Ayurveda language model, Apache-2.0), always shown **above the verified sources**, never instead of them.
- **Where it runs:** on a laptop GPU using Hugging Face Transformers + PyTorch (`ayurgarbha-main/ai-server/`). The model weights are **not** in this repository. The laptop is reached through an ngrok tunnel; if the laptop is off or slow (25 s timeout) the app silently falls back to the verified-record answer.
- **What is sent:** only the question text and at most ~800 characters of *verified record text*. **Never** name, age, LMP, weight log or anything from local storage. (Traffic passes through the tunnel provider in transit.) With no AI server there are **no third-party network requests**.
- **Safety filters (a flagged AI answer is never shown):** dose / frequency patterns, Romanised-Hindi questions (the model cannot read them), risky terms (e.g. abortion-related), echoed prompt text or record IDs, mixed languages, answers with no overlap with the verified context, and any specific food / herb / medicine name that is not present in the verified context.
- **Limits:** AyurParam is a small model; AI text is informational, may be incomplete, and is not medical advice.

## Privacy & safety
- No accounts, no analytics, no cookies for tracking. Name, age, LMP/month, weight log, water intake and EPDS answers stay in the browser's `localStorage`; **"मेरा डेटा मिटाएँ / Delete My Data"** erases them.
- A consent screen explains the data practices, including the DPDP Act 2023.
- **Verified Sanskrit only:** Sanskrit is displayed only for records with `text_verified === true`, tier A and not UI-blocked. Records about medicines, procedures, rituals or sex-determination (tier B/C) are suppressed. 49 records are shown in the app; 28 more are text-verified but hidden by design (medicinal/procedural/gender topics); none pending.
- No drug doses, no diagnosis. Users are consistently asked to consult a qualified physician.

## Data sources
Charaka Samhita and Sushruta Samhita (NIIMH e-Samhita); WHO Antenatal Care guidelines; MoHFW / NHM programmes (PMSMA, Anaemia Mukt Bharat, UIP); standard modern obstetric references. Full attributions: [`ayurgarbha-main/docs/CREDITS.md`](ayurgarbha-main/docs/CREDITS.md).

## Tech
Vanilla JavaScript, HTML/CSS (no framework, no build step), `localStorage`, Three.js (3D viewers), client-side BM25 retrieval, static hosting on Vercel (root `ayurgarbha-main`, output `frontend`). AI server (optional): Python, Transformers, PyTorch, FastAPI.

## Run & test
```bash
python -m http.server 8080 --directory ayurgarbha-main/frontend      # open http://localhost:8080
cd ayurgarbha-main
node tests/test_ui_visibility.js && node tests/test_growth_data.js && node tests/test_ai_link.js && node tests/test_query_normalize.js
```
AI server: see [`ayurgarbha-main/ai-server/README.md`](ayurgarbha-main/ai-server/README.md).

## License
MIT — see [LICENSE](LICENSE).

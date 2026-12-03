# 🪷 AyurGarbha — Ayurveda Pregnancy Care Companion (Charaka & Sushruta)

> **संक्षिप्त सार (हिन्दी):** आयुर्गर्भ गर्भवती माताओं के लिए चरक संहिता एवं सुश्रुत संहिता (NIIMH e-Samhita) तथा आधुनिक जन-स्वास्थ्य दिशानिर्देशों (WHO / MoHFW) पर आधारित एक द्विभाषी (हिन्दी/अंग्रेज़ी) शैक्षिक मार्गदर्शन ऐप है। यह पूर्णतः स्थानीय (`localStorage`) रूप से चलता है, इसमें कोई खाता या बाहरी नेटवर्क अनुरोध नहीं है, और यह किसी भी प्रकार की चिकित्सीय सलाह या औषधि-मात्रा नहीं देता। किसी भी आपातकालीन लक्षण या उपचार से पूर्व योग्य चिकित्सक से परामर्श अवश्य लें।

---

## Overview

**AyurGarbha** is a bilingual (Hindi default + English toggle), static web application providing educational maternal care guidance grounded in **Charaka Samhita** and **Sushruta Samhita** alongside **WHO** and **MoHFW / NHM** antenatal guidance.

### Key Features
- **8 Guided Sections**:
  1. **Garbhini Lakshana**: Early (`Sadyogrihita`), manifest (`Vyakta`), and abnormal symptoms.
  2. **Do's & Don'ts**: General `Ahara-Vihara` rules, month-wise *Masanumasika Paricharya*, and the institutional **Suprajaa** month-wise diet table (Months 1–9).
  3. **Psychology Boost**: *Dauhrida* guidance, **Lotus-Om Breathing Practice** (configurable pace + optional local Om chant audio), and **EPDS** self-check with Tele-MANAS helpline link.
  4. **Minor Discomforts**: Gentle lifestyle guidance for common discomforts (`Chhardi`, swelling, constipation, headache, insomnia, backache).
  5. **High-Risk Signs (Upadrava)**: Rule-based red-flag symptom checker and immediate **108** ambulance / hospital referral banner.
  6. **Know Your Fetus (Months 1–9)**: Month-wise Samhita descriptions, modern developmental notes, high-resolution 2D illustrations, and an interactive **3D Fetus Viewer**.
  7. **Investigations & Immunization**: ANC visit schedules, trimester-wise investigations, and immunization/supplementation overview.
  8. **FAQs**: 140 searchable bilingual pregnancy and delivery FAQs with verified Samhita references.
- **Home Interactive Mother View**: Animated 2D illustration with lazy-loaded interactive **3D Mother & Womb Viewer** (with month preview stepper and expanded modal).
- **Ask AyurGarbha**: Client-side BM25 Samhita search with pre-search red-flag symptom gating (and an optional configurable `AI_ASK_ENDPOINT` switch for future AI integration).

---

## Privacy & Architecture
- **No Accounts / No Tracking**: Zero user registration, zero analytics, and 0 external requests by default; only the question text is sent when the AI server is on.
- **Local-Only Storage**: Profile details (name, age, LMP/month), water intake, EPDS answers, and language preference are stored exclusively in browser `localStorage` and can be erased anytime via **"मेरा डेटा मिटाएँ / Delete My Data"**.

## Safety Rules
- **Verified Sanskrit Only**: Sanskrit verses are displayed only when `text_verified === true`, `tier === "A"`, and `ui_blocked !== true`.
- **Tier B/C Suppressed**: Records involving medicines, procedures, rituals, or sex-determination (`Tier B` / `Tier C`) are blocked from public display (`ui_blocked: true`).
- **No Drug Dosages / No Medical Diagnosis**: Educational and health-promotion guidance only; users are consistently advised to consult a qualified physician.

## Data Sources
- **Classical Texts**: Charaka Samhita & Sushruta Samhita (sourced via **NIIMH e-Samhita**).
- **Modern Public Health Guidance**: **WHO** Antenatal Care Guidelines and **MoHFW / NHM** (PMSMA, Anaemia Mukt Bharat, UIP).
- *(Book and asset attributions are listed in `docs/CREDITS.md`.)*

---

## Running & Deployment
AyurGarbha is a 100% static frontend application:
- **Local Preview**: Serve `ayurgarbha-main/frontend` with any static HTTP server (e.g., `python -m http.server 8080 --directory frontend`).
- **Vercel Deployment**: Root directory `ayurgarbha-main`, Output directory `frontend`, no build step required.

## Testing
Run the data-visibility and safety-gate test suite:
```bash
node tests/test_ui_visibility.js
```

## Credits
- **Mother-Baby Background Logo & 2D Illustrations** (`assets/img/mother-baby-bg.webp`, `assets/img/mother-2d.webp`, `assets/fetus/month-1..9.webp`): AI-generated (Gemini) by the project team.
- **3D Fetus & Mother Viewers** (`js/fetus-3d-viewer.js`, `js/mother-3d-viewer.js`): Custom Three.js components supplied by the project team.
- **Three.js** (`vendor/three.module.js`): MIT License, © three.js authors (see `frontend/vendor/LICENSE`).
- **Om Audio** (`assets/audio/om-chant.mp3`): kalsstockmedia (Pixabay, ID 229614), downloaded 28/11/2026.
- **Full Attributions**: See `docs/CREDITS.md`.


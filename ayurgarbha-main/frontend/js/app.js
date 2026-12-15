/* =====================================================================
 * AyurGarbha — app.js
 * Phase 2: Splash -> Consent -> Acts -> Details Form -> 6-Card Home
 * Light Theme, Hindi (default) + English toggle, localStorage-only.
 * ===================================================================== */
(function () {
  "use strict";
  const DB = window.DB;
  const ASSET_VER = "20261203pt";
  const assetUrl = (p) => `${p}${p.includes("?") ? "&" : "?"}v=${ASSET_VER}`;
  function formatAyurRefEn(raw) {
    if (!raw) return "";
    const devDigits = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };
    let out = String(raw).replace(/[०-९]/g, (d) => devDigits[d] || d);
    out = out
      .replace(/चरक संहिता/g, "Charaka Samhita,")
      .replace(/सुश्रुत संहिता/g, "Sushruta Samhita,")
      .replace(/अष्टांग हृदय/g, "Ashtanga Hridaya,")
      .replace(/काश्यप संहिता/g, "Kashyapa Samhita,")
      .replace(/शारीरस्थान/g, "Sharirasthana")
      .replace(/उत्तरस्थान/g, "Uttarasthana")
      .replace(/सूत्रस्थान/g, "Sutrasthana")
      .replace(/निदानस्थान/g, "Nidanasthana")
      .replace(/चिकित्सास्थान/g, "Chikitsasthana")
      .replace(/अध्याय/g, "Ch.")
      .replace(/\s+एवं\s+/g, " and ");
    // Strip untranslated Devanagari parenthetical notes in English mode
    out = out.replace(/\s*\([^)]*[\u0900-\u097F][^)]*\)/g, "");
    return out.replace(/,\s*([,;।.])/g, "$1").replace(/[।]+/g, ".").replace(/\s{2,}/g, " ").trim();
  }
  let cachedWebglSupport = null;
  function hasWebGLSupport() {
    if (cachedWebglSupport !== null) return cachedWebglSupport;
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl");
      cachedWebglSupport = Boolean(gl);
      if (gl) {
        const ext = gl.getExtension("WEBGL_lose_context");
        if (ext) ext.loseContext();
      }
    } catch (e) {
      cachedWebglSupport = false;
    }
    return cachedWebglSupport;
  }
  function motherMovementNoteText(m) {
    const isHi = S.lang === "hi";
    if (Number(m) < 4) {
      return isHi
        ? "शिशु की हलचल आमतौर पर चौथे-पाँचवें माह से महसूस होने लगती है।"
        : "Baby's movements are usually felt from around the 4th-5th month.";
    }
    return isHi
      ? "हलचल महसूस होने का समय हर महिला में थोड़ा अलग हो सकता है।"
      : "The time when movements are felt can differ slightly from woman to woman.";
  }
  let prefetchedMonths = false;
  function ensureMonthPreload(m) {
    const id = "fetusPreloadLink";
    let link = document.getElementById(id);
    if (!link) {
      link = document.createElement("link");
      link.id = id;
      link.rel = "preload";
      link.as = "image";
      document.head.appendChild(link);
    }
    link.href = assetUrl(`assets/fetus/month-${m}.webp`);
  }
  function prefetchAllFetusMonths(curM) {
    if (prefetchedMonths) return;
    prefetchedMonths = true;
    const run = () => {
      for (let i = 1; i <= 9; i++) {
        if (i === curM) continue;
        const img = new Image();
        img.decoding = "async";
        img.src = assetUrl(`assets/fetus/month-${i}.webp`);
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(run, { timeout: 2000 });
    } else {
      setTimeout(run, 800);
    }
  }
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const E = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));
  const todayStr = () => new Date().toISOString().slice(0, 10);
  const fmtDate = (s) => {
    if (!s) return "—";
    const d = new Date(s + (s.length === 10 ? "T00:00:00" : ""));
    return isNaN(d) ? s : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };
  const parseDate = (s) => {
    if (!s) return null;
    const d = new Date(s + "T00:00:00");
    return isNaN(d) ? null : d;
  };
  const gestationalWeeks = (lmp) => {
    const l = parseDate(lmp);
    if (!l) return null;
    const days = Math.floor((new Date() - l) / 86400000);
    return { days, weeks: Math.floor(days / 7), rem: days % 7 };
  };
  const monthFromWeeks = (w) => Math.max(1, Math.min(9, Math.floor((w || 0) / 4.345) + 1));
  const eddFromLmp = (lmp) => {
    const l = parseDate(lmp);
    if (!l) return null;
    return new Date(l.getTime() + 280 * 86400000).toISOString().slice(0, 10);
  };

  /* ------------------- Bilingual Translations (हिन्दी Default + English) ------------------- */
  const I18N = {
    hi: {
      brandSub: "गर्भिणी परिचर्या मार्गदर्शन · आयुर्वेद अनुसार (चरक व सुश्रुत संहिता)",
      langBtn: "English (EN)",
      skip: "आगे बढ़ें / Skip →",
      splashSub: "गर्भिणी परिचर्या · आयुर्वेद आधारित मार्गदर्शन (चरक व सुश्रुत संहिता)",
      consentTitle: "सहमति एवं गोपनीयता सूचना (Consent)",
      consentPoints: [
        "आपका सारा व्यक्तिगत डेटा (नाम, आयु, LMP, माह) केवल इसी फ़ोन के ब्राउज़र (localStorage) में सुरक्षित रहेगा।",
        "यदि AI उत्तर चालू है, तो सिर्फ़ आपका प्रश्न-पाठ उस सर्वर को जाता है; नाम, उम्र, LMP कभी नहीं।",
        "यह ऐप केवल जानकारी, शैक्षिक एवं स्वास्थ्य संवर्धन हेतु मार्गदर्शन है — यह चिकित्सा सलाह या निदान नहीं है।"
      ],
      consentAgree: "सहमत हूँ — मैंने उपरोक्त सभी बिंदु पढ़ और समझ लिए हैं।",
      consentNext: "आगे बढ़ें →",
      consentNeedCheck: "कृपया आगे बढ़ने के लिए 'सहमत हूँ' पर टिक करें।",
      actsTitle: "कानूनी सूचना",
      dpdpTitle: "🔒 डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम (DPDP Act), 2023 — डेटा गोपनीयता",
      dpdpText: "भारत के डिजिटल व्यक्तिगत डेटा संरक्षण अधिनियम 2023 के अनुरूप: आपका डेटा आपके डिवाइस पर ही रहता है और आप किसी भी समय 'मेरा डेटा मिटाएँ' से इसे स्थायी रूप से हटा सकती हैं।",
      medTitle: "⚕️ चिकित्सा अस्वीकरण (Medical Disclaimer)",
      medText: "यहाँ दी गई जानकारी सामान्य जानकारी, शैक्षिक मार्गदर्शन हेतु है। किसी भी औषधि, उपचार, काढ़ा या आहार परिवर्तन से पूर्व योग्य आयुर्वेदिक/प्रसूति चिकित्सक से परामर्श अवश्य लें।",
      emgTitle: "🚨 आपातकालीन सेवा — 108",
      emgText: "योनि से रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, धुँधला दिखना, दौरे या शिशु की हलचल कम होने पर बिना देरी किए 108 पर कॉल करें या तुरंत अस्पताल जाएँ।",
      actsNext: "समझ लिया, आगे बढ़ें →",
      formTitle: "गर्भिणी विवरण फ़ॉर्म",
      formDesc: "कृपया अपनी जानकारी भरें:",
      nameLabel: "नाम",
      namePh: "जैसे: प्रिया",
      ageLabel: "आयु (वर्ष) *",
      agePh: "जैसे: 26",
      modeLmp: "गर्भकाल की गणना",
      modeMonth: "वर्तमान माह (1–9) चुनें",
      lmpLabel: "अंतिम मासिक धर्म के प्रथम दिवस (LMP) *",
      monthLabel: "वर्तमान गर्भ माह (1–9) *",
      langLabel: "पसंदीदा भाषा (Language)",
      firstPregLabel: "क्या यह आपकी पहली गर्भावस्था है?",
      pregTestLabel: "क्या आपने प्रेगनेंसी टेस्ट करवाया है?",
      yes: "हाँ",
      no: "नहीं",
      calcTitle: "गणना परिणाम",
      calcWeeks: "गर्भ सप्ताह",
      calcMonth: "वर्तमान माह",
      calcEdd: "अनुमानित प्रसव-तिथि (EDD)",
      saveForm: "सहेजें और होम पर जाएँ →",
      deleteMyData: "मेरा डेटा मिटाएँ",
      homeGreeting: "नमस्ते",
      editProfile: "✏️ विवरण बदलें",
      backHome: "← होम पर लौटें",
      askTitle: "आयुर्वेद से पूछें (Ask AyurGarbha)",
      askDesc: "गर्भावस्था से जुड़ा अपना प्रश्न पूछें (आयुर्वेद संहिता-आधारित मार्गदर्शन)।",
      askBtn: "प्रश्न पूछें →",
      emgStripTitle: "आपातकाल में तुरंत 108 पर कॉल करें",
      emgStripDesc: "रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, दौरे या शिशु की हलचल कम होने पर तुरंत अस्पताल जाएँ।",
      call108: "📞 108 कॉल करें",
      weightSameScaleNote: "हमेशा एक ही तराजू/मशीन पर वजन नापें, तभी तुलना सही रहेगी।",
      sections: [
        { id: "lakshana", num: "सेक्शन 1", ic: "🌸", title: "सद्योगृहीत गर्भ के लक्षण", desc: "गर्भधारण के प्रारंभिक लक्षण एवं विपरीत लक्षण चेतावनी" },
        { id: "dos_donts", num: "सेक्शन 2", ic: "🥗", title: "Do's & Don'ts", desc: "आहार, विहार और मासानुमासिक परिचर्या" },
        { id: "psychology", num: "सेक्शन 3", ic: "🧘‍♀️", title: "साइकोलॉजी बूस्ट", desc: "दौहृद, मन की शांति, ब्रीदिंग और मानसिक स्वास्थ्य" },
        { id: "minor", num: "सेक्शन 4", ic: "🌿", title: "छोटी तकलीफ़ें", desc: "छर्दि, शोफ, कब्ज़, सिरदर्द, अनिद्रा, पीठ दर्द" },
        { id: "high_risk", num: "सेक्शन 5", ic: "🚨", title: "हाई-रिस्क लक्षण (उपद्रव)", desc: "तुरंत अस्पताल / 108 आपातकालीन संकेत" },
        { id: "fetus", num: "सेक्शन 6", ic: "👶", title: "Know Your Fetus", desc: "माह 1–9 गर्भ का क्रमिक विकास" }
      ],
      placeholderMsg: "यह सेक्शन सत्यापित संहिता श्लोकों और सामग्री के साथ है।"
    },
    en: {
      brandSub: "Pregnancy care guidance · As per Ayurveda (Charaka & Sushruta Samhitas)",
      langBtn: "हिन्दी (HI)",
      skip: "Skip →",
      splashSub: "Garbhini Paricharya · Ayurveda Guidance (Charaka & Sushruta Samhitas)",
      consentTitle: "Consent & Privacy Notice",
      consentPoints: [
        "All your personal data (name, age, LMP, month) stays strictly on this phone in localStorage.",
        "If AI answers are on, only your question text is sent to that server; never name, age or LMP.",
        "This app provides guidance for information, educational and health-promotion purposes only — it is not medical advice or diagnosis."
      ],
      consentAgree: "I Agree — I have read and understood the above points.",
      consentNext: "Continue →",
      consentNeedCheck: "Please tick 'I Agree' before continuing.",
      actsTitle: "Legal Notice",
      dpdpTitle: "🔒 Digital Personal Data Protection (DPDP) Act, 2023 — Data Privacy",
      dpdpText: "Aligned with India's Digital Personal Data Protection Act 2023: your records stay on your device, and you can permanently erase them anytime using 'Delete My Data'.",
      medTitle: "⚕️ Medical Disclaimer",
      medText: "Information here is for general information and educational guidance only. Always consult a qualified physician before taking any medicine, treatment, herb, or changing your diet.",
      emgTitle: "🚨 Emergency Helpline — 108",
      emgText: "In case of vaginal bleeding, fluid leak, severe headache, blurred vision, seizures, or reduced fetal movement, call 108 or go to the nearest hospital immediately.",
      actsNext: "Understood, Continue →",
      formTitle: "Maternal Details Form",
      formDesc: "Please fill in your information:",
      nameLabel: "Name",
      namePh: "e.g. Priya",
      ageLabel: "Age (Years) *",
      agePh: "e.g. 26",
      modeLmp: "Gestational Age Calculation",
      modeMonth: "Select Current Month (1–9)",
      lmpLabel: "First Day of Last Menstrual Period (LMP) *",
      monthLabel: "Current Pregnancy Month (1–9) *",
      langLabel: "Preferred Language",
      firstPregLabel: "Is this your first pregnancy?",
      pregTestLabel: "Have you done a pregnancy test?",
      yes: "Yes",
      no: "No",
      calcTitle: "Calculated Summary",
      calcWeeks: "Gestational Weeks",
      calcMonth: "Current Month",
      calcEdd: "Estimated Due Date (EDD)",
      saveForm: "Save & Go to Home →",
      deleteMyData: "Delete My Data",
      homeGreeting: "Namaste",
      editProfile: "✏️ Edit Details",
      backHome: "← Back to Home",
      askTitle: "Ask Ayurveda (AyurGarbha)",
      askDesc: "Ask a pregnancy-related question grounded in Ayurveda (Charaka & Sushruta Samhitas).",
      askBtn: "Open Ask →",
      emgStripTitle: "Call 108 Immediately in Emergency",
      emgStripDesc: "Seek urgent hospital care for bleeding, fluid leak, severe headache, seizures, or reduced fetal movement.",
      call108: "📞 Call 108",
      weightSameScaleNote: "Always weigh yourself on the same scale, so changes can be compared.",
      sections: [
        { id: "lakshana", num: "Section 1", ic: "🌸", title: "Early Signs of Conception", desc: "Sadyogrihita Garbha Lakshana & warning signs" },
        { id: "dos_donts", num: "Section 2", ic: "🥗", title: "Do's & Don'ts", desc: "Ahara, Vihara & Month-wise Masanumasika regimen" },
        { id: "psychology", num: "Section 3", ic: "🧘‍♀️", title: "Psychology Boost", desc: "Dauhrida, calmness, breathing & mental wellbeing" },
        { id: "minor", num: "Section 4", ic: "🌿", title: "Minor Discomforts", desc: "Nausea, swelling, constipation, headache, backache" },
        { id: "high_risk", num: "Section 5", ic: "🚨", title: "High-Risk Signs (Upadrava)", desc: "Urgent hospital / 108 emergency indicators" },
        { id: "fetus", num: "Section 6", ic: "👶", title: "Know Your Fetus", desc: "Month 1–9 sequential fetal development" }
      ],
      placeholderMsg: "This section is populated with verified Samhita verses and content."
    }
  };

  const S = {
    lang: localStorage.getItem("ayur_lang") || "hi",
    screen: "splash", // splash | consent | acts | form | home | section | ask | help
    activeSection: null,
    lakshanaTab: "sadyo", // sadyo | vyakta | abnormal
    dosTab: "monthly", // ahara_vihara | monthly
    dosMonth: null,
    minorSym: "chhardi",
    fetusMonth: null,
    fetusTab: "monthly", // monthly | growth
    fetusGrowthKey: null, // "1".."9" | "term"
    growthDistOpen: false,
    weightInfoExpanded: false,
    weightError: "",
    weightConfirmDeleteId: null,
    faqMonth: "all",
    faqQuery: "",
    highRiskSelected: [],
    epdsAnswers: {},
    epdsResult: null,
    breathingActive: false,
    breathingTimer: null,
    breathTickTimer: null,
    breathMins: 1,
    breathPace: "medium", // slow | medium | fast
    breathOm: false,
    breathTone: false,
    breathEndAt: null,
    audioCtx: null,
    concernGroup: "physical", // physical | emotional | mental
    concernId: "CON-1",
    consentChecked: false,
    formInputMode: "lmp",
    splashTimer: null,
    askQuery: "",
    askResult: null,
    askLoading: false,
    fetusInfoOpen: false,
    motherMode: "auto", // auto | 2d | 3d
    motherViewMonth: null,
    mother3dViewer: null,
    motherExpandViewer: null,
    mother3dLoadMs: null,
    mother3dFallback: false,
    shlokaObserver: null
  };

  /* ------------------- Rule-Based Red-Flag Engine (Phase 4) ------------------- */
  const HIGH_RISK_LIST = [
    {
      id: "bleeding",
      hi: "योनि से रक्तस्राव",
      en: "Vaginal bleeding",
      pattern: /bleed|bleeding|haemorrhage|hemorrhage|spotting|blood|रक्त|रक्तस्राव|खून|पुष्प/i
    },
    {
      id: "fluid",
      hi: "पानी छूटना (झिल्ली फटना)",
      en: "Amniotic fluid leaking",
      pattern: /leak|leaking|water broke|fluid gush|amniotic|pprom|पानी जाना|पानी छूटना|द्रव स्राव/i
    },
    {
      id: "headache_vision",
      hi: "तेज़ सिरदर्द या धुँधला दिखना",
      en: "Severe headache or blurred vision",
      pattern: /severe headache|throbbing headache|blurred vision|blur|spots before eyes|तेज़ सिरदर्द|धुंधला|धुँधला|अंधेरा/i
    },
    {
      id: "seizure",
      hi: "दौरे (Convulsions)",
      en: "Seizures / Convulsions",
      pattern: /seizure|convulsion|fits|eclampsia|दौरा|दौरे|झटका/i
    },
    {
      id: "fetal_movement",
      hi: "शिशु की हलचल कम होना",
      en: "Reduced or absent fetal movements",
      pattern: /reduced movement|decreased movement|no movement|absent movement|less kick|कम हलचल|हलचल कम|हिल नहीं रहा/i,
      // "can't feel the baby move" style wording; only an alert from month 5 (or when month is unknown)
      patternLate: [
        /(?:not|n't|unable|cannot|never|no longer)\W+(?:\w+\W+){0,3}(?:feel|felt|sense)\W+(?:\w+\W+){0,4}(?:movements?|move|moving|kicks?|kicking)/i,
        /(?:baby|fetus|foetus)\W+(?:\w+\W+){0,3}(?:not|n't|stopped|barely)\W+(?:\w+\W+){0,2}(?:moving|move|kicking|kick)/i,
        /(?:movements?|kicks)\W+(?:\w+\W+){0,3}(?:stopped|reduced|decreased|decreasing|less|absent|gone|missing)/i,
        /(?:हलचल|हरकत|किक|लात)[^।?\n]{0,20}(?:नहीं|बंद|कम)/,
        /(?:बच्चा|शिशु|बच्चे)[^।?\n]{0,15}(?:हिल|हलचल|लात|किक)[^।?\n]{0,12}(?:नहीं|बंद)/,
        /(?:halchal|hilna|hil raha|movement|kick)[^.?\n]{0,18}(?:nahi|nahin|band|kam)/i,
        /(?:baby|bachcha|bachha|bacha)[^.?\n]{0,12}(?:hil|move|kick)[^.?\n]{0,10}(?:nahi|nahin)/i
      ]
    },
    {
      id: "fever",
      hi: "तेज़ बुखार",
      en: "High fever",
      pattern: /high fever|chills|shivering|तेज़ बुखार|कंपकंपी|बुखार/i
    },
    {
      id: "vomiting",
      hi: "लगातार उल्टी (कुछ भी न पचना)",
      en: "Persistent vomiting",
      pattern: /persistent vomit|continuous vomit|hyperemesis|लगातार उल्टी|बार-बार उल्टी/i
    },
    {
      id: "abdominal_pain",
      hi: "पेट में तेज़ दर्द",
      en: "Severe abdominal pain",
      pattern: /severe abdominal pain|intense pelvic pain|तेज़ दर्द|असहनीय दर्द|पेट में तेज़/i
    }
  ];

  function getProfileMonthOrNull() {
    const p = DB.getSelfProfile ? DB.getSelfProfile() : null;
    if (!p) return null;
    if (p.month != null && !isNaN(Number(p.month)) && Number(p.month) >= 1) {
      return Math.max(1, Math.min(9, Number(p.month)));
    }
    if (p.lmp) {
      const g = gestationalWeeks(p.lmp);
      if (g && g.weeks >= 0) return monthFromWeeks(g.weeks);
    }
    return null;
  }

  function getEmergencyStripText(m) {
    const isHi = S.lang === "hi";
    if (m != null && Number(m) >= 4) {
      return isHi
        ? "रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, दौरे या शिशु की हलचल कम होने पर तुरंत अस्पताल जाएँ।"
        : "Seek urgent hospital care for bleeding, fluid leak, severe headache, seizures, or reduced fetal movement.";
    }
    return isHi
      ? "रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, दौरे या तेज़ पेट दर्द होने पर तुरंत अस्पताल जाएँ।"
      : "Seek urgent hospital care for bleeding, fluid leak, severe headache, seizures, or severe abdominal pain.";
  }

  function getEmergencyActText(m) {
    const isHi = S.lang === "hi";
    if (m != null && Number(m) >= 4) {
      return isHi
        ? "योनि से रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, धुँधला दिखना, दौरे या शिशु की हलचल कम होने पर बिना देरी किए 108 पर कॉल करें या तुरंत अस्पताल जाएँ।"
        : "In case of vaginal bleeding, fluid leak, severe headache, blurred vision, seizures, or reduced fetal movement, call 108 or go to the nearest hospital immediately.";
    }
    return isHi
      ? "योनि से रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, धुँधला दिखना, दौरे या तेज़ बुखार/पेट दर्द होने पर बिना देरी किए 108 पर कॉल करें या तुरंत अस्पताल जाएँ।"
      : "In case of vaginal bleeding, fluid leak, severe headache, blurred vision, seizures, high fever, or severe abdominal pain, call 108 or go to the nearest hospital immediately.";
  }

  // Month named in the question wins over the profile month; unknown month stays on the safe side.
  function lateFetalMovementAllowed(txt, profileMonth) {
    let qm = null;
    try {
      const n = window.AyurQueryNormalize && window.AyurQueryNormalize.normalizeQuery
        ? window.AyurQueryNormalize.normalizeQuery(txt)
        : null;
      if (n && n.months && n.months.length) qm = Math.min.apply(null, n.months);
    } catch (e) {
      qm = null;
    }
    const m = qm != null ? qm : profileMonth;
    return m == null || m >= 5;
  }

  function evaluateRedFlags({ text = "", selectedIds = [] } = {}) {
    const alerts = [];
    const seen = new Set();
    const sel = Array.isArray(selectedIds) ? selectedIds : [];
    const txt = String(text || "");
    const m = getProfileMonthOrNull();
    const allowFetalMovementChecklist = m != null && m >= 4;

    HIGH_RISK_LIST.forEach((rf) => {
      const matchedId = sel.includes(rf.id) && (rf.id !== "fetal_movement" || allowFetalMovementChecklist);
      let matchedTxt = txt ? rf.pattern.test(txt) : false;
      if (!matchedTxt && txt && rf.patternLate && lateFetalMovementAllowed(txt, m)) {
        matchedTxt = rf.patternLate.some((re) => re.test(txt));
      }
      if ((matchedId || matchedTxt) && !seen.has(rf.id)) {
        seen.add(rf.id);
        alerts.push({ id: rf.id, hi: rf.hi, en: rf.en });
      }
    });

    return {
      triggered: alerts.length > 0,
      blockAI: alerts.length > 0,
      alerts,
      bannerHTML(lang = S.lang) {
        if (!alerts.length) return "";
        const isHi = lang === "hi";
        return `
        <div class="emergency-banner-critical" role="alert">
          <div class="emergency-banner-title">
            <span>🚨</span>
            <b>${isHi ? "तुरंत अस्पताल जाएँ / 108 पर कॉल करें" : "Go to Hospital Immediately / Call 108"}</b>
          </div>
          <ul class="emergency-reasons-list">
            ${alerts.map((a) => `<li>${E(isHi ? a.hi : a.en)}</li>`).join("")}
          </ul>
          <div class="emergency-banner-action">
            <a href="tel:108" class="btn btn-primary btn-sm">📞 ${isHi ? "108 पर कॉल करें" : "Call 108"}</a>
            <span class="small" style="color:var(--crimson-d);">${isHi ? "विलंब न करें — यह आपातकालीन संकेत है।" : "Do not delay — urgent medical attention is required."}</span>
          </div>
        </div>`;
      }
    };
  }

  const t = (k) => {
    const dict = I18N[S.lang] || I18N.hi;
    return dict[k] != null ? dict[k] : I18N.hi[k] != null ? I18N.hi[k] : k;
  };

  function toast(msg, err) {
    const el = $("#toast");
    if (!el) return;
    el.textContent = msg;
    el.className = "toast" + (err ? " err" : "");
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => (el.hidden = true), 3200);
  }

  function clearSplashTimer() {
    if (S.splashTimer) {
      clearTimeout(S.splashTimer);
      S.splashTimer = null;
    }
  }

  function nextAfterSplash() {
    clearSplashTimer();
    if (!DB.hasConsent()) {
      S.screen = "consent";
    } else if (!DB.getSelfProfile()) {
      S.screen = "form";
    } else {
      S.screen = "home";
    }
    render();
  }

  /* ------------------- 1. SPLASH (SVG/CSS Lotus, 3–4s) ------------------- */
  function viewSplash() {
    return `
    <section class="splash-screen" aria-label="AyurGarbha Splash">
      <div class="lotus-wrap" aria-hidden="true">
        <div class="lotus-glow"></div>
        <svg class="lotus-svg" viewBox="0 0 200 180" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="petalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.95"/>
              <stop offset="100%" stop-color="#be123c" stop-opacity="0.9"/>
            </linearGradient>
            <linearGradient id="petalInner" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fb7185" stop-opacity="0.96"/>
              <stop offset="100%" stop-color="#e11d48" stop-opacity="0.92"/>
            </linearGradient>
            <radialGradient id="goldCore" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#fef08a"/>
              <stop offset="60%" stop-color="#f59e0b"/>
              <stop offset="100%" stop-color="#d97706" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <!-- Outer petals -->
          <path class="lotus-petal p1" d="M100,136 C55,134 26,108 22,74 C52,78 80,98 100,136 Z" fill="url(#petalGrad)"/>
          <path class="lotus-petal p2" d="M100,136 C145,134 174,108 178,74 C148,78 120,98 100,136 Z" fill="url(#petalGrad)"/>
          <path class="lotus-petal p3" d="M100,136 C60,124 38,88 46,48 C74,64 92,94 100,136 Z" fill="url(#petalGrad)"/>
          <path class="lotus-petal p4" d="M100,136 C140,124 162,88 154,48 C126,64 108,94 100,136 Z" fill="url(#petalGrad)"/>
          <!-- Inner petals -->
          <path class="lotus-petal p5" d="M100,138 C70,114 62,72 74,34 C90,58 98,94 100,138 Z" fill="url(#petalInner)"/>
          <path class="lotus-petal p6" d="M100,138 C130,114 138,72 126,34 C110,58 102,94 100,138 Z" fill="url(#petalInner)"/>
          <path class="lotus-petal p7" d="M100,138 C82,108 82,62 100,22 C118,62 118,108 100,138 Z" fill="url(#petalInner)"/>
          <!-- Base leaves -->
          <path class="lotus-petal p8" d="M100,140 C68,144 40,136 26,120 C52,124 76,130 100,140 Z" fill="#047857" opacity="0.8"/>
          <path class="lotus-petal p9" d="M100,140 C132,144 160,136 174,120 C148,124 124,130 100,140 Z" fill="#047857" opacity="0.8"/>
          <!-- Golden glow core -->
          <circle class="lotus-center" cx="100" cy="96" r="18" fill="url(#goldCore)"/>
        </svg>
      </div>
      <h1 class="splash-title">आयुर्गर्भ</h1>
      <p class="splash-sub">${E(t("splashSub"))}</p>
      <button class="btn btn-ghost btn-sm" data-action="skip-splash">${E(t("skip"))}</button>
    </section>`;
  }

  /* ------------------- 2. CONSENT ------------------- */
  function viewConsent() {
    const isHi = S.lang === "hi";
    const pts = t("consentPoints");
    return `
    <section class="glass flow-card">
      <span class="chip chip-ok">${isHi ? "🔒 2 में से 1 · सहमति" : "🔒 Step 1 / 2 · Consent"}</span>
      <h2 class="mt">${E(t("consentTitle"))}</h2>
      <ul class="clean good-list mt">
        ${pts.map((p) => `<li>${E(p)}</li>`).join("")}
      </ul>
      <label class="consent-check">
        <input type="checkbox" id="consentCheck" ${S.consentChecked ? "checked" : ""} data-action="toggle-consent" />
        <span>${E(t("consentAgree"))}</span>
      </label>
      <div class="glass card mt" style="padding:14px 16px;">
        <h3 class="mb0" style="font-size:1rem;">⚖️ ${E(t("actsTitle"))}</h3>
        <div class="privacy-consent-box mt" style="margin-top:10px;">
          <h4 class="mb0">${E(t("dpdpTitle"))}</h4>
          <p class="small mb0 mt">${E(t("dpdpText"))}</p>
        </div>
      </div>
      <div class="row between mt">
        <span class="small muted">AyurGarbha · Local-First</span>
        <button class="btn btn-ok" data-action="accept-consent" ${S.consentChecked ? "" : "disabled"}>${E(t("consentNext"))}</button>
      </div>
    </section>`;
  }

  /* ------------------- 4. DETAILS FORM ------------------- */
  function computeMetrics(mode, lmpVal, monthVal) {
    if (mode === "lmp" && lmpVal) {
      const g = gestationalWeeks(lmpVal);
      if (g && g.days >= 0 && g.days <= 300) {
        const weeks = Math.max(0, Math.min(44, g.weeks));
        const month = monthFromWeeks(weeks);
        const edd = eddFromLmp(lmpVal);
        return { weeks, days: g.rem, month, edd };
      }
    } else if (mode === "month" && monthVal) {
      const m = Math.max(1, Math.min(9, Number(monthVal) || 1));
      const approxWeeks = Math.min(40, Math.round((m - 0.5) * 4.345));
      const approxLmp = new Date(Date.now() - approxWeeks * 7 * 86400000).toISOString().slice(0, 10);
      const edd = eddFromLmp(approxLmp);
      return { weeks: approxWeeks, days: 0, month: m, edd, approxLmp };
    }
    return null;
  }

  function viewForm() {
    const saved = DB.getSelfProfile() || {};
    const mode = S.formInputMode || (saved.inputMode === "month" ? "month" : "lmp");
    const lmpVal = saved.lmp || "";
    const monthVal = saved.month || 1;
    const calc = computeMetrics(mode, lmpVal, monthVal);

    return `
    <section class="glass flow-card form-bg-card">
      <span class="chip chip-ok">${S.lang === "hi" ? "🤰 2 में से 2 · प्रोफ़ाइल" : "🤰 Step 2 / 2 · Profile"}</span>
      <h2 class="mt">${E(t("formTitle"))}</h2>
      <p class="muted small">${E(t("formDesc"))}</p>

      <div class="grid g2 mt">
        <div class="field">
          <label>${E(t("nameLabel"))}</label>
          <input id="f_name" value="${E(saved.name || "")}" placeholder="${E(t("namePh"))}" />
        </div>
        <div class="field">
          <label>${E(t("ageLabel"))}</label>
          <input type="number" id="f_age" min="15" max="55" value="${E(saved.age || "")}" placeholder="${E(t("agePh"))}" />
        </div>
      </div>

      <div class="seg mt">
        <button type="button" class="${mode === "lmp" ? "active" : ""}" data-action="form-mode" data-v="lmp">${E(t("modeLmp"))}</button>
        <button type="button" class="${mode === "month" ? "active" : ""}" data-action="form-mode" data-v="month">${E(t("modeMonth"))}</button>
      </div>

      <div class="grid g2">
        ${mode === "lmp" ? `
          <div class="field">
            <label>${E(t("lmpLabel"))}</label>
            <input type="date" id="f_lmp" max="${todayStr()}" value="${E(lmpVal)}" />
          </div>
        ` : `
          <div class="field">
            <label>${E(t("monthLabel"))}</label>
            <select id="f_month">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => `<option value="${m}" ${Number(monthVal) === m ? "selected" : ""}>${S.lang === "hi" ? `माह ${m}` : `Month ${m}`}</option>`).join("")}
            </select>
          </div>
        `}
        <div class="field">
          <label>${E(t("langLabel"))}</label>
          <select id="f_lang">
            <option value="hi" ${S.lang === "hi" ? "selected" : ""}>हिन्दी (Hindi)</option>
            <option value="en" ${S.lang === "en" ? "selected" : ""}>English</option>
          </select>
        </div>
      </div>

      <div class="grid g2">
        <div class="field">
          <label>${E(t("firstPregLabel"))}</label>
          <select id="f_first">
            <option value="yes" ${saved.firstPregnancy !== false ? "selected" : ""}>${E(t("yes"))}</option>
            <option value="no" ${saved.firstPregnancy === false ? "selected" : ""}>${E(t("no"))}</option>
          </select>
        </div>
        <div class="field">
          <label>${E(t("pregTestLabel"))}</label>
          <select id="f_preg_test">
            <option value="yes" ${saved.pregnancyTest === "yes" ? "selected" : ""}>${E(t("yes"))}</option>
            <option value="no" ${saved.pregnancyTest !== "yes" ? "selected" : ""}>${E(t("no"))}</option>
          </select>
        </div>
      </div>

      <div id="calcPreview" class="ok-card mt" ${calc ? "" : "hidden"}>
        <h4 class="mb0">${E(t("calcTitle"))}</h4>
        <div class="vitals mt">
          <div class="vital"><b id="cp_weeks">${calc ? `${calc.weeks}w ${calc.days}d` : "—"}</b><span>${E(t("calcWeeks"))}</span></div>
          <div class="vital"><b id="cp_month">${calc ? calc.month : "—"}</b><span>${E(t("calcMonth"))}</span></div>
          <div class="vital"><b id="cp_edd">${calc ? fmtDate(calc.edd) : "—"}</b><span>${E(t("calcEdd"))}</span></div>
        </div>
      </div>

      <div class="row between mt">
        <button type="button" class="btn btn-danger btn-sm" data-action="delete-my-data">${E(t("deleteMyData"))}</button>
        <button type="button" class="btn btn-ok" data-action="save-form">${E(t("saveForm"))}</button>
      </div>
    </section>`;
  }

  /* ------------------- 5. HOME SCREEN (6 Cards + Ask + Weekly Reminder + 108) ------------------- */
  function buildWeeklyReminderText(p) {
    const isHi = S.lang === "hi";
    const m = p.month || 1;
    let recs = DB.getVerifiedRecords("masanumasika", m);
    if (!recs.length) {
      recs = DB.getVerifiedRecords("dos_donts", null).filter((r) => r.month == null).slice(0, 2);
    }
    const summary = recs.length
      ? recs.map((r) => `• ${isHi ? r.hindi_summary : (r.english_summary || r.hindi_summary)}`).join("\n")
      : (isHi ? "नियमित पौष्टिक, ताज़ा और सुपाच्य आहार लें तथा पर्याप्त विश्राम करें।" : "Follow regular wholesome, fresh diet and adequate rest.");
    const warn108 = Number(m) >= 4
      ? (isHi
        ? "🚨 आपातकालीन चेतावनी: रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, दौरे या शिशु की हलचल कम होने पर तुरंत 108 पर कॉल करें।"
        : "🚨 Emergency Warning: Call 108 immediately for bleeding, fluid leak, severe headache, seizures, or reduced fetal movement.")
      : (isHi
        ? "🚨 आपातकालीन चेतावनी: रक्तस्राव, पानी छूटना, तेज़ सिरदर्द, दौरे या तेज़ पेट दर्द होने पर तुरंत 108 पर कॉल करें।"
        : "🚨 Emergency Warning: Call 108 immediately for bleeding, fluid leak, severe headache, seizures, or severe abdominal pain.");

    return isHi
      ? `🪷 आयुर्गर्भ साप्ताहिक मार्गदर्शन (माह ${m}${p.weeks != null ? `, ${p.weeks} सप्ताह` : ""})\n\n${summary}\n\n${warn108}`
      : `🪷 AyurGarbha Weekly Guidance (Month ${m}${p.weeks != null ? `, ${p.weeks} weeks` : ""})\n\n${summary}\n\n${warn108}`;
  }

  function buildWhatsAppUrl(p, phone) {
    const clean = String(phone || "").replace(/\D/g, "");
    const target = clean.length === 10 ? `91${clean}` : "";
    const text = buildWeeklyReminderText(p || {});
    return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
  }

  function buildIcsContent(p) {
    const isHi = S.lang === "hi";
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const dtStart =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T090000`;
    const dtStamp =
      `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
    const m = (p && p.month) || 1;
    const summary = isHi
      ? `आयुर्गर्भ साप्ताहिक गर्भ-देखभाल एवं चिकित्सक-जाँच (माह ${m})`
      : `AyurGarbha Weekly Pregnancy Care & Checkup (Month ${m})`;
    const desc = isHi
      ? `माह ${m} आहार-विहार मार्गदर्शन देखें और नियमित चिकित्सकीय जाँच कराएँ। आपातकाल में 108 पर कॉल करें।`
      : `Review Month ${m} diet & lifestyle guidance and schedule your routine antenatal checkup. Call 108 in emergency.`;

    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//AyurGarbha//Weekly Reminder//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      `UID:ayurgarbha-weekly-${Date.now()}@local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStart}`,
      "DURATION:PT30M",
      "RRULE:FREQ=WEEKLY",
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
  }

  function motherStageBlock(month) {
    const isHi = S.lang === "hi";
    const profileM = Math.max(1, Math.min(9, Number(month) || 1));
    const viewM = Math.max(1, Math.min(9, Number(S.motherViewMonth || profileM)));
    const is2dActive = S.motherMode === "2d" || S.mother3dFallback;
    const canKick = viewM >= 4;
    return `
    <div class="mother-stage-col">
      <div class="mother-mode-bar" role="group" aria-label="${isHi ? "दृश्य चुनें" : "Select view"}">
        <button type="button" id="motherMode2dBtn" class="btn btn-sm ${is2dActive ? "btn-ok" : "btn-ghost"}" data-action="set-mother-mode" data-v="2d">🖼️ 2D</button>
        <button type="button" id="motherMode3dBtn" class="btn btn-sm ${!is2dActive ? "btn-ok" : "btn-ghost"}" data-action="set-mother-mode" data-v="3d" ${S.mother3dFallback ? "disabled hidden" : ""}>🧊 3D</button>
      </div>
      <div class="mother-stage-box" id="motherStageBox" data-month="${viewM}">
        <div id="mother2dWrap" class="mother-2d-wrap" ${canKick ? `role="button" tabindex="0" aria-label="${isHi ? "गर्भ पर स्पर्श करें" : "Touch gently"}" data-action="baby-kick"` : ""}>
          <img class="mother-2d-img" src="${assetUrl("assets/img/mother-2d.webp")}" width="220" height="245" loading="eager" decoding="async" alt="${isHi ? "मातृ एवं गर्भ चित्र" : "Mother and womb illustration"}" />
          <div class="mother-belly-glow" aria-hidden="true"></div>
          <div class="mother-belly-ripple" aria-hidden="true"></div>
        </div>
        <div id="mother3dLayer" class="mother-3d-layer" hidden aria-label="${isHi ? "मातृ 3D दृश्य" : "Mother 3D view"}"></div>
      </div>
      <div id="mother3dStepper" class="mother-3d-stepper" ${is2dActive ? "hidden" : ""}>
        <button type="button" class="btn btn-ghost btn-xs" id="motherPrevBtn" data-action="mother-month-prev" aria-label="${isHi ? "पिछला माह" : "Previous Month"}" ${viewM <= 1 ? "disabled" : ""}>−</button>
        <span class="chip small" id="mother3dMonthLbl">${isHi ? `माह ${viewM}` : `Month ${viewM}`}</span>
        <button type="button" class="btn btn-ghost btn-xs" id="motherNextBtn" data-action="mother-month-next" aria-label="${isHi ? "अगला माह" : "Next Month"}" ${viewM >= 9 ? "disabled" : ""}>+</button>
        <button type="button" class="btn btn-ghost btn-xs" data-action="mother-month-today" title="${isHi ? "वर्तमान माह पर लौटें" : "Return to current month"}">${isHi ? "आज" : "Now"}</button>
        <button type="button" class="btn btn-ghost btn-xs" data-action="mother-expand">🔍 ${isHi ? "बड़ा देखें" : "Expand"}</button>
      </div>
      <div id="kickMsg" class="kick-msg" role="button" tabindex="0" data-action="baby-kick" ${canKick ? "" : "hidden"}>${isHi ? "👆 गर्भ पर स्पर्श करें" : "👆 Touch gently"}</div>
      <p id="motherMovementNote" class="small muted mb0" style="font-size:.74rem;text-align:center;max-width:280px;margin-top:6px;">${E(motherMovementNoteText(viewM))}</p>
      <p class="illus-caption">${isHi ? "यह समझने के लिए सरलीकृत चित्र है।" : "Simplified educational illustration."}</p>
    </div>`;
  }

  function lotusProgressSVG(month) {
    const m = Math.max(1, Math.min(9, Number(month) || 1));
    const isHi = S.lang === "hi";
    const petals = [
      "M60,72 C42,68 24,52 20,34 C38,38 50,52 60,72 Z",
      "M60,72 C78,68 96,52 100,34 C82,38 70,52 60,72 Z",
      "M60,72 C44,62 32,42 36,22 C50,34 56,52 60,72 Z",
      "M60,72 C76,62 88,42 84,22 C70,34 64,52 60,72 Z",
      "M60,72 C48,54 46,32 52,14 C58,32 60,52 60,72 Z",
      "M60,72 C72,54 74,32 68,14 C62,32 60,52 60,72 Z",
      "M60,72 C52,48 54,24 60,8 C66,24 68,48 60,72 Z",
      "M60,74 C40,76 22,70 14,58 C30,60 46,66 60,74 Z",
      "M60,74 C80,76 98,70 106,58 C90,60 74,66 60,74 Z"
    ];
    return `
    <div class="lotus-progress-wrap mt">
      <svg class="lotus-progress-svg" viewBox="0 0 120 88" xmlns="http://www.w3.org/2000/svg" aria-label="${isHi ? `माह ${m} कमल प्रगति` : `Month ${m} lotus progress`}">
        ${petals.map((d, idx) => {
          const pm = idx + 1;
          const cls = pm < m ? "lp-petal bloomed" : pm === m ? "lp-petal current" : "lp-petal";
          return `<path class="${cls}" d="${d}" style="cursor:pointer;" data-action="open-month-card" data-v="${pm}" title="${isHi ? `माह ${pm}` : `Month ${pm}`}"/>`;
        }).join("")}
        <circle cx="60" cy="64" r="7" fill="#fbbf24"/>
      </svg>
      <div>
        <b class="small">${isHi ? `कमल-प्रगति: ${m} / 9 माह खिले` : `Lotus Progress: ${m} / 9 Months Bloomed`}</b>
        <p class="small muted mb0">${isHi ? "माह की पंखुड़ी या अंक दबाकर उस माह का आहार-विहार देखें।" : "Tap a petal or month pill to view that month's regimen."}</p>
        <div class="pillbar mt" style="margin-top:6px;">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((pm) => `<button type="button" class="pill ${pm === m ? "active" : ""}" style="padding:3px 9px;font-size:.78rem;" data-action="open-month-card" data-v="${pm}">${isHi ? `माह ${pm}` : `M${pm}`}</button>`).join("")}
        </div>
      </div>
    </div>`;
  }

  function thisMonthCard(p) {
    const isHi = S.lang === "hi";
    const m = Math.max(1, Math.min(9, Number(p.month) || 1));
    let recs = DB.getVerifiedRecords("fetus", m);
    if (!recs.length) recs = DB.getVerifiedRecords("dos_donts", m).filter((r) => Number(r.month) === m);
    const rec = recs.length ? recs[0] : null;
    const babyText = rec
      ? (isHi ? (rec.card_baby_hi || rec.hindi_summary) : (rec.card_baby_en || rec.english_summary || rec.hindi_summary))
      : "";
    const motherText = rec
      ? (isHi ? (rec.card_mother_hi || "") : (rec.card_mother_en || ""))
      : (isHi ? "नियमित सात्विक आहार और पर्याप्त विश्राम लें।" : "Follow a regular wholesome diet and adequate rest.");
    return `
    <div class="ok-card" id="thisMonthCard">
      <div class="row between">
        <span class="chip chip-ok">🪷 ${isHi ? `इस माह का कार्ड · माह ${m}` : `This Month's Card · Month ${m}`}</span>
        <button type="button" class="btn btn-ghost btn-sm" data-action="open-section" data-v="dos_donts">${isHi ? "विस्तार देखें →" : "View Details →"}</button>
      </div>
      <div class="row mt" style="align-items:center;gap:14px;">
        <div style="display:flex;flex-direction:column;align-items:center;flex-shrink:0;">
          <img id="monthStageImg" class="month-fetus-img" src="${assetUrl(`assets/fetus/month-${m}.webp`)}" width="88" height="88" loading="eager" decoding="async" alt="${isHi ? `माह ${m} भ्रूण चित्र` : `Month ${m} fetal illustration`}" data-action="month-svg-tap" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false;" />
          <div class="month-img-placeholder" hidden aria-hidden="true"></div>
          <span class="small muted" style="font-size:.7rem;text-align:center;max-width:98px;margin-top:4px;">${isHi ? "यह समझने के लिए सरलीकृत चित्र है।" : "Simplified educational illustration."}</span>
        </div>
        <div style="flex:1;min-width:190px;">
          ${babyText ? `<p class="mb0"><b>👶 ${isHi ? "शिशु के साथ क्या हो रहा है:" : "What is happening to the baby:"}</b> ${E(babyText)}</p>` : ""}
          ${motherText ? `<p class="${babyText ? "mt " : ""}mb0"><b>🤰 ${isHi ? "माँ के साथ क्या हो रहा है:" : "What is happening to the mother:"}</b> ${E(motherText)}</p>` : ""}
        </div>
      </div>
      <div class="month-dots-bar" aria-label="${isHi ? "माह 1 से 9" : "Months 1 to 9"}">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => `
          <button type="button" class="month-dot-btn ${i < m ? "done" : i === m ? "current" : ""}" data-action="open-fetus-month" data-v="${i}" aria-label="${isHi ? `माह ${i} देखें` : `View Month ${i}`}">${i}</button>
        `).join("")}
      </div>
    </div>`;
  }

  function waterGlassCard() {
    const isHi = S.lang === "hi";
    const count = DB.getWaterCount ? DB.getWaterCount(todayStr()) : 0;
    const fillPct = Math.min(100, count * 12);
    const fillH = Math.round((fillPct / 100) * 56);
    const fillY = 68 - fillH;
    return `
    <div class="glass card" id="waterGlassCard">
      <div class="water-widget">
        <svg class="water-svg" viewBox="0 0 66 84" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <clipPath id="glassClip">
              <polygon points="12,12 54,12 48,70 18,70"/>
            </clipPath>
          </defs>
          <rect class="water-fill-rect" x="10" y="${fillY}" width="46" height="${fillH + 4}" fill="#38bdf8" opacity="0.75" clip-path="url(#glassClip)"/>
          <polygon points="12,12 54,12 48,70 18,70" fill="none" stroke="#0284c7" stroke-width="2.5" stroke-linejoin="round"/>
        </svg>
        <div style="flex:1;min-width:190px;">
          <h3 class="mb0">💧 ${isHi ? "पानी का गिलास (आज की गिनती)" : "Water Glass (Today's Count)"}</h3>
          <p class="small muted mb0 mt">${isHi ? `आज पिए गए गिलास: <b>${count}</b>` : `Glasses today: <b>${count}</b>`}</p>
          <div class="row mt">
            <button type="button" class="btn btn-ghost btn-sm" data-action="water-sub">− 1</button>
            <button type="button" class="btn btn-ok btn-sm" data-action="water-add">＋ 1 ${isHi ? "गिलास" : "Glass"}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function getTodaysTip() {
    const isHi = S.lang === "hi";
    const r = DB.getRecordById ? DB.getRecordById("SU-SHA-10-3-b") : null;
    if (r && r.text_verified === true && r.ui_blocked !== true) {
      return {
        text: isHi ? "गर्भिणी को अधिक परिश्रम से बचना चाहिए।" : "A pregnant woman should avoid overexertion.",
        ref: `${formatSamhita(r.samhita)} · ${formatSthana(r.sthana)} 10/3`
      };
    }
    return {
      text: isHi ? "गर्भिणी को अधिक परिश्रम से बचना चाहिए।" : "A pregnant woman should avoid overexertion.",
      ref: isHi ? "सुश्रुत संहिता · शारीर 10/3" : "Sushruta Samhita · Sharira 10/3"
    };
  }

  function todaysTipCard() {
    const isHi = S.lang === "hi";
    const tip = getTodaysTip();
    return `
    <div class="glass card" id="todaysTipCard">
      <div class="row between">
        <h3 class="mb0">✨ ${isHi ? "आज का सुझाव" : "Today's Tip"}</h3>
        <button type="button" class="btn btn-ghost btn-sm" data-action="share-tip-image">🖼️ ${isHi ? "साझा करें" : "Share"}</button>
      </div>
      <p class="mt mb0">${E(tip.text)}</p>
      <p class="small muted mt mb0">📜 ${E(tip.ref)}</p>
    </div>`;
  }

  function homeSadyoHeroCard() {
    const isHi = S.lang === "hi";
    const cfg = window.SECTIONS_API && window.SECTIONS_API.getSection ? window.SECTIONS_API.getSection("lakshana") : null;
    const title = cfg ? (isHi ? cfg.name_hi : cfg.name_en) : (isHi ? "सद्योगृहीत गर्भा एवं व्यक्त गर्भा" : "Sadyogrihita & Vyakta Garbha");

    return `
    <div class="glass card" id="homeSadyoHeroCard" style="border-left:4px solid var(--emerald-d);">
      <div class="row between">
        <div>
          <span class="chip chip-ok">${isHi ? "सेक्शन 1" : "Section 1"}</span>
          <h2 class="mt mb0" style="margin-top:8px;">🌸 ${E(title)}</h2>
        </div>
        <button type="button" class="btn btn-ok btn-sm" data-action="open-section" data-v="lakshana">
          ${isHi ? "सभी लक्षण देखें →" : "View All Signs →"}
        </button>
      </div>
    </div>`;
  }

  function viewHome() {
    const p = DB.getSelfProfile() || {};
    const weeksText = p.weeks != null ? `${p.weeks}w ${p.days || 0}d` : "—";
    const monthText = p.month ? (S.lang === "hi" ? `माह ${p.month}` : `Month ${p.month}`) : "—";
    const eddText = p.edd ? fmtDate(p.edd) : "—";
    const isHi = S.lang === "hi";
    const secCfg = window.SECTIONS || t("sections");
    const descById = {};
    (t("sections") || []).forEach((s) => { descById[s.id] = s.desc; });
    const extraDesc = {
      invest_immun: isHi ? "प्रसवपूर्व जाँचें, सोनोग्राफी व टीकाकरण सारणी" : "Antenatal tests, ultrasound & immunisation schedule",
      faq: isHi ? "गर्भावस्था के 140 सत्यापित प्रश्नोत्तर व संदर्भ" : "140 bilingual pregnancy FAQs & Samhita references",
      mother_weight: isHi ? "वज़न दर्ज करें, ग्राफ़ और तिमाही बढ़त की जानकारी" : "Log weight, view chart & trimester guidance"
    };
    const sections = secCfg
      .filter((sc) => sc.id !== "lakshana")
      .map((sc) => ({
        id: sc.id,
        num: isHi ? `सेक्शन ${sc.num}` : `Section ${sc.num}`,
        ic: sc.ic || sc.icon || "📖",
        title: sc.name_hi ? (isHi ? sc.name_hi : sc.name_en) : sc.title,
        desc: descById[sc.id] || extraDesc[sc.id] || ""
      }));

    return `
    ${homeSadyoHeroCard()}

    <div class="glass card mt">
      <div class="garbhini-hero">
        <div style="flex:1;min-width:240px;">
          <h2 class="mb0">🪷 ${E(t("homeGreeting"))}${p.name ? `, ${E(p.name)}` : ""}</h2>
          <p class="small muted mt mb0">
            ${p.age ? `${S.lang === "hi" ? "आयु" : "Age"}: <b>${E(p.age)}</b> · ` : ""}
            ${E(monthText)} · ${E(weeksText)} · EDD: <b>${E(eddText)}</b>
            ${p.firstPregnancy != null ? ` · ${p.firstPregnancy ? (S.lang === "hi" ? "पहली गर्भावस्था" : "First Pregnancy") : (S.lang === "hi" ? "अनुभवी माता" : "Subsequent Pregnancy")}` : ""}
          </p>
          ${lotusProgressSVG(p.month || 1)}
          <div class="row mt" style="flex-wrap:wrap;gap:8px;">
            <button type="button" class="btn btn-ghost btn-sm" data-action="edit-form">${E(t("editProfile"))}</button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete-my-data">${E(t("deleteMyData"))}</button>
            <button type="button" class="btn btn-ok btn-sm" data-action="open-breathing" aria-label="${isHi ? "सीधे साँस अभ्यास खोलें" : "Open Breathing Practice directly"}">🌬️ ${isHi ? "साँस" : "Breathe"}</button>
          </div>
        </div>
        ${motherStageBlock(p.month || 1)}
      </div>
    </div>

    <div class="mt">${thisMonthCard(p)}</div>

    <div class="grid g2 mt">
      ${waterGlassCard()}
      ${todaysTipCard()}
    </div>

    <div class="home-grid">
      ${sections.map((sec) => `
        <button type="button" class="glass section-card ${sec.id === "high_risk" ? "high-risk" : ""}" data-action="open-section" data-v="${sec.id}">
          <div>
            <div class="row between">
              <span class="sec-ic">${sec.ic}</span>
              <span class="sec-num">${E(sec.num)}</span>
            </div>
            <h3 class="mt" style="margin-top:10px;">${E(sec.title)}</h3>
            <p class="small muted mb0">${E(sec.desc)}</p>
          </div>
          <span class="small" style="color:var(--emerald);font-weight:700;">${S.lang === "hi" ? "खोलें →" : "Open →"}</span>
        </button>
      `).join("")}
    </div>

    <div class="glass card mt">
      <div class="row between">
        <div>
          <h3 class="mb0">🔎 ${E(t("askTitle"))}</h3>
          <p class="small muted mb0">${E(t("askDesc"))}</p>
        </div>
        <button class="btn btn-ok" data-action="open-ask">${E(t("askBtn"))}</button>
      </div>
    </div>

    <div class="emergency-108-strip" role="alert">
      <div>
        <b style="color:var(--crimson-d);">🚨 ${E(t("emgStripTitle"))}</b>
        <p class="small mb0" style="color:var(--crimson);">${E(getEmergencyStripText(getProfileMonthOrNull()))}</p>
      </div>
      <a href="tel:108" class="btn btn-primary btn-sm">${E(t("call108"))}</a>
    </div>`;
  }

  /* ------------------- 6. SIX SECTION PAGES (Phase 3 Structure) ------------------- */
  function sanitizeSourceText(raw) {
    if (!raw) return "";
    const parts = String(raw)
      .split(/[;]/)
      .map((s) => s.trim())
      .filter((s) => s && !/(?:DC\s*Dutta|डीसी\s*दत्ता|\bDutta\b|\bHadlock\b|\bIOM\b|\bJohnson\b)/i.test(s));
    return parts.join("; ").replace(/^[&,\s]+|[&,\s]+$/g, "").trim();
  }

  function formatSamhita(key) {
    const isHi = S.lang === "hi";
    if (key === "charaka") return isHi ? "चरक संहिता" : "Charaka Samhita";
    if (key === "sushruta") return isHi ? "सुश्रुत संहिता" : "Sushruta Samhita";
    return key || "";
  }

  function formatSthana(st) {
    if (S.lang === "en" && st === "शारीर") return "Sharira";
    return st || "";
  }

  function formatConflictNote(note) {
    if (!note) return "";
    if (S.lang === "en" && note === "शास्त्रीय मान्यता; आधुनिक मत भिन्न") {
      return "Classical view; modern view differs";
    }
    return note;
  }

  function renderRecordList(recs, opts) {
    const isHi = S.lang === "hi";
    const o = opts || {};
    const safeRecs = (recs || []).filter((r) => r && r.tier === "A" && r.ui_blocked !== true);
    if (!safeRecs.length) {
      if (o.emptyMsg) {
        return `<div class="placeholder-box"><p class="mb0">${E(o.emptyMsg)}</p></div>`;
      }
      return `
      <div class="placeholder-box">
        <p class="mb0">📜 <b>${isHi ? "संहिता-स्रोत उपलब्ध नहीं / सामान्य सलाह" : "Samhita source not available / General advice"}</b></p>
      </div>`;
    }
    return safeRecs.map((r, idx) => {
      const mainText = r.id === "CH-SHA-8-24-a"
        ? (isHi ? (r.summary_hi || r.hindi_summary || "") : (r.summary_en || r.english_summary || r.hindi_summary || ""))
        : (isHi ? (r.hindi_summary || "") : (r.english_summary || r.hindi_summary || ""));
      const appAdvice = r.id === "CH-SHA-8-24-a"
        ? (isHi ? (r.app_advice_hi || "") : (r.app_advice_en || ""))
        : "";
      const bhavarthaText = r.bhavartha
        ? (isHi ? r.bhavartha : (r.bhavartha_en || r.bhavartha))
        : "";
      const commText = isHi ? (r.english_summary || "") : (r.hindi_summary || "");
      const commLabel = isHi ? "💬 English commentary" : "💬 View Hindi commentary";
      const shlokaLabel = isHi ? "📜 श्लोक देखें" : "📜 View Shloka";
      const isSummaryOnly = r.display_mode === "summary_only";
      const canShowShloka = !isSummaryOnly && r.text_verified === true && r.tier === "A" && r.ui_blocked !== true && Boolean(r.sanskrit);
      const cNote = (isHi ? r.conflict_note_hi : (r.conflict_note_en || r.conflict_note_hi)) || formatConflictNote(r.conflict_note);
      const sNote = isHi ? (r.safety_note_hi || "") : (r.safety_note_en || r.safety_note_hi || "");
      const verseNo = r.shloka_no_niimh || r.verse || "";
      const refLine = (isHi ? r.reference_label_hi : (r.reference_label_en || r.reference_label_hi))
        || `${formatSamhita(r.samhita)} · ${formatSthana(r.sthana)} ${r.adhyaya || ""}/${verseNo}`;
      const extraTag = o.cardBadgeById && o.cardBadgeById[r.id] ? o.cardBadgeById[r.id] : "";
      const showUrgent = Boolean(o.showUrgentNote) && r.id !== "CH-SHA-4-19" && !mainText.includes("तुरंत चिकित्सीय जाँच आवश्यक है") && !appAdvice.includes("तुरंत चिकित्सीय जाँच आवश्यक है");
      const pastelCls = `shloka-pastel-${idx % 6}`;
      return `
      <div class="shloka shloka-reveal ${pastelCls}" style="transition-delay:${Math.min(idx, 8) * 45}ms">
        ${extraTag ? `<div class="mb0" style="margin-bottom:6px;"><span class="chip chip-ok">${E(extraTag)}</span></div>` : ""}
        <p class="mb0">${E(mainText)}</p>
        ${bhavarthaText ? `<div class="bhavartha-box"><b>${isHi ? "आधुनिक भावार्थ:" : "Modern Interpretation:"}</b> ${E(bhavarthaText)}</div>` : ""}
        ${appAdvice ? `<div class="app-advice-box">⚕️ ${E(isHi ? "ऐप की सलाह:" : "App Advice:")} ${E(appAdvice)}</div>` : ""}
        ${sNote ? `<div class="app-advice-box">🚨 ${E(sNote)}</div>` : ""}
        ${showUrgent ? `<div class="app-advice-box">⚕️ ${isHi ? "तुरंत चिकित्सीय जाँच आवश्यक है।" : "Prompt medical evaluation is essential."}</div>` : ""}
        <div class="row mt" style="gap:8px;">
          ${canShowShloka ? `<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-shloka">${shlokaLabel}</button>` : `<span class="chip small">${isHi ? "संदर्भ मात्र" : "Reference Only"}</span>`}
          ${commText ? `<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-commentary">${commLabel}</button>` : ""}
        </div>
        ${canShowShloka ? `<div class="shloka-body mt" aria-hidden="true"><div class="sa">${E(r.sanskrit)}</div></div>` : ""}
        ${commText ? `<div class="commentary-body mt small muted" hidden style="padding:8px 10px;background:var(--glass);border-radius:8px;border:1px solid var(--line);">${E(commText)}</div>` : ""}
        ${cNote ? `<div class="warn-card mt mb0" style="padding:8px 12px;"><p class="small mb0">⚠️ ${E(cNote)} <b>${isHi ? "चिकित्सक से परामर्श लें।" : "Consult your physician."}</b></p></div>` : ""}
        <div class="ref"><span class="ref-chip">📜 ${E(refLine)}</span></div>
      </div>`;
    }).join("");
  }

  function renderVerifiedBlock(tag, month, opts) {
    const recs = DB.getVerifiedRecords(tag, month);
    return renderRecordList(recs, opts);
  }

  function renderSectionRecordsByTag(tag, opts) {
    const all = DB.getRecords ? DB.getRecords() : [];
    const recs = all.filter((r) => {
      if (!r || r.tier !== "A" || r.ui_blocked === true) return false;
      const tags = Array.isArray(r.section_tags) ? r.section_tags : (Array.isArray(r.section_tag) ? r.section_tag : []);
      return tags.includes(tag);
    });
    return renderRecordList(recs, opts);
  }

  function sectionHeader(secId) {
    const isHi = S.lang === "hi";
    const cfg = window.SECTIONS_API && window.SECTIONS_API.getSection ? window.SECTIONS_API.getSection(secId) : null;
    const sections = t("sections");
    const legacy = sections.find((s) => s.id === secId) || { ic: "📖", num: "", title: "", desc: "" };
    const ic = (cfg && cfg.icon) || legacy.ic || "📖";
    const numLabel = cfg ? (isHi ? `सेक्शन ${cfg.num}` : `Section ${cfg.num}`) : legacy.num;
    const titleLabel = cfg ? (isHi ? cfg.name_hi : cfg.name_en) : legacy.title;
    const secNum = (cfg && cfg.num) || String(legacy.num || "").replace(/\D/g, "") || "1";
    return `
    <div class="glass card sec-hdr-${E(secNum)}">
      <div class="row between">
        <button type="button" class="btn-home-top" data-action="go-home">🏠 ${isHi ? "होम पर लौटें" : "Back to Home"}</button>
        <span class="chip chip-ok">${E(numLabel)}</span>
      </div>
      <div class="mt">
        <h2 class="mb0">${ic} ${E(titleLabel)}</h2>
        ${legacy.desc ? `<p class="small muted mb0">${E(legacy.desc)}</p>` : ""}
      </div>
    </div>
    <button type="button" class="floating-home-btn no-print" data-action="go-home" aria-label="${isHi ? "होम पर लौटें" : "Back to Home"}" title="${isHi ? "होम पर लौटें" : "Back to Home"}">🏠</button>`;
  }

  /* Plain-language boxes for Section 1 (layman explanation, HI/EN) */
  function plainBox(kind) {
    const isHi = S.lang === "hi";
    const T = {
      sadyo: {
        hi: ["<b>सद्योगृहीत गर्भा</b> का अर्थ है वह महिला जिसने <b>अभी-अभी गर्भ धारण किया है</b>। “सद्यः” यानी अभी-अभी, और “गृहीत” यानी ग्रहण किया हुआ। यह गर्भ ठहरने के बाद के पहले कुछ दिनों की शुरुआती अवस्था है।", "इस समय शरीर कुछ हल्के संकेत दे सकता है, जैसे मुँह में पानी आना, थकान, शरीर में भारीपन और ऊँघ। ये संकेत हर महिला में नहीं होते। पक्की जानकारी प्रेग्नेंसी टेस्ट या डॉक्टर की जाँच से मिलती है।"],
        en: ["<b>Sadyogrihita Garbha</b> means a woman who has <b>only just conceived</b>. “Sadyah” means just now, and “grihita” means taken or received. It is the very early stage, the first few days after conception.", "At this time the body may give a few mild hints, such as extra saliva, tiredness, a heavy feeling and drowsiness. Not every woman feels these. A pregnancy test or a doctor’s check gives the sure answer."]
      },
      vyakta: {
        hi: ["<b>व्यक्त गर्भा</b> का अर्थ है वह महिला जिसे <b>गर्भ धारण किए कुछ समय हो चुका है</b> और जिसमें गर्भ के लक्षण अब साफ़-साफ़ दिखने लगे हैं। “व्यक्त” यानी प्रकट या स्पष्ट।", "इस अवस्था में माहवारी रुकना, उल्टी या जी मिचलाना, खट्टा खाने की इच्छा, स्तनों और होंठों का गहरा पड़ना जैसे बदलाव दिखते हैं। ये सामान्य बदलाव हैं। कोई बदलाव ज़्यादा तकलीफ़ दे तो डॉक्टर से पूछें।"],
        en: ["<b>Vyakta Garbha</b> means a woman who has been <b>pregnant for some time</b>, so the signs of pregnancy have become clearly visible. “Vyakta” means manifest or clear.", "At this stage you notice changes such as a missed period, nausea or vomiting, craving for sour food, and darkening of the breasts and lips. These are common changes. If any change troubles you a lot, ask your doctor."]
      },
      abnormal: {
        hi: ["<b>असामान्य लक्षण</b> वे संकेत हैं जो गर्भावस्था में <b>सामान्य नहीं माने जाते</b>, जैसे खून बहना। इन्हें हल्के में न लें और जल्दी डॉक्टर को दिखाएँ।"],
        en: ["<b>Abnormal signs</b> are signs that are <b>not considered normal</b> in pregnancy, such as bleeding. Do not ignore them; see a doctor promptly."]
      }
    };
    const arr = (T[kind] || T.sadyo)[isHi ? "hi" : "en"];
    return `<div class="def-text no-gloss">${arr.map((x) => `<p>${x}</p>`).join("")}</div>`;
  }

  function glossaryDetails() {
    const isHi = S.lang === "hi";
    const list = window.PlainLang ? window.PlainLang.glossaryHTML(S.lang, E) : "";
    if (!list) return "";
    return `<details class="gl-details no-gloss"><summary>📖 ${isHi ? "कठिन शब्द, आसान भाषा में" : "Hard words, in simple language"}</summary>${list}</details>`;
  }

  function secLakshana() {
    const isHi = S.lang === "hi";
    const tab = S.lakshanaTab || "sadyo";
    const hrModern = DB.getHighriskModern ? DB.getHighriskModern() : null;
    const dangerList = (hrModern && hrModern.danger_signs) ? hrModern.danger_signs : [];
    const hrLinkLabel = (window.SECTIONS_API && window.SECTIONS_API.sectionLabel)
      ? (isHi ? `हाई-रिस्क लक्षण ${window.SECTIONS_API.sectionLabel("high_risk", "hi").split(":")[0]} पर जाएं` : `Go to High-Risk Signs (${window.SECTIONS_API.sectionLabel("high_risk", "en").split(":")[0]})`)
      : (isHi ? "हाई-रिस्क लक्षण सेक्शन 5 पर जाएं" : "Go to High-Risk Signs (Section 5)");

    return `
    <div class="section-page">
      ${sectionHeader("lakshana")}
      <div class="glass card">
        <p class="mb0">${isHi
          ? "कुछ स्वाभाविक प्राकृतिक परिवर्तन के लक्षण महसूस होते हैं। जोखिम वाले लक्षण दिखे तो सावधान होना आवश्यक है।"
          : "Some natural physiological changes are felt. If any warning signs appear, prompt caution is essential."}</p>
        <div class="seg mt">
          <button type="button" class="${tab === "sadyo" ? "active" : ""}" data-action="lakshana-tab" data-v="sadyo">
            ${isHi ? "सद्योगृहीत गर्भा" : "Sadyogrihita Garbha"}
          </button>
          <button type="button" class="${tab === "vyakta" ? "active" : ""}" data-action="lakshana-tab" data-v="vyakta">
            ${isHi ? "व्यक्त गर्भा" : "Vyakta Garbha"}
          </button>
          <button type="button" class="${tab === "abnormal" ? "active" : ""}" data-action="lakshana-tab" data-v="abnormal">
            ${isHi ? "असामान्य लक्षण" : "Abnormal Signs"}
          </button>
        </div>
        ${tab === "sadyo" ? `
          <h3>${isHi ? "सद्योगृहीत गर्भा (गर्भधारण के तुरंत बाद के लक्षण)" : "Sadyogrihita Garbha (Immediate Signs)"}</h3>
          ${plainBox("sadyo")}
          ${renderSectionRecordsByTag("opening_sadyo")}
        ` : tab === "vyakta" ? `
          <h3>${isHi ? "व्यक्त गर्भा (प्रकट गर्भ लक्षण)" : "Vyakta Garbha (Manifested Pregnancy Signs)"}</h3>
          ${plainBox("vyakta")}
          ${renderSectionRecordsByTag("opening_vyakta", {
            cardBadgeById: {
              "SU-SHA-3-15": isHi ? "गर्भिणी में सामान्य लक्षण" : "Common Pregnancy Signs"
            }
          })}
        ` : `
          <h3>${isHi ? "असामान्य लक्षण (चेतावनी संकेत)" : "Abnormal Signs (Warning Indicators)"}</h3>
          ${plainBox("abnormal")}
          ${renderSectionRecordsByTag("opening_abnormal", { showUrgentNote: true })}
          <div class="warn-card mt mb0" id="lakshanaRiskCard">
            <h4 class="mb0">⚠️ ${isHi ? "जोखिम के लक्षण" : "Signs of Risk"}</h4>
            ${dangerList.length ? `
              <ul class="clean mt mb0" style="padding-left:18px;">
                ${dangerList.map((d) => `<li style="margin:5px 0;">${E(isHi ? d.hi : d.en)}</li>`).join("")}
              </ul>
              <p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(sanitizeSourceText(hrModern.source) || "MoHFW/NHM (PMSMA)")}</p>
            ` : ""}
            <button type="button" class="btn btn-danger btn-sm mt" data-action="open-section" data-v="high_risk">
              ${E(hrLinkLabel)} →
            </button>
          </div>
        `}
        ${glossaryDetails()}
      </div>
    </div>`;
  }

  function renderSuprajaaCard(selMonth, curMonth) {
    const isHi = S.lang === "hi";
    const rows = DB.getSuprajaaByMonth ? DB.getSuprajaaByMonth(selMonth) : [];
    const SLOTS = [
      { key: "morning_drink", hi: "सुबह का पेयपान", en: "Morning Drink" },
      { key: "breakfast", hi: "नाश्ता", en: "Breakfast" },
      { key: "lunch", hi: "खाना", en: "Lunch" },
      { key: "afternoon_snack", hi: "दोपहर का नाश्ता", en: "Afternoon Snack" },
      { key: "dinner", hi: "रात का खाना", en: "Dinner" },
      { key: "fruits", hi: "फल", en: "Fruits" },
      { key: "dairy", hi: "दूध / दूध-उत्पाद", en: "Milk / Dairy" }
    ];
    const bySlot = {};
    rows.forEach((r) => { bySlot[r.meal_slot] = r; });

    return `
    <div class="glass card mt" id="suprajaaCard">
      <div class="row between">
        <div>
          <span class="chip chip-ok">${isHi ? "संस्थागत आहार-तालिका" : "Institutional Diet Table"}</span>
          <h3 class="mt mb0" style="margin-top:8px;">🍲 ${isHi ? "सुप्रजा: मासानुमासिक आहार" : "Suprajaa: Month-wise Diet"}</h3>
          <p class="small muted mb0">${isHi ? "राष्ट्रीय आयुष मिशन जन स्वास्थ्य कार्यक्रम के अंतर्गत" : "Under the National AYUSH Mission Public Health Programme"}</p>
          <p class="sup-source-prominent">${isHi ? "सुप्रजा मासानुमासिक तालिका, प्रसूति तंत्र एवं स्त्री रोग विभाग, शासकीय स्वशासी अष्टांग आयुर्वेद महाविद्यालय, इंदौर।" : "Suprajaa monthly diet table, Dept. of Prasuti Tantra & Stri Roga, Govt. Autonomous Ashtanga Ayurveda College, Indore."}</p>
        </div>
        <span class="chip">${isHi ? `माह ${selMonth}` : `Month ${selMonth}`}</span>
      </div>

      <div class="pillbar mt">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => `
          <button type="button" class="pill ${m === selMonth ? "active" : ""} ${m === curMonth ? "now" : ""}" data-action="dos-month" data-v="${m}">
            ${isHi ? `माह ${m}` : `M${m}`}
          </button>
        `).join("")}
      </div>

      ${rows.length ? `
        <div class="suprajaa-rows">
          ${SLOTS.map((sl, idx) => {
            const rec = bySlot[sl.key];
            if (!rec) return "";
            const isTierB = rec.tier === "B";
            return `
            <div class="sup-row sup-slot-${idx}">
              <div class="sup-slot-label">${E(isHi ? sl.hi : sl.en)}</div>
              <div>
                <span>${E(isHi ? rec.items : (rec.items_en || rec.items))}</span>
                ${isTierB ? `<div class="mt" style="margin-top:4px;"><b style="color:var(--crimson-d);">${isHi ? "चिकित्सक की सलाह के बिना न लें।" : "Do not take without physician advice."}</b></div>` : ""}
              </div>
            </div>`;
          }).join("")}
        </div>
      ` : `<div class="placeholder-box mt"><p class="mb0">${isHi ? "तालिका लोड हो रही है…" : "Loading table…"}</p></div>`}

      <p class="small muted mt mb0"><b>*${isHi ? "सब्जी:" : "Vegetable (Sabzi):"}</b> ${isHi ? "हरे पत्तेदार सब्जियाँ जैसे पालक, मेथी, गिलकी, भिंडी, लोकी आदि" : "Green leafy & seasonal vegetables like spinach, fenugreek, ridge gourd, okra, bottle gourd, etc."}</p>
      <div class="warn-card mt mb0" style="padding:10px 12px;">
        <p class="small mb0">⚕️ ${isHi ? "यह सुझाव है, चिकित्सा-योजना नहीं। मधुमेह, उच्च रक्तचाप या एलर्जी जैसी स्थिति में अपने चिकित्सक से पूछें।" : "This is a general suggestion, not a medical plan. Consult your physician if you have diabetes, high blood pressure, or food allergies."}</p>
      </div>
    </div>`;
  }

  function renderWhoPerspectiveBox(sectionKey) {
    const isHi = S.lang === "hi";
    const items = sectionKey === "dos_donts" ? [
      {
        code: "A.1.1",
        hiTitle: "संतुलित भोजन और सक्रिय रहना",
        enTitle: "Healthy eating and staying active",
        hiBody: "WHO संतुलित भोजन और शारीरिक रूप से सक्रिय रहने की सलाह देता है। आपके लिए उपयुक्त वज़न अपने चिकित्सक से पूछें।",
        enBody: "WHO recommends counselling on healthy eating and staying active. Ask your physician what is right for you."
      },
      {
        code: "A.10",
        hiTitle: "रोज़ अधिक चाय या कॉफी कम करना",
        enTitle: "Lowering high daily tea or coffee",
        hiBody: "WHO के अनुसार जिन्हें रोज़ अधिक मात्रा में चाय या कॉफी लेने की आदत है, उन्हें इसे घटाने की सलाह है (गर्भपात और कम वज़न के शिशु का जोखिम घटाने के लिए)।",
        enBody: "WHO advises women with high daily tea or coffee intake to lower it to reduce the risk of miscarriage and low birth weight."
      },
      {
        code: "E.7 / MoHFW",
        hiTitle: "प्रसवपूर्व जाँच संपर्क",
        enTitle: "Antenatal care contacts",
        hiBody: "WHO (2016, E.7): कम से कम 8 संपर्क। भारत सरकार (MoHFW/NHM): कम से कम 4 ANC विज़िट।",
        enBody: "WHO (2016, E.7): minimum 8 contacts. Govt. of India (MoHFW/NHM): minimum 4 ANC visits."
      }
    ] : [
      {
        code: "D.1",
        hiTitle: "उबकाई",
        enTitle: "Nausea",
        hiBody: "WHO के अनुसार शुरुआती गर्भावस्था की उबकाई में अदरक या विटामिन B6 जैसे विकल्प बताए गए हैं, जिन्हें महिला की पसंद और उपलब्धता के अनुसार उपयोग में लिया जा सकता है। इनमें से कुछ भी चिकित्सक की सलाह के बिना न लें।",
        enBody: "WHO lists ginger or vitamin B6 as options for nausea in early pregnancy based on preference and availability; do not take any without your physician's advice."
      },
      {
        code: "D.2",
        hiTitle: "सीने की जलन",
        enTitle: "Heartburn",
        hiBody: "WHO खान-पान और जीवनशैली में बदलाव की सलाह देता है। एंटासिड तभी जब जीवनशैली से आराम न मिले — चिकित्सक की सलाह के बिना न लें।",
        enBody: "WHO advises diet and lifestyle changes for heartburn; antacids only if symptoms persist — do not take without your physician's advice."
      },
      {
        code: "D.3",
        hiTitle: "पैरों की ऐंठन",
        enTitle: "Leg cramps",
        hiBody: "WHO के अनुसार मैग्नीशियम, कैल्शियम या गैर-दवा विकल्प हैं (महिला की पसंद और उपलब्धता से)। सप्लीमेंट चिकित्सक की सलाह के बिना न लें।",
        enBody: "WHO lists magnesium, calcium or non-drug options for leg cramps; do not take supplements without your physician's advice."
      },
      {
        code: "D.4",
        hiTitle: "पीठ दर्द",
        enTitle: "Back pain",
        hiBody: "आराम की सहज स्थिति में बैठें-लेटें; दर्द तेज़ या लगातार हो तो चिकित्सक से मिलें।",
        enBody: "Sit and lie in a comfortable resting posture; consult a physician if pain is severe or persistent."
      },
      {
        code: "D.5",
        hiTitle: "कब्ज़",
        enTitle: "Constipation",
        hiBody: "WHO के अनुसार खान-पान से आराम न हो तो गेहूँ के चोकर जैसे फाइबर सप्लीमेंट का विकल्प है — चिकित्सक की सलाह के बिना न लें।",
        enBody: "WHO lists wheat bran or other fibre supplements if diet fails — do not take without your physician's advice."
      },
      {
        code: "D.6",
        hiTitle: "सूजन",
        enTitle: "Swelling (oedema)",
        hiBody: "WHO के अनुसार पैरों को ऊपर रखना, कम्प्रेशन स्टॉकिंग और पानी में पाँव डुबोना जैसे गैर-दवा विकल्प हैं (अपने चिकित्सक से पूछकर)।",
        enBody: "WHO lists leg elevation, compression stockings and water immersion as non-drug options for swelling, on your physician's advice."
      }
    ];

    return `
      <div class="who-box mt" id="whoBox_${E(sectionKey)}">
        <div class="row between">
          <h3 class="mb0">🩺 ${isHi ? "आधुनिक दृष्टि (WHO)" : "Modern Perspective (WHO)"}</h3>
          <button type="button" class="chip small who-src-chip" data-action="open-concern-sources">
            📚 ${isHi ? "स्रोत: WHO (2016)" : "Source: WHO (2016)"}
          </button>
        </div>
        <ul class="who-box-list">
          ${items.map((it) => `
            <li>
              <strong>${E(isHi ? it.hiTitle : it.enTitle)} (${E(it.code)}):</strong>
              ${E(isHi ? it.hiBody : it.enBody)}
            </li>
          `).join("")}
        </ul>
        <div class="who-diff-note">
          ${isHi ? "दोनों के बीच फ़र्क़ हो तो अपने चिकित्सक से पूछें।" : "If there is a difference between the two, ask your physician."}
        </div>
      </div>`;
  }

  function secDosDonts() {
    const isHi = S.lang === "hi";
    const p = DB.getSelfProfile() || {};
    const curMonth = p.month || 1;
    const selMonth = S.dosMonth || curMonth;
    const tab = S.dosTab === "ahara_vihara" ? "ahara_vihara" : "monthly";
    const monthlyRecs = DB.getVerifiedRecords("dos_donts", selMonth).filter((r) => Number(r.month) === Number(selMonth));
    const emptyMonthMsg = isHi
      ? "इस माह का संहिता-पाठ औषधि-प्रधान है, इसलिए यहाँ नहीं दिखाया गया; कृपया चिकित्सक से परामर्श लें।"
      : "The Samhita text for this month is medicine-focused and is therefore not shown here; please consult a physician.";
    return `
    <div class="section-page">
      ${sectionHeader("dos_donts")}
      <div class="glass card">
        <div class="seg">
          <button type="button" class="${tab === "ahara_vihara" ? "active" : ""}" data-action="dos-tab" data-v="ahara_vihara">
            ${isHi ? "आहार और विहार" : "Diet & Lifestyle (Ahara & Vihara)"}
          </button>
          <button type="button" class="${tab === "monthly" ? "active" : ""}" data-action="dos-tab" data-v="monthly">
            ${isHi ? "मासानुमासिक तालिका" : "Month-by-Month Table"}
          </button>
        </div>

        ${tab === "ahara_vihara" ? `
          <h3>${isHi ? "आहार और विहार — क्या करें और क्या न करें" : "Ahara & Vihara — Diet & Lifestyle Do's & Don'ts"}</h3>
          ${renderRecordList(DB.getVerifiedRecords("dos_donts", null).filter((r) => r.month == null))}
        ` : `
          <div class="glass card" style="background:var(--glass2);">
            <div class="row between">
              <h3 class="mb0">📜 ${isHi ? `संहिता: मासानुमासिक तालिका — माह ${selMonth}` : `Samhita: Month-by-Month Table — Month ${selMonth}`}</h3>
              <span class="chip chip-ok">${isHi ? `आपका वर्तमान माह: ${curMonth}` : `Your Current Month: ${curMonth}`}</span>
            </div>
            <div class="pillbar mt">
              ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => `
                <button type="button" class="pill ${m === selMonth ? "active" : ""} ${m === curMonth ? "now" : ""}" data-action="dos-month" data-v="${m}">
                  ${isHi ? `माह ${m}` : `M${m}`}
                </button>
              `).join("")}
            </div>
            ${renderRecordList(monthlyRecs, { emptyMsg: emptyMonthMsg })}
          </div>
          ${renderSuprajaaCard(selMonth, curMonth)}
        `}
      </div>
      ${renderWhoPerspectiveBox("dos_donts")}
    </div>`;
  }

  /* ------------------- EPDS 10-Question Scale (Cox, Holden & Sagovsky, 1987) ------------------- */
  const EPDS_QUESTIONS = [
    {
      id: 1,
      hi: "1. मैं हँस सकी हूँ और बातों का मज़ा ले सकी हूँ:",
      en: "1. I have been able to laugh and see the funny side of things:",
      opts: [
        { s: 0, hi: "हमेशा की तरह", en: "As much as I always could" },
        { s: 1, hi: "अब उतना नहीं", en: "Not quite so much now" },
        { s: 2, hi: "निश्चित रूप से बहुत कम", en: "Definitely not so much now" },
        { s: 3, hi: "बिल्कुल नहीं", en: "Not at all" }
      ]
    },
    {
      id: 2,
      hi: "2. मैंने आने वाले समय की अच्छी चीज़ों का उत्साह से इंतज़ार किया है:",
      en: "2. I have looked forward with enjoyment to things:",
      opts: [
        { s: 0, hi: "हमेशा की तरह", en: "As much as I ever did" },
        { s: 1, hi: "पहले से कुछ कम", en: "Rather less than I used to" },
        { s: 2, hi: "निश्चित रूप से पहले से कम", en: "Definitely less than I used to" },
        { s: 3, hi: "लगभग बिल्कुल नहीं", en: "Hardly at all" }
      ]
    },
    {
      id: 3,
      hi: "3. जब कुछ ग़लत हुआ, तो मैंने बेवजह खुद को दोषी माना है:",
      en: "3. I have blamed myself unnecessarily when things went wrong:",
      opts: [
        { s: 3, hi: "हाँ, अधिकतर समय", en: "Yes, most of the time" },
        { s: 2, hi: "हाँ, कभी-कभी", en: "Yes, some of the time" },
        { s: 1, hi: "बहुत कम", en: "Not very often" },
        { s: 0, hi: "नहीं, कभी नहीं", en: "No, never" }
      ]
    },
    {
      id: 4,
      hi: "4. मैं बिना किसी ठोस कारण के चिंतित या परेशान रही हूँ:",
      en: "4. I have been anxious or worried for no good reason:",
      opts: [
        { s: 0, hi: "बिल्कुल नहीं", en: "No, not at all" },
        { s: 1, hi: "शायद ही कभी", en: "Hardly ever" },
        { s: 2, hi: "हाँ, कभी-कभी", en: "Yes, sometimes" },
        { s: 3, hi: "हाँ, बहुत बार", en: "Yes, very often" }
      ]
    },
    {
      id: 5,
      hi: "5. बिना किसी ठोस कारण के मुझे डर या घबराहट महसूस हुई है:",
      en: "5. I have felt scared or panicky for no very good reason:",
      opts: [
        { s: 3, hi: "हाँ, काफी बार", en: "Yes, quite a lot" },
        { s: 2, hi: "हाँ, कभी-कभी", en: "Yes, sometimes" },
        { s: 1, hi: "नहीं, बहुत कम", en: "No, not much" },
        { s: 0, hi: "नहीं, बिल्कुल नहीं", en: "No, not at all" }
      ]
    },
    {
      id: 6,
      hi: "6. काम और परिस्थितियाँ मुझ पर हावी हो रही थीं:",
      en: "6. Things have been getting on top of me:",
      opts: [
        { s: 3, hi: "हाँ, अधिकतर समय मैं संभाल नहीं पा रही थी", en: "Yes, most of the time I haven't been able to cope" },
        { s: 2, hi: "हाँ, कभी-कभी पहले जैसा नहीं संभाल सकी", en: "Yes, sometimes I haven't been coping as well as usual" },
        { s: 1, hi: "नहीं, अधिकतर समय मैंने ठीक से संभाला", en: "No, most of the time I have coped quite well" },
        { s: 0, hi: "नहीं, मैं हमेशा की तरह संभाल रही हूँ", en: "No, I have been coping as well as ever" }
      ]
    },
    {
      id: 7,
      hi: "7. मैं इतनी दुखी थी कि मुझे सोने में कठिनाई हुई:",
      en: "7. I have been so unhappy that I have had difficulty sleeping:",
      opts: [
        { s: 3, hi: "हाँ, अधिकतर समय", en: "Yes, most of the time" },
        { s: 2, hi: "हाँ, कभी-कभी", en: "Yes, sometimes" },
        { s: 1, hi: "बहुत कम", en: "Not very often" },
        { s: 0, hi: "नहीं, बिल्कुल नहीं", en: "No, not at all" }
      ]
    },
    {
      id: 8,
      hi: "8. मैंने उदास या बहुत दुखी महसूस किया है:",
      en: "8. I have felt sad or miserable:",
      opts: [
        { s: 3, hi: "हाँ, अधिकतर समय", en: "Yes, most of the time" },
        { s: 2, hi: "हाँ, काफी बार", en: "Yes, quite often" },
        { s: 1, hi: "बहुत कम", en: "Not very often" },
        { s: 0, hi: "नहीं, बिल्कुल नहीं", en: "No, not at all" }
      ]
    },
    {
      id: 9,
      hi: "9. मैं इतनी दुखी थी कि मुझे रोना आया:",
      en: "9. I have been so unhappy that I have been crying:",
      opts: [
        { s: 3, hi: "हाँ, अधिकतर समय", en: "Yes, most of the time" },
        { s: 2, hi: "हाँ, काफी बार", en: "Yes, quite often" },
        { s: 1, hi: "केवल कभी-कभार", en: "Only occasionally" },
        { s: 0, hi: "नहीं, कभी नहीं", en: "No, never" }
      ]
    },
    {
      id: 10,
      hi: "10. खुद को नुकसान पहुँचाने का विचार मेरे मन में आया है:",
      en: "10. The thought of harming myself has occurred to me:",
      opts: [
        { s: 3, hi: "हाँ, काफी बार", en: "Yes, quite often" },
        { s: 2, hi: "कभी-कभी", en: "Sometimes" },
        { s: 1, hi: "शायद ही कभी", en: "Hardly ever" },
        { s: 0, hi: "कभी नहीं", en: "Never" }
      ]
    }
  ];

  function linkifyHelplines(rawText) {
    let html = E(rawText);
    html = html.replace(/1-800-891-4416/g, '<a class="tel-chip" href="tel:18008914416">📞 1-800-891-4416</a>');
    html = html.replace(/\b(14416|14490|181|112)\b/g, '<a class="tel-chip" href="tel:$1">📞 $1</a>');
    return html;
  }

  function renderQuickSolutions(mode) {
    const isHi = S.lang === "hi";
    const items = DB.getConcerns ? DB.getConcerns() : [];
    const allGroups = [
      { key: "physical", hi: "शारीरिक (12)", en: "Physical (12)" },
      { key: "emotional", hi: "भावनात्मक (9)", en: "Emotional (9)" },
      { key: "mental", hi: "मानसिक (6)", en: "Mental (6)" }
    ];
    const groups = mode === "psychology"
      ? allGroups.filter((g) => g.key === "emotional" || g.key === "mental")
      : (mode === "minor" ? allGroups.filter((g) => g.key === "physical") : allGroups);
    const allowedKeys = groups.map((g) => g.key);
    const grp = allowedKeys.includes(S.concernGroup) ? S.concernGroup : allowedKeys[0];
    const grpItems = items.filter((c) => c.group === grp);
    const sel = grpItems.find((c) => c.id === S.concernId) || grpItems[0] || items[0];

    return `
    <div class="glass card" id="quickSolutionsCard">
      <div class="row between">
        <h3 class="mb0">⚡ ${isHi ? "तुरंत समाधान" : "Quick Solutions"}</h3>
        <span class="chip chip-ok">${isHi ? `${grpItems.length} विषय` : `${grpItems.length} Topics`}</span>
      </div>
      <p class="small muted mt mb0">${isHi ? "अपनी चिंता के चिप पर टैप करें:" : "Tap a concern chip:"}</p>

      ${groups.length > 1 ? `
        <div class="seg mt">
          ${groups.map((g) => `
            <button type="button" class="${grp === g.key ? "active" : ""}" data-action="concern-group" data-v="${g.key}">
              ${E(isHi ? g.hi : g.en)}
            </button>
          `).join("")}
        </div>
      ` : ""}

      <div class="pillbar mt">
        ${grpItems.map((c) => `
          <button type="button" class="pill ${sel && sel.id === c.id ? "active" : ""}" data-action="concern-select" data-v="${E(c.id)}">
            ${E(isHi ? c.title : (c.title_en || c.title))}
          </button>
        `).join("")}
      </div>

      ${sel ? (() => {
        const cTitle = isHi ? sel.title : (sel.title_en || sel.title);
        const cSrc = isHi ? sel.src : (sel.src_en || sel.src);
        const cWhat = isHi ? sel.what_is_happening : (sel.what_is_happening_en || sel.what_is_happening);
        const cDo = isHi ? sel.what_to_do : (sel.what_to_do_en || sel.what_to_do);
        const cWhenLbl = isHi ? (sel.when_to_see_label || "चिकित्सक से कब मिलें") : "When to consult a physician";
        const cWhen = isHi ? sel.when_to_see : (sel.when_to_see_en || sel.when_to_see);
        const profM = getProfileMonthOrNull();
        const allowWhen = Boolean(cWhen) && (!sel.when_to_see_min_month || (profM != null && profM >= Number(sel.when_to_see_min_month)));
        const cEnLine = (sel.when_to_see_min_month && (profM == null || profM < Number(sel.when_to_see_min_month)))
          ? String(sel.en || "").replace(/\s*Reduced or stopped baby movements need same-day medical advice\./i, "").trim()
          : (sel.en || "");
        const cExtra = isHi ? sel.extra_helpline : (sel.extra_helpline_en || sel.extra_helpline);
        return `
        <div class="glass card mt" id="concernDetailCard" style="background:var(--glass2);">
          <div class="placeholder-box" style="margin-top:0;">
            <p class="small mb0">⚕️ ${isHi ? "यह सामान्य जानकारी है, चिकित्सा सलाह नहीं।" : "This is general information, not medical advice."}</p>
          </div>
          <div class="row between mt">
            <h3 class="mb0">${sel.num}. ${E(cTitle)}</h3>
            <div class="row" style="gap:6px;">
              ${sel.is_gen_only ? `<span class="chip chip-warn">${isHi ? "सामान्य सुझाव" : "General suggestion"}</span>` : ""}
              ${sel.has_who_source ? `<button type="button" class="btn btn-ghost btn-sm" data-action="open-concern-sources">📚 ${isHi ? `स्रोत (${cSrc})` : `Sources (${cSrc})`}</button>` : `<span class="chip small">${E(cSrc)}</span>`}
            </div>
          </div>

          <div class="mt">
            <p class="mb0"><b>${isHi ? "क्या हो रहा है:" : "What is happening:"}</b> ${linkifyHelplines(cWhat)}</p>
            <p class="mt mb0"><b>${isHi ? "घर पर क्या करें:" : "What to do at home:"}</b> ${linkifyHelplines(cDo)}</p>
            ${allowWhen ? `<p class="mt mb0"><b>${E(cWhenLbl)}:</b> ${linkifyHelplines(cWhen)}</p>` : ""}
            ${cExtra ? `<p class="mt mb0"><b>${isHi ? "बात करने के लिए:" : "To talk:"}</b> ${linkifyHelplines(cExtra)}</p>` : ""}
            ${isHi && cEnLine ? `<p class="small muted mt mb0"><i>EN:</i> ${linkifyHelplines(cEnLine)}</p>` : ""}
          </div>

          ${sel.show_telemanas ? `
            <div class="ok-card mt mb0" style="padding:10px 12px;">
              <p class="small mb0">💚 <b>Tele-MANAS:</b> <a class="tel-chip" href="tel:14416">📞 14416</a> <a class="tel-chip" href="tel:18008914416">📞 1-800-891-4416</a> (${isHi ? "निःशुल्क, 24x7" : "Toll-free, 24x7"})</p>
            </div>
          ` : ""}
        </div>`;
      })() : ""}
    </div>`;
  }

  function renderDailyThreeActivities() {
    const isHi = S.lang === "hi";
    const pool = [
      { ic: "💧", hi: "थोड़ा पानी", hiDesc: "आराम से थोड़ा साफ़ पानी पी लें।", en: "A little water", enDesc: "Take a few calm sips of clean water." },
      { ic: "🌬️", hi: "कुछ गहरी साँसें", hiDesc: "बिना ज़ोर लगाए 3–4 शांत गहरी साँसें लें।", en: "A few deep breaths", enDesc: "Take 3–4 gentle, unhurried breaths." },
      { ic: "💬", hi: "किसी अपने से बात", hiDesc: "परिवार या किसी भरोसेमंद मित्र से दो बातें साझा करें।", en: "Talk to a loved one", enDesc: "Share a few words with family or a trusted friend." },
      { ic: "🛋️", hi: "कुछ देर आराम", hiDesc: "करवट लेकर या सहारे के साथ कुछ मिनट शांत बैठें/लेटें।", en: "Rest for a while", enDesc: "Sit or lie comfortably with support for a few minutes." }
    ];
    const startIdx = Math.floor(Date.now() / 86400000) % pool.length;
    const chosen = [0, 1, 2].map((offset) => pool[(startIdx + offset) % pool.length]);

    return `
    <div class="glass card" id="dailyThreeCard">
      <h3 class="mb0">🌿 ${isHi ? "आज की 3 गतिविधियाँ" : "Today's 3 Simple Activities"}</h3>
      <div class="daily-acts-grid">
        ${chosen.map((a) => `
          <div class="daily-act-card">
            <div style="font-size:1.5rem;">${a.ic}</div>
            <b class="mt" style="display:block;">${E(isHi ? a.hi : a.en)}</b>
            <p class="small muted mb0 mt">${E(isHi ? a.hiDesc : a.enDesc)}</p>
          </div>
        `).join("")}
      </div>
    </div>`;
  }

  function secPsychology() {
    const isHi = S.lang === "hi";
    const res = S.epdsResult;
    const mins = S.breathMins || 1;
    const pace = S.breathPace || "medium";
    const paceMap = {
      slow: { inS: 5, outS: 7, hi: "धीमी (5s / 7s)", en: "Slow (5s / 7s)" },
      medium: { inS: 4, outS: 6, hi: "मध्यम (4s / 6s)", en: "Medium (4s / 6s)" },
      fast: { inS: 3, outS: 4, hi: "तेज़ (3s / 4s)", en: "Fast (3s / 4s)" }
    };
    const curPace = paceMap[pace] || paceMap.medium;

    return `
    <div class="section-page">
      ${sectionHeader("psychology")}
      ${renderQuickSolutions("psychology")}
      ${renderDailyThreeActivities()}

      <div class="glass card">
        <h3>🌸 ${isHi ? "आयुर्वेदिक दृष्टिकोण (दौहृद व मन की शांति)" : "Ayurvedic Perspective (Dauhrida & Calmness)"}</h3>
        ${renderVerifiedBlock("psychology", null)}
      </div>

      <div class="glass card" id="breathingCard">
        <div class="row between">
          <h3 class="mb0">🌬️ ${isHi ? "साँस अभ्यास" : "Breathing Practice"}</h3>
          <span id="breathCountdown" class="chip chip-ok">${mins}:00</span>
        </div>

        <div class="grid g2 mt" style="gap:14px;">
          <div class="glass card mb0" style="background:var(--glass2);padding:12px;">
            <b class="small">${isHi ? "अवधि" : "Duration"}</b>
            <div class="pillbar" style="margin:6px 0 0;">
              ${[1, 3, 5].map((m) => `<button type="button" class="pill ${mins === m ? "active" : ""}" data-action="breath-dur" data-v="${m}">${m} ${isHi ? "मिनट" : "min"}</button>`).join("")}
            </div>
          </div>
          <div class="glass card mb0" style="background:var(--glass2);padding:12px;">
            <b class="small">${isHi ? "गति" : "Pace"}</b>
            <div class="pillbar" style="margin:6px 0 0;">
              ${["slow", "medium", "fast"].map((pk) => `<button type="button" class="pill ${pace === pk ? "active" : ""}" data-action="breath-pace" data-v="${pk}">${E(isHi ? paceMap[pk].hi : paceMap[pk].en)}</button>`).join("")}
            </div>
          </div>
        </div>

        <div class="breath-box mt">
          <div id="lotusBreathHost" style="display:flex;justify-content:center;width:100%;"></div>
          <p id="breathLabel" class="small muted mb0">${S.breathThankYou ? (isHi ? "🙏 धन्यवाद! आपका साँस अभ्यास पूरा हुआ।" : "🙏 Thank you! Breathing practice completed.") : (isHi ? `तैयार (${curPace.inS}s अंदर · ${curPace.outS}s बाहर)` : `Ready (${curPace.inS}s in · ${curPace.outS}s out)`)}</p>
          <div class="row mt" style="justify-content:center;gap:10px;">
            <button type="button" id="breathBtn" class="btn btn-ok btn-sm" data-action="breath-toggle">
              ${S.breathingActive ? (isHi ? "⏸ रोकें" : "⏸ Stop") : (isHi ? "▶ शुरू करें" : "▶ Start")}
            </button>
            <button type="button" id="breathMuteBtn" class="btn btn-ghost btn-sm" data-action="breath-mute">
              🔇 ${isHi ? "बंद / म्यूट" : "Mute / Off"}
            </button>
          </div>
        </div>

        <label class="consent-check" style="margin:10px 0 8px;padding:8px 12px;font-size:.86rem;">
          <input type="checkbox" id="omSwitch" ${S.breathOm ? "checked" : ""} data-action="toggle-om" />
          <span>${isHi ? "ॐ का उच्चारण साथ में करें / ॐ ध्वनि सुनें (ऐच्छिक — टैप करने पर ही चलेगी)।" : "Include Om chanting / listen to Om chant (optional — plays only on tap)."}</span>
        </label>
        <p class="small muted mb0">${isHi ? "पारंपरिक अभ्यास, मन को शांत करने के लिए। यह उपचार नहीं।" : "Traditional practice to calm the mind. Not a medical treatment."}</p>
      </div>

      <div class="glass card">
        <div class="row between">
          <h3 class="mb0">🧠 ${isHi ? "मानसिक स्वास्थ्य स्व-परीक्षण (EPDS — 10 प्रश्न)" : "Mental Wellbeing Self-Check (EPDS — 10 Questions)"}</h3>
          <span class="chip chip-ok">${isHi ? "पिछले 7 दिन" : "Past 7 Days"}</span>
        </div>
        <p class="small muted mt mb0"><b>${isHi ? "स्रोत:" : "Source:"}</b> Cox, Holden &amp; Sagovsky (1987), Br J Psychiatry 150:782–786</p>
        <div class="placeholder-box mt">
          <p class="small mb0">⚕️ ${isHi
            ? "यह केवल जागरूकता और स्व-जाँच के लिए है, कोई चिकित्सीय निदान (diagnosis) नहीं है।"
            : "This is for awareness and self-check only; it is NOT a medical diagnosis."}</p>
        </div>

        ${EPDS_QUESTIONS.map((q) => `
          <div class="epds-q">
            <b>${E(isHi ? q.hi : q.en)}</b>
            <div class="epds-opts">
              ${q.opts.map((o, idx) => `
                <label class="epds-opt">
                  <input type="radio" name="epds_q${q.id}" value="${o.s}" ${S.epdsAnswers[q.id] === o.s && S.epdsAnswers[q.id + "_idx"] === idx ? "checked" : ""} data-action="epds-opt" data-q="${q.id}" data-s="${o.s}" data-idx="${idx}" />
                  <span>${E(isHi ? o.hi : o.en)}</span>
                </label>
              `).join("")}
            </div>
          </div>
        `).join("")}

        <div class="row between mt">
          <button type="button" class="btn btn-ghost btn-sm" data-action="epds-reset">${isHi ? "रीसेट करें" : "Reset"}</button>
          <button type="button" class="btn btn-ok" data-action="epds-submit">${isHi ? "परिणाम देखें →" : "View Self-Check Result →"}</button>
        </div>

        ${res ? `
          <div class="ok-card mt">
            <h4 class="mb0">${isHi ? `आपका स्व-जाँच स्कोर: ${res.total} / 30` : `Your Self-Check Score: ${res.total} / 30`}</h4>
            <p class="small mb0 mt">${isHi
              ? "आपका स्कोर सामान्य सीमा में है। मन को शांत रखने के लिए नियमित विश्राम व ब्रीदिंग अभ्यास जारी रखें। (यह कोई चिकित्सीय निदान नहीं है।)"
              : "Your score is within the lower range. Continue regular rest and breathing exercises. (This is not a medical diagnosis.)"}</p>
          </div>
        ` : ""}
      </div>
    </div>`;
  }

  function viewHelpPage() {
    const isHi = S.lang === "hi";
    return `
    <section class="help-fullscreen" role="region" aria-label="Mental Health Support">
      <span class="chip chip-ok">💚 ${isHi ? "तत्काल सहायता एवं परामर्श" : "Immediate Support & Care"}</span>
      <h1 class="mt" style="color:var(--emerald-d);font-size:2rem;">${isHi ? "आप अकेली नहीं हैं" : "You are not alone"}</h1>
      <p style="font-size:1.05rem;line-height:1.6;">
        ${isHi
          ? "गर्भावस्था के दौरान मन भारी होना, उदासी या चिंता महसूस होना बहुत आम है। कृपया इसे अपने तक न रखें — अपने किसी करीबी (परिवार/मित्र) या योग्य चिकित्सक से बात करें।"
          : "Feeling overwhelmed, sad, or anxious during pregnancy is common and treatable. Please share how you feel with someone close to you or a qualified physician."}
      </p>

      <div class="help-call-grid">
        <a href="tel:14416" class="help-call-btn">
          <span style="font-size:1.2rem;">📞 14416</span>
          <span class="small">Tele-MANAS (${isHi ? "निःशुल्क, 24x7" : "Toll-Free, 24x7"})</span>
        </a>
        <a href="tel:18008914416" class="help-call-btn">
          <span style="font-size:1.2rem;">📞 1-800-891-4416</span>
          <span class="small">Tele-MANAS (${isHi ? "निःशुल्क, 24x7" : "Toll-Free, 24x7"})</span>
        </a>
      </div>

      <p class="small muted">${isHi
        ? "Tele-MANAS भारत सरकार की निःशुल्क, गोपनीय 24x7 मानसिक स्वास्थ्य हेल्पलाइन है। (यह स्व-जाँच कोई चिकित्सीय निदान नहीं है।)"
        : "Tele-MANAS is a free, confidential 24x7 mental health helpline by the Government of India. (This self-check is not a medical diagnosis.)"}</p>

      <div class="row between mt" style="justify-content:center;gap:12px;">
        <button type="button" class="btn btn-ghost" data-action="go-home">${E(t("backHome"))}</button>
      </div>
    </section>`;
  }

  function secMinor() {
    const isHi = S.lang === "hi";
    const items = [
      { id: "chhardi", hi: "छर्दि (जी मिचलाना / उल्टी)", en: "Chhardi (Nausea / Vomiting)" },
      { id: "shopha", hi: "शोफ (सूजन)", en: "Shopha (Swelling)" },
      { id: "vibandha", hi: "कब्ज़ (विबन्ध)", en: "Vibandha (Constipation)" },
      { id: "shirahshoola", hi: "सिरदर्द", en: "Headache" },
      { id: "anidra", hi: "अनिद्रा (नींद न आना)", en: "Anidra (Insomnia)" },
      { id: "katishoola", hi: "पीठ दर्द (कटिशूल)", en: "Backache" }
    ];
    const sel = items.find((x) => x.id === S.minorSym) || items[0];
    const allMinor = DB.getVerifiedRecords("minor", null);
    const recs = sel.id === "chhardi" ? allMinor.filter((r) => r.id === "SU-SHA-3-15") : [];
    const hrLinkLabel = (window.SECTIONS_API && window.SECTIONS_API.sectionLabel)
      ? (isHi ? `हाई-रिस्क लक्षण (${window.SECTIONS_API.sectionLabel("high_risk", "hi").split(":")[0]}) देखें →` : `View High-Risk Signs (${window.SECTIONS_API.sectionLabel("high_risk", "en").split(":")[0]}) →`)
      : (isHi ? "हाई-रिस्क लक्षण देखें →" : "View High-Risk Signs →");

    return `
    <div class="section-page">
      ${sectionHeader("minor")}
      ${renderQuickSolutions("minor")}
      ${renderDailyThreeActivities()}
      <div class="glass card">
        <div class="pillbar">
          ${items.map((x) => `
            <button type="button" class="pill ${x.id === sel.id ? "active" : ""}" data-action="minor-select" data-v="${x.id}">
              ${E(isHi ? x.hi : x.en)}
            </button>
          `).join("")}
        </div>

        <div class="row between mt">
          <h3 class="mb0">${E(isHi ? sel.hi : sel.en)}</h3>
          ${!recs.length ? `<span class="chip chip-warn">${isHi ? "संहिता-स्रोत उपलब्ध नहीं / सामान्य सलाह" : "Samhita source not available / General advice"}</span>` : ""}
        </div>

        <div class="glass card mt">
          <h4>1. ${isHi ? "सरल भाषा में क्या है" : "What it is (Simple Language)"}</h4>
          ${recs.length ? renderRecordList(recs) : `<p class="small muted mb0">${isHi ? "इस विषय के लिए सामान्य सुरक्षित जीवनशैली सलाह नीचे दी गई है।" : "Safe general lifestyle guidance for this discomfort is provided below."}</p>`}
        </div>

        <div class="ok-card">
          <h4>2. ${isHi ? "घर पर क्या करें (जीवनशैली)" : "What to do at home (Lifestyle)"}</h4>
          <p class="small muted mb0">${isHi ? "पर्याप्त आराम करें, हल्का और सुपाच्य भोजन लें, और कोई भी दवा या सप्लीमेंट चिकित्सक की सलाह के बिना न लें।" : "Take adequate rest, eat light digestible meals, and do not take any medicine or supplement without your physician's advice."}</p>
        </div>

        <div class="warn-card mb0">
          <h4>3. ${isHi ? "चिकित्सक से कब मिलें" : "When to consult a physician"}</h4>
          <p class="small mb0">${isHi ? "यदि लक्षण तेज़ हों, लगातार बढ़ें, या कोई भी चेतावनी संकेत दिखे तो चिकित्सक से मिलें।" : "If symptoms become severe, persistent, or any warning sign appears, consult a qualified physician."}</p>
          <button type="button" class="btn btn-danger btn-sm mt" data-action="open-section" data-v="high_risk">
            ${E(hrLinkLabel)}
          </button>
        </div>
      </div>
      ${renderWhoPerspectiveBox("minor")}
    </div>`;
  }

  function secHighRisk() {
    const isHi = S.lang === "hi";
    const profM = getProfileMonthOrNull();
    const allowFetalMovement = profM != null && profM >= 4;
    const visibleHighRisk = HIGH_RISK_LIST.filter((item) => item.id !== "fetal_movement" || allowFetalMovement);
    const rf = evaluateRedFlags({ selectedIds: S.highRiskSelected });
    const hrModern = DB.getHighriskModern ? DB.getHighriskModern() : null;
    const dangerSigns = (hrModern && hrModern.danger_signs) || [];
    const hrSrc = sanitizeSourceText(hrModern && hrModern.source) || "MoHFW/NHM (PMSMA)";
    return `
    <div class="section-page">
      ${sectionHeader("high_risk")}
      <div class="emergency-banner-critical" role="alert">
        <div class="emergency-banner-title">
          <span>🚨</span>
          <b>${isHi ? "तुरंत अस्पताल जाएँ / 108 पर कॉल करें" : "Go to Hospital Immediately / Call 108"}</b>
        </div>
        <div class="emergency-banner-action mt">
          <a href="tel:108" class="btn btn-primary btn-sm">${E(t("call108"))}</a>
          <span class="small" style="color:var(--crimson-d);">${isHi ? "आपातकालीन एम्बुलेंस सेवा (निःशुल्क, 24x7)" : "Emergency Ambulance Service (Free, 24x7)"}</span>
        </div>
      </div>

      <div class="glass card">
        <h3>⚠️ ${isHi ? "नियम-आधारित आपातकालीन लक्षण जाँच" : "Rule-Based Emergency Symptom Check"}</h3>
        <p class="small muted">${isHi ? "यदि इनमें से कोई भी लक्षण दिखाई दे, तो उस पर टिक करें — AI उत्तर रोक दिया जाएगा और तुरंत अस्पताल/108 सलाह दिखेगी:" : "Tick any symptom if present — AI guidance will be blocked and immediate 108 referral will appear:"}</p>
        <div class="rf-grid">
          ${visibleHighRisk.map((item) => {
            const active = S.highRiskSelected.includes(item.id);
            return `
            <label class="rf-item ${active ? "active" : ""}">
              <input type="checkbox" ${active ? "checked" : ""} data-action="hr-toggle" data-v="${item.id}" />
              <span>${E(isHi ? item.hi : item.en)}</span>
            </label>`;
          }).join("")}
        </div>
        ${rf.triggered ? rf.bannerHTML(S.lang) : ""}
      </div>

      ${hrModern ? `
        <div class="glass card">
          <h3>🩺 ${E(isHi ? hrModern.danger_signs_title_hi : hrModern.danger_signs_title_en)}</h3>
          <ol class="mt mb0" style="padding-left:20px;line-height:1.6;">
            ${dangerSigns.map((d) => `<li style="margin:4px 0;">${E(isHi ? d.hi : d.en)}</li>`).join("")}
          </ol>
          <p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(hrSrc)}</p>
        </div>
      ` : ""}

      <div class="glass card">
        <h3>📜 ${isHi ? "सत्यापित संहिता-संदर्भ (उपद्रव / चेतावनी)" : "Verified Samhita References (Upadrava)"}</h3>
        ${renderVerifiedBlock("highrisk", null, { showUrgentNote: true })}
      </div>
    </div>`;
  }

  function buildFetusInfoInner(m) {
    const isHi = S.lang === "hi";
    const fm = DB.getFetalModern ? DB.getFetalModern(m) : null;
    const fmText = fm ? (isHi ? fm.text_hi : (fm.text_en || fm.text_hi)) : "";
    const recs = DB.getVerifiedRecords ? DB.getVerifiedRecords("fetus", m) : [];
    const samText = recs.length
      ? (isHi ? recs[0].hindi_summary : (recs[0].english_summary || recs[0].hindi_summary))
      : "";
    return `
      <div class="row between">
        <h4 class="mb0">🪷 ${isHi ? `माह ${m} — मुख्य जानकारी` : `Month ${m} — Key Information`}</h4>
        <button type="button" class="btn btn-ghost btn-sm" data-action="close-fetus-info">${isHi ? "बंद करें" : "Close"}</button>
      </div>
      ${samText ? `<p class="mt mb0"><b>${isHi ? "संहिता-सार:" : "Samhita Summary:"}</b> ${E(samText)}</p>` : ""}
      ${fmText ? `<p class="mt mb0"><b>${isHi ? "आधुनिक दृष्टि:" : "Modern Perspective:"}</b> ${E(fmText)}</p>` : ""}
    `;
  }

  function formatWeightRange(wr, isHi) {
    if (!wr || wr.min == null || wr.max == null) return "";
    if (wr.min >= 1000) {
      const fmtKg = (g) => {
        const v = g / 1000;
        return Number.isInteger(v) ? v.toFixed(1) : (Math.round(v * 100) % 10 === 0 ? v.toFixed(1) : v.toFixed(2));
      };
      return `${fmtKg(wr.min)}–${fmtKg(wr.max)} kg`;
    }
    return `${wr.min}–${wr.max} ${isHi ? "ग्राम" : "g"}`;
  }

  function renderFetusGrowthTab(g, p) {
    const isHi = S.lang === "hi";
    if (!g) {
      return `<div class="glass card"><p class="muted mb0">${isHi ? "वृद्धि डेटा लोड हो रहा है…" : "Loading growth data…"}</p></div>`;
    }
    const defKey = String(Math.max(1, Math.min(9, Number(p.month) || 1)));
    const key = S.fetusGrowthKey || defKey;
    const isTerm = key === "term";
    const imgM = isTerm ? 9 : Math.max(1, Math.min(9, Number(key) || 1));
    const cm = g.fetal_length_cm && g.fetal_length_cm.by_month ? g.fetal_length_cm.by_month[key] : null;
    const pct = cm ? Math.min(100, Math.round((cm / 50) * 100)) : 0;
    const wr = g.fetal_weight_range_g ? g.fetal_weight_range_g[key] : null;
    const wrStr = formatWeightRange(wr, isHi);
    const ms = !isTerm && g.milestones ? g.milestones[key] : null;
    const notes = g.growth_notes || {};
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "term"];
    return `
      <div class="glass card">
        <div class="pillbar" role="group" aria-label="${isHi ? "माह या पूर्ण-अवधि चुनें" : "Select month or full term"}">
          ${keys.map((k) => {
            const lbl = k === "term" ? (isHi ? "पूर्ण-अवधि" : "Full Term") : (isHi ? `माह ${k}` : `M${k}`);
            return `<button type="button" class="pill ${key === k ? "active" : ""}" data-action="fetus-growth-key" data-v="${k}">${lbl}</button>`;
          }).join("")}
        </div>

        <div class="row mt" style="align-items:center;gap:16px;">
          <div style="flex-shrink:0;display:flex;flex-direction:column;align-items:center;">
            <img class="month-fetus-img" src="${assetUrl(`assets/fetus/month-${imgM}.webp`)}" width="120" height="120" loading="eager" decoding="async" alt="${isHi ? (isTerm ? "पूर्ण-अवधि भ्रूण चित्र" : `माह ${imgM} भ्रूण चित्र`) : (isTerm ? "Full term fetal illustration" : `Month ${imgM} fetal illustration`)}" onerror="this.hidden=true;" />
          </div>
          <div style="flex:1;min-width:200px;">
            <div class="row between">
              <b>📏 ${isHi ? "अनुमानित लंबाई" : "Estimated Length"}</b>
              <span class="chip chip-ok" id="growthLenVal">${isHi ? `लगभग ${cm} cm` : `Approx. ${cm} cm`}</span>
            </div>
            <div class="growth-len-track mt" role="progressbar" aria-valuenow="${cm || 0}" aria-valuemin="0" aria-valuemax="50">
              <div class="growth-len-fill" style="width:${pct}%"></div>
            </div>
            <p class="small muted mt mb0">${E(isHi ? g.fetal_length_cm.rule_hi : g.fetal_length_cm.rule_en)}</p>
          </div>
        </div>

        <div class="ok-card mt" id="growthWeightCard">
          ${wr && wrStr ? `
            <p class="mb0" id="growthWeightLine"><b>⚖️ ${isHi ? "अनुमानित वज़न सीमा:" : "Estimated Weight Range:"}</b> ${isTerm
              ? (isHi ? `पूर्ण-अवधि पर आम तौर पर लगभग ${wrStr}` : `At full term, usually approx. ${wrStr}`)
              : (isHi ? `इस माह के अंत तक (लगभग ${4 * Number(key)} सप्ताह) आम तौर पर लगभग ${wrStr}` : `By the end of this month (approx. ${4 * Number(key)} weeks), usually approx. ${wrStr}`)}</p>
            <p class="small muted mt mb0">${E(isHi ? notes.e_hi : notes.e_en)}</p>
          ` : `
            <p class="mb0" id="growthWeightNullNote">${E(isHi ? notes.a_hi : notes.a_en)}</p>
          `}
        </div>

        ${ms ? `
          <div class="glass card mt mb0" id="growthMilestoneCard" style="background:var(--glass2);">
            <h4 class="mb0">✨ ${isHi ? `इस माह की ख़ास बात (माह ${key})` : `This Month's Highlight (Month ${key})`}</h4>
            <p class="mt mb0">${E(isHi ? ms.hi : ms.en)}</p>
          </div>
        ` : ""}
      </div>

      <div class="glass card mt">
        <h3 class="mb0">📝 ${isHi ? "वृद्धि से जुड़ी ज़रूरी बातें" : "Key Growth Notes"}</h3>
        <ul class="clean mt mb0" style="padding-left:18px;line-height:1.55;">
          ${["a", "b", "c", "d"].map((k) => `<li style="margin:4px 0;">${E(isHi ? notes[`${k}_hi`] : notes[`${k}_en`])}</li>`).join("")}
        </ul>
      </div>

      <div class="glass card mt">
        <h3 class="mb0">🩺 ${isHi ? "कैसे पता चलता है" : "How Growth Is Estimated"}</h3>
        <p class="mt mb0">${E(isHi ? g.how_known.hi : g.how_known.en)}</p>
      </div>
    `;
  }

  function secFetus() {
    const isHi = S.lang === "hi";
    const p = DB.getSelfProfile() || {};
    const m = Math.max(1, Math.min(9, Number(S.fetusMonth || p.month || 1)));
    const fm = DB.getFetalModern ? DB.getFetalModern(m) : null;
    const fmText = fm ? (isHi ? fm.text_hi : (fm.text_en || fm.text_hi)) : "";
    const fmSrc = sanitizeSourceText(fm && fm.source);
    const activeTab = S.fetusTab === "growth" ? "growth" : "monthly";
    return `
    <div class="section-page">
      ${sectionHeader("fetus")}
      <div class="tabs glass">
        <button type="button" class="tab ${activeTab === "monthly" ? "active" : ""}" data-action="fetus-tab" data-v="monthly">📅 ${isHi ? "माह-दर-माह विकास" : "Month-by-Month"}</button>
        <button type="button" class="tab ${activeTab === "growth" ? "active" : ""}" data-action="fetus-tab" data-v="growth">📏 ${isHi ? "शिशु की वृद्धि" : "Baby's Growth"}</button>
      </div>
      ${activeTab === "growth" ? renderFetusGrowthTab(DB.getGrowth ? DB.getGrowth() : null, p) : `
      <div class="glass card">
        ${S.fetus3dOpen ? `
          <div id="fetus3dContainer" class="fetus-3d-wrap">
            <div id="fetus3dLoader" class="fetus-3d-loader">
              <img id="fetus3dLoaderBg" class="fetus-3d-loader-bg" src="${assetUrl(`assets/fetus/month-${m}.webp`)}" alt="" aria-hidden="true" decoding="async" />
              <div class="f3d-spinner" aria-hidden="true"></div>
              <span class="small" style="position:relative;z-index:1;font-weight:700;color:#92400e;">${isHi ? "3D लोड हो रही है…" : "Loading 3D…"}</span>
            </div>
            <div id="fetus3dMount" class="fetus-3d-mount"></div>
          </div>
          ${S.fetus3dError ? `<p class="small muted mt mb0" style="text-align:center;">${isHi ? "3D इस उपकरण पर उपलब्ध नहीं।" : "3D is not available on this device."}</p>` : ""}
        ` : `
          <div class="illus-box">
            <img class="fetus-big-img" src="${assetUrl(`assets/fetus/month-${m}.webp`)}" width="240" height="240" loading="eager" decoding="async" alt="${isHi ? `माह ${m} भ्रूण विकास चित्र` : `Month ${m} fetal development`}" onerror="this.hidden=true;if(this.nextElementSibling)this.nextElementSibling.hidden=false;" />
            <div class="fetus-img-placeholder" hidden aria-hidden="true"></div>
            <p class="illus-caption">${isHi ? "यह समझने के लिए सरलीकृत चित्र है।" : "Simplified educational illustration."}</p>
          </div>
          ${S.fetus3dError ? `<p class="small muted mt mb0" style="text-align:center;">${isHi ? "3D इस उपकरण पर उपलब्ध नहीं।" : "3D is not available on this device."}</p>` : ""}
        `}

        <div class="row mt" style="justify-content:center;gap:8px;">
          <button type="button" id="fetus3dToggleBtn" class="btn btn-ghost btn-sm" data-action="toggle-fetus-3d">
            ${S.fetus3dOpen ? (isHi ? "🖼️ चित्र पर लौटें" : "🖼️ Back to Image") : (isHi ? "🧬 3D में देखें" : "🧬 View in 3D")}
          </button>
          ${S.fetus3dOpen ? `
            <button type="button" id="fetusInfoToggleBtn" class="btn btn-ok btn-sm" data-action="toggle-fetus-info">
              ℹ️ ${isHi ? "इस माह की जानकारी" : "This Month's Info"}
            </button>
          ` : ""}
        </div>

        <div id="fetus3dInfoCard" class="ok-card mt" ${S.fetus3dOpen && S.fetusInfoOpen ? "" : "hidden"}>
          ${buildFetusInfoInner(m)}
        </div>

        <div class="fetus-stepper">
          <button type="button" class="stepper-btn" data-action="fetus-prev" aria-label="${isHi ? "पिछला माह" : "Previous Month"}" ${m <= 1 ? "disabled" : ""}>−</button>
          <div class="stepper-label">${isHi ? `माह ${m} / 9` : `Month ${m} / 9`}</div>
          <button type="button" class="stepper-btn" data-action="fetus-next" aria-label="${isHi ? "अगला माह" : "Next Month"}" ${m >= 9 ? "disabled" : ""}>+</button>
        </div>

        <div class="glass card mt">
          <h3 id="fetusSamhitaTitle">📜 ${isHi ? `संहिता-वर्णन (माह ${m})` : `Samhita Description (Month ${m})`}</h3>
          <div id="fetusSamhitaBody">${renderVerifiedBlock("fetus", m)}</div>
        </div>

        ${fmText ? `
          <div class="modern-box" id="fetusModernBox">
            <h4 id="fetusModernTitle" class="mb0">🔬 ${isHi ? `आधुनिक दृष्टि (माह ${m}${fm.weeks ? ` · सप्ताह ${fm.weeks}` : ""})` : `Modern Perspective (Month ${m}${fm.weeks ? ` · Weeks ${fm.weeks}` : ""})`}</h4>
            <p class="mt mb0">${E(fmText)}</p>
            ${fmSrc ? `<p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(fmSrc)}</p>` : ""}
            <p class="small muted mt mb0" style="border-top:1px dashed var(--line);padding-top:6px;">
              ${isHi ? "आधुनिक सप्ताह अंतिम मासिक धर्म से गिने जाते हैं; आयुर्वेदिक माह गर्भाधान से। दोनों में थोड़ा अंतर होना स्वाभाविक है।" : "Modern weeks are counted from the last menstrual period; Ayurvedic months from conception. A slight difference between the two is natural."}
            </p>
          </div>
        ` : ""}
      </div>
      `}
    </div>`;
  }

  function highlightUsgHtml(raw) {
    const safe = E(raw || "");
    return safe.replace(
      /(\d+[–-]\d+\s*(?:सप्ताह|weeks)|NT-NB|TIFFA|Level-2 Anomaly Scan|Growth Scan|Dating\/Viability|Doppler)/gi,
      '<span class="usg-week-chip">$1</span>'
    );
  }

  function secInvestImmun() {
    const isHi = S.lang === "hi";
    const data = DB.getInvestImmun ? DB.getInvestImmun() : null;
    if (!data) {
      return `<div class="section-page">${sectionHeader("invest_immun")}<div class="glass card"><p class="muted mb0">${isHi ? "डेटा लोड हो रहा है…" : "Loading data…"}</p></div></div>`;
    }
    const anc = data.anc_models || {};
    return `
    <div class="section-page">
      ${sectionHeader("invest_immun")}
      <div class="glass card">
        <h3 class="mb0">🗓️ ${E(isHi ? anc.title_hi : anc.title_en)}</h3>
        <div class="compare-grid">
          <div class="ok-card mb0">
            <b>${E(isHi ? anc.who_line_hi : anc.who_line_en)}</b>
          </div>
          <div class="ok-card mb0">
            <b>${E(isHi ? anc.mohfw_line_hi : anc.mohfw_line_en)}</b>
          </div>
        </div>
        <p class="small mt mb0">${E(isHi ? anc.intervals_hi : anc.intervals_en)}</p>
        ${sanitizeSourceText(anc.source) ? `<p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(sanitizeSourceText(anc.source))}</p>` : ""}
      </div>

      <div class="glass card mt">
        <h3 class="mb0">🧪 ${isHi ? "अवधि-अनुसार जाँचें एवं सोनोग्राफी" : "Trimester-wise Investigations & Ultrasound"}</h3>
        ${(data.general_note_hi || data.general_note_en) ? `
          <div class="ok-card mt mb0" style="padding:10px 14px;">
            <b>⚕️ ${E(isHi ? data.general_note_hi : data.general_note_en)}</b>
          </div>
        ` : ""}
        ${(data.investigations || []).map((inv, idx) => {
          const invSrc = sanitizeSourceText(inv.source);
          const extraLine = isHi ? inv.extra_hi : inv.extra_en;
          const noteLine = isHi ? inv.note_hi : inv.note_en;
          const tri = idx <= 1 ? 1 : (idx <= 3 ? 2 : 3);
          const triIcon = tri === 1 ? "🌱" : (tri === 2 ? "🌻" : "🪷");
          return `
          <div class="glass card mt inv-card-tri-${tri}" style="background:var(--glass2);">
            <div class="row between">
              <span class="inv-period-pill inv-period-pill-${tri}">${triIcon} ${E(isHi ? inv.period_hi : inv.period_en)}</span>
              ${invSrc ? `<span class="chip small">${E(invSrc)}</span>` : ""}
            </div>
            <p class="small mt mb0"><b>${isHi ? "नियमित जाँचें:" : "Routine Tests:"}</b> ${E(isHi ? inv.routine_hi : inv.routine_en)}</p>
            <p class="small mt mb0"><span class="usg-badge">🖥️ ${isHi ? "सोनोग्राफी (USG)" : "Ultrasound (USG)"}</span> ${highlightUsgHtml(isHi ? inv.usg_hi : inv.usg_en)}</p>
            ${extraLine ? `<p class="small mt mb0">${highlightUsgHtml(extraLine)}</p>` : ""}
            ${noteLine ? `<p class="small muted mt mb0">⚕️ ${E(noteLine)}</p>` : ""}
          </div>`;
        }).join("")}
      </div>

      <div class="glass card mt">
        <h3 class="mb0">💉 ${isHi ? "टीकाकरण एवं पूरक पोषण" : "Immunisation & Antenatal Supplementation"}</h3>
        <div class="grid g2 mt">
          ${(data.immunization || []).map((im) => {
            const imSrc = sanitizeSourceText(im.source);
            return `
            <div class="ok-card mb0">
              <h4 class="mb0">${E(isHi ? im.name_hi : im.name_en)}</h4>
              <p class="small mt mb0">${E(isHi ? im.timing_hi : im.timing_en)}</p>
              ${imSrc ? `<p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(imSrc)}</p>` : ""}
            </div>`;
          }).join("")}
          ${(data.supplements || []).map((sp) => {
            const spSrc = sanitizeSourceText(sp.source);
            return `
            <div class="ok-card mb0">
              <h4 class="mb0">${E(isHi ? sp.name_hi : sp.name_en)}</h4>
              <p class="small mt mb0">${E(isHi ? sp.timing_hi : sp.timing_en)}</p>
              ${spSrc ? `<p class="small muted mt mb0">${isHi ? "स्रोत:" : "Source:"} ${E(spSrc)}</p>` : ""}
            </div>`;
          }).join("")}
        </div>
      </div>
    </div>`;
  }

  function secFaq() {
    const isHi = S.lang === "hi";
    const allFaqs = DB.getFaq ? DB.getFaq() : [];
    const selMonth = S.faqMonth || "all";
    const q = (S.faqQuery || "").trim().toLowerCase();

    let filtered = allFaqs;
    if (selMonth === "delivery") {
      filtered = filtered.filter((f) => String(f.stage || "").toLowerCase().includes("delivery") || String(f.stage || "").includes("प्रसव") || f.month == null);
    } else if (selMonth !== "all") {
      filtered = filtered.filter((f) => Number(f.month) === Number(selMonth));
    }

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      filtered = filtered
        .map((f) => {
          const hay = `${f.q_hi || ""} ${f.q_en || ""} ${f.a_hi || ""} ${f.a_en || ""} ${f.ayur_ref || ""} ${f.modern_ref || ""}`.toLowerCase();
          const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
          return { f, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.f);
    }

    const shown = filtered.slice(0, 40);
    return `
    <div class="section-page">
      ${sectionHeader("faq")}
      <div class="glass card">
        <div class="row between">
          <h3 class="mb0">❓ ${isHi ? "गर्भावस्था से जुड़े अक्सर पूछे जाने वाले प्रश्न" : "Pregnancy Frequently Asked Questions"}</h3>
          <span class="chip chip-ok">${E(isHi ? `${filtered.length} प्रश्न` : `${filtered.length} FAQs`)}</span>
        </div>

        <div class="faq-search-bar">
          <input id="faqSearchInput" type="search" value="${E(S.faqQuery || "")}" placeholder="${isHi ? "प्रश्न या विषय खोजें (जैसे: हलचल, दूध, सोनोग्राफी)..." : "Search FAQs (e.g. movement, milk, scan)..."}" />
        </div>

        <div class="pillbar mt">
          <button type="button" class="pill ${selMonth === "all" ? "active" : ""}" data-action="faq-month" data-v="all">${isHi ? "सभी" : "All"}</button>
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => `
            <button type="button" class="pill ${String(selMonth) === String(m) ? "active" : ""}" data-action="faq-month" data-v="${m}">${isHi ? `माह ${m}` : `M${m}`}</button>
          `).join("")}
          <button type="button" class="pill ${selMonth === "delivery" ? "active" : ""}" data-action="faq-month" data-v="delivery">${isHi ? "प्रसव की तैयारी" : "Labour Prep"}</button>
        </div>

        <div id="faqList">
          ${shown.length ? shown.map((f) => {
            const mainQ = isHi ? f.q_hi : (f.q_en || f.q_hi);
            const mainA = isHi ? f.a_hi : (f.a_en || f.a_hi);
            const commA = isHi ? (f.a_en || "") : (f.a_hi || "");
            const recIds = Array.isArray(f.record_ids) ? f.record_ids : [];
            const linkedRecs = recIds
              .map((id) => (DB.getRecordById ? DB.getRecordById(id) : null))
              .filter((r) => r && r.tier === "A" && r.ui_blocked !== true);
            const verifiedRecs = linkedRecs
              .filter((r) => r.text_verified === true && r.display_mode !== "summary_only" && r.sanskrit);
            const faqSafety = linkedRecs.map((r) => (isHi ? r.safety_note_hi : (r.safety_note_en || r.safety_note_hi))).filter(Boolean);
            const faqConflict = linkedRecs.map((r) => (isHi ? r.conflict_note_hi : (r.conflict_note_en || r.conflict_note_hi))).filter(Boolean);
            const faqSummaryOnlyLabels = linkedRecs.filter((r) => r.display_mode === "summary_only").map((r) => (isHi ? r.reference_label_hi : (r.reference_label_en || r.reference_label_hi))).filter(Boolean);
            const hasAyur = Boolean(f.ayur_ref);
            return `
            <div class="faq-card">
              <div class="row between">
                <span class="chip small">${E(f.ref || `Q-${f.n}`)}</span>
                ${!hasAyur ? `<span class="chip small chip-warn">${isHi ? "केवल आधुनिक संदर्भ" : "Modern Reference Only"}</span>` : ""}
              </div>
              <h4 class="mt mb0">${E(mainQ)}</h4>
              <p class="mt mb0">${E(mainA)}</p>
              ${faqSafety.map((sn) => `<div class="app-advice-box">🚨 ${E(sn)}</div>`).join("")}
              ${faqConflict.map((cn) => `<div class="warn-card mt mb0" style="padding:8px 12px;"><p class="small mb0">⚠️ ${E(cn)} <b>${isHi ? "चिकित्सक से परामर्श लें।" : "Consult your physician."}</b></p></div>`).join("")}
              <div class="row mt" style="gap:8px;">
                ${commA ? `<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-faq-en">${isHi ? "💬 English commentary" : "💬 View Hindi commentary"}</button>` : ""}
                ${verifiedRecs.length ? `<button type="button" class="btn btn-ghost btn-sm" data-action="toggle-faq-shloka">📜 ${isHi ? "श्लोक देखें" : "View Shloka"}</button>` : ""}
              </div>
              ${commA ? `<div class="faq-comm-body mt small muted" hidden style="padding:8px 10px;background:var(--glass);border-radius:8px;border:1px solid var(--line);">${E(commA)}</div>` : ""}
              ${verifiedRecs.length ? `
                <div class="faq-shloka-body shloka-body mt" aria-hidden="true">
                  ${verifiedRecs.map((r) => {
                    const vRef = `${formatSamhita(r.samhita)} · ${formatSthana(r.sthana)} ${r.adhyaya || ""}/${r.shloka_no_niimh || r.verse || ""}`;
                    return `<div class="sa" style="margin-bottom:6px;">${E(r.sanskrit)}</div><div class="small muted">${E(vRef)}</div>`;
                  }).join("")}
                </div>
              ` : ""}
              ${faqSummaryOnlyLabels.length ? `<p class="small muted mt mb0">📜 ${E(faqSummaryOnlyLabels.join("; "))}</p>` : ""}
              ${hasAyur ? `<p class="small muted mt mb0">📜 <b>${isHi ? "आयुर्वेद संदर्भ:" : "Ayurveda Ref:"}</b> ${E(isHi ? f.ayur_ref : formatAyurRefEn(f.ayur_ref))}</p>` : ""}
              ${sanitizeSourceText(f.modern_ref) ? `<p class="small muted mt mb0">🩺 <b>${isHi ? "आधुनिक संदर्भ:" : "Modern Ref:"}</b> ${E(sanitizeSourceText(f.modern_ref))}</p>` : ""}
            </div>`;
          }).join("") : `<p class="muted mt">${isHi ? "कोई प्रश्न नहीं मिला।" : "No FAQs matched your search."}</p>`}
          ${filtered.length > 40 ? `<p class="small muted mt">${isHi ? `शीर्ष 40 प्रश्न दिखाए जा रहे हैं (कुल ${filtered.length}) — सटीक परिणाम के लिए माह चुनें या खोजें।` : `Showing top 40 of ${filtered.length} — select a month or search to narrow down.`}</p>` : ""}
        </div>
      </div>
    </div>`;
  }

  function evaluateWeightNotices(entries, ctx = {}) {
    const m = ctx.month != null && !isNaN(Number(ctx.month)) ? Number(ctx.month) : null;
    const weeks = ctx.weeks != null && !isNaN(Number(ctx.weeks)) ? Number(ctx.weeks) : null;
    if (m == null || m < 4 || !Array.isArray(entries) || entries.length < 2) return [];
    const sorted = entries.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    const latest = sorted[sorted.length - 1];
    const latestDate = parseDate(latest.date);
    if (!latestDate) return [];

    let prev = null;
    for (let i = sorted.length - 2; i >= 0; i--) {
      const d = parseDate(sorted[i].date);
      if (!d) continue;
      const days = Math.round((latestDate - d) / 86400000);
      if (days >= 7) {
        prev = { entry: sorted[i], days };
        break;
      }
    }
    if (!prev) return [];

    const diff = Number(latest.kg) - Number(prev.entry.kg);
    const ratePerWeek = diff / (prev.days / 7);
    const notices = [];

    if (m >= 7 && ratePerWeek > 0.5) {
      notices.push({
        type: "rapid_gain",
        tone: "amber",
        hi: "इस बार वज़न तेज़ी से बढ़ा दिखता है। अगली विज़िट पर यह तालिका डॉक्टर को दिखाइए। साथ में पैरों या चेहरे में सूजन, तेज़ सिरदर्द या धुँधला दिखे तो उसी दिन चिकित्सक से संपर्क करें।",
        en: "Your weight appears to have risen quickly this time. Please show this table to your doctor at the next visit. If you also have swelling of the feet or face, a severe headache or blurred vision, contact your physician the same day."
      });
    }

    const allowDropCheck = weeks != null ? weeks < 38 : m < 9;
    if (m >= 4 && allowDropCheck && diff < 0) {
      notices.push({
        type: "weight_drop",
        tone: "blue",
        hi: "इस बार वज़न पिछली बार से कम दिखता है। अगली विज़िट पर यह तालिका डॉक्टर को बताइए।",
        en: "Your weight appears lower than last time. Please tell your doctor about this table at the next visit."
      });
    }

    return notices;
  }

  function renderWeightChartSVG(entries, isHi) {
    if (!entries || entries.length < 2) {
      return `<p class="small muted mt mb0">${isHi ? "रेखा-ग्राफ़ देखने के लिए कम से कम 2 प्रविष्टियाँ दर्ज करें।" : "Add at least 2 entries to view the line chart."}</p>`;
    }
    const W = 320, Hh = 150, padL = 36, padR = 14, padT = 16, padB = 26;
    const plotW = W - padL - padR;
    const plotH = Hh - padT - padB;
    const weights = entries.map((e) => Number(e.kg));
    const minW = Math.floor(Math.min(...weights) - 1);
    const maxW = Math.ceil(Math.max(...weights) + 1);
    const spanW = Math.max(1, maxW - minW);
    const pts = entries.map((e, i) => {
      const x = padL + (entries.length === 1 ? plotW / 2 : (i / (entries.length - 1)) * plotW);
      const y = padT + ((maxW - Number(e.kg)) / spanW) * plotH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), kg: Number(e.kg).toFixed(1), date: e.date };
    });
    const pathD = pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x},${pt.y}`).join(" ");
    return `
    <svg class="weight-svg-chart mt" viewBox="0 0 ${W} ${Hh}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${isHi ? "माँ के वज़न का रेखा-ग्राफ़" : "Mother's weight line chart"}">
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1"/>
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#94a3b8" stroke-width="1"/>
      <text x="4" y="${padT + 8}" font-size="10" fill="#64748b">${maxW}</text>
      <text x="4" y="${padT + plotH}" font-size="10" fill="#64748b">${minW}</text>
      <path d="${pathD}" fill="none" stroke="#059669" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${pts.map((pt) => `<circle cx="${pt.x}" cy="${pt.y}" r="4" fill="#059669" stroke="#fff" stroke-width="1.5"/>`).join("")}
      <text x="${pts[0].x}" y="${Hh - 6}" font-size="9.5" fill="#64748b">${E(String(pts[0].date).slice(5))}</text>
      <text x="${pts[pts.length - 1].x - 24}" y="${Hh - 6}" font-size="9.5" fill="#64748b">${E(String(pts[pts.length - 1].date).slice(5))}</text>
    </svg>`;
  }

  function secMotherWeight() {
    const isHi = S.lang === "hi";
    const g = DB.getGrowth ? DB.getGrowth() : null;
    const mwText = g && g.maternal_weight ? (isHi ? g.maternal_weight.hi : g.maternal_weight.en) : "";
    const mwShort = mwText ? mwText.split(/[।.]/).slice(0, 2).join(isHi ? "।" : ".") + (isHi ? "।" : ".") : "";
    const log = DB.getWeightLog ? DB.getWeightLog() : { preWeight: null, entries: [] };
    const entries = log.entries || [];
    const latest = entries.length ? entries[entries.length - 1] : null;
    const baseWeight = log.preWeight != null ? log.preWeight : (entries.length ? entries[0].kg : null);
    const totalGain = latest && baseWeight != null ? (Number(latest.kg) - Number(baseWeight)) : null;
    const totalLabel = log.preWeight != null
      ? (isHi ? "गर्भ से पहले के वज़न से" : "from pre-pregnancy weight")
      : (isHi ? "पहली प्रविष्टि से" : "from first entry");
    const profM = getProfileMonthOrNull();
    const p = DB.getSelfProfile() || {};
    const profWeeks = p.weeks != null ? Number(p.weeks) : null;
    const notices = evaluateWeightNotices(entries, { month: profM, weeks: profWeeks });
    const scaleNote = isHi
      ? "अलग तराज़ू या कपड़ों से 1 kg तक का फ़र्क़ आ सकता है; एक ही तराज़ू पर, उसी समय, उतने ही कपड़ों में तौलना बेहतर है।"
      : "Different scales or clothing can vary by up to 1 kg; weighing on the same scale, at the same time of day, in similar clothing is best.";

    let nextMonthHTML = "";
    if (profM != null) {
      if (profM >= 4 && latest) {
        const a = (Number(latest.kg) + 1.5).toFixed(1);
        const b = (Number(latest.kg) + 2.0).toFixed(1);
        nextMonthHTML = `
          <div class="ok-card mt" id="weightNextMonthCard">
            <h4 class="mb0">📅 ${isHi ? "अगले माह तक आम तौर पर" : "Typically by Next Month"}</h4>
            <p class="mt mb0">${isHi
              ? `लगभग ${a} से ${b} kg के बीच (दूसरी-तीसरी तिमाही में लगभग 1.5–2 kg प्रति माह की बढ़त बताई जाती है)।`
              : `Typically around ${a} to ${b} kg (about 1.5–2 kg per month gain is commonly described in the 2nd–3rd trimester).`}</p>
          </div>`;
      } else if (profM >= 1 && profM <= 3) {
        nextMonthHTML = `
          <div class="ok-card mt" id="weightNextMonthCard">
            <h4 class="mb0">📅 ${isHi ? "पहली तिमाही की जानकारी" : "First Trimester Note"}</h4>
            <p class="mt mb0">${isHi
              ? "पहली तिमाही में आम तौर पर कुल लगभग 1 kg की बढ़त; मितली से वज़न घट भी सकता है।"
              : "In the first trimester, total gain is typically around 1 kg; weight may also decrease due to nausea."}</p>
          </div>`;
      }
    }

    return `
    <div class="section-page">
      ${sectionHeader("mother_weight")}

      ${mwText ? `
        <div class="glass card">
          <h3 class="mb0">📘 ${isHi ? "गर्भावस्था में वज़न बढ़ना" : "Weight Gain During Pregnancy"}</h3>
          <p class="mt mb0">${E(S.weightInfoExpanded ? mwText : mwShort)}</p>
          <button type="button" class="btn btn-ghost btn-sm mt" data-action="toggle-weight-info">
            ${S.weightInfoExpanded ? (isHi ? "कम दिखाएँ" : "Show less") : (isHi ? "और पढ़ें →" : "Read more →")}
          </button>
        </div>
      ` : ""}

      <div class="glass card mt">
        <h3 class="mb0">⚖️ ${isHi ? "वज़न दर्ज करें" : "Log Weight"}</h3>
        <p class="small muted mt mb0" id="weightSameScaleNote">${E(t("weightSameScaleNote"))}</p>
        <div class="grid g2 mt">
          <div class="field">
            <label for="w_kg">${isHi ? "वज़न (kg, 30–150) *" : "Weight (kg, 30–150) *"}</label>
            <input type="number" id="w_kg" step="0.1" min="30" max="150" placeholder="${isHi ? "जैसे: 56.4" : "e.g. 56.4"}" />
          </div>
          <div class="field">
            <label for="w_date">${isHi ? "तारीख़ *" : "Date *"}</label>
            <input type="date" id="w_date" max="${todayStr()}" value="${todayStr()}" />
          </div>
        </div>
        ${S.weightError ? `<p class="small mt mb0" id="weightErrorMsg" style="color:var(--crimson);">${E(S.weightError)}</p>` : ""}
        <button type="button" class="btn btn-ok mt" id="weightSaveBtn" data-action="weight-save">${isHi ? "वज़न सहेजें" : "Save Weight"}</button>

        <div class="field mt" style="border-top:1px dashed var(--line);padding-top:10px;">
          <label for="w_pre">${isHi ? "गर्भ से पहले का वज़न (याद हो तो, वैकल्पिक)" : "Pre-pregnancy weight (if known, optional)"}</label>
          <div class="row">
            <input type="number" id="w_pre" step="0.1" min="30" max="150" style="max-width:160px;" value="${log.preWeight != null ? E(log.preWeight) : ""}" placeholder="${isHi ? "जैसे: 52.0" : "e.g. 52.0"}" />
            <button type="button" class="btn btn-ghost btn-sm" data-action="weight-save-pre">${isHi ? "सहेजें" : "Save"}</button>
          </div>
        </div>
      </div>

      ${latest ? `
        <div class="glass card mt" id="weightSummaryCard">
          <div class="row between">
            <h3 class="mb0">📈 ${isHi ? "वज़न का विवरण व ग्राफ़" : "Weight Trend & Table"}</h3>
            ${totalGain != null ? `<span class="chip chip-ok" id="weightTotalGain">${isHi ? "कुल बदलाव:" : "Total change:"} ${totalGain >= 0 ? "+" : ""}${totalGain.toFixed(1)} kg (${E(totalLabel)})</span>` : ""}
          </div>
          ${renderWeightChartSVG(entries, isHi)}
          ${nextMonthHTML}
          ${notices.map((n) => `
            <div class="weight-notice-box ${n.tone === "amber" ? "amber" : ""}" role="note">
              <p class="mb0">${E(isHi ? n.hi : n.en)}</p>
              <p class="small muted mt mb0">${E(scaleNote)}</p>
            </div>
          `).join("")}
          <div class="mt" style="overflow-x:auto;">
            <table class="t">
              <thead>
                <tr>
                  <th>${isHi ? "तारीख़" : "Date"}</th>
                  <th>${isHi ? "वज़न (kg)" : "Weight (kg)"}</th>
                  <th>${isHi ? "पिछली बार से" : "Since Last"}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                ${entries.map((en, idx) => {
                  const prevKg = idx > 0 ? Number(entries[idx - 1].kg) : null;
                  const chg = prevKg != null ? (Number(en.kg) - prevKg) : null;
                  const chgTxt = chg != null ? `${chg >= 0 ? "+" : ""}${chg.toFixed(1)} kg` : "—";
                  const confirming = S.weightConfirmDeleteId === en.id;
                  return `
                  <tr>
                    <td>${E(fmtDate(en.date))}</td>
                    <td><b>${Number(en.kg).toFixed(1)}</b></td>
                    <td>${E(chgTxt)}</td>
                    <td style="text-align:right;white-space:nowrap;">
                      ${confirming ? `
                        <button type="button" class="btn btn-danger btn-xs" data-action="weight-confirm-del" data-v="${E(en.id)}">${isHi ? "पक्का हटाएँ" : "Confirm"}</button>
                        <button type="button" class="btn btn-ghost btn-xs" data-action="weight-cancel-del">${isHi ? "रद्द करें" : "Cancel"}</button>
                      ` : `
                        <button type="button" class="btn btn-ghost btn-xs" data-action="weight-ask-del" data-v="${E(en.id)}">${isHi ? "हटाएँ" : "Delete"}</button>
                      `}
                    </td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : `<div class="glass card mt"><p class="muted mb0">${isHi ? "अभी कोई वज़न प्रविष्टि नहीं है।" : "No weight entries recorded yet."}</p>${nextMonthHTML}</div>`}

      ${g && g.weight_distribution ? (() => {
        const dist = g.weight_distribution;
        return `
        <div class="glass card mt" id="weightDistCard">
          <div class="row between">
            <h3 class="mb0">📊 ${E(isHi ? dist.title_hi : dist.title_en)}</h3>
            <button type="button" class="btn btn-ghost btn-sm" data-action="toggle-growth-dist">
              ${S.growthDistOpen ? (isHi ? "बंद करें" : "Hide") : (isHi ? "खोलें →" : "Show →")}
            </button>
          </div>
          ${S.growthDistOpen ? `
            <div class="mt">
              ${(dist.items || []).map((it) => {
                const barPct = Math.min(100, Math.round((Number(it.kg) / 3.5) * 100));
                return `
                <div class="growth-dist-row">
                  <span>${E(isHi ? it.hi : it.en)}</span>
                  <div class="growth-dist-track"><div class="growth-dist-bar" style="width:${barPct}%"></div></div>
                  <span class="small muted" style="text-align:right;">${isHi ? `लगभग ${it.kg} kg` : `~${it.kg} kg`}</span>
                </div>`;
              }).join("")}
              <p class="small muted mt mb0">${E(isHi ? dist.note_hi : dist.note_en)}</p>
            </div>
          ` : ""}
        </div>`;
      })() : ""}
    </div>`;
  }

  function viewSection(secId) {
    switch (secId) {
      case "lakshana": return secLakshana();
      case "dos_donts": return secDosDonts();
      case "psychology": return secPsychology();
      case "minor": return secMinor();
      case "high_risk": return secHighRisk();
      case "fetus": return secFetus();
      case "invest_immun": return secInvestImmun();
      case "faq": return secFaq();
      case "mother_weight": return secMotherWeight();
      default: return viewHome();
    }
  }

  /* ------------------- 7. ASK FEATURE (BM25 + Extractive Fallback + Validator) ------------------- */
  function viewAsk() {
    const isHi = S.lang === "hi";
    const p = DB.getSelfProfile() || {};
    const samples = isHi
      ? [
          "5वें महीने में क्या खाना चाहिए?",
          "चौथे माह में दौहृद का क्या महत्व है?",
          "आठवें महीने में ओज क्यों अस्थिर होता है?",
          "गर्भधारण के शुरुआती लक्षण क्या हैं?"
        ]
      : [
          "What to eat in 5th month?",
          "Importance of Dauhrida in 4th month",
          "Why is Ojas labile in 8th month?",
          "Early signs of pregnancy"
        ];

    let outHTML = "";
    const res = S.askResult;
    if (S.askLoading) {
      outHTML = `
      <div class="glass card mt">
        <div class="lotus-loader-wrap">
          <svg class="lotus-loader-svg" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M30,46 C18,44 10,34 8,22 C18,24 25,32 30,46 Z" fill="#fb7185"/>
            <path d="M30,46 C42,44 50,34 52,22 C42,24 35,32 30,46 Z" fill="#fb7185"/>
            <path d="M30,46 C22,34 24,18 30,10 C36,18 38,34 30,46 Z" fill="#e11d48"/>
            <circle cx="30" cy="34" r="4" fill="#fbbf24"/>
          </svg>
          <b>${isHi ? "उत्तर बन रहा है…" : "Preparing answer…"}</b>
        </div>
      </div>`;
    } else if (res) {
      if (res.red_flag_blocked && res.red_flag_eval) {
        outHTML = res.red_flag_eval.bannerHTML(S.lang);
      } else if (res.faq_hits && res.faq_hits.length) {
        const isAiF = res.source === "ai";
        const f0 = res.faq_hits[0];
        const fq = (f) => (isHi ? f.q_hi : (f.q_en || f.q_hi));
        const fa = (f) => (isHi ? f.a_hi : (f.a_en || f.a_hi));
        const others = res.faq_hits.slice(1);
        outHTML = `
        <div class="glass answer mt">
          <div class="row between">
            <span class="chip chip-ok src-badge">${E(isAiF ? (isHi ? "AI द्वारा बना" : "AI-generated") : (isHi ? "FAQ से उत्तर" : "From FAQ"))}</span>
            <span class="chip small">${E(f0.ref || `Q-${f0.n}`)}</span>
          </div>
          <p class="mt" style="font-size:1rem;line-height:1.6;">${E(res.direct_answer)}</p>
          <p class="small muted mb0">⚕️ ${isHi ? "किसी भी औषधि या आहार परिवर्तन से पहले चिकित्सक से पूछें।" : "Consult a qualified physician before starting any remedy or dietary change."}</p>
          <h4 class="mt">${isHi ? "मिलता-जुलता FAQ" : "Matching FAQ"}</h4>
          <div class="faq-card">
            <h4 class="mb0">${E(fq(f0))}</h4>
            ${isAiF ? `<p class="mt mb0">${E(fa(f0))}</p>` : ""}
            ${f0.ayur_ref ? `<p class="small muted mt mb0">📜 <b>${isHi ? "आयुर्वेद संदर्भ:" : "Ayurveda Ref:"}</b> ${E(isHi ? f0.ayur_ref : formatAyurRefEn(f0.ayur_ref))}</p>` : ""}
          </div>
          ${others.length ? `<p class="small muted mt mb0"><b>${isHi ? "और संबंधित प्रश्न:" : "Related questions:"}</b></p><ul class="small muted mt mb0">${others.map((f) => `<li>${E(fq(f))}</li>`).join("")}</ul>` : ""}
          ${(res.records || []).length ? `<h4 class="mt">${isHi ? "सत्यापित संहिता संदर्भ" : "Verified Samhita Citations"}</h4>${renderRecordList(res.records || [])}` : ""}
        </div>`;
      } else if (res.out_of_corpus) {
        outHTML = `
        <div class="warn-card mt">
          <h3 class="mb0">📜 ${E(res.direct_answer)}</h3>
          <p class="small muted mt mb0">${isHi ? "केवल सत्यापित आयुर्वेद (चरक व सुश्रुत संहिता, Tier A) पाठ से उत्तर दिया जाता है।" : "Answers are grounded strictly in verified Ayurveda (Charaka & Sushruta, Tier A) texts."}</p>
        </div>`;
      } else if (res.low_relevance_fallback) {
        outHTML = `
        <div class="glass answer mt">
          <h3 class="mb0">📜 ${E(res.direct_answer)}</h3>
          ${renderRecordList(res.records || [])}
        </div>`;
      } else {
        const isAi = res.source === "ai";
        const srcLabel =
          isAi
            ? (isHi ? "AI द्वारा बना" : "AI-generated")
            : res.source === "ayurparam"
              ? (isHi ? "AyurParam द्वारा सरलीकृत" : "Simplified by AyurParam")
              : (isHi ? "सीधे संहिता-अंश से" : "Directly from Samhita excerpt");
        outHTML = `
        <div class="glass answer mt">
          <div class="row between">
            <span class="chip chip-ok src-badge">${E(srcLabel)}</span>
            ${res.filters && res.filters.month ? `<span class="chip small">${isHi ? `माह ${res.filters.month}` : `Month ${res.filters.month}`}</span>` : ""}
          </div>
          <p class="mt" style="font-size:1rem;line-height:1.6;">${E(res.direct_answer)}</p>
          <p class="small muted mb0">${isAi ? "" : `${E(srcLabel)} · `}⚕️ ${isHi ? "किसी भी औषधि या आहार परिवर्तन से पहले चिकित्सक से पूछें।" : "Consult a qualified physician before starting any remedy or dietary change."}</p>
          <h4 class="mt">${isHi ? "सत्यापित संहिता संदर्भ (DB से ID द्वारा)" : "Verified Samhita Citations (from DB by ID)"}</h4>
          ${renderRecordList(res.records || [])}
        </div>`;
      }
    }

    return `
    <div class="section-page">
      <div class="glass card">
        <div class="row between">
          <button type="button" class="btn btn-ghost btn-sm" data-action="go-home">${E(t("backHome"))}</button>
        </div>
        <h2 class="mt mb0">🔎 ${E(t("askTitle"))}</h2>
        <p class="small muted">${E(t("askDesc"))}${p.month ? ` (${isHi ? `आपका माह: ${p.month}` : `Your Month: ${p.month}`})` : ""}</p>

        <div class="row mt ask-input-row">
          <div class="ask-input-wrap">
            <input id="askQ" maxlength="500" value="${E(S.askQuery)}" placeholder="${isHi ? "अपना प्रश्न यहाँ लिखें…" : "Type your question here…"}" />
            <button type="button" id="askClearBtn" class="ask-clear-btn" data-action="ask-clear" aria-label="${isHi ? "प्रश्न हटाएँ" : "Clear question"}" ${S.askQuery ? "" : "hidden"}>×</button>
          </div>
          <button type="button" class="btn btn-ok" data-action="ask-submit">${isHi ? "पूछें →" : "Ask →"}</button>
        </div>
        ${res && res.language_hint ? `<p class="small muted mt mb0" id="askLangHint">${isHi ? "कृपया हिंदी (देवनागरी) या English में पूछें।" : "Please ask in Hindi (Devanagari) or English."}</p>` : ""}

        <div class="ayurparam-curated mt">
          ${samples.map((s) => `<button type="button" class="curated-chip" data-action="ask-chip" data-q="${E(s)}">${E(s)}</button>`).join("")}
        </div>
      </div>

      <div id="askOut">${outHTML}</div>
    </div>`;
  }

  /* ------------------------------ RENDER ------------------------------ */
  function render() {
    const app = $("#app");
    if (!app) return;
    const langBtn = $("#langBtn");
    if (langBtn) langBtn.textContent = t("langBtn");
    const brandSub = $("#brandSubtitle");
    if (brandSub) brandSub.textContent = t("brandSub");
    const apiChipMain = $("#apiChipMain");
    if (apiChipMain) apiChipMain.textContent = S.lang === "hi" ? "आयुर्वेद" : "Ayurveda";

    const adv = $("#advisoryStrip");
    if (adv) adv.hidden = S.screen !== "consent";

    if (S.screen === "splash") {
      app.innerHTML = viewSplash();
      clearSplashTimer();
      S.splashTimer = setTimeout(() => {
        if (S.screen === "splash") nextAfterSplash();
      }, 3500);
    } else if (S.screen === "consent") {
      app.innerHTML = viewConsent();
    } else if (S.screen === "acts") {
      S.screen = DB.getSelfProfile() ? "home" : "form";
      app.innerHTML = S.screen === "home" ? viewHome() : viewForm();
    } else if (S.screen === "form") {
      app.innerHTML = viewForm();
    } else if (S.screen === "section") {
      app.innerHTML = viewSection(S.activeSection);
    } else if (S.screen === "help") {
      app.innerHTML = viewHelpPage();
    } else if (S.screen === "ask") {
      app.innerHTML = viewAsk();
    } else {
      app.innerHTML = viewHome();
    }

    if (S.screen !== "splash" && !(S.screen === "section" && S.activeSection === "high_risk")) {
      const first = app.firstElementChild;
      if (first) first.classList.add("page-enter");
    }

    if (S.screen === "section" && S.activeSection === "psychology") {
      mountLotusBreathing();
      if (S.scrollToBreathing) {
        S.scrollToBreathing = false;
        const bc = $("#breathingCard");
        if (bc) setTimeout(() => bc.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
      }
    } else {
      disposeLotusBreathing();
    }

    if (S.screen === "section" && S.activeSection === "fetus" && S.fetusTab !== "growth" && S.fetus3dOpen) {
      mountFetus3D();
    } else {
      disposeFetus3D();
    }

    const isHomeScreen = S.screen === "home" || !["splash", "consent", "acts", "form", "section", "help", "ask"].includes(S.screen);
    if (isHomeScreen) {
      const p = DB.getSelfProfile() || {};
      const profileM = Math.max(1, Math.min(9, Number(p.month) || 1));
      ensureMonthPreload(profileM);
      prefetchAllFetusMonths(profileM);
      if (S.motherMode !== "2d") {
        scheduleMother3DMount(Math.max(1, Math.min(9, Number(S.motherViewMonth || profileM))));
      } else {
        disposeMother3D();
      }
    } else {
      disposeMother3D();
    }

    observeShlokaReveals();
  }

  function observeShlokaReveals() {
    if (S.shlokaObserver) {
      try { S.shlokaObserver.disconnect(); } catch (e) {}
      S.shlokaObserver = null;
    }
    const els = $$(".shloka-reveal");
    if (!els.length) return;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("is-in"));
      return;
    }
    S.shlokaObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -12px 0px" });
    els.forEach((el) => S.shlokaObserver.observe(el));
  }

  function disposeMother3D() {
    if (S.mother3dViewer && typeof S.mother3dViewer.dispose === "function") {
      try { S.mother3dViewer.dispose(); } catch (e) {}
    }
    S.mother3dViewer = null;
    if (S.motherExpandViewer && typeof S.motherExpandViewer.dispose === "function") {
      try { S.motherExpandViewer.dispose(); } catch (e) {}
    }
    S.motherExpandViewer = null;
  }

  function updateMotherStepperUI(m) {
    const isHi = S.lang === "hi";
    const lbl = $("#mother3dMonthLbl");
    if (lbl) lbl.textContent = isHi ? `माह ${m}` : `Month ${m}`;
    const prevBtn = $("#motherPrevBtn");
    const nextBtn = $("#motherNextBtn");
    if (prevBtn) prevBtn.disabled = m <= 1;
    if (nextBtn) nextBtn.disabled = m >= 9;
    const box = $("#motherStageBox");
    if (box) box.dataset.month = String(m);
    const noteEl = $("#motherMovementNote");
    if (noteEl) noteEl.textContent = motherMovementNoteText(m);
    const kickMsg = $("#kickMsg");
    if (kickMsg) {
      kickMsg.hidden = m < 4;
      if (m >= 4) kickMsg.textContent = isHi ? "👆 गर्भ पर स्पर्श करें" : "👆 Touch gently";
    }
    const wrap2d = $("#mother2dWrap");
    if (wrap2d) {
      if (m >= 4) {
        wrap2d.setAttribute("data-action", "baby-kick");
        wrap2d.setAttribute("role", "button");
        wrap2d.setAttribute("tabindex", "0");
      } else {
        wrap2d.removeAttribute("data-action");
        wrap2d.removeAttribute("role");
        wrap2d.removeAttribute("tabindex");
      }
    }
  }

  function scheduleMother3DMount(month) {
    disposeMother3D();
    if (S.motherMode === "2d") return;
    const run = async () => {
      const layer = $("#mother3dLayer");
      if (!layer || S.motherMode === "2d") return;
      const cores = navigator.hardwareConcurrency || 4;
      const saveData = Boolean(navigator.connection && navigator.connection.saveData);
      if (cores < 4 || saveData) {
        S.mother3dFallback = true;
        const btn3d = $("#motherMode3dBtn");
        if (btn3d) { btn3d.disabled = true; btn3d.hidden = true; }
        const stp = $("#mother3dStepper");
        if (stp) stp.hidden = true;
        return;
      }
      const t0 = performance.now();
      try {
        if (!hasWebGLSupport()) throw new Error("WebGL unavailable");
        const mod = await import(`./mother-3d-viewer.js?v=${ASSET_VER}`);
        const initFn = mod.initMother3D || mod.default;
        if (typeof initFn !== "function") throw new Error("initMother3D missing");
        const curLayer = $("#mother3dLayer");
        if (!curLayer || S.motherMode === "2d") return;
        curLayer.hidden = false;
        S.mother3dViewer = initFn(curLayer, month);
        S.mother3dLoadMs = Math.round(performance.now() - t0);
        S.mother3dFallback = false;
        const stp = $("#mother3dStepper");
        if (stp) stp.hidden = false;
        requestAnimationFrame(() => {
          curLayer.classList.add("ready");
          const box = $("#motherStageBox");
          if (box) box.classList.add("is-3d-ready");
        });
      } catch (e) {
        console.error("[AyurGarbha mother-3d] load failed:", e);
        S.mother3dFallback = true;
        const curLayer = $("#mother3dLayer");
        if (curLayer) {
          curLayer.classList.remove("ready");
          curLayer.hidden = true;
        }
        const btn3d = $("#motherMode3dBtn");
        if (btn3d) { btn3d.disabled = true; btn3d.hidden = true; }
        const stp = $("#mother3dStepper");
        if (stp) stp.hidden = true;
      }
    };
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => { run(); }, { timeout: 1200 });
    } else {
      setTimeout(run, 350);
    }
  }

  function toggleFetusInfoCard(forceOpen, shouldScroll) {
    const card = $("#fetus3dInfoCard");
    if (!card) return;
    S.fetusInfoOpen = typeof forceOpen === "boolean" ? forceOpen : !S.fetusInfoOpen;
    if (S.fetusInfoOpen) {
      const p = DB.getSelfProfile() || {};
      const m = Math.max(1, Math.min(9, Number(S.fetusMonth || p.month || 1)));
      card.innerHTML = buildFetusInfoInner(m);
      card.hidden = false;
      if (shouldScroll) {
        setTimeout(() => card.scrollIntoView({ behavior: "smooth", block: "nearest" }), 40);
      }
    } else {
      card.hidden = true;
    }
  }

  function disposeFetus3D() {
    if (S.fetus3dViewer && typeof S.fetus3dViewer.dispose === "function") {
      try { S.fetus3dViewer.dispose(); } catch (e) {}
    }
    S.fetus3dViewer = null;
  }

  async function mountFetus3D() {
    const container = $("#fetus3dContainer");
    const mountEl = $("#fetus3dMount") || container;
    if (!container || !mountEl) return;
    disposeMother3D();
    disposeFetus3D();
    const p = DB.getSelfProfile() || {};
    const m = Math.max(1, Math.min(9, Number(S.fetusMonth || p.month || 1)));
    const t0 = performance.now();
    const markReady = () => {
      const loader = $("#fetus3dLoader");
      const mEl = $("#fetus3dMount");
      if (mEl) mEl.classList.add("ready");
      if (loader) loader.classList.add("hidden-loader");
    };
    mountEl.addEventListener("f3d-ready", markReady, { once: true });
    try {
      if (!hasWebGLSupport()) throw new Error("WebGL unavailable");
      const mod = await import(`./fetus-3d-viewer.js?v=${ASSET_VER}`);
      const initFn = mod.initFetus3D || mod.default;
      if (typeof initFn !== "function") throw new Error("initFetus3D missing");
      if (!$("#fetus3dContainer") || !S.fetus3dOpen) return;
      S.fetus3dViewer = initFn(mountEl, m, S.lang, (info) => {
        if (info && info.type === "fetus-tap") {
          toggleFetusInfoCard(undefined, true);
        }
      });
      S.fetus3dLoadMs = Math.round(performance.now() - t0);
      S.fetus3dError = false;
      setTimeout(markReady, 400);
    } catch (e) {
      console.error("[AyurGarbha fetus-3d] load failed:", e);
      S.fetus3dError = true;
      S.fetus3dOpen = false;
      render();
    }
  }

  function disposeLotusBreathing() {
    if (S.breathPreTimer) { clearInterval(S.breathPreTimer); S.breathPreTimer = null; }
    if (S.breathTickTimer) { clearInterval(S.breathTickTimer); S.breathTickTimer = null; }
    if (S.breathingTimer) { clearTimeout(S.breathingTimer); S.breathingTimer = null; }
    S.breathingActive = false;
    if (S.lotusInstance && typeof S.lotusInstance.dispose === "function") {
      try { S.lotusInstance.dispose(); } catch (e) {}
    }
    S.lotusInstance = null;
  }

  function mountLotusBreathing() {
    const host = $("#lotusBreathHost");
    if (!host || typeof window.initLotusOmBreathing !== "function") return;
    if (S.lotusInstance && typeof S.lotusInstance.dispose === "function") {
      try { S.lotusInstance.dispose(); } catch (e) {}
      S.lotusInstance = null;
    }
    const paceMap = { slow: [5, 7], medium: [4, 6], fast: [3, 4] };
    const [inS, outS] = paceMap[S.breathPace || "medium"] || [4, 6];
    const isHi = S.lang === "hi";
    S.lotusInstance = window.initLotusOmBreathing(host, {
      inhaleSec: inS,
      exhaleSec: outS,
      omEnabled: Boolean(S.breathOm),
      audioPath: "assets/audio/om-chant.mp3",
      loadFonts: false,
      maxSize: 250,
      labels: {
        inhale: isHi ? "अब सांस लें" : "Inhale now",
        exhale: isHi ? "अब सांस छोड़ें" : "Exhale now",
        idle: isHi ? "तैयार हो जाएँ" : "Get ready"
      },
      onPhaseChange(ph) {
        const lbl = $("#breathLabel");
        if (lbl && S.breathingActive) {
          lbl.textContent = ph === "inhale"
            ? (isHi ? `अब सांस लें (${inS}s)` : `Inhale now (${inS}s)`)
            : (isHi ? `अब सांस छोड़ें (${outS}s)` : `Exhale now (${outS}s)`);
        }
      }
    });
  }

  /* ------------------------------ ACTIONS ------------------------------ */
  const val = (id) => {
    const e = $("#" + id);
    return e ? e.value.trim() : "";
  };

  function updateCalcPreview() {
    const lmpVal = val("f_lmp");
    const monthVal = val("f_month");
    const calc = computeMetrics(S.formInputMode, lmpVal, monthVal);
    const box = $("#calcPreview");
    if (!box) return;
    if (!calc) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const w = $("#cp_weeks"), m = $("#cp_month"), e = $("#cp_edd");
    if (w) w.textContent = `${calc.weeks}w ${calc.days}d`;
    if (m) m.textContent = String(calc.month);
    if (e) e.textContent = fmtDate(calc.edd);
  }

  const H = {
    "toggle-lang"() {
      S.lang = S.lang === "hi" ? "en" : "hi";
      localStorage.setItem("ayur_lang", S.lang);
      if (S.screen === "ask" && S.askResult && S.askQuery) {
        runAsk(S.askQuery);
      } else {
        render();
      }
      toast(S.lang === "hi" ? "भाषा बदलकर हिन्दी की गई" : "Language switched to English");
    },
    home() {
      if (DB.hasConsent() && DB.getSelfProfile()) {
        S.screen = "home";
        render();
        window.scrollTo(0, 0);
      }
    },
    "skip-splash"() {
      nextAfterSplash();
    },
    "toggle-consent"(el) {
      S.consentChecked = Boolean(el.checked);
      const btn = $("[data-action='accept-consent']");
      if (btn) btn.disabled = !S.consentChecked;
    },
    "accept-consent"() {
      const cb = $("#consentCheck");
      if (!cb || !cb.checked) return toast(t("consentNeedCheck"), true);
      DB.setConsent(true);
      DB.setActsAck(true);
      S.screen = DB.getSelfProfile() ? "home" : "form";
      render();
      window.scrollTo(0, 0);
    },
    "form-mode"(el) {
      S.formInputMode = el.dataset.v === "month" ? "month" : "lmp";
      render();
    },
    "save-form"() {
      const name = val("f_name");
      const ageRaw = val("f_age");
      const age = ageRaw ? parseInt(ageRaw, 10) : null;
      if (!age || age < 15 || age > 55) {
        return toast(S.lang === "hi" ? "कृपया सही आयु (15–55 वर्ष) दर्ज करें" : "Please enter valid age (15–55 years)", true);
      }
      const mode = S.formInputMode;
      const lmp = val("f_lmp");
      const monthSel = val("f_month");
      if (mode === "lmp") {
        if (!lmp) return toast(S.lang === "hi" ? "कृपया LMP तिथि दर्ज करें" : "Please enter LMP date", true);
        const g = gestationalWeeks(lmp);
        if (!g || g.days < 0 || g.days > 300) {
          return toast(S.lang === "hi" ? "कृपया सही LMP तिथि जाँचें" : "Please check the LMP date", true);
        }
      }
      const calc = computeMetrics(mode, lmp, monthSel);
      if (!calc) return toast(S.lang === "hi" ? "गणना में त्रुटि, कृपया विवरण जाँचें" : "Please check your inputs", true);

      const langSel = val("f_lang") || S.lang;
      S.lang = langSel;
      localStorage.setItem("ayur_lang", S.lang);

      DB.setSelfProfile({
        name,
        age,
        inputMode: mode,
        lmp: mode === "lmp" ? lmp : calc.approxLmp,
        month: calc.month,
        weeks: calc.weeks,
        days: calc.days,
        edd: calc.edd,
        language: langSel,
        firstPregnancy: val("f_first") !== "no",
        pregnancyTest: val("f_preg_test") === "yes" ? "yes" : "no",
        updatedAt: Date.now()
      });

      S.screen = "home";
      render();
      window.scrollTo(0, 0);
      toast(S.lang === "hi" ? "विवरण सहेजा गया" : "Details saved locally");
    },
    "edit-form"() {
      const saved = DB.getSelfProfile();
      if (saved && saved.inputMode) S.formInputMode = saved.inputMode;
      S.screen = "form";
      render();
      window.scrollTo(0, 0);
    },
    "open-section"(el) {
      S.activeSection = el.dataset.v;
      S.screen = "section";
      render();
      window.scrollTo(0, 0);
    },
    "lakshana-tab"(el) {
      S.lakshanaTab = el.dataset.v || "sadyo";
      render();
    },
    "open-month-card"(el) {
      S.dosMonth = Number(el.dataset.v) || 1;
      S.dosTab = "monthly";
      S.activeSection = "dos_donts";
      S.screen = "section";
      render();
      window.scrollTo(0, 0);
    },
    "open-fetus-month"(el) {
      S.fetusMonth = Math.max(1, Math.min(9, Number(el.dataset.v) || 1));
      S.activeSection = "fetus";
      S.screen = "section";
      S.fetusInfoOpen = false;
      render();
      window.scrollTo(0, 0);
    },
    "toggle-fetus-info"() {
      toggleFetusInfoCard(undefined, true);
    },
    "close-fetus-info"() {
      toggleFetusInfoCard(false, false);
    },
    "fetus-prev"() {
      const p = DB.getSelfProfile() || {};
      const cur = Math.max(1, Math.min(9, Number(S.fetusMonth || p.month || 1)));
      if (cur > 1) {
        S.fetusMonth = cur - 1;
        if (S.fetus3dOpen && S.fetus3dViewer && typeof S.fetus3dViewer.setMonth === "function") {
          S.fetus3dViewer.setMonth(S.fetusMonth);
          const isHi = S.lang === "hi";
          const lbl = $(".stepper-label");
          if (lbl) lbl.textContent = isHi ? `माह ${S.fetusMonth} / 9` : `Month ${S.fetusMonth} / 9`;
          const prevBtn = $("[data-action='fetus-prev']");
          const nextBtn = $("[data-action='fetus-next']");
          if (prevBtn) prevBtn.disabled = S.fetusMonth <= 1;
          if (nextBtn) nextBtn.disabled = S.fetusMonth >= 9;
          const st = $("#fetusSamhitaTitle");
          const sb = $("#fetusSamhitaBody");
          if (st) st.textContent = `📜 ${isHi ? `संहिता-वर्णन (माह ${S.fetusMonth})` : `Samhita Description (Month ${S.fetusMonth})`}`;
          if (sb) { sb.innerHTML = renderVerifiedBlock("fetus", S.fetusMonth); observeShlokaReveals(); }
          if (S.fetusInfoOpen) {
            const ic = $("#fetus3dInfoCard");
            if (ic) ic.innerHTML = buildFetusInfoInner(S.fetusMonth);
          }
          const mb = $("#fetusModernBox");
          const fm = DB.getFetalModern ? DB.getFetalModern(S.fetusMonth) : null;
          if (mb && fm) {
            const mt = $("#fetusModernTitle");
            if (mt) mt.textContent = `🔬 ${isHi ? `आधुनिक दृष्टि (माह ${S.fetusMonth}${fm.weeks ? ` · सप्ताह ${fm.weeks}` : ""})` : `Modern Perspective (Month ${S.fetusMonth}${fm.weeks ? ` · Weeks ${fm.weeks}` : ""})`}`;
            const mp = mb.querySelector("p.mt");
            if (mp) mp.textContent = isHi ? fm.text_hi : (fm.text_en || fm.text_hi);
          }
        } else {
          render();
        }
      }
    },
    "fetus-next"() {
      const p = DB.getSelfProfile() || {};
      const cur = Math.max(1, Math.min(9, Number(S.fetusMonth || p.month || 1)));
      if (cur < 9) {
        S.fetusMonth = cur + 1;
        if (S.fetus3dOpen && S.fetus3dViewer && typeof S.fetus3dViewer.setMonth === "function") {
          S.fetus3dViewer.setMonth(S.fetusMonth);
          const isHi = S.lang === "hi";
          const lbl = $(".stepper-label");
          if (lbl) lbl.textContent = isHi ? `माह ${S.fetusMonth} / 9` : `Month ${S.fetusMonth} / 9`;
          const prevBtn = $("[data-action='fetus-prev']");
          const nextBtn = $("[data-action='fetus-next']");
          if (prevBtn) prevBtn.disabled = S.fetusMonth <= 1;
          if (nextBtn) nextBtn.disabled = S.fetusMonth >= 9;
          const st = $("#fetusSamhitaTitle");
          const sb = $("#fetusSamhitaBody");
          if (st) st.textContent = `📜 ${isHi ? `संहिता-वर्णन (माह ${S.fetusMonth})` : `Samhita Description (Month ${S.fetusMonth})`}`;
          if (sb) { sb.innerHTML = renderVerifiedBlock("fetus", S.fetusMonth); observeShlokaReveals(); }
          if (S.fetusInfoOpen) {
            const ic = $("#fetus3dInfoCard");
            if (ic) ic.innerHTML = buildFetusInfoInner(S.fetusMonth);
          }
          const mb = $("#fetusModernBox");
          const fm = DB.getFetalModern ? DB.getFetalModern(S.fetusMonth) : null;
          if (mb && fm) {
            const mt = $("#fetusModernTitle");
            if (mt) mt.textContent = `🔬 ${isHi ? `आधुनिक दृष्टि (माह ${S.fetusMonth}${fm.weeks ? ` · सप्ताह ${fm.weeks}` : ""})` : `Modern Perspective (Month ${S.fetusMonth}${fm.weeks ? ` · Weeks ${fm.weeks}` : ""})`}`;
            const mp = mb.querySelector("p.mt");
            if (mp) mp.textContent = isHi ? fm.text_hi : (fm.text_en || fm.text_hi);
          }
        } else {
          render();
        }
      }
    },
    "open-breathing"() {
      S.activeSection = "psychology";
      S.screen = "section";
      S.scrollToBreathing = true;
      render();
    },
    "toggle-fetus-3d"() {
      S.fetus3dError = false;
      S.fetus3dOpen = !S.fetus3dOpen;
      if (!S.fetus3dOpen) disposeFetus3D();
      render();
    },
    "fetus-tab"(el) {
      S.fetusTab = el.dataset.v === "growth" ? "growth" : "monthly";
      if (S.fetusTab === "growth") disposeFetus3D();
      render();
    },
    "fetus-growth-key"(el) {
      S.fetusGrowthKey = el.dataset.v || "1";
      render();
    },
    "toggle-growth-dist"() {
      S.growthDistOpen = !S.growthDistOpen;
      render();
    },
    "toggle-weight-info"() {
      S.weightInfoExpanded = !S.weightInfoExpanded;
      render();
    },
    "weight-save"() {
      const isHi = S.lang === "hi";
      const rawKg = val("w_kg");
      const dateStr = val("w_date") || todayStr();
      const kgNum = Number(rawKg);
      if (!rawKg || isNaN(kgNum) || kgNum < 30 || kgNum > 150) {
        S.weightError = isHi ? "कृपया 30 से 150 kg के बीच मान्य वज़न लिखें।" : "Please enter a valid weight between 30 and 150 kg.";
        render();
        return;
      }
      S.weightError = "";
      const rounded = Math.round(kgNum * 10) / 10;
      const log = DB.getWeightLog();
      const entries = (log.entries || []).slice();
      entries.push({ id: "w_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), date: dateStr, kg: rounded });
      DB.saveWeightLog({ preWeight: log.preWeight, entries });
      render();
      toast(isHi ? "वज़न सहेजा गया।" : "Weight saved.");
    },
    "weight-save-pre"() {
      const isHi = S.lang === "hi";
      const rawPre = val("w_pre");
      const log = DB.getWeightLog();
      if (!rawPre) {
        DB.saveWeightLog({ preWeight: null, entries: log.entries });
        S.weightError = "";
        render();
        return;
      }
      const preNum = Number(rawPre);
      if (isNaN(preNum) || preNum < 30 || preNum > 150) {
        S.weightError = isHi ? "कृपया गर्भ से पहले का मान्य वज़न (30–150 kg) लिखें।" : "Please enter a valid pre-pregnancy weight (30–150 kg).";
        render();
        return;
      }
      S.weightError = "";
      DB.saveWeightLog({ preWeight: Math.round(preNum * 10) / 10, entries: log.entries });
      render();
      toast(isHi ? "गर्भ से पहले का वज़न सहेजा गया।" : "Pre-pregnancy weight saved.");
    },
    "weight-ask-del"(el) {
      S.weightConfirmDeleteId = el.dataset.v || null;
      render();
    },
    "weight-confirm-del"(el) {
      const id = el.dataset.v;
      const log = DB.getWeightLog();
      const entries = (log.entries || []).filter((e) => e.id !== id);
      DB.saveWeightLog({ preWeight: log.preWeight, entries });
      S.weightConfirmDeleteId = null;
      render();
    },
    "weight-cancel-del"() {
      S.weightConfirmDeleteId = null;
      render();
    },
    "set-mother-mode"(el) {
      const mode = el.dataset.v === "2d" ? "2d" : "3d";
      if (mode === "3d" && S.mother3dFallback) return;
      S.motherMode = mode;
      const box = $("#motherStageBox");
      const layer = $("#mother3dLayer");
      const stp = $("#mother3dStepper");
      const b2 = $("#motherMode2dBtn");
      const b3 = $("#motherMode3dBtn");
      if (mode === "2d") {
        disposeMother3D();
        if (box) box.classList.remove("is-3d-ready");
        if (layer) { layer.classList.remove("ready"); layer.hidden = true; }
        if (stp) stp.hidden = true;
        if (b2) { b2.classList.add("btn-ok"); b2.classList.remove("btn-ghost"); }
        if (b3) { b3.classList.remove("btn-ok"); b3.classList.add("btn-ghost"); }
      } else {
        if (b3) { b3.classList.add("btn-ok"); b3.classList.remove("btn-ghost"); }
        if (b2) { b2.classList.remove("btn-ok"); b2.classList.add("btn-ghost"); }
        const p = DB.getSelfProfile() || {};
        const viewM = Math.max(1, Math.min(9, Number(S.motherViewMonth || p.month || 1)));
        scheduleMother3DMount(viewM);
      }
    },
    "mother-month-prev"() {
      const p = DB.getSelfProfile() || {};
      const cur = Math.max(1, Math.min(9, Number(S.motherViewMonth || p.month || 1)));
      if (cur > 1) {
        S.motherViewMonth = cur - 1;
        updateMotherStepperUI(S.motherViewMonth);
        if (S.mother3dViewer && typeof S.mother3dViewer.setMonth === "function") {
          S.mother3dViewer.setMonth(S.motherViewMonth);
        }
      }
    },
    "mother-month-next"() {
      const p = DB.getSelfProfile() || {};
      const cur = Math.max(1, Math.min(9, Number(S.motherViewMonth || p.month || 1)));
      if (cur < 9) {
        S.motherViewMonth = cur + 1;
        updateMotherStepperUI(S.motherViewMonth);
        if (S.mother3dViewer && typeof S.mother3dViewer.setMonth === "function") {
          S.mother3dViewer.setMonth(S.motherViewMonth);
        }
      }
    },
    "mother-month-today"() {
      const p = DB.getSelfProfile() || {};
      const profM = Math.max(1, Math.min(9, Number(p.month) || 1));
      S.motherViewMonth = null;
      updateMotherStepperUI(profM);
      if (S.mother3dViewer && typeof S.mother3dViewer.setMonth === "function") {
        S.mother3dViewer.setMonth(profM);
      }
    },
    async "mother-expand"() {
      const isHi = S.lang === "hi";
      const modal = $("#modal");
      const card = $("#modalCard");
      if (!modal || !card) return;
      const p = DB.getSelfProfile() || {};
      const viewM = Math.max(1, Math.min(9, Number(S.motherViewMonth || p.month || 1)));
      card.innerHTML = `
        <div class="row between mb0" style="margin-bottom:10px;">
          <h3 class="mb0">🧊 ${isHi ? `मातृ एवं गर्भ 3D दृश्य · माह ${viewM}` : `Mother & Womb 3D · Month ${viewM}`}</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-action="close-mother-expand">${isHi ? "बंद करें" : "Close"}</button>
        </div>
        <div id="motherExpandMount" class="mother-expand-mount"></div>
        <p id="motherExpandMovementNote" class="small muted mb0" style="font-size:.76rem;text-align:center;margin-top:8px;">${E(motherMovementNoteText(viewM))}</p>
        <p class="illus-caption">${isHi ? "यह समझने के लिए सरलीकृत चित्र है।" : "Simplified educational illustration."}</p>
      `;
      modal.hidden = false;
      try {
        const mod = await import(`./mother-3d-viewer.js?v=${ASSET_VER}`);
        const initFn = mod.initMother3D || mod.default;
        const mount = $("#motherExpandMount");
        if (mount && typeof initFn === "function") {
          if (S.motherExpandViewer && typeof S.motherExpandViewer.dispose === "function") {
            try { S.motherExpandViewer.dispose(); } catch (e) {}
          }
          S.motherExpandViewer = initFn(mount, viewM);
        }
      } catch (e) {}
    },
    "close-mother-expand"() {
      if (S.motherExpandViewer && typeof S.motherExpandViewer.dispose === "function") {
        try { S.motherExpandViewer.dispose(); } catch (e) {}
      }
      S.motherExpandViewer = null;
      const modal = $("#modal");
      if (modal) modal.hidden = true;
    },
    "month-svg-tap"() {
      const el = $("#monthStageImg");
      if (!el) return;
      el.classList.remove("pulsing");
      void el.getBoundingClientRect();
      el.classList.add("pulsing");
      setTimeout(() => { if (el) el.classList.remove("pulsing"); }, 1250);
    },
    "faq-month"(el) {
      S.faqMonth = el.dataset.v || "all";
      render();
    },
    "toggle-faq-en"(el) {
      const card = el.closest(".faq-card");
      const body = card && card.querySelector(".faq-comm-body");
      if (!body) return;
      const isHi = S.lang === "hi";
      body.hidden = !body.hidden;
      el.textContent = body.hidden
        ? (isHi ? "💬 English commentary" : "💬 View Hindi commentary")
        : (isHi ? "💬 Hide English commentary" : "💬 Hide Hindi commentary");
    },
    "toggle-faq-shloka"(el) {
      const card = el.closest(".faq-card");
      const body = card && card.querySelector(".faq-shloka-body");
      if (!body) return;
      const isHi = S.lang === "hi";
      const isOpen = body.classList.toggle("open");
      body.setAttribute("aria-hidden", isOpen ? "false" : "true");
      el.textContent = isOpen
        ? (isHi ? "📜 श्लोक छिपाएँ" : "📜 Hide Shloka")
        : (isHi ? "📜 श्लोक देखें" : "📜 View Shloka");
    },
    "dos-tab"(el) {
      S.dosTab = el.dataset.v || "monthly";
      render();
    },
    "dos-month"(el) {
      S.dosMonth = Number(el.dataset.v) || 1;
      render();
    },
    "minor-select"(el) {
      S.minorSym = el.dataset.v || "chhardi";
      render();
    },
    "hr-toggle"(el) {
      const id = el.dataset.v;
      if (!id) return;
      if (S.highRiskSelected.includes(id)) {
        S.highRiskSelected = S.highRiskSelected.filter((x) => x !== id);
      } else {
        S.highRiskSelected = S.highRiskSelected.concat([id]);
      }
      render();
    },
    "concern-group"(el) {
      S.concernGroup = el.dataset.v || "physical";
      const items = DB.getConcerns ? DB.getConcerns().filter((c) => c.group === S.concernGroup) : [];
      if (items.length) S.concernId = items[0].id;
      render();
    },
    "concern-select"(el) {
      S.concernId = el.dataset.v || "CON-1";
      render();
    },
    "open-concern-sources"() {
      const isHi = S.lang === "hi";
      const sources = DB.getConcernSources ? DB.getConcernSources(S.lang) : [];
      const m = $("#modal");
      const mc = $("#modalCard");
      if (!m || !mc) return;
      mc.innerHTML = `
        <div class="row between mb0">
          <h3 class="mb0">📚 ${isHi ? "स्रोत-सूची" : "Source List"}</h3>
          <button type="button" class="btn btn-ghost btn-sm" data-action="close-modal">✕</button>
        </div>
        <ol class="mt" style="padding-left:20px;line-height:1.6;">
          ${sources.map((s) => `<li style="margin:6px 0;">${E(s)}</li>`).join("")}
        </ol>
        <div class="row between mt">
          <span></span>
          <button type="button" class="btn btn-ok btn-sm" data-action="close-modal">${isHi ? "बंद करें" : "Close"}</button>
        </div>`;
      m.hidden = false;
    },
    "breath-dur"(el) {
      S.breathMins = Number(el.dataset.v) || 1;
      S.breathThankYou = false;
      disposeLotusBreathing();
      render();
    },
    "breath-pace"(el) {
      S.breathPace = el.dataset.v || "medium";
      S.breathThankYou = false;
      const paceMap = { slow: [5, 7], medium: [4, 6], fast: [3, 4] };
      const [inS, outS] = paceMap[S.breathPace] || [4, 6];
      if (S.lotusInstance && typeof S.lotusInstance.setPace === "function") {
        S.lotusInstance.setPace(inS, outS);
      }
      if (!S.breathingActive) render();
    },
    "toggle-om"(el) {
      S.breathOm = Boolean(el.checked);
      if (S.lotusInstance && typeof S.lotusInstance.setOmEnabled === "function") {
        S.lotusInstance.setOmEnabled(S.breathOm);
      }
    },
    "breath-mute"() {
      S.breathOm = false;
      const sw = $("#omSwitch");
      if (sw) sw.checked = false;
      if (S.lotusInstance && typeof S.lotusInstance.setOmEnabled === "function") {
        S.lotusInstance.setOmEnabled(false);
      }
      toast(S.lang === "hi" ? "ॐ ध्वनि बंद की गई" : "Om audio muted");
    },
    "breath-toggle"() {
      const isHi = S.lang === "hi";
      if (S.breathingActive) {
        if (S.breathPreTimer) { clearInterval(S.breathPreTimer); S.breathPreTimer = null; }
        if (S.breathTickTimer) { clearInterval(S.breathTickTimer); S.breathTickTimer = null; }
        S.breathingActive = false;
        if (S.lotusInstance && typeof S.lotusInstance.stop === "function") S.lotusInstance.stop();
        render();
        return;
      }

      if (!S.lotusInstance) mountLotusBreathing();
      S.breathingActive = true;
      S.breathThankYou = false;
      const btn = $("#breathBtn");
      if (btn) btn.textContent = isHi ? "⏸ रोकें" : "⏸ Stop";

      let pre = 4;
      const lbl = $("#breathLabel");
      if (lbl) lbl.textContent = isHi ? `तैयार हो जाएँ: ${pre}` : `Get ready: ${pre}`;

      S.breathPreTimer = setInterval(() => {
        if (!S.breathingActive) {
          clearInterval(S.breathPreTimer);
          S.breathPreTimer = null;
          return;
        }
        pre -= 1;
        if (pre > 0) {
          if (lbl) lbl.textContent = isHi ? `तैयार हो जाएँ: ${pre}` : `Get ready: ${pre}`;
          return;
        }
        clearInterval(S.breathPreTimer);
        S.breathPreTimer = null;

        if (S.lotusInstance && typeof S.lotusInstance.start === "function") {
          S.lotusInstance.start();
        }

        S.breathEndAt = Date.now() + (S.breathMins || 1) * 60000;
        S.breathTickTimer = setInterval(() => {
          const rem = Math.max(0, Math.ceil((S.breathEndAt - Date.now()) / 1000));
          const cd = $("#breathCountdown");
          if (cd) {
            const mm = Math.floor(rem / 60);
            const ss = String(rem % 60).padStart(2, "0");
            cd.textContent = `${mm}:${ss}`;
          }
          if (rem <= 0) {
            clearInterval(S.breathTickTimer);
            S.breathTickTimer = null;
            S.breathingActive = false;
            S.breathThankYou = true;
            if (S.lotusInstance && typeof S.lotusInstance.stop === "function") S.lotusInstance.stop();
            render();
            toast(isHi ? "🙏 धन्यवाद! साँस अभ्यास पूर्ण हुआ" : "🙏 Thank you! Breathing practice completed");
          }
        }, 500);
      }, 1000);
    },
    "epds-opt"(el) {
      const q = Number(el.dataset.q);
      const s = Number(el.dataset.s);
      const idx = Number(el.dataset.idx);
      S.epdsAnswers[q] = s;
      S.epdsAnswers[q + "_idx"] = idx;
      S.epdsResult = null;
    },
    "epds-reset"() {
      S.epdsAnswers = {};
      S.epdsResult = null;
      render();
    },
    "epds-submit"() {
      const isHi = S.lang === "hi";
      let total = 0;
      for (let q = 1; q <= 10; q++) {
        if (S.epdsAnswers[q] == null) {
          return toast(isHi ? `कृपया प्रश्न ${q} का उत्तर चुनें` : `Please answer question ${q}`, true);
        }
        total += Number(S.epdsAnswers[q]);
      }
      const q10 = Number(S.epdsAnswers[10] || 0);
      if (total >= 10 || q10 > 0) {
        S.epdsResult = null;
        if (S.breathingTimer) clearTimeout(S.breathingTimer);
        S.breathingActive = false;
        S.screen = "help";
        render();
        window.scrollTo(0, 0);
        return;
      }
      S.epdsResult = { total, q10Score: q10 };
      render();
    },
    "open-ask"() {
      S.screen = "ask";
      render();
      window.scrollTo(0, 0);
    },
    "toggle-shloka"(el) {
      const card = el.closest(".shloka");
      const body = card && card.querySelector(".shloka-body");
      if (!body) return;
      const isHi = S.lang === "hi";
      const isOpen = body.classList.toggle("open");
      body.setAttribute("aria-hidden", isOpen ? "false" : "true");
      el.textContent = isOpen
        ? (isHi ? "📜 श्लोक छिपाएँ" : "📜 Hide Shloka")
        : (isHi ? "📜 श्लोक देखें" : "📜 View Shloka");
    },
    "toggle-commentary"(el) {
      const card = el.closest(".shloka");
      const body = card && card.querySelector(".commentary-body");
      if (!body) return;
      const isHi = S.lang === "hi";
      body.hidden = !body.hidden;
      el.textContent = body.hidden
        ? (isHi ? "💬 English commentary" : "💬 View Hindi commentary")
        : (isHi ? "💬 Hide English commentary" : "💬 Hide Hindi commentary");
    },
    async "ask-chip"(el) {
      const q = el.dataset.q || "";
      S.askQuery = q;
      await runAsk(q);
    },
    async "ask-submit"() {
      const q = val("askQ");
      S.askQuery = q;
      await runAsk(q);
    },
    "open-wa"() {
      const raw = val("waPhone");
      const clean = raw.replace(/\D/g, "");
      if (raw && clean.length !== 10) {
        return toast(S.lang === "hi" ? "कृपया सही 10-अंकीय मोबाइल नंबर दर्ज करें (या खाली छोड़ें)" : "Please enter a valid 10-digit number (or leave blank)", true);
      }
      if (DB.setWaPhone) DB.setWaPhone(clean);
      const p = DB.getSelfProfile() || {};
      const url = buildWhatsAppUrl(p, clean);
      window.open(url, "_blank", "noopener,noreferrer");
      toast(S.lang === "hi" ? "WhatsApp संदेश तैयार किया गया" : "WhatsApp message prepared");
    },
    "download-ics"() {
      const p = DB.getSelfProfile() || {};
      const ics = buildIcsContent(p);
      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ayurgarbha-weekly-reminder.ics";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast(S.lang === "hi" ? "कैलेंडर रिमाइंडर (.ics) डाउनलोड हो गया" : "Calendar reminder (.ics) downloaded");
    },
    "water-add"() {
      const d = todayStr();
      const cur = DB.getWaterCount(d);
      DB.setWaterCount(d, cur + 1);
      const wrap = $("#waterGlassCard");
      if (wrap) {
        wrap.outerHTML = waterGlassCard();
        const svg = $("#waterGlassCard .water-svg");
        if (svg) {
          svg.classList.remove("splashing");
          void svg.getBoundingClientRect();
          svg.classList.add("splashing");
          setTimeout(() => { if (svg) svg.classList.remove("splashing"); }, 480);
        }
      }
    },
    "water-sub"() {
      const d = todayStr();
      const cur = DB.getWaterCount(d);
      DB.setWaterCount(d, Math.max(0, cur - 1));
      const wrap = $("#waterGlassCard");
      if (wrap) wrap.outerHTML = waterGlassCard();
    },
    "share-tip-image"() {
      const isHi = S.lang === "hi";
      const tip = getTodaysTip();
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 460;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, 800, 460);
      grad.addColorStop(0, "#fffbeb");
      grad.addColorStop(1, "#ecfdf5");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 800, 460);

      ctx.strokeStyle = "#be123c";
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 764, 424);

      ctx.fillStyle = "#9f1239";
      ctx.font = "bold 28px Georgia, serif";
      ctx.fillText(isHi ? "🪷 आयुर्गर्भ — आज का सुझाव" : "🪷 AyurGarbha — Today's Tip", 48, 76);

      ctx.fillStyle = "#0f172a";
      ctx.font = "22px sans-serif";
      const words = String(tip.text).split(" ");
      let line = "";
      let y = 140;
      for (const w of words) {
        const test = line ? line + " " + w : w;
        if (ctx.measureText(test).width > 700) {
          ctx.fillText(line, 48, y);
          line = w;
          y += 34;
          if (y > 330) break;
        } else {
          line = test;
        }
      }
      if (line && y <= 350) ctx.fillText(line, 48, y);

      ctx.fillStyle = "#047857";
      ctx.font = "bold 17px sans-serif";
      ctx.fillText("📜 " + tip.ref, 48, 395);

      ctx.fillStyle = "#64748b";
      ctx.font = "14px sans-serif";
      ctx.fillText(isHi ? "केवल शैक्षिक मार्गदर्शन हेतु · आयुर्गर्भ" : "Educational guidance only · AyurGarbha", 48, 424);

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ayurgarbha-todays-tip.png";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        toast(isHi ? "सुझाव चित्र-कार्ड डाउनलोड हो गया (WhatsApp पर साझा करें)" : "Tip image card downloaded (share on WhatsApp)");
      }, "image/png");
    },
    "baby-kick"() {
      const p = DB.getSelfProfile() || {};
      const activeM = Math.max(1, Math.min(9, Number(S.motherViewMonth || p.month || 1)));
      if (activeM < 4) return;
      const isHi = S.lang === "hi";
      const wrap2d = $("#mother2dWrap");
      const msg = $("#kickMsg");
      if (wrap2d) {
        wrap2d.classList.remove("kicking");
        void wrap2d.getBoundingClientRect();
        wrap2d.classList.add("kicking");
        setTimeout(() => { if (wrap2d) wrap2d.classList.remove("kicking"); }, 1250);
      }
      if (S.mother3dViewer && typeof S.mother3dViewer.triggerKick === "function") {
        try { S.mother3dViewer.triggerKick(); } catch (e) {}
      }
      if (msg) {
        msg.textContent = isHi ? "💛 शिशु ने हलचल की!" : "💛 Baby moved!";
      }
    },
    "go-home"() {
      S.screen = "home";
      render();
      window.scrollTo(0, 0);
    },
    "delete-my-data"() {
      const isHi = S.lang === "hi";
      if (!confirm(isHi ? "क्या आप वाकई अपना समस्त डेटा मिटाना चाहते हैं?" : "Delete all stored data from this device?")) return;
      DB.deleteMyData();
      S.consentChecked = false;
      S.weightError = "";
      S.weightConfirmDeleteId = null;
      S.fetusTab = "monthly";
      S.fetusGrowthKey = null;
      S.screen = "consent";
      render();
      toast(isHi ? "समस्त डेटा मिटा दिया गया।" : "All local data deleted.");
    },
    "close-modal"() {
      const m = $("#modal");
      if (m) m.hidden = true;
    }
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const fn = H[el.dataset.action];
    if (fn) {
      if (el.type !== "checkbox" && el.type !== "radio") e.preventDefault();
      fn(el);
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target.id === "f_lmp" || e.target.id === "f_month") {
      updateCalcPreview();
    }
    if (e.target.id === "f_lang") {
      S.lang = e.target.value === "en" ? "en" : "hi";
      localStorage.setItem("ayur_lang", S.lang);
      render();
    }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "faqSearchInput") {
      S.faqQuery = e.target.value || "";
      const pos = e.target.selectionStart;
      render();
      const inp = $("#faqSearchInput");
      if (inp) {
        inp.focus();
        try { inp.setSelectionRange(pos, pos); } catch (err) {}
      }
    }
  });

  async function runAsk(q) {
    const cleanQ = String(q || "").trim().slice(0, 500);
    if (!cleanQ) return toast(S.lang === "hi" ? "कृपया पहले प्रश्न लिखें" : "Please enter a question", true);

    if (/self[- ]?harm|suicide|आत्म-?हानि|खुद को नुकसान|मरने का मन|जीने की इच्छा नहीं/i.test(cleanQ)) {
      S.askLoading = false;
      S.screen = "help";
      render();
      window.scrollTo(0, 0);
      return;
    }

    const localRf = evaluateRedFlags({ text: cleanQ });
    if (localRf.triggered) {
      S.askLoading = false;
      S.askResult = { red_flag_blocked: true, red_flag_eval: localRf, records: [] };
      render();
      return;
    }

    S.askLoading = true;
    S.askResult = null;
    render();

    const p = DB.getSelfProfile() || {};
    let res = null;
    if (window.AyurGarbhaAI && window.AyurGarbhaAI.askWithAiFallback) {
      res = await window.AyurGarbhaAI.askWithAiFallback(cleanQ, {
        month: p.month || null,
        lang: S.lang,
        evaluateRedFlags,
        rag: window.RAG,
        db: DB
      });
    } else {
      if (window.RAG && window.RAG.setRecords) {
        window.RAG.setRecords(DB.getVerifiedRecords());
      }
      res = await window.RAG.ask(cleanQ, {
        month: p.month || null,
        lang: S.lang,
        evaluateRedFlags
      });
      if (res && res.source !== "ayurparam") res.source = "fallback";
    }

    S.askLoading = false;
    S.askResult = res;
    render();
  }

  document.addEventListener("input", (e) => {
    if (e.target && e.target.id === "askQ") {
      S.askQuery = e.target.value;
      const clr = $("#askClearBtn");
      if (clr) clr.hidden = !e.target.value;
    }
  });

  document.addEventListener("click", (e) => {
    const act = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
    if (act && act.dataset.action === "ask-clear") {
      S.askQuery = "";
      const inp = $("#askQ");
      if (inp) {
        inp.value = "";
        inp.focus();
      }
      const clr = $("#askClearBtn");
      if (clr) clr.hidden = true;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") H["close-modal"]();
    if (e.key === "Enter" && e.target.id === "askQ") H["ask-submit"]();
  });

  /* ------------------------------ BOOT ------------------------------ */
  (function boot() {
    document.documentElement.dataset.theme = "light";
    S.screen = "splash";
    render();
    Promise.all([
      DB.loadRecords(),
      DB.loadSuprajaaRecords ? DB.loadSuprajaaRecords() : Promise.resolve(),
      DB.loadConcerns ? DB.loadConcerns() : Promise.resolve(),
      DB.loadFaq ? DB.loadFaq() : Promise.resolve(),
      DB.loadInvestImmun ? DB.loadInvestImmun() : Promise.resolve(),
      DB.loadHighriskModern ? DB.loadHighriskModern() : Promise.resolve(),
      DB.loadFetalModern ? DB.loadFetalModern() : Promise.resolve(),
      DB.loadGrowth ? DB.loadGrowth() : Promise.resolve(),
      window.AyurQueryNormalize && window.AyurQueryNormalize.loadAliases ? window.AyurQueryNormalize.loadAliases() : Promise.resolve(),
      window.AyurGarbhaAI && window.AyurGarbhaAI.resolveAiBase ? window.AyurGarbhaAI.resolveAiBase() : Promise.resolve()
    ]).then(() => {
      if (window.RAG && window.RAG.setRecords) {
        window.RAG.setRecords(DB.getVerifiedRecords());
      }
      if (S.screen === "section" || S.screen === "ask" || S.screen === "home") render();
    });
    window.AyurGarbha = { S, render, evaluateRedFlags, evaluateWeightNotices };
    try { if (window.PlainLang) window.PlainLang.start("#app", () => S.lang); } catch (e) { /* hints are optional */ }
  })();
})();

/* =====================================================================
 * AyurGarbha — plain-language.js
 * Adds a short "layman meaning" in brackets after hard Ayurvedic / medical
 * words, in the language the user is reading (Hindi or English).
 * - Works only on the DOM text; no data file is changed, no network call.
 * - Skips Sanskrit verses (.sa), headings, buttons, chips and references.
 * - First use of a term inside a card gets the hint (keeps the page clean).
 * ===================================================================== */
(function (global) {
  "use strict";

  const D = "\\u0900-\\u097F"; // Devanagari block

  // k: key, hi/en: regex sources, ph/pe: plain Hindi / plain English,
  // th/te: how the term is shown in the glossary list, inline:false = glossary only
  const GLOSS = [
    { k: "laar", hi: ["लार"], en: [], ph: "मुँह में बार-बार पानी आना", pe: "", th: "लार", te: "Salivation" },
    { k: "salivation", hi: [], en: ["salivation"], ph: "", pe: "extra watery spit in the mouth", th: "लार", te: "Salivation" },
    { k: "tandra", hi: ["तंद्रा"], en: ["drowsiness"], ph: "ऊँघ, हल्की नींद जैसा लगना", pe: "feeling sleepy", th: "तंद्रा", te: "Drowsiness" },
    { k: "trupti", hi: ["तृप्ति"], en: [], ph: "पेट भरा-भरा सा लगना", pe: "", th: "तृप्ति", te: "Satiety" },
    { k: "hriday", hi: ["हृदय क्षेत्र"], en: [], ph: "छाती के बीच का हिस्सा", pe: "", th: "हृदय क्षेत्र", te: "Cardiac region" },
    { k: "stanmandal", hi: ["स्तन मंडल"], en: [], ph: "निप्पल के चारों ओर का गहरा घेरा", pe: "", th: "स्तन मंडल", te: "Areola" },
    { k: "raktasrav", hi: ["रक्तस्राव"], en: [], ph: "खून बहना", pe: "", th: "रक्तस्राव", te: "Bleeding" },
    { k: "ajirna_aam", hi: ["अजीर्ण/आम"], en: [], ph: "अपच, यानी अधपचा खाना", pe: "", th: "अजीर्ण/आम", te: "Indigestion" },
    { k: "prakrit_veg", hi: ["प्राकृत वेग"], en: [], ph: "मल-मूत्र आदि की स्वाभाविक हाजत", pe: "", th: "प्राकृत वेग", te: "Natural urges" },
    { k: "tras", hi: ["त्रास"], en: [], ph: "डर से होने वाली घबराहट", pe: "", th: "त्रास", te: "Fright" },
    { k: "upeksha", hi: ["उपेक्षा"], en: [], ph: "अनदेखी करना", pe: "", th: "उपेक्षा", te: "Neglect" },
    { k: "upadrava", hi: ["उपद्रव"], en: ["Upadrava"], ph: "बढ़ी हुई गंभीर परेशानी या जटिलता", pe: "a serious complication", th: "उपद्रव", te: "Upadrava" },
    { k: "hypertrophy", hi: [], en: ["hypertrophy"], ph: "", pe: "enlargement or swelling", th: "विस्तृति", te: "Hypertrophy" },
    { k: "pulsation", hi: ["स्पंदन"], en: ["pulsation"], ph: "धड़कन जैसा महसूस होना", pe: "a throbbing feeling", th: "स्पंदन", te: "Pulsation" },
    { k: "aversion", hi: [], en: ["aversion"], ph: "", pe: "strong dislike", th: "अरुचि", te: "Aversion" },
    { k: "nonemission", hi: [], en: ["non-emission"], ph: "", pe: "no release or flow", th: "अप्रवृत्ति", te: "Non-emission" },
    { k: "chatalatva", hi: [], en: ["chatalatva"], ph: "", pe: "widening", th: "चाटालत्व", te: "Chatalatva" },
    { k: "garbhini", hi: ["गर्भिणी"], en: ["Garbhini"], ph: "गर्भवती महिला", pe: "pregnant woman", th: "गर्भिणी", te: "Garbhini" },
    { k: "sadyo", hi: ["सद्योगृहीत गर्भा?"], en: ["Sadyogrihita Garbha"], ph: "अभी-अभी ठहरा हुआ गर्भ, यानी गर्भ ठहरने के तुरंत बाद की अवस्था", pe: "a pregnancy that has only just begun", th: "सद्योगृहीत गर्भा", te: "Sadyogrihita Garbha", inline: false },
    { k: "vyakta", hi: ["व्यक्त गर्भा?"], en: ["Vyakta Garbha"], ph: "साफ़-साफ़ दिखने वाला गर्भ, यानी कुछ समय बाद शरीर में स्पष्ट बदलाव दिखने लगना", pe: "a pregnancy that is clearly visible from changes in the body", th: "व्यक्त गर्भा", te: "Vyakta Garbha", inline: false },
    { k: "samhita", hi: ["संहिता"], en: ["Samhita"], ph: "प्राचीन आयुर्वेदिक ग्रंथ (चरक, सुश्रुत आदि)", pe: "an ancient Ayurvedic textbook (Charaka, Sushruta, etc.)", th: "संहिता", te: "Samhita", inline: false },
    { k: "sharira", hi: ["शारीर(?:\\s?स्थान)?"], en: ["Sharira(?: Sthana)?"], ph: "शरीर-रचना और गर्भ-विकास वाला खंड", pe: "the section on body structure and development of the baby", th: "शारीर स्थान", te: "Sharira Sthana", inline: false },
    { k: "madhura", hi: ["मधुर"], en: [], ph: "मीठे स्वाद वाला", pe: "sweet", th: "मधुर रस", te: "Madhura rasa" },
    { k: "sheetal", hi: ["शीतल"], en: [], ph: "ठंडक देने वाला", pe: "cooling", th: "शीतल", te: "Sheetala" },
    { k: "snigdha", hi: ["स्निग्ध"], en: ["unctuous"], ph: "चिकनाई वाला (घी-तेल जैसा)", pe: "oily and smooth (like ghee)", th: "स्निग्ध", te: "Snigdha / unctuous" },
    { k: "yavagu", hi: ["यवागू"], en: ["Ksheera-Yavagu", "Yavagu"], ph: "पतला दलिया / खिचड़ी जैसा हल्का आहार", pe: "a thin, light porridge", th: "यवागू", te: "Yavagu" },
    { k: "ksheera_sarpi", hi: ["क्षीर-सर्पि"], en: ["Ksheera-Sarpi"], ph: "दूध से निकाला हुआ घी", pe: "ghee made from milk", th: "क्षीर-सर्पि", te: "Ksheera-Sarpi" },
    { k: "navanita", hi: ["नवनीत"], en: ["Navanita"], ph: "ताज़ा मक्खन", pe: "fresh butter", th: "नवनीत", te: "Navanita" },
    { k: "shashtika", hi: ["साठी चावल"], en: ["Shashtika rice"], ph: "एक हल्का, आसानी से पचने वाला चावल", pe: "a light, easily digestible rice", th: "साठी चावल", te: "Shashtika rice" },
    { k: "kalala", hi: ["कलल"], en: ["Kalala"], ph: "गर्भ का शुरुआती जेली जैसा रूप", pe: "the very early, jelly-like form of the embryo", th: "कलल", te: "Kalala" },
    { k: "dauhrida", hi: ["दौहृद"], en: ["Dauhrida"], ph: "गर्भावस्था में होने वाली तीव्र इच्छाएँ (क्रेविंग)", pe: "strong cravings during pregnancy", th: "दौहृद", te: "Dauhrida" },
    { k: "dvihridaya", hi: ["द्विहृदया"], en: ["Dvihridaya"], ph: "दो हृदय वाली, यानी माँ और शिशु दोनों के हृदय", pe: "\"two-hearted\": the mother and the baby", th: "द्विहृदया", te: "Dvihridaya" },
    { k: "ojas", hi: ["ओज"], en: ["Ojas"], ph: "जीवन-शक्ति और रोगों से लड़ने का बल", pe: "vital strength and resistance", th: "ओज", te: "Ojas" },
    { k: "vata", hi: ["वात"], en: ["Vata"], ph: "शरीर में गति और वायु का तत्व", pe: "the body's element of movement and air", th: "वात", te: "Vata" },
    { k: "pitta", hi: ["पित्त"], en: ["Pitta"], ph: "शरीर में गर्मी और पाचन का तत्व", pe: "the body's element of heat and digestion", th: "पित्त", te: "Pitta" },
    { k: "kapha", hi: ["कफ"], en: ["Kapha"], ph: "शरीर में चिकनाई और स्थिरता का तत्व", pe: "the body's element of smoothness and stability", th: "कफ", te: "Kapha" },
    { k: "dosha", hi: ["दोष(?:ों)?"], en: ["doshas?"], ph: "शरीर के तीन मूल तत्व: वात, पित्त, कफ", pe: "the body's three basic forces: Vata, Pitta, Kapha", th: "दोष", te: "Dosha" },
    { k: "kupit", hi: ["कुपित"], en: [], ph: "बिगड़ा हुआ या बढ़ा हुआ", pe: "disturbed or increased", th: "कुपित", te: "Kupita" },
    { k: "apachar", hi: ["अपचार"], en: [], ph: "गलत आचरण या परहेज़ न करना", pe: "wrong habits or not following the advised care", th: "अपचार", te: "Apachara" },
    { k: "ajatasara", hi: ["अजातसार"], en: ["ajatasara"], ph: "अभी पूरी तरह न बना, कमज़ोर और कच्चा गर्भ", pe: "not yet fully formed, a weak early embryo", th: "अजातसार", te: "Ajatasara" },
    { k: "ajirna", hi: ["अजीर्ण"], en: [], ph: "अपच, यानी खाना ठीक से न पचना", pe: "indigestion", th: "अजीर्ण", te: "Ajirna" },
    { k: "ama", hi: [], en: ["ama"], ph: "अधपचा अन्न / अपच", pe: "undigested food residue (poor digestion)", th: "आम", te: "Ama" },
    { k: "udavarta", hi: ["उदावर्त"], en: ["udavarta"], ph: "पेट की गैस का ऊपर की ओर चढ़ना, साथ में कब्ज़", pe: "gas moving upward with constipation", th: "उदावर्त", te: "Udavarta" },
    { k: "apana", hi: ["अपान वायु", "अधो वायु"], en: [], ph: "मल के साथ निकलने वाली गैस", pe: "gas passed downward", th: "अपान वायु", te: "Apana vayu" },
    { k: "shukra", hi: ["शुक्र"], en: ["shukra"], ph: "पुरुष का प्रजनन तत्व", pe: "the male reproductive element", th: "शुक्र", te: "Shukra" },
    { k: "shonita", hi: ["शोणित"], en: ["shonita"], ph: "स्त्री का रज / रक्त तत्व", pe: "the female reproductive (blood) element", th: "शोणित", te: "Shonita" },
    { k: "chuchuka", hi: ["चुचुक"], en: ["areola"], ph: "स्तन का अगला हिस्सा (निप्पल)", pe: "the dark area around the nipple", th: "चुचुक", te: "Areola" },
    { k: "romaraji", hi: ["रोमराजि"], en: [], ph: "पेट पर बालों की पतली रेखा", pe: "a fine line of hair on the belly", th: "रोमराजि", te: "Romaraji" },
    { k: "sphuran", hi: ["स्फुरण"], en: [], ph: "हल्की फड़कन", pe: "a light throbbing", th: "स्फुरण", te: "Sphurana" },
    { k: "glani", hi: ["ग्लानि"], en: ["languor"], ph: "सुस्ती और बेचैन थकान", pe: "tiredness and sluggishness", th: "ग्लानि", te: "Glani / languor" },
    { k: "aruchi", hi: ["अरुचि"], en: ["anorexia"], ph: "खाने की इच्छा न होना", pe: "loss of appetite", th: "अरुचि", te: "Aruchi / anorexia" },
    { k: "nishikta", hi: ["निषिक्त अंश"], en: ["conceptus"], ph: "निषेचित अंश, यानी गर्भ का शुरुआती हिस्सा", pe: "the fertilised embryo in its earliest stage", th: "निषिक्त अंश", te: "Conceptus" },
    { k: "avyakta", hi: ["अव्यक्त"], en: ["unmanifest"], ph: "जो अभी साफ़ दिखाई नहीं देता", pe: "not yet clearly visible", th: "अव्यक्त", te: "Unmanifest" },
    { k: "satvik", hi: ["सात्विक"], en: [], ph: "हल्का, सादा और शुद्ध", pe: "light, simple and pure", th: "सात्विक", te: "Sattvic" },
    { k: "aharvihar", hi: ["आहार-विहार"], en: [], ph: "खान-पान और दिनचर्या", pe: "diet and daily routine", th: "आहार-विहार", te: "Ahara-Vihara" },
    { k: "panchapindika", hi: ["पञ्चपिण्डका"], en: [], ph: "पाँच उभार: सिर, दो हाथ और दो पैर", pe: "five buds: head, two arms and two legs", th: "पञ्चपिण्डका", te: "Panchapindika" },
    { k: "prasava", hi: ["प्रसव"], en: [], ph: "बच्चे का जन्म (डिलीवरी)", pe: "childbirth", th: "प्रसव", te: "Prasava" },
    { k: "apara", hi: ["अपरा"], en: [], ph: "प्लेसेंटा, गर्भनाल से जुड़ा अंग जो शिशु को पोषण देता है", pe: "the placenta", th: "अपरा", te: "Apara (placenta)" },
    { k: "rasavahini", hi: ["रस-वाहिनियों"], en: [], ph: "पोषण ले जाने वाली नलियाँ", pe: "channels that carry nourishment", th: "रस-वाहिनी", te: "Rasa-vahini" },
    { k: "sira", hi: ["सिराओं"], en: [], ph: "नसों", pe: "veins", th: "सिरा", te: "Sira" },
    { k: "shithila", hi: ["शिथिलता"], en: ["laxity"], ph: "ढीलापन, कमज़ोरी", pe: "looseness or weakness", th: "शिथिलता", te: "Shithilata / laxity" },
    { k: "aganya", hi: ["अगण्य"], en: [], ph: "बहुत जोखिम वाला", pe: "very risky", th: "अगण्य", te: "Aganya" },
    { k: "ahitkar", hi: ["अहितकर"], en: ["unwholesome"], ph: "नुकसान करने वाला", pe: "harmful", th: "अहितकर", te: "Ahitakara / unwholesome" },
    { k: "hitkar", hi: ["हितकर"], en: ["wholesome"], ph: "फ़ायदेमंद", pe: "beneficial", th: "हितकर", te: "Hitakara / wholesome" },
    { k: "sankshobha", hi: ["संक्षोभ"], en: [], ph: "झटका या उथल-पुथल", pe: "a jolt or agitation", th: "संक्षोभ", te: "Sankshobha" },
    { k: "asuya", hi: ["असूया"], en: [], ph: "दूसरों के गुण न सह पाने की जलन", pe: "jealousy of others", th: "असूया", te: "Asuya" },
    { k: "kanti", hi: ["कांति"], en: [], ph: "चेहरे की चमक", pe: "glow of the skin", th: "कांति", te: "Kanti" },
    { k: "pushta", hi: ["पुष्ट"], en: [], ph: "मज़बूत और अच्छी तरह पोषित", pe: "strong and well nourished", th: "पुष्ट", te: "Pushta" },
    { k: "pedu", hi: ["पेड़ू"], en: [], ph: "पेट का निचला हिस्सा", pe: "lower belly", th: "पेड़ू", te: "Pedu" },
    { k: "parshva", hi: ["पार्श्व"], en: [], ph: "बगल या पसलियों के पास का हिस्सा", pe: "the sides of the body", th: "पार्श्व", te: "Parshva" },
    { k: "sukshma", hi: ["सूक्ष्म"], en: ["subtle"], ph: "बहुत बारीक", pe: "very fine or tiny", th: "सूक्ष्म", te: "Sukshma / subtle" },
    { k: "buddhi", hi: [], en: ["Buddhi"], ph: "समझ और बुद्धि", pe: "understanding and intelligence", th: "बुद्धि", te: "Buddhi" },
    { k: "pungent", hi: [], en: ["pungent"], ph: "तीखा", pe: "sharp and spicy", th: "तीखा", te: "Pungent" },
    { k: "satiety", hi: [], en: ["satiety"], ph: "पेट भरा-भरा लगना", pe: "feeling full", th: "तृप्ति", te: "Satiety" },
    { k: "flatus", hi: [], en: ["flatus"], ph: "पेट की गैस", pe: "gas from the stomach", th: "अधोवायु", te: "Flatus" },
    { k: "progeny", hi: [], en: ["progeny"], ph: "संतान", pe: "children", th: "संतान", te: "Progeny" },
    { k: "cardiac", hi: [], en: ["cardiac region"], ph: "छाती / हृदय का क्षेत्र", pe: "the chest or heart area", th: "हृदय क्षेत्र", te: "Cardiac region" },
    { k: "lmp", hi: ["LMP"], en: ["LMP"], ph: "आख़िरी माहवारी का पहला दिन", pe: "first day of the last period", th: "LMP", te: "LMP" },
    { k: "edd", hi: ["EDD"], en: ["EDD"], ph: "अनुमानित डिलीवरी की तारीख़", pe: "expected date of delivery", th: "EDD", te: "EDD" },
    { k: "anc", hi: ["ANC"], en: ["ANC"], ph: "गर्भावस्था की नियमित जाँच", pe: "regular pregnancy check-ups", th: "ANC", te: "ANC" },
    { k: "epds", hi: ["EPDS"], en: ["EPDS"], ph: "मन का हाल जाँचने वाली छोटी प्रश्नावली", pe: "a short questionnaire to check your mood", th: "EPDS", te: "EPDS" }
  ];

  const SKIP = "script,style,textarea,input,select,option,button,a,h1,h2,h3,h4,h5,.sa,.no-gloss,.gl-hint,.gl-box,.ref,.ref-chip,.chip,.shloka-body,[contenteditable]";
  const SCOPE = ".shloka, .card, .glass, .qa, .answer, li";

  const compiled = [];
  GLOSS.forEach((g) => {
    if (g.inline === false) return;
    (g.hi || []).forEach((src) => {
      compiled.push({ g, lang: "hi", re: new RegExp("(^|[^" + D + "])(" + src + ")(?![" + D + "])", "g"), len: src.length });
    });
    (g.en || []).forEach((src) => {
      compiled.push({ g, lang: "en", re: new RegExp("\\b(" + src + ")\\b", "gi"), len: src.length });
    });
  });
  compiled.sort((a, b) => b.len - a.len);

  function plainOf(g, lang) {
    return lang === "en" ? g.pe : g.ph;
  }

  function findMatches(text, lang, seen) {
    const taken = [];
    const out = [];
    for (const c of compiled) {
      if (c.lang !== lang || !plainOf(c.g, lang)) continue;
      c.re.lastIndex = 0;
      let m;
      while ((m = c.re.exec(text))) {
        const hasPrefix = c.lang === "hi";
        const term = hasPrefix ? m[2] : m[1];
        const start = m.index + (hasPrefix ? m[1].length : 0);
        const end = start + term.length;
        if (taken.some((r) => start < r[1] && end > r[0])) continue;
        if (seen.has(c.g.k)) continue;
        // already explained by the author: "term (" or "term —"
        const after = text.slice(end, end + 3);
        if (/^\s*[(（]/.test(after)) continue;
        taken.push([start, end]);
        seen.add(c.g.k);
        out.push({ start, end, g: c.g });
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }

  function annotate(root, lang) {
    if (!root || !root.ownerDocument) return;
    lang = lang === "en" ? "en" : "hi";
    const doc = root.ownerDocument;
    const scopes = new WeakMap();
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || n.nodeValue.trim().length < 2) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest(SKIP)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((n) => {
      const p = n.parentElement;
      const scope = p.closest(SCOPE) || root;
      let seen = scopes.get(scope);
      if (!seen) {
        seen = new Set();
        // terms already annotated earlier in this scope
        scope.querySelectorAll && scope.querySelectorAll(".gl-hint[data-k]").forEach((h) => seen.add(h.getAttribute("data-k")));
        scopes.set(scope, seen);
      }
      const text = n.nodeValue;
      const ms = findMatches(text, lang, seen);
      if (!ms.length) return;
      const frag = doc.createDocumentFragment();
      let pos = 0;
      ms.forEach((m) => {
        frag.appendChild(doc.createTextNode(text.slice(pos, m.end)));
        const h = doc.createElement("span");
        h.className = "gl-hint";
        h.setAttribute("data-k", m.g.k);
        h.textContent = " (" + plainOf(m.g, lang) + ")";
        frag.appendChild(h);
        pos = m.end;
      });
      frag.appendChild(doc.createTextNode(text.slice(pos)));
      n.parentNode.replaceChild(frag, n);
    });
  }

  function glossaryHTML(lang, esc) {
    lang = lang === "en" ? "en" : "hi";
    const E = esc || ((s) => String(s));
    const rows = GLOSS.filter((g) => g.th && g.te && plainOf(g, lang)).map((g) =>
      "<li><b>" + E(lang === "en" ? g.te : g.th) + "</b> — " + E(plainOf(g, lang)) + "</li>"
    ).join("");
    return "<ul class=\"clean gl-list\">" + rows + "</ul>";
  }

  // Auto-run: keeps hints in place when the page re-renders or content is added
  function start(rootSel, getLang) {
    const root = typeof rootSel === "string" ? document.querySelector(rootSel) : rootSel;
    if (!root || typeof MutationObserver === "undefined") return;
    let timer = null;
    let obs = null;
    const run = () => {
      try { annotate(root, getLang()); } catch (e) { /* never break the app */ }
      if (obs) obs.takeRecords(); // ignore the changes we just made ourselves
    };
    obs = new MutationObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(run, 40);
    });
    obs.observe(root, { childList: true, subtree: true });
    run();
  }

  global.PlainLang = { GLOSS, annotate, glossaryHTML, start, _findMatches: findMatches };
})(typeof window !== "undefined" ? window : globalThis);

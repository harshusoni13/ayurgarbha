/* =========================================================================
 * AyurGarbha — fetal development content & morph parameters
 * Strictly educational. No medical dosages, no treatment advice.
 * ========================================================================= */

export const UI_TEXT = {
  hint: {
    hi: 'घुमाने के लिए स्वाइप करें • अंगों पर टैप करें',
    en: 'Drag to rotate • Tap glowing pins',
  },
  month: { hi: 'मास', en: 'Month' },
  modern: { hi: 'आधुनिक प्रसूति विकास', en: 'Modern Obstetric Development' },
  ayur: {
    hi: 'आयुर्वेद गर्भ शारीर (चरक / सुश्रुत)',
    en: 'Classical Ayurveda · Garbha Sharira',
  },
  note: {
    hi: 'केवल शैक्षणिक जानकारी — चिकित्सकीय सलाह का विकल्प नहीं।',
    en: 'Educational only — not a substitute for medical advice.',
  },
  close: { hi: 'बंद करें', en: 'Close' },
};

export const MONTHS = {
  1: {
    hi: 'प्रथम मास — कलल',
    en: 'Month 1 — Kalala · Zygote & Blastocyst',
    size: { hi: 'लगभग 0.2–4 मिमी', en: '~0.2–4 mm' },
  },
  2: {
    hi: 'द्वितीय मास — घन / पेशी / अर्बुद',
    en: 'Month 2 — Ghana · Peshi · Arbuda',
    size: { hi: 'लगभग 2.5 सेमी', en: '~2.5 cm' },
  },
  3: {
    hi: 'तृतीय मास — पञ्चपिण्डक व हस्त-पाद-शिर',
    en: 'Month 3 — Panchapindaka · Head, Hands & Feet',
    size: { hi: 'लगभग 7.5 सेमी', en: '~7.5 cm' },
  },
  4: {
    hi: 'चतुर्थ मास — हृदय व दौहृद अवस्था',
    en: 'Month 4 — Hridaya & Dauhrida',
    size: { hi: 'लगभग 14 सेमी', en: '~14 cm' },
  },
  5: {
    hi: 'पञ्चम मास — मांस-शोणित उपचय',
    en: 'Month 5 — Mamsa–Shonita Upachaya',
    size: { hi: 'लगभग 25 सेमी', en: '~25 cm' },
  },
  6: {
    hi: 'षष्ठ मास — बल-वर्ण उपचय',
    en: 'Month 6 — Bala–Varna Upachaya',
    size: { hi: 'लगभग 30 सेमी', en: '~30 cm' },
  },
  7: {
    hi: 'सप्तम मास — सर्वाङ्ग पूर्णता',
    en: 'Month 7 — Sarvanga Sampurnata',
    size: { hi: 'लगभग 36 सेमी', en: '~36 cm' },
  },
  8: {
    hi: 'अष्टम मास — ओज संचरण',
    en: 'Month 8 — Ojas Sancharana',
    size: { hi: 'लगभग 42 सेमी', en: '~42 cm' },
  },
  9: {
    hi: 'नवम मास — प्रसव काल / पूर्ण शिशु',
    en: 'Month 9 — Prasava Kala · Full-term',
    size: { hi: 'लगभग 48–50 सेमी', en: '~48–50 cm' },
  },
};

/* ---------------------------------------------------------------------------
 * Morph parameters (numerically interpolated when the month changes)
 * ------------------------------------------------------------------------- */
const BASE = {
  body: 1, // fetal body visibility
  s: 1, // rig scale
  curl: 1.6, // spine curvature (radians of total turn)
  head: 1, // head scale
  limb: 1, // limb length factor
  plump: 1, // body fullness
  digits: 1, // fingers/toes
  face: 1, // nose/mouth/ears
  eyeSpot: 0, // dark eye spot (embryo)
  eyelid: 1, // closed eyelids
  heart: 1, // heart size / visibility
  skel: 0, // spine & rib silhouette
  gold: 0, // golden skin sheen
  flip: 0, // head-down rotation
  kal: 0, // kalala cluster
  cord: 1, // umbilical cord
  cordR: 0.06, // cord radius
  plac: 1, // placenta
  ojas: 0, // ojas particle stream
  bpm: 140, // heart rate
  motion: 0.5, // limb idle motion
  aura: 0.2, // radiant aura
  cam: 10, // default camera distance
  tone: 1, // skin tone (0 = embryonic rose, 1 = peach-ivory)
};
const P = (o) => Object.assign({}, BASE, o);

export const PARAMS = {
  1: P({ body: 0, s: 0.5, kal: 1, cord: 0, plac: 0, heart: 0, eyelid: 0, face: 0, digits: 0, motion: 0, aura: 0.35, cam: 9.2, tone: 0 }),
  2: P({ s: 0.5, curl: 2.7, head: 1.75, limb: 0.22, plump: 0.85, digits: 0, face: 0.1, eyeSpot: 1, eyelid: 0, heart: 0.55, cordR: 0.02, plac: 0.45, bpm: 150, motion: 0.2, aura: 0.3, cam: 8.4, tone: 0 }),
  3: P({ s: 0.68, curl: 2.2, head: 1.5, limb: 0.5, plump: 0.9, digits: 0.8, face: 0.5, eyeSpot: 0.35, eyelid: 0.8, heart: 0.4, cordR: 0.035, plac: 0.65, bpm: 160, motion: 0.35, aura: 0.3, cam: 8.8, tone: 0.25 }),
  4: P({ s: 0.84, curl: 1.95, head: 1.3, limb: 0.66, plump: 0.95, digits: 1, face: 0.75, heart: 0.95, skel: 0.3, cordR: 0.045, plac: 0.8, bpm: 150, motion: 0.6, aura: 0.35, cam: 9.2, tone: 0.5 }),
  5: P({ s: 0.98, curl: 1.8, head: 1.18, limb: 0.8, plump: 1.0, face: 0.85, heart: 0.9, skel: 0.6, cordR: 0.052, plac: 0.9, bpm: 145, motion: 1, aura: 0.3, cam: 9.6, tone: 0.65 }),
  6: P({ s: 1.1, curl: 1.7, head: 1.1, limb: 0.9, plump: 1.05, heart: 0.85, skel: 0.5, gold: 0.8, cordR: 0.06, bpm: 140, motion: 1, aura: 0.4, cam: 9.9, tone: 0.8 }),
  7: P({ s: 1.22, curl: 1.6, head: 1.05, limb: 0.96, plump: 1.1, heart: 0.9, skel: 0.45, gold: 0.6, cordR: 0.065, bpm: 140, motion: 0.9, aura: 1, cam: 10.1, tone: 0.9 }),
  8: P({ s: 1.34, curl: 1.55, head: 1.02, limb: 1, plump: 1.26, heart: 0.9, skel: 0.35, gold: 0.4, cordR: 0.07, ojas: 1, bpm: 135, motion: 0.75, aura: 0.5, cam: 10.3, tone: 1 }),
  9: P({ s: 1.45, curl: 1.5, head: 1, limb: 1, plump: 1.32, heart: 0.9, skel: 0.25, gold: 0.3, cordR: 0.07, flip: 1, ojas: 0.2, bpm: 122, motion: 0.55, aura: 0.3, cam: 10.6, tone: 1 }),
};

/* ---------------------------------------------------------------------------
 * Hotspots — anchors are resolved to live 3D anatomy by the viewer.
 * fx: special tap behaviour ('heart' | 'ear' | 'kick' | 'ojas')
 * ------------------------------------------------------------------------- */
export const HOTSPOTS = {
  1: [
    {
      id: 'kalala',
      anchor: 'kalala',
      focus: 3.9,
      reticle: true,
      title: { en: 'Kalala (Embryonic Cell Cluster)', hi: 'कलल स्वरूप' },
      ref: 'Charaka Sharira 4.9',
      modern: {
        en: 'The fertilised egg divides into a ball of cells (morula), becomes a blastocyst and implants in the uterine lining around days 6–10. By the end of the month the neural plate begins to form — the first sign of the brain and spinal cord.',
        hi: 'निषेचित अंड कोशिकाओं के गोले (मोरुला) में विभाजित होकर ब्लास्टोसिस्ट बनता है और लगभग 6–10वें दिन गर्भाशय की भीतरी परत में प्रत्यारोपित (इम्प्लांट) होता है। मास के अंत तक न्यूरल प्लेट बनने लगती है — यही मस्तिष्क व मेरुरज्जु का प्रथम संकेत है।',
      },
      ayur: {
        en: 'Charaka describes the first month as a condensed, jelly-like state (Kalala) in which the five great elements — Panchamahabhuta — are blended together with the life-principle, forming the seed of all later tissues.',
        hi: 'चरक के अनुसार प्रथम मास में गर्भ पञ्चमहाभूतों के संयोग से घनीभूत, जेली-सदृश ‘कलल’ अवस्था में रहता है, जो आगे बनने वाले सभी धातुओं का बीज रूप है।',
      },
    },
    {
      id: 'fluid',
      anchor: 'fluid',
      focus: 6.4,
      title: { en: 'Amniotic Fluid', hi: 'गर्भोदक' },
      ref: 'Garbhodaka — classical Sharira concept',
      modern: {
        en: 'The amniotic sac forms by about week 2 and fills with fluid that cushions the embryo, keeps its temperature steady and lets it move freely. The volume keeps rising through pregnancy.',
        hi: 'एम्नियोटिक थैली लगभग दूसरे सप्ताह तक बन जाती है और द्रव से भरकर भ्रूण को झटकों से बचाती है, तापमान स्थिर रखती है तथा स्वतंत्र हलचल का अवसर देती है। गर्भावस्था में इसकी मात्रा क्रमशः बढ़ती है।',
      },
      ayur: {
        en: 'Ayurveda speaks of Garbhodaka, the protective fluid in which the Garbha rests and is nourished. This water-dominant medium is regarded as cushioning, cooling and nurturing for the delicate Kalala.',
        hi: 'आयुर्वेद में गर्भ जिस द्रव में स्थित रहकर सुरक्षित व पोषित होता है, उसे गर्भोदक कहा गया है। जल-तत्त्व प्रधान यह माध्यम कोमल कलल को आघात से बचाने वाला, शीतल और पोषक माना गया है।',
      },
    },
  ],
  2: [
    {
      id: 'neural',
      anchor: 'brain',
      reticle: true,
      title: { en: 'Neural & Cranial Fold', hi: 'मस्तिष्क व नाड़ी तंत्र' },
      ref: 'Charaka Sharira 4 · Sushruta Sharira 3',
      modern: {
        en: 'The neural tube has closed and swells into forebrain, midbrain and hindbrain. The head curves prominently and already makes up nearly half of the embryo’s length.',
        hi: 'न्यूरल ट्यूब बंद हो चुकी है और अग्र-, मध्य- व पश्च-मस्तिष्क में फूलने लगती है। सिर स्पष्ट रूप से मुड़ा होता है और भ्रूण की लगभग आधी लंबाई सिर की ही होती है।',
      },
      ayur: {
        en: 'The classical texts regard Shiras (the head) as Uttamanga — the supreme limb and seat of the sense faculties. Its early prominence guides the later organisation of the whole Garbha.',
        hi: 'शास्त्रों में शिर को ‘उत्तमाङ्ग’ — सर्वश्रेष्ठ अंग और इंद्रियों का आश्रय — माना गया है। इसकी प्रारंभिक प्रधानता आगे पूरे गर्भ की रचना को दिशा देती है।',
      },
    },
    {
      id: 'ghana',
      anchor: 'core',
      glow: ['core'],
      title: { en: 'Ghana · Peshi · Arbuda', hi: 'घन-पेशी-अर्बुद' },
      ref: 'Sushruta Sharira 3.18',
      modern: {
        en: 'Near the end of this month the embryo (~2.5 cm) has early muscle blocks (somites) and the foundations of all major organs are laid down; the tiny heart is already beating.',
        hi: 'इस मास के अंत तक भ्रूण (~2.5 सेमी) में प्रारंभिक पेशी-खंड (सोमाइट्स) बन जाते हैं, सभी प्रमुख अंगों की नींव पड़ जाती है और नन्हा हृदय धड़कने लगता है।',
      },
      ayur: {
        en: 'In the second month the Garbha becomes a firm mass (Ghana). The texts describe it as Pinda, Peshi or Arbuda — a rounded, elongated or nodular form that foreshadows the later body.',
        hi: 'द्वितीय मास में गर्भ ठोस पिंड (घन) का रूप लेता है। शास्त्रों में इसे पिण्ड, पेशी या अर्बुद — गोल, लंबे या गाँठदार आकार — के रूप में वर्णित किया गया है, जो आगे के शरीर का पूर्वरूप है।',
      },
    },
    {
      id: 'limbs',
      anchor: 'handR',
      glow: ['handR', 'handL', 'footR', 'footL'],
      title: { en: 'Limb Buds', hi: 'शाखा अंकुर' },
      ref: 'Sushruta Sharira 3',
      modern: {
        en: 'Paddle-like arm buds appear around week 4–5 and leg buds follow. By week 8 elbows, wrists and finger rays are visible.',
        hi: 'लगभग 4–5वें सप्ताह में चप्पू-जैसे बाहु-अंकुर दिखते हैं और फिर पाद-अंकुर बनते हैं। 8वें सप्ताह तक कोहनी, कलाई और अंगुलियों की किरणें दिखने लगती हैं।',
      },
      ayur: {
        en: 'The four Shakha (limbs) are still only latent. The texts describe them emerging as distinct parts, like shoots, as the Garbha firms up in the coming month.',
        hi: 'चारों शाखाएँ (हाथ-पैर) अभी सूक्ष्म रूप में हैं। शास्त्रों के अनुसार गर्भ के दृढ़ होने पर अगले मास में ये अंकुरों की भाँति स्पष्ट अंग बनकर प्रकट होती हैं।',
      },
    },
  ],
  3: [
    {
      id: 'panchapindaka',
      anchor: 'core',
      glow: ['head', 'handR', 'handL', 'footR', 'footL'],
      reticle: true,
      title: { en: 'Panchapindaka', hi: 'पञ्चपिण्डक' },
      ref: 'Charaka Sharira 4.11',
      modern: {
        en: 'By week 12 (~7.5 cm) the head, both arms and both legs are clearly formed. Fingers and toes are separate, nails begin to grow and the fetus makes reflex movements.',
        hi: '12वें सप्ताह (~7.5 सेमी) तक सिर, दोनों हाथ और दोनों पैर स्पष्ट बन जाते हैं। अंगुलियाँ-पैर की उंगलियाँ अलग हो जाती हैं, नाखून बनने लगते हैं और शिशु प्रतिवर्ती हलचल करता है।',
      },
      ayur: {
        en: 'In the third month the five Pindakas — the head, two hands and two feet — manifest together with the major limbs, marking the first clear human form of the Garbha.',
        hi: 'तृतीय मास में पाँच पिण्डक — शिर, दो हाथ और दो पैर — प्रकट होते हैं और गर्भ को प्रथम स्पष्ट मानव आकृति मिलती है।',
      },
    },
    {
      id: 'sensory',
      anchor: 'face',
      title: { en: 'Sensory Buds', hi: 'इंद्रिय उत्पत्ति' },
      ref: 'Charaka Sharira 4.11',
      modern: {
        en: 'Eyes, nose, ears and mouth take shape. The eyelids fuse over the developing eyes, the inner ear forms, and taste buds and nerve pathways begin to organise.',
        hi: 'आँख, नाक, कान और मुख आकार लेते हैं। विकसित होती आँखों पर पलकें जुड़ जाती हैं, भीतरी कान बनता है और स्वाद-कलिकाएँ तथा तंत्रिका-मार्ग व्यवस्थित होने लगते हैं।',
      },
      ayur: {
        en: 'The Jnanendriyas (organs of perception) begin to manifest along with the limbs, and the link between mind and senses starts to organise within the Garbha.',
        hi: 'हाथ-पैरों के साथ-साथ ज्ञानेन्द्रियाँ भी प्रकट होने लगती हैं और गर्भ में मन तथा इंद्रियों का संबंध व्यवस्थित होना आरंभ होता है।',
      },
    },
    {
      id: 'cord',
      anchor: 'cord',
      focus: 5.6,
      reticle: true,
      title: { en: 'Umbilical Cord', hi: 'नाभिनाड़ी' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'The cord — two arteries and one vein cushioned in jelly — carries oxygen and nutrients from the placenta to the fetus and returns waste. It twists naturally as the fetus moves.',
        hi: 'नाभिरज्जु — जेली में सुरक्षित दो धमनियाँ और एक शिरा — प्लेसेंटा से ऑक्सीजन व पोषण शिशु तक पहुँचाती है और अपशिष्ट वापस ले जाती है। शिशु की हलचल से यह स्वाभाविक रूप से ऐंठी रहती है।',
      },
      ayur: {
        en: 'The Nabhi-nadi joins the Garbha’s navel to the mother’s Rasavaha channels; classical texts say the Garbha is nourished by the mother’s Ahara-rasa through it.',
        hi: 'नाभिनाड़ी गर्भ की नाभि को माता की रसवह नाड़ियों से जोड़ती है; शास्त्रों के अनुसार माता के आहार-रस का पोषण गर्भ को इसी मार्ग से मिलता है।',
      },
    },
  ],
  4: [
    {
      id: 'heart',
      anchor: 'heart',
      fx: 'heart',
      reticle: true,
      title: { en: 'Beating Heart', hi: 'स्पंदनशील हृदय' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'The four-chambered heart now beats about 120–160 times a minute — fast enough to be heard on Doppler — and circulates blood through the whole body.',
        hi: 'चार कक्षों वाला हृदय अब लगभग 120–160 बार प्रति मिनट धड़कता है — डॉप्लर पर सुनाई देने योग्य — और पूरे शरीर में रक्त प्रवाहित करता है।',
      },
      ayur: {
        en: 'Hridaya is regarded as the seat of Chetana (consciousness) and becomes manifest now. The Garbha begins to express longings through the mother — Dauhrida, the “two-hearted” state — which tradition says should be met with care and affection.',
        hi: 'हृदय को चेतना का स्थान माना गया है और इसी मास में वह व्यक्त होता है। गर्भ माता के माध्यम से अपनी इच्छाएँ प्रकट करने लगता है — यह ‘दौहृद’ (दो हृदयों वाली) अवस्था है, जिसका परंपरा में स्नेह व सम्मान से ध्यान रखने का निर्देश है।',
      },
    },
    {
      id: 'limbstab',
      anchor: 'kneeR',
      glow: ['kneeR', 'kneeL'],
      title: { en: 'Limb Stability', hi: 'अस्थि स्थिरता' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'Bones begin to harden (ossify), limbs reach their final proportions and joints start to flex. Finger and toe movements become finer; the fetus measures about 14 cm.',
        hi: 'अस्थियाँ कठोर (अस्थिभवन) होने लगती हैं, हाथ-पैरों का अनुपात स्थिर होता है और जोड़ मुड़ने लगते हैं। उंगलियों की हलचल सूक्ष्म होती है; शिशु लगभग 14 सेमी का होता है।',
      },
      ayur: {
        en: 'The fourth month is described as a time of Sthirata — firmness. The Garbha’s body becomes stable as Asthi and the other Dhatus begin to consolidate.',
        hi: 'चतुर्थ मास को ‘स्थिरता’ का काल कहा गया है। अस्थि आदि धातुओं के सुदृढ़ होने से गर्भ का शरीर स्थिर होने लगता है।',
      },
    },
  ],
  5: [
    {
      id: 'mamsa',
      anchor: 'core',
      glow: ['core', 'handR', 'footR'],
      title: { en: 'Mamsa & Shonita', hi: 'मांस-शोणित वृद्धि' },
      ref: 'Charaka Sharira 4.21',
      modern: {
        en: 'Muscle and fat layers thicken, fine lanugo hair and protective vernix cover the skin, and growth speeds up to about 25 cm by week 20–22.',
        hi: 'मांसपेशियों व वसा की परतें मोटी होती हैं, त्वचा पर महीन लैनुगो रोम और सुरक्षात्मक वर्निक्स आ जाते हैं, और 20–22वें सप्ताह तक शिशु लगभग 25 सेमी का हो जाता है।',
      },
      ayur: {
        en: 'In the fifth month Mamsa (muscle) and Shonita (blood) increase markedly, giving the Garbha fullness and strength. Tradition emphasises wholesome, nourishing food and rest for the mother.',
        hi: 'पञ्चम मास में मांस और शोणित की विशेष वृद्धि होती है, जिससे गर्भ पुष्ट व बलवान बनता है। परंपरा में माता के लिए सात्त्विक, पोषक आहार और विश्राम पर बल दिया गया है।',
      },
    },
    {
      id: 'quickening',
      anchor: 'footR',
      fx: 'kick',
      title: { en: 'Active Movement · Quickening', hi: 'प्रथम गर्भ स्पंदन' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'Many mothers feel the first flutters — quickening — between weeks 16 and 25 as the fetus kicks, stretches and turns in the fluid.',
        hi: 'कई माताओं को 16 से 25वें सप्ताह के बीच प्रथम स्पंदन (क्विकनिंग) महसूस होता है, जब शिशु द्रव में लात मारता, खिंचता और करवट बदलता है।',
      },
      ayur: {
        en: 'Gentle movement is taken as a sign of the Garbha’s vitality — Prana and Chetana becoming clearly expressed as the Garbha matures.',
        hi: 'मृदु हलचल को गर्भ की जीवन-शक्ति का लक्षण माना गया है — जैसे-जैसे गर्भ परिपक्व होता है, प्राण व चेतना स्पष्ट रूप से व्यक्त होते हैं।',
      },
    },
  ],
  6: [
    {
      id: 'balavarna',
      anchor: 'core',
      glow: ['core', 'head'],
      title: { en: 'Bala & Varna', hi: 'बल-वर्ण विकास' },
      ref: 'Charaka Sharira 4.22',
      modern: {
        en: 'The skin is less transparent, muscle tone and strength improve, and fat begins to collect under the skin as the fetus gains weight — roughly 600–900 g.',
        hi: 'त्वचा कम पारदर्शी हो जाती है, मांसपेशियों की शक्ति बढ़ती है और शिशु का वज़न बढ़ने के साथ त्वचा के नीचे वसा जमने लगती है — लगभग 600–900 ग्राम।',
      },
      ayur: {
        en: 'Bala (strength) and Varna (complexion) are nourished in the sixth month, giving the Garbha its glow and robustness. The mother may feel more tired, so gentle routines are advised.',
        hi: 'षष्ठ मास में बल और वर्ण का उपचय होता है, जिससे गर्भ को कांति और दृढ़ता मिलती है। माता को थकान अधिक लग सकती है, इसलिए सरल, शांत दिनचर्या उचित मानी गई है।',
      },
    },
    {
      id: 'hearing',
      anchor: 'ear',
      fx: 'ear',
      reticle: false,
      title: { en: 'Hearing & Lungs', hi: 'श्रवण व फुफ्फुस विकास' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'The inner ear is functional — the fetus startles at loud sounds and begins to recognise the mother’s voice. Air sacs and surfactant-making cells start to develop in the lungs.',
        hi: 'भीतरी कान कार्य करने लगता है — शिशु तेज़ आवाज़ पर चौंकता है और माँ की आवाज़ पहचानने लगता है। फेफड़ों में वायु-कोष तथा सर्फेक्टेंट बनाने वाली कोशिकाएँ विकसित होने लगती हैं।',
      },
      ayur: {
        en: 'Shrotrendriya (hearing) is described as ready to receive sound. Tradition advises calm, melodious speech and soothing music around the mother — a gentle Garbha-samskara practice.',
        hi: 'श्रोत्रेन्द्रिय (श्रवण) ध्वनि ग्रहण करने योग्य मानी गई है। परंपरा में माता के आसपास शांत, मधुर वाणी व सुखद संगीत का सुझाव है — यह एक सौम्य गर्भ-संस्कार अभ्यास है।',
      },
    },
  ],
  7: [
    {
      id: 'sarvanga',
      anchor: 'core',
      glow: ['core', 'head', 'heart', 'handR', 'footR'],
      title: { en: 'Sarvanga Sampurna', hi: 'सर्वाङ्ग पूर्णता' },
      ref: 'Charaka Sharira 4.23',
      modern: {
        en: 'All organs and features are formed. The eyes open, eyebrows and lashes appear, and the fetus has regular sleep–wake cycles (~36 cm, about 1–1.5 kg).',
        hi: 'सभी अंग और विशेषताएँ बन चुकी होती हैं। आँखें खुलती हैं, भौंहें व पलकें आ जाती हैं और शिशु में नियमित नींद-जागने का चक्र बनता है (~36 सेमी, लगभग 1–1.5 किग्रा)।',
      },
      ayur: {
        en: 'In the seventh month all the Anga-Pratyanga (major and minor parts) become fully distinct and complete, and the Dhatus are well organised.',
        hi: 'सप्तम मास में सभी अङ्ग-प्रत्यङ्ग पूर्णतः स्पष्ट व परिपूर्ण हो जाते हैं और धातुओं की व्यवस्था सुदृढ़ होती है।',
      },
    },
    {
      id: 'brain',
      anchor: 'brain',
      reticle: true,
      title: { en: 'Brain Maturation', hi: 'मस्तिष्क परिपक्वता' },
      ref: 'Charaka Sharira 4.23',
      modern: {
        en: 'The brain surface develops grooves and folds (gyri) and neurons form connections rapidly, supporting breathing rhythms, temperature control and sleep cycles.',
        hi: 'मस्तिष्क की सतह पर खाँचे व मोड़ (गायरी) बनते हैं और न्यूरॉन्स तेज़ी से जुड़ते हैं, जिससे श्वसन-लय, तापमान-नियंत्रण और नींद के चक्र को सहारा मिलता है।',
      },
      ayur: {
        en: 'Shiras — Uttamanga and seat of the Indriyas and Manas (mind) — is said to mature alongside the senses. Tradition favours calm routines and sound sleep for the mother.',
        hi: 'इंद्रियों व मन का आश्रय ‘शिर’ (उत्तमाङ्ग) इंद्रियों के साथ परिपक्व होता है। परंपरा में माता के लिए शांत दिनचर्या और अच्छी नींद को श्रेष्ठ माना गया है।',
      },
    },
  ],
  8: [
    {
      id: 'ojas',
      anchor: 'cord',
      fx: 'ojas',
      focus: 5.6,
      reticle: true,
      title: { en: 'Ojas Sancharana', hi: 'अस्थिर ओज' },
      ref: 'Charaka Sharira 4.24',
      modern: {
        en: 'The placenta transfers nutrients, oxygen and protective antibodies (IgG) from mother to fetus; this transfer peaks in the last trimester.',
        hi: 'प्लेसेंटा माँ से शिशु तक पोषक तत्त्व, ऑक्सीजन और सुरक्षात्मक एंटीबॉडी (IgG) पहुँचाती है; अंतिम तिमाही में यह स्थानांतरण सबसे अधिक होता है।',
      },
      ayur: {
        en: 'Charaka states that in the eighth month Ojas is unstable and oscillates between mother and fetus (Ojas-sancharana), so this is a period for especially gentle care of both.',
        hi: 'चरक के अनुसार अष्टम मास में ओज अस्थिर होकर माता और गर्भ के बीच संचरण करता है (ओज-संचरण); इसलिए यह काल माता व शिशु दोनों की विशेष कोमल देखभाल का है।',
      },
    },
    {
      id: 'fat',
      anchor: 'cheek',
      glow: ['cheek', 'belly'],
      title: { en: 'Subcutaneous Fat', hi: 'मेद व पोषण' },
      ref: 'Charaka Sharira 4',
      modern: {
        en: 'Fat stores build under the skin (~42 cm, ~2 kg), smoothing out wrinkles, helping regulate temperature and preparing for life outside the womb; the lungs keep maturing.',
        hi: 'त्वचा के नीचे वसा-भंडार बनता है (~42 सेमी, ~2 किग्रा), जिससे झुर्रियाँ घटती हैं, तापमान-नियंत्रण में सहायता मिलती है और गर्भ के बाहर जीवन की तैयारी होती है; फेफड़े परिपक्व होते रहते हैं।',
      },
      ayur: {
        en: 'Nourishment of Meda Dhatu gives roundness (Upachaya) and soft unctuousness (Snigdhata). The plump Garbha reflects the classical idea of Dhatu-poshana — steady tissue nourishment.',
        hi: 'मेद धातु के पोषण से गर्भ में गोलाई (उपचय) और कोमल स्निग्धता आती है। पुष्ट गर्भ शास्त्रीय ‘धातु-पोषण’ की धारणा को दर्शाता है।',
      },
    },
  ],
  9: [
    {
      id: 'headdown',
      anchor: 'head',
      reticle: true,
      title: { en: 'Head-Down Alignment', hi: 'अवाक्-शिर स्थिति' },
      ref: 'Charaka Sharira 4.25',
      modern: {
        en: 'By week 36–37 about 95% of babies settle head-down (cephalic) with the chin tucked toward the chest — the best position for birth. Your care provider confirms it by examination.',
        hi: '36–37वें सप्ताह तक लगभग 95% शिशु सिर नीचे (सेफेलिक) और ठुड्डी छाती की ओर झुकाकर स्थिर हो जाते हैं — जन्म के लिए सर्वोत्तम स्थिति। इसकी पुष्टि चिकित्सक जाँच द्वारा करते हैं।',
      },
      ayur: {
        en: 'The texts describe the Garbha turning to Avak-shira (head downward) toward the end of the ninth month, preparing for Prasava through the natural downward movement of Apana Vata.',
        hi: 'शास्त्रों के अनुसार नवम मास के अंत में गर्भ ‘अवाक्-शिर’ (सिर नीचे) हो जाता है और अपान वायु की स्वाभाविक अधोगति से प्रसव की तैयारी होती है।',
      },
    },
    {
      id: 'fullterm',
      anchor: 'belly',
      glow: ['belly', 'heart'],
      title: { en: 'Full-Term Readiness', hi: 'प्रसव काल' },
      ref: 'Charaka Sharira 4.25',
      modern: {
        en: 'At 37–40 weeks the baby (~48–50 cm, ~3 kg) has mature lungs, fat reserves and reflexes; the heart beats calmly at roughly 110–160 per minute. Labour begins when hormones and uterine contractions start.',
        hi: '37–40 सप्ताह में शिशु (~48–50 सेमी, ~3 किग्रा) के फेफड़े, वसा-भंडार और प्रतिवर्त परिपक्व होते हैं; हृदय शांत गति से लगभग 110–160 प्रति मिनट धड़कता है। हार्मोन और गर्भाशय-संकुचन शुरू होने पर प्रसव आरंभ होता है।',
      },
      ayur: {
        en: 'Charaka names the ninth month onward as Prasava Kala — the time of birth, extending up to the tenth, eleventh or twelfth month in classical reckoning — when the fully formed Garbha is released by the natural action of Apana Vata.',
        hi: 'चरक ने नवम मास से आगे को ‘प्रसव काल’ कहा है — शास्त्रीय गणना में दशम, एकादश या द्वादश मास तक — जब पूर्ण विकसित गर्भ अपान वायु की स्वाभाविक क्रिया से बाहर आता है।',
      },
    },
  ],
};

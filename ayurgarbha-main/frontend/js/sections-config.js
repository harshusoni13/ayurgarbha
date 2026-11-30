/* =====================================================================
 * AyurGarbha — sections-config.js
 * Single source of truth for section numbers, names (HI/EN), and tags.
 * ===================================================================== */
(function (global) {
  "use strict";

  const SECTIONS = [
    {
      num: 1,
      id: "lakshana",
      name_hi: "सद्योगृहीत गर्भा एवं व्यक्त गर्भा",
      name_en: "Sadyogrihita & Vyakta Garbha",
      tags: ["opening_sadyo", "opening_vyakta", "opening_abnormal"],
      icon: "🌸"
    },
    {
      num: 2,
      id: "dos_donts",
      name_hi: "Do's & Don'ts",
      name_en: "Do's & Don'ts",
      tags: ["dos_donts"],
      icon: "🌿"
    },
    {
      num: 3,
      id: "psychology",
      name_hi: "साइकोलॉजी बूस्ट",
      name_en: "Psychology Boost",
      tags: ["psychology"],
      icon: "🧘"
    },
    {
      num: 4,
      id: "minor",
      name_hi: "छोटी तकलीफ़ें",
      name_en: "Minor Ailments",
      tags: ["minor"],
      icon: "🩹"
    },
    {
      num: 5,
      id: "high_risk",
      name_hi: "हाई-रिस्क",
      name_en: "High-Risk Signs",
      tags: ["highrisk"],
      icon: "⚠️"
    },
    {
      num: 6,
      id: "fetus",
      name_hi: "Know Your Fetus",
      name_en: "Know Your Fetus",
      tags: ["fetus"],
      icon: "👶"
    },
    {
      num: 7,
      id: "invest_immun",
      name_hi: "Investigation & Immunization",
      name_en: "Investigation & Immunization",
      tags: ["invest_immun"],
      icon: "🩺"
    },
    {
      num: 8,
      id: "faq",
      name_hi: "FAQ",
      name_en: "FAQ",
      tags: ["faq"],
      icon: "❓"
    },
    {
      num: 9,
      id: "mother_weight",
      name_hi: "माँ का वज़न",
      name_en: "Mother's Weight",
      tags: ["mother_weight"],
      icon: "⚖️"
    }
  ];

  function getSection(idOrNum) {
    return SECTIONS.find((s) => s.id === idOrNum || Number(s.num) === Number(idOrNum)) || null;
  }

  function getSectionNumber(id) {
    const s = getSection(id);
    return s ? s.num : null;
  }

  function getSectionTags(id) {
    const s = getSection(id);
    return s ? s.tags : [];
  }

  function sectionLabel(idOrNum, lang) {
    const s = getSection(idOrNum);
    if (!s) return "";
    const name = lang === "en" ? s.name_en : s.name_hi;
    return lang === "en" ? `Section ${s.num}: ${name}` : `सेक्शन ${s.num}: ${name}`;
  }

  global.SECTIONS = SECTIONS;
  global.SECTIONS_API = {
    SECTIONS,
    getSection,
    getSectionNumber,
    getSectionTags,
    sectionLabel
  };
})(window);

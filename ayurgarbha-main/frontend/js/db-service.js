/* =====================================================================
 * AyurGarbha — db-service.js
 * Local-only Data Store (localStorage) — DPDP Act 2023 aligned.
 * ===================================================================== */
(function (global) {
  "use strict";

  const NS = "ayurgarbha:v1:";
  const WEIGHT_LOG_KEY = "ayur_weight_log";
  const K = {
    selfProfile: NS + "selfProfile",
    consent: NS + "consent",
    actsAck: NS + "actsAck",
    waPhone: NS + "waPhone"
  };

  const getStorage = () => {
    try {
      if (global && global.localStorage) return global.localStorage;
      if (typeof window !== "undefined" && window.localStorage) return window.localStorage;
      if (typeof localStorage !== "undefined") return localStorage;
    } catch (e) {
      /* ignore */
    }
    return null;
  };

  const read = (k, d) => {
    try {
      const s = getStorage();
      if (!s) return d;
      const v = s.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  };

  const write = (k, v) => {
    try {
      const s = getStorage();
      if (s) s.setItem(k, JSON.stringify(v));
    } catch (e) {
      console.warn("Storage write error:", e);
    }
  };

  const listeners = new Set();
  const emit = () =>
    listeners.forEach((fn) => {
      try {
        fn();
      } catch (e) {
        /* ignore */
      }
    });

  global.addEventListener("storage", (e) => {
    if (e.key && e.key.indexOf(NS) === 0) emit();
  });

  const DB = {
    mode: "localStorage",

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    /* ---------- DPDP Act 2023: Consent & Data Privacy ---------- */
    hasConsent() {
      return Boolean(read(K.consent, false));
    },

    setConsent(val) {
      write(K.consent, Boolean(val));
      emit();
    },

    hasActsAck() {
      return Boolean(read(K.actsAck, false));
    },

    setActsAck(val) {
      write(K.actsAck, Boolean(val));
      emit();
    },

    deleteMyData() {
      try {
        const s = getStorage();
        if (s) {
          const keys = [];
          for (let i = 0; i < s.length; i++) {
            const k = s.key(i);
            if (k && k.indexOf(NS) === 0) keys.push(k);
          }
          keys.forEach((k) => s.removeItem(k));
          s.removeItem(WEIGHT_LOG_KEY);
        }
      } catch (e) {
        console.warn("Delete data notice:", e);
      }
      emit();
    },

    /* ---------- Self Profile (Stays on Device) ---------- */
    getSelfProfile() {
      return read(K.selfProfile, null);
    },

    saveSelfProfile(p) {
      return this.setSelfProfile(p);
    },

    setSelfProfile(p) {
      write(K.selfProfile, p);
      emit();
    },

    getWaPhone() {
      return read(K.waPhone, "");
    },

    setWaPhone(phone) {
      write(K.waPhone, String(phone || "").replace(/\D/g, "").slice(0, 10));
      emit();
    },

    getWaterCount(dateStr) {
      const key = NS + "water:" + (dateStr || new Date().toISOString().slice(0, 10));
      return Math.max(0, Number(read(key, 0)) || 0);
    },

    setWaterCount(dateStr, count) {
      const key = NS + "water:" + (dateStr || new Date().toISOString().slice(0, 10));
      write(key, Math.max(0, Math.min(20, Number(count) || 0)));
      emit();
    },

    async resetAll() {
      this.deleteMyData();
    },

    /* ---------- Verified Samhita Records Loader (Tier A & text_verified only) ---------- */
    _records: [],
    _recordsLoaded: false,
    setRecords(list) {
      this._records = Array.isArray(list) ? list : [];
      this._recordsLoaded = true;
    },
    async loadRecords() {
      if (this._recordsLoaded && this._records.length) return this._records;
      const urls = ["data/records.json", "../data/records.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this.setRecords(data);
            emit();
            return this._records;
          }
        } catch (e) {
          /* try next */
        }
      }
      return this._records;
    },
    _sanitizeForUi(r) {
      if (!r) return r;
      if (r.text_verified === true && r.display_mode !== "summary_only") return r;
      const copy = Object.assign({}, r);
      delete copy.sanskrit;
      return copy;
    },
    getRecords() {
      return (this._records || [])
        .filter((r) => r && r.ui_blocked !== true)
        .map((r) => this._sanitizeForUi(r));
    },
    getVerifiedRecords(tag, month) {
      return this._records
        .filter((r) => {
          if (!r || r.tier !== "A" || r.ui_blocked === true) return false;
          if (r.text_verified !== true && r.display_mode !== "summary_only") return false;
          const tags = Array.isArray(r.section_tags) ? r.section_tags : (Array.isArray(r.section_tag) ? r.section_tag : []);
          if (tag && !tags.includes(tag)) return false;
          if (month != null && r.month != null && Number(r.month) !== Number(month)) return false;
          return true;
        })
        .map((r) => this._sanitizeForUi(r));
    },
    getRecordById(id) {
      const found = this._records.find((r) => r && r.id === id) || null;
      if (!found || found.ui_blocked === true) return null;
      return this._sanitizeForUi(found);
    },

    /* ---------- Institutional Suprajaa Diet Table Loader ---------- */
    _suprajaa: [],
    _suprajaaLoaded: false,
    setSuprajaaRecords(list) {
      this._suprajaa = Array.isArray(list) ? list : [];
      this._suprajaaLoaded = true;
    },
    async loadSuprajaaRecords() {
      if (this._suprajaaLoaded && this._suprajaa.length) return this._suprajaa;
      const urls = ["data/records_suprajaa.json", "../data/records_suprajaa.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this.setSuprajaaRecords(data);
            emit();
            return this._suprajaa;
          }
        } catch (e) {
          /* try next */
        }
      }
      return this._suprajaa;
    },
    getSuprajaaByMonth(month) {
      return this._suprajaa.filter(
        (r) =>
          r &&
          r.source_type === "institutional" &&
          r.text_verified === true &&
          r.permission_obtained === true &&
          Number(r.month) === Number(month)
      );
    },

    /* ---------- Concerns ("तुरंत समाधान") Loader ---------- */
    _concerns: { sources: [], sources_en: [], items: [] },
    _concernsLoaded: false,
    setConcerns(data) {
      if (data && Array.isArray(data.items)) {
        this._concerns = { sources: data.sources || [], sources_en: data.sources_en || [], items: data.items };
      }
      this._concernsLoaded = true;
    },
    async loadConcerns() {
      if (this._concernsLoaded && this._concerns.items.length) return this._concerns;
      const urls = ["data/concerns.json", "../data/concerns.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this.setConcerns(data);
            emit();
            return this._concerns;
          }
        } catch (e) {
          /* try next */
        }
      }
      return this._concerns;
    },
    getConcerns() {
      return this._concerns.items || [];
    },
    getConcernSources(lang) {
      if (lang === "en" && Array.isArray(this._concerns.sources_en) && this._concerns.sources_en.length) {
        return this._concerns.sources_en;
      }
      return this._concerns.sources || [];
    },

    /* ---------- Growth & Maternal Weight Data ---------- */
    _growth: null,
    _growthLoaded: false,
    setGrowth(data) {
      this._growth = data && typeof data === "object" ? data : null;
      this._growthLoaded = true;
    },
    async loadGrowth() {
      if (this._growthLoaded && this._growth) return this._growth;
      const urls = ["data/growth.json", "../data/growth.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this.setGrowth(data);
            emit();
            return this._growth;
          }
        } catch (e) { /* try next */ }
      }
      return this._growth;
    },
    getGrowth() {
      return this._growth;
    },
    getWeightLog() {
      const def = { preWeight: null, entries: [] };
      const raw = read(WEIGHT_LOG_KEY, def);
      if (!raw || typeof raw !== "object") return def;
      const entries = Array.isArray(raw.entries) ? raw.entries.slice() : [];
      entries.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
      return {
        preWeight: raw.preWeight != null && !isNaN(Number(raw.preWeight)) ? Number(raw.preWeight) : null,
        entries
      };
    },
    saveWeightLog(logObj) {
      const safe = {
        preWeight: logObj && logObj.preWeight != null && !isNaN(Number(logObj.preWeight)) ? Number(logObj.preWeight) : null,
        entries: Array.isArray(logObj && logObj.entries) ? logObj.entries.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || ""))) : []
      };
      write(WEIGHT_LOG_KEY, safe);
      emit();
      return safe;
    },

    /* ---------- FAQ Loader (only show_in_app !== false) ---------- */
    _faq: [],
    _faqLoaded: false,
    setFaq(list) {
      this._faq = Array.isArray(list) ? list.filter((x) => x && x.show_in_app !== false) : [];
      this._faqLoaded = true;
    },
    async loadFaq() {
      if (this._faqLoaded && this._faq.length) return this._faq;
      const urls = ["data/faq.json", "../data/faq.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this.setFaq(data);
            emit();
            return this._faq;
          }
        } catch (e) { /* try next */ }
      }
      return this._faq;
    },
    getFaq() {
      return this._faq;
    },

    /* ---------- Investigation & Immunization Loader ---------- */
    _investImmun: null,
    _investImmunLoaded: false,
    async loadInvestImmun() {
      if (this._investImmunLoaded && this._investImmun) return this._investImmun;
      const urls = ["data/invest_immun.json", "../data/invest_immun.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            this._investImmun = await res.json();
            this._investImmunLoaded = true;
            emit();
            return this._investImmun;
          }
        } catch (e) { /* try next */ }
      }
      return this._investImmun;
    },
    getInvestImmun() {
      return this._investImmun;
    },

    /* ---------- High-Risk Modern Loader ---------- */
    _highriskModern: null,
    _highriskModernLoaded: false,
    async loadHighriskModern() {
      if (this._highriskModernLoaded && this._highriskModern) return this._highriskModern;
      const urls = ["data/highrisk_modern.json", "../data/highrisk_modern.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            this._highriskModern = await res.json();
            this._highriskModernLoaded = true;
            emit();
            return this._highriskModern;
          }
        } catch (e) { /* try next */ }
      }
      return this._highriskModern;
    },
    getHighriskModern() {
      return this._highriskModern;
    },

    /* ---------- Fetal Modern (Months 1-10) Loader ---------- */
    _fetalModern: [],
    _fetalModernLoaded: false,
    async loadFetalModern() {
      if (this._fetalModernLoaded && this._fetalModern.length) return this._fetalModern;
      const urls = ["data/fetal_modern.json", "../data/fetal_modern.json"];
      for (const url of urls) {
        try {
          const res = await fetch(url);
          if (res.ok) {
            const data = await res.json();
            this._fetalModern = Array.isArray(data) ? data : (data.months || []);
            this._fetalModernLoaded = true;
            emit();
            return this._fetalModern;
          }
        } catch (e) { /* try next */ }
      }
      return this._fetalModern;
    },
    getFetalModern(month) {
      if (month == null) return this._fetalModern;
      return this._fetalModern.find((m) => Number(m.month) === Number(month)) || null;
    }
  };

  global.DB = DB;
})(window);

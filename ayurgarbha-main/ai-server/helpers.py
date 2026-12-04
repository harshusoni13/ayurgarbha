"""Pure helper functions for the AyurGarbha AyurParam Space (no model, no GPU needed)."""
import re

MAX_CONTEXT_WINDOW = 2048      # AyurParam max positions
MAX_NEW_TOKENS = 256
MAX_QUESTION_CHARS = 300
MAX_CONTEXT_CHARS = 8000       # hard cap on raw characters before token truncation
SAFETY_MARGIN_TOKENS = 64

# Medicine / dose style patterns. If the model's answer matches, the client must NOT show it.
_UNITS = (
    r"mg|mcg|µg|ml|gm|gms|gram|grams|g|kg|tsp|tbsp|teaspoon|teaspoons|tablespoon|tablespoons|"
    r"tablet|tablets|capsule|capsules|drop|drops|"
    r"मिग्रा|मि\.ग्रा\.?|मिली|मि\.ली\.?|ग्राम|ग्रा|चम्मच|गोली|गोलियाँ|गोलियां|बूँद|बूंद|कैप्सूल"
)
_NUM = r"[0-9०-९]+(?:[.,][0-9०-९]+)?"
DOSE_RE = re.compile(rf"{_NUM}\s*(?:{_UNITS})(?![A-Za-z])", re.IGNORECASE)
FREQ_RE = re.compile(
    rf"{_NUM}\s*(?:बार|times\s*(?:a|per)\s*day|times\s*daily)|"
    r"twice\s+(?:a\s+)?day|thrice\s+(?:a\s+)?day|once\s+(?:a\s+)?day|"
    r"दिन\s*में\s*(?:एक|दो|तीन|चार)\s*बार",
    re.IGNORECASE,
)


def clean_question(question):
    q = " ".join((question or "").split())
    return q[:MAX_QUESTION_CHARS]


def is_flagged(text):
    """True if the answer must be discarded by the client."""
    t = (text or "").strip()
    if len(t) < 20:
        return True
    return bool(DOSE_RE.search(t) or FREQ_RE.search(t))


def build_prompt(tokenizer, question, context):
    """Build the AyurParam prompt and keep it inside the 2048-token window.

    Formats (from the model card):
      generic:   <user> ... <assistant>
      context:   <context> ... <user> ... <assistant>
    """
    q = " ".join((question or "").split())[: MAX_QUESTION_CHARS + 160]   # room for the style suffix
    q_part = f" <user> {q} <assistant>"
    ctx = (context or "").strip()[:MAX_CONTEXT_CHARS]
    if not ctx:
        return q_part.strip()
    q_tokens = len(tokenizer(q_part, add_special_tokens=False)["input_ids"])
    budget = MAX_CONTEXT_WINDOW - MAX_NEW_TOKENS - SAFETY_MARGIN_TOKENS - q_tokens - 8
    if budget <= 0:
        return q_part.strip()
    ids = tokenizer(ctx, add_special_tokens=False)["input_ids"][:budget]
    ctx_text = tokenizer.decode(ids, skip_special_tokens=True).strip()
    return f"<context> {ctx_text}{q_part}"


# ---- answer-quality helpers (added after the first live test) ----
_ID_RE = re.compile(r"\[[A-Z]{2,}(?:-[A-Za-z0-9]+){2,}\]|---")
_EN_RUN_RE = re.compile(r"[A-Za-z]{2,}(?:\s+[A-Za-z]{2,}){5,}")
_DEVA_RE = re.compile(r"[\u0900-\u097F]")


def question_is_hindi(question):
    q = question or ""
    deva = len(_DEVA_RE.findall(q))
    return deva >= max(3, len(re.findall(r"[A-Za-z]", q)))


def style_suffix(question):
    if question_is_hindi(question):
        return " (केवल दिए गए संदर्भ के आधार पर संक्षेप में, 3 वाक्यों में उत्तर दें। संदर्भ में न हो तो लिखें: जानकारी उपलब्ध नहीं।)"
    return " (Answer briefly in 3 sentences, only from the given context. If it is not there, say: information not available.)"


def trim_to_sentence(text):
    """Cut a cap-truncated answer back to its last complete sentence."""
    t = (text or "").strip()
    cut = max(t.rfind("।"), t.rfind("."), t.rfind("?"), t.rfind("!"))
    return t[: cut + 1] if cut >= int(len(t) * 0.4) else t


def looks_copied(question, answer):
    """True if the answer parrots the context: record IDs, '---', or long English runs in a Hindi answer."""
    a = answer or ""
    if _ID_RE.search(a):
        return True
    if question_is_hindi(question) and _EN_RUN_RE.search(a):
        return True
    return False


# ---- language gate, safety blocklist, grounding check ----
# Romanised Hindi ("Hinglish") markers. The 2.9B model cannot handle it, so we do not call it.
_HINGLISH = {
    "mein", "me", "hai", "hain", "h", "kya", "kaise", "kese", "kaisa", "kesa", "kaisi", "kab", "kyun", "kyu",
    "ka", "ki", "ke", "ko", "se", "par", "pe", "hona", "hota", "hoti", "chahiye", "chahie", "karna", "karni",
    "karen", "khana", "khane", "khaan", "paan", "pina", "peena", "ulti", "dard", "mahina", "mahine", "garbh",
    "garbhavastha", "pet", "nahi", "nhi", "aur", "bhi", "bahut", "kuch", "sakte", "sakti", "lena", "dena",
    "tha", "thi", "wala", "wali", "liye", "lie", "kitna", "kitne", "konsa", "kaun", "kahan", "mera", "meri",
    "timahi", "tihai", "trimester", "tarah", "karu", "karun", "krna", "kre", "kare", "rahe", "rahi", "raha",
}
_HINGLISH_WEAK = {"me", "h", "ka", "ki", "ke", "ko", "se", "par", "pe", "hi", "to"}


def script_kind(question):
    """'hindi' | 'english' | 'hinglish' | 'other'"""
    q = question or ""
    deva = len(_DEVA_RE.findall(q))
    latin = len(re.findall(r"[A-Za-z]", q))
    if deva >= max(3, latin):
        return "hindi"
    words = re.findall(r"[A-Za-z]+", q.lower())
    if not words:
        return "other"
    strong = sum(1 for w in words if w in _HINGLISH and w not in _HINGLISH_WEAK)
    weak = sum(1 for w in words if w in _HINGLISH_WEAK)
    if strong >= 2 or (strong >= 1 and weak >= 2):
        return "hinglish"
    return "english"


_RISKY = (
    "गर्भपात", "गर्भ गिर", "गर्भ निकाल", "गर्भ को बाहर", "बाहर निकाल", "हस्तप्रवेश", "गर्भस्राव",
    "गर्भ गिरा", "गर्भ नष्ट", "गर्भ का नाश", "abort", "terminate the pregnancy", "expel the", "induce labo",
    "miscarriage can be induced",
)


def risky_answer(text):
    t = (text or "").lower()
    return any(w.lower() in t for w in _RISKY)


def says_unavailable(text):
    t = (text or "").lower()
    return "उपलब्ध नहीं" in t or "information not available" in t or "not available" in t


_STOP = set("""और के की का को में से पर है हैं था थी थे यह वह तो भी ही कि जो एवं तथा द्वारा लिए चाहिए करना करने होता होती होते
 जाता जाती जाते सकता सकती सकते वाला वाली वाले साथ बाद पहले अपने अपना अपनी इस उस इन उन जैसे कुछ बहुत अधिक
 the and for with that this from have has are was were not can may should must into than then also only about
 their there which while your you our""".split())


def _content_stems(text):
    words = re.findall(r"[\u0900-\u097F]+|[A-Za-z]+", text or "")
    out = []
    for w in words:
        wl = w.lower()
        if wl in _STOP:
            continue
        if _DEVA_RE.match(w):
            if len(w) >= 3:
                out.append(w[:4])
        elif len(w) >= 4:
            out.append(wl[:5])
    return out


def grounded_ratio(answer, context):
    """Fraction of the answer's content words (by 4/5-letter stem) that also occur in the context."""
    a = _content_stems(answer)
    if not a:
        return 0.0
    c = set(_content_stems(context))
    return sum(1 for s in a if s in c) / len(a)


# Specific food / herb / medicine names. The AI may NOT introduce any of these unless the verified
# context already contains it (the overlap ratio could not tell good answers from bad ones in testing).
_SPECIFIC_TERMS = (
    "मांसरस", "मांस", "मछली", "अंडा", "अंडे", "शराब", "मदिरा", "कॉफी", "पपीता", "अनानास", "हींग", "मेथी",
    "अजवाइन", "सौंफ", "अदरक", "लहसुन", "प्याज", "शहद", "घी", "घृत", "दही", "छाछ", "मक्खन", "गुड़", "खजूर",
    "अनार", "नारियल", "बादाम", "काढ़ा", "चूर्ण", "भस्म", "गुग्गुल", "अश्वगंधा", "शतावरी", "त्रिफला", "हल्दी",
    "केसर", "दालचीनी", "मिर्च", "खिचड़ी", "दलिया", "सत्तू", "मूंग", "उड़द", "तेल", "लौंग", "इलायची",
    "meat", "fish", "egg", "alcohol", "papaya", "pineapple", "honey", "ghee", "curd", "yogurt", "buttermilk",
    "ginger", "garlic", "turmeric", "saffron", "cinnamon", "fenugreek", "asafoetida", "ashwagandha",
    "shatavari", "triphala", "decoction", "powder", "almond", "dates", "coconut", "jaggery", "sesame",
)


def novel_terms(answer, context):
    a, c = (answer or "").lower(), (context or "").lower()
    return [t for t in _SPECIFIC_TERMS if t.lower() in a and t.lower() not in c]


# ---- extra gates added after the phone test (prompt echo, mixed language, off-topic) ----
_ECHO_PHRASES = ("केवल दिए गए संदर्भ", "संक्षेप में, 3 वाक्यों", "3 वाक्यों में उत्तर", "जानकारी उपलब्ध नहीं",
                 "answer briefly", "only from the given context", "information not available")


def _letters(text):
    deva = len(_DEVA_RE.findall(text or ""))
    latin = len(re.findall(r"[A-Za-z]", text or ""))
    return deva, latin


def language_mismatch(question, answer):
    """Answer must be in the question's language (no 'The first trimester में ...' mixtures)."""
    deva, latin = _letters(answer)
    tot = deva + latin
    if tot == 0:
        return False
    if question_is_hindi(question):
        return latin / tot > 0.15
    return deva / tot > 0.10


def echoes_prompt(question, answer):
    """True if the model repeated our instruction, the question, or answered with a question."""
    a = (answer or "").strip()
    al = a.lower()
    if any(p.lower() in al for p in _ECHO_PHRASES):
        return True
    q = " ".join((question or "").split())
    if len(q) >= 12 and q[: min(len(q), 24)].lower() in al:
        return True
    first = re.split(r"(?<=[।.?!])\s", a, maxsplit=1)[0] if a else ""
    return first.rstrip(") ").endswith("?")


UNGROUNDED_MAX = 0.10      # overlap with the verified context below this = off-topic

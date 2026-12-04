from helpers import build_prompt, clean_question, is_flagged, MAX_CONTEXT_WINDOW, MAX_NEW_TOKENS


class FakeTok:
    def __call__(self, text, add_special_tokens=False):
        return {"input_ids": text.split()}
    def decode(self, ids, skip_special_tokens=True):
        return " ".join(ids)

tok = FakeTok()
# dose / frequency detection
assert is_flagged("काढ़ा 10 मिली दिन में दो बार लें और आराम करें")
assert is_flagged("Take 2 tablets twice a day for relief of nausea")
assert is_flagged("लगभग ५ ग्राम चूर्ण लें, ऐसा सुझाव दिया गया है।")
assert is_flagged("short")
assert not is_flagged("गर्भावस्था में हल्का, ताज़ा और सुपाच्य भोजन लेना उचित माना गया है; अपने चिकित्सक से परामर्श करें।")
assert not is_flagged("In the fourth month the fetus attains stability and the mother may feel heavier; consult your physician.")
# prompt shape and budget
p = build_prompt(tok, "  आहार   कैसा हो?  ", "")
assert p == "<user> आहार कैसा हो? <assistant>", p
p = build_prompt(tok, "आहार कैसा हो?", "रिकॉर्ड एक")
assert p.startswith("<context> रिकॉर्ड एक <user>") and p.endswith("<assistant>"), p
big = " ".join(["शब्द"] * 5000)
p = build_prompt(tok, "प्रश्न?", big)
assert len(p.split()) <= MAX_CONTEXT_WINDOW - MAX_NEW_TOKENS, len(p.split())
assert len(clean_question("क" * 1000)) == 300
print("PASS: helpers")


from helpers import looks_copied, trim_to_sentence, style_suffix
assert looks_copied("पहली तिमाही में खान-पान?", "ठीक है। --- [CH-SHA-4-11] यह")
assert looks_copied("पहली तिमाही में खान-पान?", "यह है। In the third month, all organs and senses form in order.")
assert not looks_copied("पहली तिमाही में खान-पान?", "दूध और हल्का भोजन लें। चिकित्सक से पूछें।")
assert not looks_copied("what to eat?", "Eat light food and ask your doctor about any changes.")
assert trim_to_sentence("पहला वाक्य पूरा है। दूसरा वाक्य अधूरा") == "पहला वाक्य पूरा है।"
assert "संक्षेप" in style_suffix("पहली तिमाही?") and "briefly" in style_suffix("first trimester?")
print("PASS: quality helpers")


from helpers import script_kind, risky_answer, novel_terms, says_unavailable
ctx = "सादा, ठंडा किया हुआ दूध पीना चाहिए और सात्विक भोजन लेना चाहिए। साठी चावल दूध के साथ लेना बताया गया है।"
assert script_kind("Timahi me khaan paan kesa hona chahiye") == "hinglish"
assert script_kind("ulti ho rahi hai kya kare") == "hinglish"
assert script_kind("पहली तिमाही में खान-पान कैसा हो?") == "hindi"
assert script_kind("what to eat in first trimester?") == "english"
assert script_kind("I have pain in my legs") == "english"
assert script_kind("12345 ???") == "other"
assert risky_answer("गर्भ को योनि मार्ग से बाहर आ जाए, हस्तप्रवेश या औषधि") and not risky_answer("हल्का भोजन लें।")
assert novel_terms("मांसरस और घी के साथ चावल खिचड़ी खानी चाहिए।", ctx) == ["मांसरस", "मांस", "घी", "खिचड़ी"] or "मांसरस" in novel_terms("मांसरस और घी के साथ चावल खिचड़ी खानी चाहिए।", ctx)
assert novel_terms("दूध और चावल लें।", ctx) == []
assert says_unavailable("जानकारी उपलब्ध नहीं।")
print("PASS: gates")


from helpers import language_mismatch, echoes_prompt
echo = "गर्भावस्था में (चौथे माह के बाद) रक्तस्राव होने पर क्या करना चाहिए? (केवल दिए गए संदर्भ के आधार पर संक्षेप में उत्तर दें।)"
mixed = "The first trimester में गर्भिणी को मधुर, शीतल और तरल आहार लेना चाहिए क्योंकि यह गर्भाशय में स्थिरता प्रदान करता है।"
good_hi = "5वें महीने में दूध और घी से युक्त आहार लेना चाहिए।"
good_en = "In the first trimester, sweet, cooling and liquid food is advised. Please ask your physician."
assert echoes_prompt("पहली तिमाही में खान पान कैसा हो", echo)
assert not echoes_prompt("5वे महीने में क्या खाना चाहिए", good_hi)
assert language_mismatch("What should I eat in first trimester?", mixed)
assert not language_mismatch("What should I eat in first trimester?", good_en)
assert not language_mismatch("5वें महीने में क्या खाना चाहिए?", good_hi)
assert language_mismatch("पहली तिमाही में खान पान कैसा हो", "The first trimester में गर्भिणी को हल्का आहार लेना चाहिए। Eat light food always today.")
print("PASS: echo/mixed gates")

"""Key words and example questions of a document, calculated locally without the LLM."""
import re
from collections import Counter, defaultdict

from app.db import connect
from app.ingestion.service import get_chunks

MAX_WORDS = 60
MAX_QUESTIONS = 3
HEADING_BOOST = 3  # a word in a heading says more about the document

COMMON_WORDS = set(
    """
    chapter introduction percent summary conclusion million
    a about above according across actually after again against ago all almost along already also although always am
    among an and another any anyone anything are around as ask asked at away back be became because become been before
    began being below best better between both but by called came can cannot case cases certain clear clearly come comes
    common could day days did different do does doing done down during each early either else end enough especially etc
    even ever every everyone everything example examples far few figure find first five following for form found four
    from full further gave general get gets give given gives go goes going gone good got great had half has have having
    he help helps hence her here hers high him his how however i if important in include included includes including
    indeed instead into is it its itself just keep kind know known large last later least less let like likely little
    long look low made main mainly make makes making many may maybe me mean means might more most much must my name near
    nearly need needed needs never new next no none nor not note nothing now number of off often on once one only onto
    or order other others our out over own page part particular parts people per perhaps place point points possible
    put quite rather really receive receives right said same say says second section see seem seems seen set several
    shall she should show shown shows similar simple simply since small so some something sometimes still such table
    take taken takes tell ten than that the their them themselves then there therefore these they thing things this
    those though three through throughout thus time times to together too took toward towards two under unless until
    up upon us use used useful user uses using usually various very want was way ways we well went were what whatever
    when where whether which while who whole whom whose why will with within without word words work works would
    year years yes yet you your yours
    aap abhi agar aisa aise andar apna apne apni aur baad bahut bana banao bas bata bhai bhi bilkul chahiye dena dekho
    diya ek gaya gayi haan hain hamare hamein har hoga hogi hona hota hote hoti hue isko iska iske iski isliye jab
    jaisa jaise jata jate jati jisse jitna kaam kahan kaise karke karna karne karo karta karte karti kaun khud kisi
    kitna kiya kuch kyun lekin liya liye magar matlab mein mera mere meri mujhe nahi nahin nhi pehle phir raha rahe
    rahi saath sab sabhi sakta sakte sakti samajh sath sirf tarah tarha tera tere teri tha tha thi toh tumhara tumhare
    tumhe unka unke unki usko uska uske uski waha wahan wala wale wali warna woh yaha yahan yahi yani yeh
    """.split()
)

_TOKEN = re.compile(r"[^\W\d_]+(?:['’-][^\W\d_]+)*")


def _is_key(word: str) -> bool:
    """Leaves out common words, very short or very long words, and pieces of broken text."""
    lower = word.lower()
    if lower in COMMON_WORDS or "'" in word or "’" in word:
        return False
    if word.isupper():
        return 2 <= len(word) <= 6  # abbreviations such as DNA
    if not 4 <= len(word) <= 18 or re.search(r"[a-z][A-Z]", word):
        return False
    if word.isascii():
        # Broken words have no vowel, or the same letter three times.
        return bool(re.search(r"[aeiouy]", lower)) and not re.search(r"(.)\1\1", lower)
    return True


def _stem(word: str) -> str:
    """Joins simple plurals with their singular form, so a word is shown only once."""
    lower = word.lower()
    if lower.endswith("ies") and len(lower) > 5:
        return lower[:-3] + "y"
    if lower.endswith("s") and not lower.endswith(("ss", "us", "is")) and len(lower) > 4:
        return lower[:-1]
    return lower


def _unique_lines(document_id: str) -> list[str]:
    """Lines in reading order. Chunks overlap, so repeated lines are counted once."""
    seen, lines = set(), []
    for chunk in get_chunks(document_id):
        for line in chunk["lines"]:
            key = (chunk["page"], tuple(line["bbox"]), line["text"])
            if key not in seen:
                seen.add(key)
                lines.append(line["text"])
    return lines


def _titles(document_id: str) -> list[str]:
    with connect() as db:
        rows = db.execute(
            "SELECT title FROM topics WHERE document_id = ? ORDER BY position", (document_id,)
        ).fetchall()
    # Documents without headings have titles such as "Pages 1 to 3".
    return [row["title"] for row in rows if not re.fullmatch(r"Pages? \d+( to \d+)?", row["title"])]


def _runs(text: str) -> list[list[str]]:
    """Key words that stand next to each other, without a common word or punctuation between."""
    runs, current, end = [], [], None
    for match in _TOKEN.finditer(text):
        touching = end is not None and text[end : match.start()].strip(" \n") == ""
        if not touching and current:
            runs.append(current)
            current = []
        if _is_key(match.group()):
            current.append(match.group())
        elif current:
            runs.append(current)
            current = []
        end = match.end()
    return runs + ([current] if current else [])


def key_words(document_id: str, limit: int = MAX_WORDS) -> list[str]:
    """The most telling words and two-word phrases, best first."""
    titles = _titles(document_id)
    # A word split at the end of a line ("infor-" + "mation") is joined again.
    text = re.sub(r"([a-z])-\n([a-z])", r"\1\2", "\n".join(_unique_lines(document_id)))
    scores: Counter = Counter()
    forms: dict[tuple, Counter] = defaultdict(Counter)
    for source, weight in [(text, 1), *((title, HEADING_BOOST) for title in titles)]:
        for run in _runs(source):
            singles = [(word,) for word in run]
            for words in singles + list(zip(run, run[1:])):
                key = tuple(_stem(word) for word in words)
                scores[key] += weight
                forms[key][" ".join(words)] += 1

    ranked = []
    for key, score in scores.items():
        if len(key) == 2 and (score < 2 or key[0] == key[1]):
            continue  # one meeting of two words is not yet a phrase
        length = sum(map(len, key))
        ranked.append((score * (1.6 if len(key) == 2 else 1) * min(length, 12) ** 0.5, key))
    ranked.sort(key=lambda item: (-item[0], item[1]))

    chosen: list[str] = []
    uses: Counter = Counter()
    for _, key in ranked:
        # The same word may appear in at most two entries, for example alone and in a phrase.
        if any(uses[part] >= 2 for part in key):
            continue
        uses.update(key)
        chosen.append(_best_form(forms[key]))
        if len(chosen) == limit:
            break
    return chosen


def _best_form(forms: Counter) -> str:
    """Prefers a lower case form. Names stay capitalised because they have no other form."""
    lower = {form: count for form, count in forms.items() if form == form.lower()}
    return max((lower or forms).items(), key=lambda item: item[1])[0]


def example_questions(document_id: str, words: list[str]) -> list[str]:
    """Up to three questions built from the headings, or from key words without headings."""
    templates = ("Tell me about {}.", "Explain {}.", "What should I know about {}?")
    subjects = []
    for title in _titles(document_id):
        clean = re.sub(r"^(?:(?:chapter|section|unit|part)\s*)?\d+(?:\.\d+)*[.):]?\s+", "", title, flags=re.I).strip()
        if 3 <= len(clean) <= 60 and clean not in subjects:
            subjects.append(clean)
    # Headings of several words find the right passage more reliably than single words.
    longer = [subject for subject in subjects if " " in subject]
    if len(longer) >= MAX_QUESTIONS:
        subjects = longer
    if len(subjects) >= MAX_QUESTIONS:
        # Spread the choice over the whole document, not only its first pages.
        subjects = subjects[:: len(subjects) // MAX_QUESTIONS]
    else:
        subjects += [word for word in words if word not in subjects]
    return [
        subject if subject.endswith("?") else template.format(subject)
        for template, subject in zip(templates, subjects)
    ]


def get_overview(document_id: str) -> dict:
    words = key_words(document_id)
    return {"words": words, "questions": example_questions(document_id, words)}

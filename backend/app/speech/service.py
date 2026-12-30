"""Speaks a text with a local Piper voice and tells when every word and mouth shape comes."""
import base64
import io
import wave
from functools import lru_cache
from threading import Lock

from app.config import PROJECT_ROOT, get_settings

VOICES = PROJECT_ROOT / ".cache" / "voices"
SPEED = 1.06  # a little slower than normal speech, because a teacher explains
_lock = Lock()  # one voice, one text at a time

# Speech sounds (IPA) for each mouth shape of the character.
SHAPES = {
    "closed": "mbp", "ff": "fvʋ", "ll": "lɫθð", "sh": "ʃʒɹrɻ", "ss": "sztdnɾʔɲç", "eh": "eɛəɜɐʌɚɝkɡghŋx",
    "ah": "aæɑ", "ee": "iɪjᵻ", "oh": "oɔɒ", "oo": "uʊw",
}
SHAPE_OF = {sound: shape for shape, sounds in SHAPES.items() for sound in sounds}
HOLD = "ːˈˌʲ"  # signs for a long or stressed sound: the mouth keeps its shape


class VoiceError(Exception):
    """The local voice cannot be used. The browser then uses its own voice."""


@lru_cache(maxsize=1)
def _voice():
    from piper_tts import PiperVoice

    name = get_settings().voice
    if name.lower() == "off":
        raise VoiceError("The natural voice is switched off.")
    path = VOICES / f"{name}.onnx"
    if not path.exists():  # first use on a new computer: about 60 MB
        from huggingface_hub import hf_hub_download

        language, speaker, quality = name.split("-")
        folder = f"{language[:2]}/{language}/{speaker}/{quality}"
        for ending in (".onnx.json", ".onnx"):
            path = hf_hub_download("rhasspy/piper-voices", f"{folder}/{name}{ending}", local_dir=VOICES)
    return PiperVoice.load(path, include_alignments=True)


def warm_up() -> None:
    """Load the voice early. A problem here only means that the browser voice is used."""
    try:
        speak("Hello.")
    except VoiceError:
        pass


def _groups(alignments: list[tuple[str, int]]) -> list[dict]:
    """Collect the sounds between two pauses: start, length and mouth shapes, in samples."""
    groups, position, current = [], 0, None
    for sound, length in alignments:
        shape = SHAPE_OF.get(sound[0])
        if shape:
            if current is None:
                current = {"start": position, "length": 0, "mouth": []}
                groups.append(current)
            current["mouth"].append([shape, length])
            current["length"] = position + length - current["start"]
        elif sound not in HOLD:
            current = None
        elif current:
            current["mouth"][-1][1] += length
            current["length"] = position + length - current["start"]
        position += length
    return groups


def _match(words: list[str], groups: list[dict]) -> list[tuple[int, int, int, int]]:
    """Pair words with sound groups. The voice may join small words ("I am") or split numbers.

    Returns (first word, word count, first group, group count) for each pair, with the best fit in length.
    """
    # A digit is spoken as a word of its own, so it counts for about four letters.
    letters = [max(1, sum(4 if sign.isdigit() else sign.isalpha() for sign in word)) for word in words]
    sounds = [len(group["mouth"]) for group in groups]
    steps = [(1, 1), (2, 1), (3, 1), (4, 1), (1, 0)] + [(1, count) for count in range(2, 9)]
    best: dict[tuple[int, int], tuple[float, tuple]] = {(0, 0): (0.0, ())}
    for i in range(len(words)):
        for j in range(len(groups) + 1):
            if (i, j) not in best:
                continue
            cost, pairs = best[i, j]
            for take, used in steps:
                to = (i + take, j + used)
                if to[0] > len(words) or to[1] > len(groups):
                    continue
                gap = abs(sum(letters[i : to[0]]) * 0.85 - sum(sounds[j : to[1]]))
                price = cost + gap + (1.5 * (take + used - 2) if used else 6)
                if to not in best or price < best[to][0]:
                    best[to] = (price, (*pairs, (i, take, j, used)))
    return list(best.get((len(words), len(groups)), (0, ()))[1])


def word_timing(text: str, alignments: list[tuple[str, int]], rate: int) -> list[dict]:
    """Start and length in seconds, and the mouth shapes, for every word of the text."""
    words, groups = text.split(), _groups(alignments)
    result: list[dict] = []
    for first, count, at, used in _match(words, groups):
        if not used:  # a sign that is not spoken
            start = result[-1]["start"] + result[-1]["time"] if result else 0.0
            result.append({"start": round(start, 3), "time": 0.05, "mouth": []})
            continue
        start = groups[at]["start"]
        length = groups[at + used - 1]["start"] + groups[at + used - 1]["length"] - start
        mouth = [shape for group in groups[at : at + used] for shape in group["mouth"]]
        sizes = [len(word) for word in words[first : first + count]]
        passed = 0.0
        for size in sizes:  # words that are spoken as one group share its time
            share = size / sum(sizes)
            result.append({
                "start": round((start + passed * length) / rate, 3),
                "time": round(share * length / rate, 3),
                "mouth": mouth[round(passed * len(mouth)) : round((passed + share) * len(mouth))],
            })
            passed += share
    return result


@lru_cache(maxsize=64)
def speak(text: str) -> dict:
    """Return the sound (WAV, base64) and the timing of each word in it."""
    try:
        from piper_tts import SynthesisConfig

        with _lock:
            chunks = list(_voice().synthesize(text, SynthesisConfig(length_scale=SPEED), include_alignments=True))
    except VoiceError:
        raise
    except Exception as error:  # a missing file, a failed download or a broken voice
        raise VoiceError("The natural voice is not available on this computer.") from error
    if not chunks:
        raise VoiceError("There is nothing to say in this text.")
    rate = chunks[0].sample_rate
    alignments = [(item.phoneme, int(item.num_samples)) for chunk in chunks for item in chunk.phoneme_alignments or []]
    sound = io.BytesIO()
    with wave.open(sound, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        for chunk in chunks:
            out.writeframes(chunk.audio_int16_bytes)
    return {
        "audio": base64.b64encode(sound.getvalue()).decode(),
        "seconds": round(sum(len(chunk.audio_int16_array) for chunk in chunks) / rate, 3),
        "words": word_timing(text, alignments, rate),
    }

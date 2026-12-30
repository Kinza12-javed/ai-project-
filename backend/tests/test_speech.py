"""The voice: word times, mouth shapes and the answer when no voice is available."""
import base64

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.speech import service

RATE = 1000


def sounds(text: str, length: int = 100) -> list[tuple[str, int]]:
    return [(sound, length) for sound in text]


def test_every_word_gets_its_time_and_mouth():
    timing = service.word_timing("Blue water.", sounds("^bluː wɔːtə.$"), RATE)
    assert [word["start"] for word in timing] == [0.1, 0.6]
    assert timing[0]["time"] == 0.4
    assert [shape for shape, _ in timing[0]["mouth"]] == ["closed", "ll", "oo"]


def test_joined_words_share_the_time():
    timing = service.word_timing("I am here", sounds("aɪɐm hɪə"), RATE)
    assert len(timing) == 3
    assert timing[0]["start"] == 0
    assert 0 < timing[1]["start"] < timing[2]["start"] == 0.5


def test_numbers_may_have_many_sound_groups():
    timing = service.word_timing("In 2024 plants grew", sounds("ɪn twɛnti twɛnti fɔː plɑːnts ɡɹuː"), RATE)
    starts = [word["start"] for word in timing]
    assert len(timing) == 4 and starts == sorted(starts)
    assert timing[2]["start"] == 2.1


def test_signs_without_sound_do_not_break_the_order():
    timing = service.word_timing("Plants - and light", sounds("plɑːnts and laɪt"), RATE)
    assert len(timing) == 4
    assert [word["start"] for word in timing] == sorted(word["start"] for word in timing)


def test_missing_voice_is_reported(monkeypatch):
    def broken():
        raise service.VoiceError("The natural voice is switched off.")

    monkeypatch.setattr(service, "_voice", broken)
    reply = TestClient(app).post("/api/speech", json={"text": "Not spoken before."})
    assert reply.status_code == 503


@pytest.mark.skipif(not list(service.VOICES.glob("*.onnx")), reason="the voice file is not on this computer")
def test_real_voice_speaks():
    reply = TestClient(app).post("/api/speech", json={"text": "Leaves use sunlight, water and air."}).json()
    assert base64.b64decode(reply["audio"])[:4] == b"RIFF"
    assert 1 < reply["seconds"] < 6
    assert len(reply["words"]) == 6
    assert reply["words"][-1]["start"] < reply["seconds"]


def test_text_must_have_words():
    assert TestClient(app).post("/api/speech", json={"text": " ... "}).status_code == 422

// The teacher's voice. It speaks a text and reports every word as it is spoken.
// First choice is the natural voice of the backend. If it is not available, the voice of the browser speaks.
// Some browsers send no word events and some computers have no voice at all. In every case onWord is called
// for each word, so the mouth and the board always have a rhythm to follow.
import { getSpeech } from "./api.js";

const WOMEN = /aria|jenny|ava|emma|michelle|sonia|libby|natasha|clara|samantha|karen|moira|tessa|fiona|serena|zira|hazel|susan|heera|female|google us english/i;
const synth = window.speechSynthesis;
const ENDS = /[.!?]["')\]]*$/;

export function pickVoice(voices = synth?.getVoices() ?? []) {
  const english = voices.filter((voice) => /^en([-_]|$)/i.test(voice.lang));
  const score = (voice) => (WOMEN.test(voice.name) ? 4 : 0) + (/natural|online/i.test(voice.name) ? 2 : 0) + (/^en[-_]us/i.test(voice.lang) ? 1 : 0);
  return english.sort((a, b) => score(b) - score(a))[0] ?? null;
}

// Natural time for one word in milliseconds, with a rest after punctuation.
const wordTime = (word) => 130 + word.replace(/\W/g, "").length * 52;
const restTime = (word) => (ENDS.test(word) ? 420 : /[,;:]$/.test(word) ? 200 : 25);

const splitWords = (text) => [...text.matchAll(/\S+/g)].map((match) => ({ word: match[0], at: match.index }));

// The text is spoken sentence by sentence: the sound comes sooner, and Chrome can cut off long texts.
function sentenceEnd(words, from) {
  let end = from;
  while (end < words.length - 1 && end - from < 60 && !ENDS.test(words[end].word)) end += 1;
  return end + 1;
}

// Sound from the backend. Sentences are kept for a moment, so the next one can be prepared early.
const sounds = new Map();
let natural = true; // false after the backend said that it has no voice
function loadSound(text) {
  if (!natural || !/\w/.test(text)) return Promise.resolve(null);
  if (!sounds.has(text)) {
    if (sounds.size > 40) sounds.delete(sounds.keys().next().value);
    sounds.set(text, getSpeech(text).then((reply) => {
      const bytes = Uint8Array.from(atob(reply.audio), (letter) => letter.charCodeAt(0));
      return { url: URL.createObjectURL(new Blob([bytes], { type: "audio/wav" })), words: reply.words };
    }).catch(() => {
      natural = false;
      setTimeout(() => { natural = true; }, 60000); // try again later
      sounds.delete(text);
      return null;
    }));
  }
  return sounds.get(text);
}

export class Voice {
  constructor() {
    this.run = 0; // increases on every start and stop, so events of an older run are ignored
    this.muted = !synth;
  }

  // Makes the sound of the first sentence early, while the teacher still walks or thinks.
  prepare(text) {
    const words = splitWords(text);
    if (words.length) loadSound(this.sentence(words, 0, sentenceEnd(words, 0)));
  }

  sentence(words, from, to) {
    return words.slice(from, to).map((item) => item.word).join(" ");
  }

  // handlers: onWord({ word, index, at, time, mouth }), onEnd(), onSound(boolean)
  speak(text, handlers = {}) {
    this.stop();
    this.words = splitWords(text);
    this.handlers = handlers;
    this.next = 0;
    this.playFrom(0);
  }

  playFrom(index) {
    this.run += 1;
    this.paused = false;
    if (index >= this.words.length) return this.finish(this.run);
    return this.playSentence(index, sentenceEnd(this.words, index), this.run);
  }

  async playSentence(from, to, run) {
    this.next = from;
    const sound = await loadSound(this.sentence(this.words, from, to));
    if (run !== this.run) return;
    if (!sound) { this.browserSentence(from, to, run); return; }
    if (to < this.words.length) loadSound(this.sentence(this.words, to, sentenceEnd(this.words, to)));
    this.playSound(sound, from, to, run);
  }

  // Plays a prepared sentence and follows its clock, so words and mouth stay exactly in time.
  playSound(sound, from, to, run) {
    const audio = new Audio(sound.url);
    this.audio = audio;
    const follow = () => {
      if (run !== this.run) return;
      while (this.next < to && (sound.words[this.next - from]?.start ?? 0) <= audio.currentTime + 0.04) {
        const { time = 0.2, mouth = [] } = sound.words[this.next - from] ?? {};
        this.tell(this.next, time * 1000, mouth.map(([shape, weight]) => ({ shape, weight })));
      }
    };
    audio.onplay = () => { if (run === this.run) { this.handlers.onSound?.(true); clearInterval(this.timer); this.timer = setInterval(follow, 25); } };
    audio.onended = () => {
      if (run !== this.run) return;
      clearInterval(this.timer);
      while (this.next < to) this.tell(this.next, 90);
      this.playFrom(to);
    };
    const fail = () => { if (run === this.run && !this.paused) { clearInterval(this.timer); this.audio = null; this.browserSentence(this.next, to, run); } };
    audio.onerror = fail;
    audio.play().catch((problem) => problem.name !== "AbortError" && fail());
  }

  browserSentence(from, to, run) {
    this.next = from;
    const after = () => {
      if (run !== this.run) return;
      clearTimeout(this.timer);
      while (this.next < to) this.tell(this.next, 90);
      this.playFrom(to);
    };
    if (this.muted) {
      this.handlers.onSound?.(false);
      this.countWords(to, run, after);
      return;
    }
    const words = this.words.slice(from, to);
    const utterance = new SpeechSynthesisUtterance(words.map((item) => item.word).join(" "));
    const starts = [];
    words.reduce((position, item) => { starts.push(position); return position + item.word.length + 1; }, 0);
    utterance.voice = pickVoice();
    utterance.lang = utterance.voice?.lang ?? "en-US";
    utterance.rate = 0.98;
    let events = false;
    utterance.onstart = () => {
      if (run !== this.run) return;
      clearTimeout(this.timer);
      this.handlers.onSound?.(true);
      this.tell(from);
      // If no word events arrive, continue with estimated times.
      this.timer = setTimeout(() => !events && this.countWords(to, run), wordTime(words[0].word) + restTime(words[0].word) + 120);
    };
    utterance.onboundary = (event) => {
      if (run !== this.run || (event.name && event.name !== "word")) return;
      events = true;
      clearTimeout(this.timer);
      let index = starts.findLastIndex((start) => start <= event.charIndex);
      index = from + Math.max(0, index);
      while (this.next <= index) this.tell(this.next);
    };
    utterance.onend = after;
    utterance.onerror = () => {
      if (run !== this.run) return;
      this.muted = true; // go on without sound: the board and captions still work
      this.browserSentence(this.next, to, run);
    };
    // A voice that never starts must not stop the lesson.
    this.timer = setTimeout(() => {
      if (run !== this.run) return;
      this.muted = true;
      synth.cancel();
      this.browserSentence(this.next, to, run);
    }, 5000);
    this.utterance = utterance; // keep a reference: some browsers drop events otherwise
    synth.speak(utterance);
  }

  // Reports words at an estimated speed until `to`.
  countWords(to, run, after) {
    if (run !== this.run) return;
    if (this.next >= to) { after?.(); return; }
    const { word } = this.words[this.next];
    this.tell(this.next);
    this.timer = setTimeout(() => this.countWords(to, run, after), wordTime(word) + restTime(word));
  }

  tell(index, time, mouth) {
    if (index < this.next) return;
    this.next = index + 1;
    const item = this.words[index];
    this.handlers.onWord?.({ ...item, index, time: time ?? wordTime(item.word), mouth });
  }

  finish(run) {
    if (run !== this.run) return;
    this.run += 1;
    this.handlers.onEnd?.();
  }

  silence() {
    clearTimeout(this.timer); // also ends an interval
    this.audio?.pause();
    synth?.cancel();
  }

  pause() {
    if (this.paused || !this.words) return;
    this.paused = true;
    // The natural voice keeps its place in the sentence. The browser voice starts again at the last word.
    if (!this.audio || this.audio.ended) this.run += 1;
    this.silence();
  }

  resume() {
    if (!this.paused) return;
    if (this.audio && !this.audio.ended) {
      this.paused = false;
      this.audio.play().catch(() => {});
    } else this.playFrom(Math.max(0, this.next - 1));
  }

  stop() {
    this.run += 1;
    this.paused = false;
    this.words = null;
    this.silence();
    this.audio = null;
  }
}

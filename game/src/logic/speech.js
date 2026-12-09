// Azmoon's voice. Speech is a bonus: if the device has no voice for the language, or speech
// fails in any way, the game carries on silently.

const norm = (lang) => String(lang || '').toLowerCase().replace('_', '-');

/** Speaks `text` in `lang` ('ar' | 'en'). Returns true only when speech was started. */
export function say(text, lang, synth = globalThis.speechSynthesis, Utterance = globalThis.SpeechSynthesisUtterance) {
  try {
    if (!synth || !Utterance) return false;
    const voice = (synth.getVoices() || []).find((v) => norm(v.lang).startsWith(lang));
    if (!voice) return false;
    const u = new Utterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.pitch = 1.4;
    u.rate = 1.05;
    synth.cancel?.();
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

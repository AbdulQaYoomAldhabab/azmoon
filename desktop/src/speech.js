// Shared by the overlay (Azmoon talking) and the control panel (▶︎ preview buttons).
(function (root) {
  'use strict';

  /** Text the voice should read: emoji and pictographic symbols removed. */
  function speakable(text) {
    return String(text || '')
      .replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]/gu, '')
      .replace(/\p{So}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /** Installed voices for a language ("ar" / "en"), best first. */
  function voicesFor(lang) {
    const all = (root.speechSynthesis && root.speechSynthesis.getVoices()) || [];
    const score = (v) =>
      (/natural|neural|premium|enhanced|online/i.test(v.name) ? 4 : 0) +
      (/siri/i.test(v.voiceURI) ? 2 : 0) +
      (v.localService ? 1 : 0);
    return all
      .filter((v) => (v.lang || '').toLowerCase().replace('_', '-').startsWith(lang))
      .filter((v) => !/eloquence|speech\.synthesis/i.test(v.voiceURI))
      .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  }

  function pickVoice(lang, preferredURI) {
    const vs = voicesFor(lang);
    return vs.find((v) => v.voiceURI === preferredURI) || vs[0] || null;
  }

  /** Builds an utterance with Azmoon's voice settings, or null if no voice exists for the language. */
  function utterance(text, settings) {
    const spoken = speakable(text);
    if (!spoken) return null;
    const lang = settings.lang;
    const v = pickVoice(lang, (settings.voiceIDs || {})[lang]);
    if (!v) return null;
    const u = new SpeechSynthesisUtterance(spoken);
    u.voice = v;
    u.lang = v.lang;
    u.pitch = Math.max(0, Math.min(2, settings.pitch));
    u.rate = Math.max(0.1, Math.min(4, settings.rate * 2)); // 0.5 on the Mac scale = normal speed
    u.volume = 0.9;
    return u;
  }

  function speakNow(text, settings) {
    const u = utterance(text, settings);
    if (!u) return false;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    return true;
  }

  // Chromium loads voices asynchronously; poke it early.
  if (root.speechSynthesis) root.speechSynthesis.getVoices();

  root.AzSpeech = { speakable, voicesFor, pickVoice, utterance, speakNow };
})(this);

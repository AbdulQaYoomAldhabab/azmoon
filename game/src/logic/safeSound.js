/** Plays a sound only if it loaded, and never lets a sound problem stop the game. */
export function safePlay(sound, audioCache, key, config) {
  try {
    if (!audioCache.exists(key)) return false;
    sound.play(key, config);
    return true;
  } catch {
    return false;
  }
}

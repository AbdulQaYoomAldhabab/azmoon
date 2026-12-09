// The few words the game shows. Gameplay itself uses icons only.
export const STRINGS = {
  en: {
    title: "Azmoon's Skull Chase",
    play: 'Play',
    next: 'Next',
    levels: 'Levels',
    turnDevice: 'Turn your device',
    start: ['Hey! My head!', 'Come back, head!', 'Not again!', 'Oops, lost it!', 'Wait for me!'],
    catch: ['Got it!', 'Phew!', "Head's back on!", 'Ta-da!', 'Gotcha!'],
  },
  ar: {
    title: 'عَظْمون يطارد راسه',
    play: 'العب',
    next: 'التالي',
    levels: 'المراحل',
    turnDevice: 'لفّ الجهاز',
    start: ['يا راسي! ارجع!', 'راسي طار!', 'مو كل مرة!', 'وين رايح؟!', 'استنّاني!'],
    catch: ['مسكته!', 'الحمد لله!', 'رجع راسي!', 'تادا!', 'أخيرًا!'],
  },
};

export function pickDefaultLang(languages) {
  const first = Array.isArray(languages) && languages.length ? String(languages[0]) : '';
  return first.toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

export function t(lang, key) { return (STRINGS[lang] ?? STRINGS.en)[key]; }

export function randomLine(lang, key) {
  const lines = t(lang, key);
  return lines[Math.floor(Math.random() * lines.length)];
}

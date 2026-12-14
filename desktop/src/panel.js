// Control panel: the same two tabs as the Mac popover (moves & settings, speech & voice).
'use strict';
const api = window.azmoon;
const $ = (id) => document.getElementById(id);
let S = null;                 // state from the main process
let tab = 0;
let lineId = Catalog.lines.find((l) => l.id === 'poke') ? 'poke' : Catalog.lines[0].id;

const L = (ar, en) => (S && S.settings.lang === 'en' ? en : ar);
const HOTKEY = () => (S && S.platform === 'darwin' ? '⌃⌥⌘B' : 'Ctrl+Alt+B');
const INTERVALS = [[5, '5s', '٥ث'], [15, '15s', '١٥ث'], [60, '1m', '١د'], [300, '5m', '٥د'], [900, '15m', '١٥د'], [3600, '1h', '١س']];

function setText(id, ar, en) { $(id).textContent = L(ar, en); }

function renderStatic() {
  const s = S.settings;
  document.documentElement.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = s.lang;
  setText('title', 'عَظْمون', 'Azmoon');
  setText('tagline', 'هيكل عظمي مشاغب يطلع لك كل شوي عشان يكسر مود الشغل الطويل.', 'A cheeky skeleton who pops up now and then to break up long work sessions.');
  setText('hint', 'اضغط عليه يضحك، امسكه واسحبه وارميه 😈', 'Click him to tickle, drag him around and throw him 😈');
  $('hotkey').textContent = L('إيقاف/تشغيل سريع من أي مكان:', 'Quick on/off from anywhere:') + '  ⁦' + HOTKEY() + '⁩';
  setText('tabMoves', '🎬 الحركات والإعدادات', '🎬 Moves & settings');
  setText('tabSpeech', '🗣️ الكلام والصوت', '🗣️ Speech & voice');
  setText('everyLabel', 'يطلع كل:', 'Appears every:');
  setText('sizeLabel', 'الحجم:', 'Size:');
  setText('orderLabel', 'الترتيب:', 'Order:');
  setText('orderRandomL', 'عشوائي', 'Random');
  setText('orderSeqL', 'بالترتيب', 'In order');
  setText('sfxL', 'مؤثرات صوتية', 'Sound effects');
  setText('voiceL', 'يتكلّم', 'Talks');
  setText('bubblesL', 'فقاعات الكلام', 'Text bubbles');
  setText('loginL', 'يشتغل مع بداية الجهاز', 'Open at login');
  setText('keepAwakeL', 'خلّي الجهاز صاحي دايماً (بدون نوم)', 'Keep the device awake (never sleep)');
  $('keepAwakeRow').title = L('الشاشة والجهاز ما ينامون طول ما عَظْمون مفتوح. قفل غطاء اللابتوب ينوّمه عادي.',
    'The screen and the computer stay awake while Azmoon is open. Closing a laptop lid still sleeps it.');
  setText('selAll', 'اختر الكل', 'Select all');
  setText('selNone', 'إلغاء الكل', 'Select none');
  setText('playAll', '▶︎ جرّب الكل بالتتابع', '▶︎ Play them all');
  setText('noneWarn', '', '');
  setText('voiceLabel', 'الصوت:', 'Voice:');
  setText('listen', '▶︎ اسمع', '▶︎ Listen');
  setText('pitchLabel', 'حدّة الصوت:', 'Pitch:');
  setText('rateLabel', 'السرعة:', 'Speed:');
  setText('openVoices', 'افتح إعدادات الأصوات', 'Open voice settings');
  setText('situationLabel', 'الموقف:', 'Situation:');
  setText('resetLine', '↺ استرجاع الافتراضي', '↺ Restore defaults');
  setText('addPhrase', '＋ عبارة', '＋ Phrase');
  setText('caption', 'السطر الأول: اللي يطلع في الفقاعة. السطر الثاني (اختياري): كيف ينطقها، مثلًا اكتبها بالتشكيل.',
    'Top line: what shows in the bubble. Second line (optional): how to say it, e.g. spell it out phonetically.');
  setText('playNow', '✨ حركة الحين', '✨ Do something now');
  setText('footHint', 'زر الفأرة الأيمن على أيقونة الراس = قائمة سريعة', 'Right-click the tray head = quick menu');
  setText('quit', 'خروج', 'Quit');
  for (const b of $('langSeg').children) b.classList.toggle('on', b.dataset.lang === s.lang);
  for (const b of document.querySelectorAll('.tabs button')) b.classList.toggle('on', +b.dataset.tab === tab);
  $('moves').hidden = tab !== 0;
  $('speech').hidden = tab !== 1;
}

function renderMoves() {
  const s = S.settings;
  $('running').checked = s.running;
  $('runningLabel').textContent = s.running ? L('شغّال 💀', 'Awake 💀') : L('نايم 💤', 'Asleep 💤');
  const seg = $('intervalSeg');
  seg.replaceChildren(...INTERVALS.map(([v, en, ar]) => {
    const b = document.createElement('button');
    b.textContent = L(ar, en);
    b.classList.toggle('on', s.interval === v);
    b.onclick = () => api.set('interval', v);
    return b;
  }));
  $('size').value = s.size;
  $('sizeVal').textContent = String(Math.round(s.size));
  $('orderRandom').checked = s.shuffle;
  $('orderSeq').checked = !s.shuffle;
  $('sfx').checked = s.sfx;
  $('voice').checked = s.voice;
  $('bubbles').checked = s.bubbles;
  $('loginItem').checked = S.loginItem;
  $('keepAwake').checked = !!s.keepAwake;
  $('movesTitle').textContent = `${L('الحركات', 'Moves')} (${s.enabled.length}/${Catalog.moves.length})`;
  $('grid').replaceChildren(...Catalog.moves.map((m) => {
    const row = document.createElement('div');
    row.className = 'move';
    const lab = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = s.enabled.includes(m.id);
    cb.onchange = () => {
      const set = new Set(S.settings.enabled);
      if (cb.checked) set.add(m.id); else set.delete(m.id);
      api.set('enabled', Catalog.moves.map((x) => x.id).filter((id) => set.has(id)));
    };
    lab.append(cb, document.createTextNode(` ${m.emoji}  ${m[s.lang]}`));
    const tryB = document.createElement('button');
    tryB.textContent = L('جرّب', 'Try');
    tryB.onclick = () => api.play(m.id);
    row.append(lab, tryB);
    return row;
  }));
  $('noneWarn').textContent = s.enabled.length ? '' : L('اختر حركة وحدة على الأقل عشان يطلع عَظْمون 🙂', 'Pick at least one move so Azmoon can show up 🙂');
}

function renderVoices() {
  const s = S.settings;
  const vs = AzSpeech.voicesFor(s.lang);
  const cur = (s.voiceIDs || {})[s.lang] || '';
  const sel = $('voiceSel');
  const auto = new Option(L('تلقائي (أفضل صوت مثبّت)', 'Automatic (best installed)'), '');
  sel.replaceChildren(auto, ...vs.map((v) => new Option(`${v.name} (${v.lang})`, v.voiceURI)));
  sel.value = vs.some((v) => v.voiceURI === cur) ? cur : '';
  $('pitch').value = s.pitch;
  $('pitchVal').textContent = Number(s.pitch).toFixed(1);
  $('rate').value = s.rate;
  const none = vs.length === 0;
  $('voiceWarnRow').hidden = !none;
  $('voiceWarn').textContent = none
    ? L('⚠️ ما فيه صوت مثبّت لهاللغة. ثبّت صوت من إعدادات الكلام في النظام، وبعدين افتح عَظْمون من جديد.',
        '⚠️ No voice is installed for this language. Add one in the system speech settings, then restart Azmoon.')
    : L('⚠️ الصوت المثبّت بسيط. نزّل صوت محسّن من إعدادات الأصوات واختره هنا.',
        '⚠️ Only a basic voice is installed. Download an enhanced voice in the voice settings, then pick it here.');
}

function phraseList() { return (S.phrases[S.settings.lang] || {})[lineId] || []; }

function renderPhrases(force) {
  const s = S.settings;
  const sel = $('lineSel');
  sel.replaceChildren(...Catalog.lines.map((l) => new Option(l[s.lang], l.id)));
  sel.value = lineId;
  $('resetLine').hidden = !(S.custom[s.lang] && S.custom[s.lang][lineId]);
  const list = $('phraseList');
  if (!force && list.contains(document.activeElement)) return;   // don't yank the field you're typing in
  const items = phraseList();
  list.replaceChildren(...items.map((p, i) => {
    const row = document.createElement('div');
    row.className = 'phrase';
    const fields = document.createElement('div');
    fields.className = 'fields';
    const t = document.createElement('input');
    t.value = p.text;
    t.dir = 'auto';
    const sp = document.createElement('input');
    sp.className = 'say';
    sp.value = p.speech || '';
    sp.dir = 'auto';
    sp.placeholder = L('طريقة النطق (اختياري)', 'Pronunciation (optional)');
    const commit = () => {
      const next = phraseList().map((x) => ({ ...x }));
      next[i] = { text: t.value, speech: sp.value };
      api.setPhrases(s.lang, lineId, next);
    };
    t.onchange = commit; sp.onchange = commit;
    fields.append(t, sp);
    const play = document.createElement('button');
    play.textContent = '▶︎';
    play.title = L('اسمع', 'Listen');
    play.onclick = () => AzSpeech.speakNow((sp.value || '').trim() ? sp.value : t.value, S.settings);
    const del = document.createElement('button');
    del.textContent = '🗑';
    del.onclick = () => { const next = phraseList().filter((_, j) => j !== i); api.setPhrases(s.lang, lineId, next); };
    row.append(fields, play, del);
    return row;
  }));
}

function render(force) {
  if (!S) return;
  renderStatic();
  renderMoves();
  renderVoices();
  renderPhrases(force);
}

// ───────────── events ─────────────

$('langSeg').onclick = (e) => { const l = e.target.dataset && e.target.dataset.lang; if (l) api.set('lang', l); };
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => { tab = +b.dataset.tab; render(true); };
$('running').onchange = (e) => api.set('running', e.target.checked);
$('size').oninput = (e) => { $('sizeVal').textContent = e.target.value; };
$('size').onchange = (e) => api.set('size', +e.target.value);
$('orderRandom').onchange = () => api.set('shuffle', true);
$('orderSeq').onchange = () => api.set('shuffle', false);
$('sfx').onchange = (e) => api.set('sfx', e.target.checked);
$('voice').onchange = (e) => api.set('voice', e.target.checked);
$('bubbles').onchange = (e) => api.set('bubbles', e.target.checked);
$('loginItem').onchange = (e) => api.set('loginItem', e.target.checked);
$('keepAwake').onchange = (e) => api.set('keepAwake', e.target.checked);
$('selAll').onclick = () => api.set('enabled', Catalog.moves.map((m) => m.id));
$('selNone').onclick = () => api.set('enabled', []);
$('playAll').onclick = () => api.playAll();
$('voiceSel').onchange = (e) => api.set('voiceIDs', { ...(S.settings.voiceIDs || {}), [S.settings.lang]: e.target.value || undefined });
$('listen').onclick = () => {
  const p = phraseList()[0] || { text: L('أهلًا، أنا عَظْمون!', "Hi, I'm Azmoon!") };
  AzSpeech.speakNow((p.speech || '').trim() ? p.speech : p.text, S.settings);
};
$('pitch').oninput = (e) => { $('pitchVal').textContent = Number(e.target.value).toFixed(1); };
$('pitch').onchange = (e) => api.set('pitch', +e.target.value);
$('rate').onchange = (e) => api.set('rate', +e.target.value);
$('openVoices').onclick = () => api.openVoiceSettings();
$('lineSel').onchange = (e) => { lineId = e.target.value; render(true); };
$('resetLine').onclick = () => api.resetPhrases(S.settings.lang, lineId);
$('addPhrase').onclick = () => api.setPhrases(S.settings.lang, lineId, [...phraseList(), { text: '', speech: '' }]);
$('playNow').onclick = () => api.playNow();
$('quit').onclick = () => api.quit();

api.onState((s) => { S = s; render(false); });
if (window.speechSynthesis) speechSynthesis.onvoiceschanged = () => S && renderVoices();
api.getState().then((s) => {
  S = s;
  if (new URLSearchParams(location.search).get('tab') === '1') tab = 1;
  render(true);
});

// Azmoon for Windows (and any Electron platform): tray icon, control panel, scheduler and the overlay stage.
'use strict';
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, globalShortcut, nativeImage, shell, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');
const Catalog = require('./src/catalog.js');

const IS_MAC = process.platform === 'darwin';
const ASSETS = path.join(__dirname, 'assets');
const ALL_ACTS = Catalog.moves.map((m) => m.id);

if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0); }
app.setAppUserModelId('dev.local.azmoon');
if (IS_MAC && app.dock) app.dock.hide();

// ───────────── settings & phrases (JSON files in the user data folder) ─────────────

const dataFile = (n) => path.join(app.getPath('userData'), n);
const readJSON = (n, fallback) => { try { return JSON.parse(fs.readFileSync(dataFile(n), 'utf8')); } catch { return fallback; } };
const writeJSON = (n, v) => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(dataFile(n), JSON.stringify(v, null, 1)); } catch (e) { console.error(e); } };

let settings, custom;
function loadSettings() {
  const sysLang = (app.getLocale() || 'ar').toLowerCase().startsWith('ar') ? 'ar' : 'en';
  const defaults = { running: true, interval: 5, size: 220, shuffle: true, sfx: true, voice: true, bubbles: true,
    enabled: ALL_ACTS, lang: sysLang, voiceIDs: {}, pitch: 1.3, rate: 0.5, knownActs: ALL_ACTS, seenPanel: false, keepAwake: false };
  settings = Object.assign({}, defaults, readJSON('settings.json', {}));
  const fresh = ALL_ACTS.filter((a) => !settings.knownActs.includes(a));   // moves added in a newer version start on
  settings.enabled = [...new Set([...settings.enabled, ...fresh])].filter((a) => ALL_ACTS.includes(a));
  settings.knownActs = ALL_ACTS;
  custom = readJSON('phrases.json', {});
  writeJSON('settings.json', settings);
}

const L = (ar, en) => (settings.lang === 'ar' ? ar : en);

function resolvedPhrases() {
  const out = {};
  for (const lang of ['ar', 'en']) {
    out[lang] = {};
    for (const l of Catalog.lines) out[lang][l.id] = (custom[lang] && custom[lang][l.id]) || Catalog.defaults[lang][l.id] || [];
  }
  return out;
}

// While on, the screen and the computer never go to sleep from sitting idle.
let awakeId = null;
function applyKeepAwake() {
  const on = !!settings.keepAwake;
  if (on && awakeId === null) awakeId = powerSaveBlocker.start('prevent-display-sleep');
  else if (!on && awakeId !== null) { powerSaveBlocker.stop(awakeId); awakeId = null; }
}

function loginItem() { try { return app.getLoginItemSettings().openAtLogin; } catch { return false; } }

function state() {
  return { settings, custom, phrases: resolvedPhrases(), loginItem: loginItem(), platform: process.platform };
}

function broadcast() {
  for (const win of [overlay, panel]) if (win && !win.isDestroyed()) win.webContents.send('state', state());
}

// ───────────── overlay stage ─────────────

let overlay, overlayReady = false, playing = false, pending = null, lastAct = null, orderIndex = 0, demo = null;

function createOverlay() {
  const d = screen.getPrimaryDisplay();
  overlay = new BrowserWindow({
    ...d.bounds, transparent: true, frame: false, resizable: false, movable: false, focusable: false,
    skipTaskbar: true, hasShadow: false, alwaysOnTop: true, show: false, fullscreenable: false,
    enableLargerThanScreen: true, backgroundColor: '#00000000',
    webPreferences: { preload: path.join(__dirname, 'preload-overlay.js'), backgroundThrottling: false },
  });
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.loadFile(path.join(__dirname, 'src/overlay.html'));
}

function pick() {
  const acts = ALL_ACTS.filter((a) => settings.enabled.includes(a));
  if (!acts.length) return null;
  if (settings.shuffle) {
    const pool = acts.length > 1 ? acts.filter((a) => a !== lastAct) : acts;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  orderIndex %= acts.length;
  return acts[orderIndex++];
}

function play(act) {
  clearTimeout(pending);
  if (!overlayReady) { pending = setTimeout(() => play(act), 300); return; }
  lastAct = act;
  playing = true;
  const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());   // follow the mouse to its screen
  overlay.setBounds(d.bounds);
  const floor = (d.bounds.y + d.bounds.height) - (d.workArea.y + d.workArea.height);   // stand on the taskbar
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.showInactive();
  overlay.setAlwaysOnTop(true, 'screen-saver');
  overlay.webContents.send('play', { act, geo: { floor: Math.max(0, floor) } });
}

function scheduleNext() {
  clearTimeout(pending);
  if (!settings.running) return;
  pending = setTimeout(() => {
    if (!settings.running) return;
    const a = pick();
    if (a) play(a); else scheduleNext();
  }, settings.interval * 1000);
}

function stopStage() {
  clearTimeout(pending);
  demo = null;
  playing = false;
  if (overlay && !overlay.isDestroyed()) { overlay.webContents.send('stop'); overlay.hide(); }
}

function setRunning(on) {
  settings.running = on;
  writeJSON('settings.json', settings);
  updateTray();
  if (on) play(pick() || 'peekBottom'); else stopStage();
  broadcast();
}

// ───────────── tray & menu ─────────────

let tray;
function trayImage() {
  const img = nativeImage.createFromPath(path.join(ASSETS, 'head.png'));
  return img.resize({ width: IS_MAC ? 20 : 16, height: IS_MAC ? 20 : 16, quality: 'best' });
}

function updateTray() {
  if (!tray) return;
  tray.setToolTip(settings.running ? L('عَظْمون شغّال', 'Azmoon is awake') : L('عَظْمون نايم', 'Azmoon is asleep'));
}

function buildMenu() {
  const hk = IS_MAC ? 'Ctrl+Alt+Cmd+B' : 'Ctrl+Alt+B';
  return Menu.buildFromTemplate([
    { label: settings.running ? L('⏸  نوّم عَظْمون (إيقاف)', '⏸  Put Azmoon to sleep') : L('▶️  صحّي عَظْمون (تشغيل)', '▶️  Wake Azmoon up'),
      accelerator: hk, registerAccelerator: false, click: () => setRunning(!settings.running) },
    { label: L('✨  حركة الحين', '✨  Do something now'), click: () => { const a = pick(); if (a) play(a); } },
    { label: L('🎬  جرّب حركة', '🎬  Try a move'), submenu: Catalog.moves.map((m) => ({
      label: `${m.emoji}  ${m[settings.lang]}`, type: 'checkbox', checked: settings.enabled.includes(m.id), click: () => play(m.id) })) },
    { label: L('⚙️  لوحة التحكم…', '⚙️  Control panel…'), click: () => showPanel() },
    { type: 'separator' },
    { label: L('خروج', 'Quit'), click: () => quit() },
  ]);
}

function createTray() {
  tray = new Tray(trayImage());
  tray.on('click', () => togglePanel());
  tray.on('right-click', () => tray.popUpContextMenu(buildMenu()));
  updateTray();
}

// ───────────── control panel ─────────────

let panel, quitting = false;
const PANEL_W = 640, PANEL_H = 760;

function createPanel() {
  panel = new BrowserWindow({
    width: PANEL_W, height: PANEL_H, show: false, resizable: false, maximizable: false, minimizable: false,
    fullscreenable: false, autoHideMenuBar: true, title: 'Azmoon', skipTaskbar: false,
    icon: path.join(ASSETS, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload-panel.js') },
  });
  panel.setMenuBarVisibility(false);
  panel.loadFile(path.join(__dirname, 'src/panel.html'));
  panel.on('close', (e) => { if (!quitting) { e.preventDefault(); panel.hide(); } });
}

function placePanel() {
  const tb = tray ? tray.getBounds() : null;
  const pt = tb && tb.width ? { x: tb.x + tb.width / 2, y: tb.y + tb.height / 2 } : screen.getCursorScreenPoint();
  const wa = screen.getDisplayNearestPoint(pt).workArea;
  const [pw, ph] = panel.getSize();
  const x = Math.round(Math.min(Math.max(pt.x - pw / 2, wa.x + 8), wa.x + wa.width - pw - 8));
  const y = pt.y < wa.y + wa.height / 2 ? wa.y + 8 : wa.y + wa.height - ph - 8;
  panel.setPosition(x, Math.round(y));
}

function showPanel() { placePanel(); panel.show(); panel.focus(); }
function togglePanel() { if (panel.isVisible() && panel.isFocused()) panel.hide(); else showPanel(); }

function quit() { quitting = true; app.quit(); }

// ───────────── IPC ─────────────

ipcMain.on('overlay-ready', () => { overlayReady = true; overlay.webContents.send('state', state()); });
ipcMain.on('set-ignore', (_e, v) => { if (overlay && !overlay.isDestroyed()) overlay.setIgnoreMouseEvents(!!v, { forward: true }); });
ipcMain.on('act-done', () => {
  playing = false;
  if (overlay && !overlay.isDestroyed()) overlay.hide();
  if (demo) {
    const next = demo.shift();
    if (next) { setTimeout(() => play(next), 600); return; }
    demo = null;
  }
  scheduleNext();
});

ipcMain.handle('get-state', () => state());
ipcMain.on('set', (_e, key, value) => {
  if (key === 'loginItem') { try { app.setLoginItemSettings({ openAtLogin: !!value }); } catch {} broadcast(); return; }
  if (key === 'running') { setRunning(!!value); return; }
  settings[key] = value;
  writeJSON('settings.json', settings);
  if (key === 'interval' && !playing) scheduleNext();
  if (key === 'lang') updateTray();
  if (key === 'keepAwake') applyKeepAwake();
  broadcast();
});
ipcMain.on('play', (_e, act) => { demo = null; play(act); });
ipcMain.on('play-now', () => { demo = null; const a = pick(); if (a) play(a); });
ipcMain.on('play-all', () => { demo = ALL_ACTS.slice(1); play(ALL_ACTS[0]); });
ipcMain.on('phrases-set', (_e, lang, line, list) => {
  custom[lang] = custom[lang] || {};
  custom[lang][line] = list;
  writeJSON('phrases.json', custom);
  broadcast();
});
ipcMain.on('phrases-reset', (_e, lang, line) => {
  if (custom[lang]) delete custom[lang][line];
  writeJSON('phrases.json', custom);
  broadcast();
});
ipcMain.on('open-voice-settings', () => {
  shell.openExternal(IS_MAC ? 'x-apple.systempreferences:com.apple.Accessibility-Settings.extension?SpokenContent' : 'ms-settings:speech');
});
ipcMain.on('quit', () => quit());

// ───────────── startup ─────────────

app.on('second-instance', () => showPanel());
app.on('window-all-closed', (e) => e.preventDefault());
app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => globalShortcut.unregisterAll());

app.whenReady().then(() => {
  loadSettings();
  applyKeepAwake();
  createOverlay();
  createTray();
  createPanel();
  globalShortcut.register(IS_MAC ? 'Control+Alt+Command+B' : 'Control+Alt+B', () => setRunning(!settings.running));

  const args = process.argv;
  const i = args.indexOf('--play');
  if (i >= 0 && args[i + 1]) {
    setTimeout(() => play(args[i + 1]), 800);
    return;
  }
  if (!settings.seenPanel || args.includes('--panel')) {
    settings.seenPanel = true;
    writeJSON('settings.json', settings);
    panel.once('ready-to-show', () => showPanel());
  }
  if (settings.running) setTimeout(() => play(pick() || 'peekBottom'), 800);
});

import Phaser from 'phaser';
import { GAME, PHYSICS, TRIP, AZMOON } from '../config.js';
import { LEVELS } from '../logic/levels.js';
import { JumpController } from '../logic/jumpInput.js';
import { ChaseFlow } from '../logic/chaseFlow.js';
import { OBSTACLES } from '../game/obstacles.js';
import { AZ_SCALE } from '../game/az.js';
import Backdrop from '../game/Backdrop.js';
import Player, { PLAYER_X } from '../game/Player.js';
import BoneScatter from '../game/BoneScatter.js';
import Skull from '../game/Skull.js';
import IntroProp from '../game/IntroProp.js';
import Hud from '../game/Hud.js';
import Bubble from '../game/Bubble.js';
import { starsForTrips } from '../logic/stars.js';
import { saveLevelResult } from '../logic/progress.js';
import { randomLine } from '../logic/i18n.js';
import { say } from '../logic/speech.js';
import { getLang, getProgress, setProgress, soundOn, applySound, playSfx } from '../game/ui.js';

const SPAWN_AHEAD = 1400;
const MAX_STEP_MS = 50;     // a long frame (tab switch, slow device) never becomes a giant leap
const FINISH_BEFORE = 300;  // the catch sequence starts this far before level.length
const TREE_AFTER = 700;     // the tree stands this far past level.length
const SKULL_REST = 100;     // where the skull stops, in front of the tree
const CATCH_REACH = 60;     // how close he gets before picking the skull up
const HEAD_Y = (AZMOON.baselineY - 100) * AZ_SCALE; // height of his head above the ground

export default class ChaseScene extends Phaser.Scene {
  constructor() { super('Chase'); }

  init(data) { this.levelIndex = Phaser.Math.Clamp(data?.levelIndex ?? 0, 0, LEVELS.length - 1); }

  create() {
    this.level = LEVELS[this.levelIndex];
    this.flow = new ChaseFlow(TRIP);
    this.jumper = new JumpController(PHYSICS);
    this.clock = 0;      // gameplay time in ms; stands still while paused
    this.distance = 0;   // px run so far
    this.nextObstacle = 0;
    this.obstacles = [];
    this.treeX = this.level.length + TREE_AFTER;
    this.tree = null;
    this.catching = false;

    this.backdrop = new Backdrop(this);
    this.player = new Player(this);
    this.skull = new Skull(this);
    this.scatter = new BoneScatter(this);

    this.bubble = new Bubble(this);
    this.hud = new Hud(this);
    this.hud.setLevel(this.level.id);
    this.hud.onPause(() => this.pauseGame());
    this.lang = getLang(this);
    applySound(this);

    // a tap on a button (pause) is not a jump
    // every finger is its own press, so a resting thumb never swallows a tap
    this.input.on('pointerdown', (p, over) => { if (!over.length) this.jumper.press(this.clock, `p${p.id}`); });
    this.input.on('pointerup', (p) => this.jumper.release(this.clock, `p${p.id}`));
    this.input.on('pointerupoutside', (p) => this.jumper.release(this.clock, `p${p.id}`));
    const kb = this.input.keyboard;
    for (const code of ['SPACE', 'UP']) {
      const key = kb.addKey(code);
      key.on('down', () => this.jumper.press(this.clock, code));
      key.on('up', () => this.jumper.release(this.clock, code));
    }

    for (const code of ['ESC', 'P']) kb.addKey(code).on('down', () => this.pauseGame());

    // pause when the kid leaves: another app, another tab, or the device turned upright
    const onHidden = () => { if (document.hidden) this.pauseGame(); };
    const onBlur = () => this.pauseGame();
    const portrait = window.matchMedia('(orientation: portrait)');
    const onTurn = () => { if (portrait.matches) this.pauseGame(); };
    document.addEventListener('visibilitychange', onHidden);
    this.game.events.on(Phaser.Core.Events.BLUR, onBlur);
    portrait.addEventListener('change', onTurn);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHidden);
      this.game.events.off(Phaser.Core.Events.BLUR, onBlur);
      portrait.removeEventListener('change', onTurn);
    });

    this.startIntro();
    if (portrait.matches) this.pauseGame();
    if (import.meta.env.DEV) window.__chase = this;
  }

  sfx(key, volume = 1) { playSfx(this, key, volume); }

  /** Azmoon says a short line: a bubble, plus his voice when one is available. */
  speak(kind) {
    const line = randomLine(this.lang, kind);
    this.bubble.show(line, this.lang, PLAYER_X + 150, GAME.groundY - HEAD_Y - 150);
    if (soundOn(this)) say(line, this.lang);
  }

  // ───────── pause ─────────

  pauseGame() {
    if (this.flow.paused || this.flow.state === 'done' || !this.scene.isActive()) return;
    this.flow.setPaused(true, this.clock);
    this.jumper.releaseAll();
    this.scene.pause();
    this.scene.launch('Pause');
  }

  resumeGame() {
    if (!this.flow.paused) return;
    this.flow.setPaused(false, this.clock);
    this.scene.resume();
  }

  // ───────── intro: he jogs in with his head on, something knocks it off ─────────

  startIntro() {
    this.player.setMode('run-headed');
    this.time.delayedCall(600, () => {
      this.sfx('whoosh', 0.7);
      new IntroProp(this, this.level.intro).play(PLAYER_X + 10, GAME.groundY - HEAD_Y, () => this.knockHeadOff());
    });
  }

  knockHeadOff() {
    const s = this.player.sprite;
    this.sfx('pop');
    this.player.setMode('pop');
    const onFrame = (_anim, frame) => {
      if (frame.index < 6 || this.skull.mode !== 'hidden') return;
      this.skull.popFrom(PLAYER_X + 150, GAME.groundY - HEAD_Y - 30);
    };
    s.on('animationupdate', onFrame);
    s.once('animationcomplete', () => {
      s.off('animationupdate', onFrame);
      if (this.skull.mode === 'hidden') this.skull.popFrom(PLAYER_X + 150, GAME.groundY - HEAD_Y - 30);
      this.player.setMode('run');
      this.flow.startChase();
      this.speak('start');
    });
  }

  // ───────── main loop ─────────

  update(_time, delta) {
    if (this.flow.paused) return;
    const dt = Math.min(delta, MAX_STEP_MS);
    this.clock += dt;
    const flow = this.flow;
    const was = flow.state;
    flow.update(this.clock);
    if (was === 'tripped' && flow.state === 'chase') this.onRecovered();

    // Land first, then read the button: a tap just before touchdown jumps on the landing frame.
    if (flow.state === 'chase' && this.player.step(dt, this.boosting)) this.jumper.land(this.clock);
    const { jump, boosting } = this.jumper.update(this.clock, this.player.grounded, dt);
    this.boosting = boosting;
    const step = (this.level.speed * dt) / 1000;

    if (flow.state === 'intro') {
      this.advance(step);
    } else if (flow.state === 'chase') {
      if (jump) this.onJump();
      this.advance(step);
      this.checkHits();
      if (this.distance >= this.level.length - FINISH_BEFORE) this.beginFinish();
    } else if (flow.state === 'catch' && !this.catching) {
      if (this.player.step(dt, false)) this.jumper.land(this.clock);
      const stopAt = this.treeX - SKULL_REST - CATCH_REACH;
      if (this.distance < stopAt) this.advance(Math.min(step, stopAt - this.distance));
      else if (this.player.grounded && this.skull.mode === 'fixed' && this.skullStopped) this.catchSkull();
    }
    this.skull.update(dt, flow.trips, this.distance);
    this.hud.setStars(starsForTrips(flow.trips));
    this.hud.setProgress(this.distance / (this.treeX - SKULL_REST - CATCH_REACH));
  }

  advance(dx) {
    this.distance += dx;
    this.backdrop.scroll(dx);
    const list = this.level.obstacles;
    while (this.nextObstacle < list.length && list[this.nextObstacle].x - this.distance < SPAWN_AHEAD) {
      this.spawn(list[this.nextObstacle++]);
    }
    if (!this.tree && this.treeX - this.distance < SPAWN_AHEAD) {
      this.tree = this.add.image(0, GAME.groundY + 10, 'prop-end').setOrigin(0.5, 1).setDepth(7);
    }
    if (this.tree) this.tree.x = PLAYER_X + (this.treeX - this.distance);
    for (const o of this.obstacles) { o.sprite.x = PLAYER_X + (o.x - this.distance); o.shadow.x = o.sprite.x; }
    while (this.obstacles.length && this.obstacles[0].sprite.x < -200) this.obstacles.shift().sprite.destroy();
  }

  spawn(o) {
    const def = OBSTACLES[o.type];
    const sprite = this.add.image(PLAYER_X + (o.x - this.distance), GAME.groundY + 6, `ob-${o.type}`)
      .setOrigin(0.5, 1).setDisplaySize(def.w, def.h).setDepth(8);
    const shadow = this.add.image(sprite.x, GAME.groundY + 4, 'shadow').setDisplaySize(def.w * 1.15, 16).setAlpha(0.7).setDepth(7);
    sprite.once('destroy', () => shadow.destroy());
    this.obstacles.push({ ...o, def, sprite, shadow, tripped: false });
  }

  checkHits() {
    const p = this.player.hitBox();
    for (const o of this.obstacles) {
      if (o.tripped) continue;
      const left = o.sprite.x - o.def.w / 2 + o.def.hit.x;
      const right = left + o.def.hit.w;
      const top = o.def.hit.y + o.def.hit.h;
      if (p.right > left && p.left < right && p.bottom < top) {
        if (this.flow.hit(this.clock)) { o.tripped = true; this.onTrip(o); }
        return;
      }
    }
  }

  onJump() {
    this.player.jump();
    this.sfx('boing', 0.5);
  }

  // ───────── trip: bones scatter (never the skull), then rebuild ─────────

  onTrip() {
    this.player.ground();
    this.player.setMode('hidden');
    this.scatter.play(PLAYER_X, GAME.groundY, TRIP.penaltyMs);
    this.sfx('crumble');
    this.time.delayedCall(TRIP.penaltyMs * 0.6, () => { if (this.flow.state === 'tripped') this.sfx('slideup', 0.5); });
    this.time.delayedCall(TRIP.penaltyMs * 0.55, () => { if (this.flow.state === 'tripped') this.sfx('rattle', 0.8); });
  }

  onRecovered() {
    this.scatter.clear();
    this.player.setMode('run');
  }

  // ───────── finish: the skull stops at the tree, he catches it ─────────

  beginFinish() {
    this.flow.reachFinish();
    if (this.flow.state !== 'catch') return;
    this.skullStopped = false;
    this.skull.stopAt(this.treeX - SKULL_REST, this.distance, () => { this.skullStopped = true; this.sfx('thud', 0.6); });
  }

  catchSkull() {
    this.catching = true;
    const s = this.player.sprite;
    this.skull.hopTo(PLAYER_X + 10, GAME.groundY - HEAD_Y * 0.55, () => {
      this.player.setMode('catch');
      s.once('animationcomplete', () => {
        this.sfx('sparkle');
        if (Math.random() < 0.3) this.sfx('giggle', 0.8);
        this.speak('catch');
        this.player.setMode('wave');
        s.once('animationcomplete', () => this.time.delayedCall(350, () => this.finishLevel()));
      });
    });
  }

  finishLevel() {
    this.flow.catchDone();
    this.onLevelDone();
  }

  onLevelDone() {
    const stars = starsForTrips(this.flow.trips);
    setProgress(this, saveLevelResult(getProgress(this), this.levelIndex, stars));
    this.scene.start('Result', { levelIndex: this.levelIndex, stars });
  }
}

import Phaser from 'phaser';
import { GAME, PHYSICS, TRIP } from '../config.js';
import { LEVELS } from '../logic/levels.js';
import { JumpController } from '../logic/jumpInput.js';
import { ChaseFlow } from '../logic/chaseFlow.js';
import { OBSTACLES } from '../game/obstacles.js';
import Backdrop from '../game/Backdrop.js';
import Player, { PLAYER_X } from '../game/Player.js';

const SPAWN_AHEAD = 1400;
const MAX_STEP_MS = 50; // a long frame (tab switch, slow device) never becomes a giant leap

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

    this.backdrop = new Backdrop(this);
    this.player = new Player(this);

    this.input.on('pointerdown', () => this.jumper.press(this.clock));
    this.input.on('pointerup', () => this.jumper.release(this.clock));
    this.input.on('pointerupoutside', () => this.jumper.release(this.clock));
    const kb = this.input.keyboard;
    for (const code of ['SPACE', 'UP']) {
      const key = kb.addKey(code);
      key.on('down', () => this.jumper.press(this.clock));
      key.on('up', () => this.jumper.release(this.clock));
    }

    this.flow.startChase();
    if (import.meta.env.DEV) window.__chase = this;
  }

  update(_time, delta) {
    const dt = Math.min(delta, MAX_STEP_MS);
    if (this.flow.paused) return;
    this.clock += dt;
    const flow = this.flow;
    const was = flow.state;
    flow.update(this.clock);
    if (was === 'tripped' && flow.state === 'chase') this.onRecovered();

    const { jump, boosting } = this.jumper.update(this.clock, this.player.grounded);
    if (flow.state === 'chase') {
      if (jump) this.onJump();
      if (this.player.step(dt, boosting)) this.jumper.land(this.clock);
      this.advance((this.level.speed * dt) / 1000);
      this.checkHits();
    }
  }

  advance(dx) {
    this.distance += dx;
    this.backdrop.scroll(dx);
    const list = this.level.obstacles;
    while (this.nextObstacle < list.length && list[this.nextObstacle].x - this.distance < SPAWN_AHEAD) {
      this.spawn(list[this.nextObstacle++]);
    }
    for (const o of this.obstacles) o.sprite.x = PLAYER_X + (o.x - this.distance);
    while (this.obstacles.length && this.obstacles[0].sprite.x < -200) this.obstacles.shift().sprite.destroy();
  }

  spawn(o) {
    const def = OBSTACLES[o.type];
    const sprite = this.add.image(PLAYER_X + (o.x - this.distance), GAME.groundY + 6, `ob-${o.type}`)
      .setOrigin(0.5, 1).setDisplaySize(def.w, def.h).setDepth(8);
    this.obstacles.push({ ...o, def, sprite, tripped: false });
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

  onJump() { this.player.jump(); }

  onTrip() {
    this.player.ground();
    this.player.sprite.setTint(0xff8a8a);
  }

  onRecovered() {
    this.player.sprite.clearTint();
    this.player.setMode('run');
  }
}

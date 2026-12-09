# Azmoon's Skull Chase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A 10-level Phaser 3 web game for kids aged 6–10. The kid plays Azmoon's headless body, jumping over backyard obstacles to catch his rolling skull.

**Architecture:**
- A static Vite site lives in `game/`.
- Game rules sit in small pure modules under `game/src/logic/`, unit-tested with Vitest and free of Phaser.
- Phaser scenes and game objects under `game/src/scenes/` and `game/src/game/` wire those rules to sprites, input and sound.
- It ships with stand-in art drawn in code first. Generated art then replaces it piece by piece, behind the same texture keys.

**Tech Stack:** Phaser 3.90.x, Vite 6, Vitest 3, plain ES modules (JS, no TypeScript, matching `desktop/`), Python 3 + Pillow for art processing, and the Higgsfield image tool (GPT image model) for art generation.

**Spec:** `docs/superpowers/specs/2026-12-09-azmoon-skull-chase-design.md`

## Global Constraints

- Kids aged 6–10. Sessions of about 5 minutes. Each level is a 45–60 second chase.
- One button: tap anywhere / Space / ↑ to jump, hold for a higher jump. Esc/P pauses. Holding never repeats a jump. There's an input buffer of about 120 ms before landing.
- **No game over.** Tripping never ends a level, and every level can always be finished.
- Stars: 0 trips gives 3, 1–2 trips give 2, 3 or more give 1. Finishing always gives at least 1.
- 10 levels in one world, the soft clay backyard. Level N+1 unlocks when level N is finished, at any star count.
- A trip is a bones-only scatter built in code from `azmoon-bones-v3` layers, with the **skull never in the pile**. It costs about 1.5 s.
- Level start: he's already jogging (`running-right`, head on), a bird, ball or sneeze knocks his head off (`head-pop`), and he continues into `headless-run`.
- Gameplay screen and HUD use icons and numbers only. The language toggle switches Azmoon's bubbles and voice plus the menu labels (title, play, next). Arabic text renders right-to-left. The run direction and progress bar are always left-to-right. The language defaults to the device language.
- Landscape only. In portrait, show a "turn your device" Azmoon and pause.
- Progress (stars per level, language, sound on/off) is saved in `localStorage`.
- No accounts, analytics, ads, purchases, multiplayer or level editor. Nothing is scary.
- New art must match Azmoon's soft-clay 3D look and follow the `CHATGPT_PROMPT.md` rules: RGBA PNG, 384×416 cells, 8 columns, baseline y = 406, centre x = 192, a standing height of 396, a JSON manifest, and light from the top-left.
- Hosting: a new standalone here.now site, linked from the README. **Ask the user before each publish.**
- `main` is protected. Work stays on branch `game/skull-chase` and lands through a PR.

## Review Focus

1. **Frantic tapping or holding through a landing.** A 6-year-old mashes the button. Expect exactly one jump per press, no double jump in the air, and no automatic re-jump while held. A press within 120 ms before landing still jumps. Tested in Task 3.
2. **A level that can't be finished, or that trips him unfairly.** Obstacles too close together to clear, or one sitting on the finish. Expect every shipped level to pass validation: the gaps are clearable at that level's speed and nothing sits within 800 px of the end. Trips never happen during the intro or the catch. Tested in Tasks 4 and 7.
3. **`localStorage` throws or holds junk.** This happens in Safari private mode, with full storage, or with an old or edited value. Expect the game to run with default progress (level 1 unlocked, sound on, device language) and never crash. Tested in Task 2.
4. **The kid switches apps or the tab is hidden mid-run.** Expect an automatic pause, with no trip or time lost while away. Resuming is a tap. Tested in Task 8.
5. **No Arabic or English voice installed, or speech is unsupported.** Expect the bubble to still show, the game to keep going, and no errors. Tested in Task 10.

---

## File Structure

```
game/
  package.json            # phaser, vite, vitest; scripts: dev, build, test, assets
  vite.config.js          # base './', outDir dist
  index.html              # #game mount, viewport meta, no-zoom, RTL-safe font
  .gitignore              # node_modules, dist, public/shared
  scripts/copy-assets.mjs # copies ../assets/v3/*.png|json and ../assets/sfx/*.wav → public/shared/
  public/art/             # generated game art (committed): headless-jump, backyard layers, obstacles, props
  art/prompts/*.md        # the exact prompts used for each generated sheet (committed)
  src/
    main.js               # Phaser.Game config + scene list
    config.js             # all tunables (single source of numbers)
    logic/                # pure, Vitest-tested, no Phaser import
      stars.js            # starsForTrips
      progress.js         # load/save/unlock with safe storage
      jumpInput.js        # JumpController: press/release/land, buffer, no-repeat
      levels.js           # validateLevel, levelDurationSec, LEVELS
      chaseFlow.js        # ChaseFlow state machine: intro → chase ⇄ tripped → catch → done
      i18n.js             # STRINGS, pickDefaultLang, t()
      speech.js           # say(text, lang) with graceful fallback
      artManifest.js      # validateSheetManifest (used by tests on generated art)
    levels/level01.json … level10.json
    game/
      obstacles.js        # OBSTACLES catalog: size + hitbox per type (stand-in, later from manifest)
      Backdrop.js         # parallax layers (code-drawn stand-in or art if loaded)
      Player.js           # sprite + animation per ChaseFlow state, jump physics
      BoneScatter.js      # scatter/rebuild from bone layers, skull excluded
      Skull.js            # rolling skull ahead of the player
      IntroProp.js        # bird / ball / sneeze knock
      Hud.js              # stars, progress bar, level number, pause button
      Bubble.js           # speech bubble with RTL support
    scenes/
      BootScene.js        # load shared sheets, sfx, art; create animations; stand-in textures
      TitleScene.js       # title, language + sound toggles, play
      LevelSelectScene.js # 10 tiles with stars, locked state
      ChaseScene.js       # gameplay
      ResultScene.js      # stars, next / replay / levels
      RotateOverlay.js    # portrait guard
  test/*.test.js
tools/process_game_art.py # trims, cleans fringe, aligns to baseline, packs sheet + manifest
```

---

### Task 1: Scaffold the game and show Azmoon idle

**Files:**
- Create: `game/package.json`, `game/vite.config.js`, `game/index.html`, `game/.gitignore`, `game/scripts/copy-assets.mjs`, `game/src/main.js`, `game/src/config.js`, `game/src/scenes/BootScene.js`, `game/test/config.test.js`

**Interfaces:**
- Produces: `config.js` exports `GAME = { width: 1280, height: 720, groundY: 620 }`, `AZMOON = { cellW: 384, cellH: 416, baselineY: 406, centerX: 192, displayHeight: 230 }`, `PHYSICS = { gravity: 2600, jumpVelocity: -980, holdBoostMs: 220, holdGravityFactor: 0.45, bufferMs: 120 }`, `TRIP = { penaltyMs: 1500, graceMs: 600 }`, `STARS = { three: 0, twoMax: 2 }`.
- Produces: Phaser texture keys `core`, `headchase`, `bones`, `extras` (spritesheets, frameWidth 384, frameHeight 416). Animation keys are `idle`, `run-headed`, `head-pop`, `headless-run`, `head-roll`, `head-catch`, `wave`, `laugh`, `dance`, built from each manifest's `row`, `frames` and `fps`. Frame index = `row * 8 + i`.
- Produces: sfx keys = file basenames (`pop`, `boing`, `crumble`, `rattle`, `slideup`, `sparkle`, `tada`, `whoosh`, `giggle`, …).

- [ ] **Step 1: Write the failing test** `game/test/config.test.js`:
  - `expect(GAME.groundY).toBeLessThan(GAME.height)`
  - `expect(TRIP.penaltyMs).toBe(1500)`
  - `expect(PHYSICS.bufferMs).toBe(120)`
  - `expect(AZMOON.baselineY).toBe(406)`
- [ ] **Step 2: Run** `cd game && npm install && npx vitest run test/config.test.js`. Expected: FAIL, cannot find `../src/config.js`.
- [ ] **Step 3: Create the scaffold.**
  - `package.json`:
    - deps: `phaser@^3.90.0`.
    - devDeps: `vite@^6`, `vitest@^3`.
    - scripts: `assets` = `node scripts/copy-assets.mjs`, `dev` = `npm run assets && vite`, `build` = `npm run assets && vite build`, `test` = `vitest run`.
  - `copy-assets.mjs` mirrors `desktop/scripts/copy-assets.js`. It copies `../assets/v3/*` and `../assets/sfx/*` into `public/shared/`.
  - `BootScene` loads the sheets and sfx and creates the animations listed above. It then shows `idle` at the screen centre, standing on `groundY`. The sprite origin is `(centerX/cellW, baselineY/cellH)` and the scale is `displayHeight/396`.
  - `main.js` uses `Phaser.Scale.FIT`, `autoCenter: CENTER_BOTH`, arcade physics and a `#f6efe2` background.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Verify in the browser.** Run `npm run dev` and open the URL in the Browser pane. Expected: Azmoon idles, blinks, and his feet sit on an invisible line at about 86% of the height, with no console errors.
- [ ] **Step 6: Commit.**
  ```bash
  git add game && git commit -m "game: scaffold Phaser + Vite, load Azmoon sheets"
  ```

### Task 2: Stars and saved progress

**Files:**
- Create: `game/src/logic/stars.js`, `game/src/logic/progress.js`, `game/test/stars.test.js`, `game/test/progress.test.js`

**Interfaces:**
- Produces: `starsForTrips(trips: number) -> 1|2|3`.
- Produces: `loadProgress(storage?) -> { stars: number[10], lang: 'ar'|'en'|null, sound: boolean }`.
- Produces: `saveLevelResult(progress, index, stars, storage?) -> progress`, which keeps the max of the old and new stars.
- Produces: `setSetting(progress, key, value, storage?) -> progress`.
- Produces: `isUnlocked(progress, index) -> boolean`. Index 0 is always unlocked. Index i is unlocked when `stars[i-1] > 0`.
- The storage key is `azmoon-chase-v1`. Every storage call sits in try/catch.

- [ ] **Step 1: Write the failing tests.**
  - `starsForTrips`: 0→3, 1→2, 2→2, 3→1, 99→1.
  - `loadProgress` with a fake storage whose `getItem` throws gives the defaults `{stars:[0×10], lang:null, sound:true}`.
  - `loadProgress` with `getItem` returning `'{not json'` gives the defaults.
  - `loadProgress` with a valid stored value of the wrong length (`stars:[3]`) gives that value padded to 10.
  - `saveLevelResult` with `setItem` throwing still returns the updated progress.
  - `saveLevelResult(p, 2, 1)` after an earlier 3 keeps 3.
  - `isUnlocked(defaults, 0)` is true. `isUnlocked(defaults, 1)` is false. It's true after `saveLevelResult(p, 0, 1)`.
- [ ] **Step 2: Run** `npx vitest run test/stars.test.js test/progress.test.js`. Expected: FAIL, the modules are missing.
- [ ] **Step 3: Implement.** The storage parameter defaults to `globalThis.localStorage`. If that itself throws on access, treat it as no storage.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Commit.**
  ```bash
  git add game/src/logic game/test && git commit -m "game: stars and safe saved progress"
  ```

### Task 3: Jump input controller

**Files:**
- Create: `game/src/logic/jumpInput.js`, `game/test/jumpInput.test.js`

**Interfaces:**
- Produces: `class JumpController({ bufferMs, holdBoostMs })` with these methods:
  - `press(nowMs)`
  - `release(nowMs)`
  - `land(nowMs)`
  - `update(nowMs, grounded) -> { jump: boolean, boosting: boolean }`
- Rules:
  - A jump fires on a press while grounded, or on landing if a press happened ≤ `bufferMs` before it.
  - Only one jump per press.
  - Holding never triggers another jump.
  - `boosting` is true while the press that caused the jump is still held and ≤ `holdBoostMs` has passed since the jump.

- [ ] **Step 1: Write the failing tests.**
  - `press_on_ground_jumps_once`: press at 0, `update(0,true).jump` is true, and `update(16,true).jump` is false while still held.
  - `held_through_landing_does_not_rejump`: press at 0, jump, `land(500)` while held, and `update(500,true).jump` is false.
  - `press_in_air_is_buffered`: press at 400 while airborne, `land(480)`, and `update(480,true).jump` is true.
  - `stale_buffer_ignored`: press at 300 while airborne, `land(480)` (180 ms later), and `jump` is false.
  - `double_press_in_air_no_double_jump`: after a jump, press/release/press while airborne all give `jump` false until landing.
  - `boost_window`: hold after a jump gives `boosting` true at +100, false at +250 (holdBoostMs 220), and false right after release.
- [ ] **Step 2: Run** `npx vitest run test/jumpInput.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** with `bufferMs` and `holdBoostMs` from `PHYSICS`.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**
  ```bash
  git add game/src/logic/jumpInput.js game/test/jumpInput.test.js && git commit -m "game: jump input with buffer and no auto-repeat"
  ```

### Task 4: Level data, obstacle catalog and validation

**Files:**
- Create: `game/src/game/obstacles.js`, `game/src/logic/levels.js`, `game/src/levels/level01.json` … `level10.json`, `game/test/levels.test.js`

**Interfaces:**
- Produces: `OBSTACLES` keyed by type. Each entry is `{ w, h, hit: { x, y, w, h } }`, with the hitbox relative to the bottom-left in game px. The hitbox is ≤ 70% of the art.
  - Types: `rockSmall` 70×50, `rockBig` 110×80, `puddle` 130×18 (it's a trip-on-touch, with a low hitbox), `pot` 70×90, `hose` 120×40, `cat` 120×60, `ball` 60×60, `hedge` 150×70.
  - These are stand-in sizes, replaced from the art manifest in Task 12.
- Level JSON: `{ "id": 1, "speed": 300, "length": 15000, "intro": "bird"|"ball"|"sneeze", "obstacles": [{ "type": "rockSmall", "x": 1800 }, …] }`. `x` is the distance from the start in px. The finish is at `length`.
- Produces: `LEVELS` (an array of the 10, in order).
- Produces: `levelDurationSec(level) = length / speed`.
- Produces: `validateLevel(level, physics) -> string[]`, where an empty array means valid. It checks:
  - every type is known;
  - x is ascending;
  - the first obstacle is ≥ 1500;
  - no obstacle is within 800 of `length`;
  - every gap between obstacle centres is ≥ `minGap(speed, physics)`;
  - every obstacle's `h` is ≤ the max jump height minus 20.
- Produces: `minGap(speed, physics)` = the horizontal distance covered during one full tap-jump airtime × 1.15, computed from `jumpVelocity` and `gravity`.

- [ ] **Step 1: Write the failing tests.**
  - `every shipped level is valid`: `LEVELS.forEach(l => expect(validateLevel(l, PHYSICS)).toEqual([]))`.
  - `there are 10 levels with ids 1..10`.
  - `each level lasts 45–60 s`: `levelDurationSec` is between 45 and 60.
  - `difficulty ramps`: speed is non-decreasing, and the obstacle count per 10 000 px is non-decreasing from level 1 to 10.
  - `level 1 is gentle`: ≤ 8 obstacles, only `rockSmall`/`puddle`/`ball`.
  - `validation catches problems`: one obstacle 100 px from the end, two obstacles 50 px apart, and an unknown type each give a non-empty result.
- [ ] **Step 2: Run** `npx vitest run test/levels.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `obstacles.js` and `levels.js`, and author the 10 JSON files.
  - Speeds ramp from 300 to 420 px/s.
  - Lengths are chosen so each level lasts 48–55 s.
  - Intros cycle bird, ball, sneeze.
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**
  ```bash
  git add game/src/game/obstacles.js game/src/logic/levels.js game/src/levels game/test/levels.test.js && git commit -m "game: 10 validated backyard levels"
  ```

### Task 5: Chase flow state machine

**Files:**
- Create: `game/src/logic/chaseFlow.js`, `game/test/chaseFlow.test.js`

**Interfaces:**
- Produces: `class ChaseFlow({ penaltyMs, graceMs })` with:
  - `state`: one of `'intro' | 'chase' | 'tripped' | 'catch' | 'done'`;
  - `trips` (number);
  - `startChase()` (intro→chase);
  - `hit(nowMs) -> boolean`, which moves chase→tripped and counts a trip. It's ignored in any other state and within `graceMs` after the last recovery;
  - `update(nowMs)`, which moves tripped→chase after `penaltyMs`;
  - `reachFinish()` (chase→catch, also allowed from tripped after recovery);
  - `catchDone()` (catch→done);
  - `paused` (boolean). While paused, `update` freezes the timers: the paused time is added to the trip and grace deadlines.

- [ ] **Step 1: Write the failing tests.**
  - `hit_ignored_during_intro`
  - `hit_counts_and_trips`
  - `recovers_after_1500ms`
  - `grace_blocks_immediate_second_hit`
  - `hit_ignored_during_catch_and_done`
  - `pause_freezes_trip_timer`: hit at 0, pause at 500, resume at 10 500, still tripped at 11 000, chase at 11 600.
  - `trips_feed_stars`: 3 hits give `starsForTrips(flow.trips) === 1`.
- [ ] **Step 2: Run** `npx vitest run test/chaseFlow.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit.**
  ```bash
  git add game/src/logic/chaseFlow.js game/test/chaseFlow.test.js && git commit -m "game: chase flow with trips, grace and pause"
  ```

### Task 6: Playable chase with stand-in art (run, jump, obstacles, parallax)

**Files:**
- Create: `game/src/game/Backdrop.js`, `game/src/game/Player.js`, `game/src/scenes/ChaseScene.js`
- Modify: `game/src/scenes/BootScene.js` (generate stand-in textures, then start `ChaseScene` with level 0), `game/src/main.js` (register scene)

**Interfaces:**
- Consumes: `PHYSICS`, `GAME`, `AZMOON` (Task 1), `JumpController` (Task 3), `LEVELS`, `OBSTACLES` (Task 4), `ChaseFlow` (Task 5).
- Produces: stand-in texture keys made with `Graphics.generateTexture` in the mockup's colours:
  - `bg-sky`, `bg-hills-far`, `bg-hills-near`, `bg-fence`, `bg-ground`;
  - `ob-<type>` for each `OBSTACLES` type;
  - `prop-end`.
  
  Later tasks replace these by loading real files under the **same keys**.
- Produces: `new Backdrop(scene)` with `scroll(dx)`. The parallax factors are sky 0, far hills 0.15, near hills 0.35, fence 0.6, ground 1.
- Produces: `new Player(scene, x)` with:
  - `setMode('run'|'air'|'hidden'|'catch'|'wave')`;
  - `body` (the arcade body);
  - `jump(boost)`.
  
  While airborne, the stand-in for `headless-jump` holds frame 2 of `headless-run`.
- Produces: `ChaseScene` init data `{ levelIndex }`. It exposes `window.__chase = { flow, distance, levelIndex }` in dev builds only (`import.meta.env.DEV`).
- The world moves left at `level.speed` (the player stays at x = 320). Obstacles spawn from the level list when they come within 1 400 px of the right edge, and are removed off-screen.

- [ ] **Step 1: Implement** `Backdrop`, `Player` and `ChaseScene`.
  - It skips the intro: `flow.startChase()` on create.
  - Jump physics: arcade gravity is `PHYSICS.gravity`, scaled by `holdGravityFactor` while `boosting`.
  - Overlap between the player's hitbox and an obstacle's `hit` box calls `flow.hit(now)`. For now a trip just tints him red for `penaltyMs` and stops the world scroll.
- [ ] **Step 2: Verify in the browser.** Run `npm run dev` and use the Browser pane. Expected:
  - the headless body runs over a parallax backyard;
  - tapping or Space jumps;
  - holding jumps higher;
  - hitting a rock stops the scroll for about 1.5 s and then it resumes;
  - `__chase.flow.trips` counts up in the console.
- [ ] **Step 3: Run** `npx vitest run`. Expected: all earlier tests still PASS.
- [ ] **Step 4: Commit.**
  ```bash
  git add game && git commit -m "game: playable chase with stand-in backyard"
  ```

### Task 7: Bones-only trip, intro head-knock, skull and catch

**Files:**
- Create: `game/src/game/BoneScatter.js`, `game/src/game/Skull.js`, `game/src/game/IntroProp.js`, `game/test/boneScatter.test.js`
- Modify: `game/src/scenes/ChaseScene.js`, `game/src/game/Player.js`

**Interfaces:**
- Consumes: `bones` texture (Task 1). The pivots and stack order are copied from `desktop/src/overlay.js` `PIVOTS`/`PIECE_ORDER` (lines ~470–490).
- Produces: `scatterPieces(stackOrder) -> string[]`, a pure function returning `stackOrder` without `'skull'`. It's exported from `BoneScatter.js` and must not touch Phaser at import time.
- Produces: `new BoneScatter(scene)` with `play(x, groundY, totalMs, onDone)`.
  - Pieces fly up and out, spin, land in a pile within ±0.85 body widths, hold, then return to their home positions in the run pose.
  - The timings scale to `totalMs`: break at 0, land at 30%, rebuild from 60%, home at 95%.
  - It plays `crumble` at the break and `rattle` at the rebuild.
- Produces: `new Skull(scene)` with:
  - `popFrom(x, y)` (`head-pop` then `head-roll`);
  - `keepAhead(playerX, gap)`, where the gap grows by 120 px per trip and is capped at 700;
  - `stopAt(x)` (it rolls into the end prop and settles).
- Produces: `new IntroProp(scene, kind)` with `play(targetX, targetY, onHit)`. The bird flies in and lands on his head, the ball arcs in, or a sneeze puff appears. It plays `whoosh`.
- Flow in `ChaseScene`:
  1. `intro`: `run-headed` runs in. The prop hits, then `head-pop`, `Skull.popFrom`, then `flow.startChase()`.
  2. On `hit`: the player is hidden, `BoneScatter.play(..., TRIP.penaltyMs)`, and the player is shown again on done.
  3. When the distance reaches `level.length - 300`: `flow.reachFinish()`, the skull `stopAt`, the player walks to it, then `head-catch` → `wave` → `flow.catchDone()`, playing `sparkle`.

- [ ] **Step 1: Write the failing test** `game/test/boneScatter.test.js`: `scatterPieces(STACK_ORDER)` doesn't contain `'skull'`, has length 15, and contains `'neck-bandana'`.
- [ ] **Step 2: Run** `npx vitest run test/boneScatter.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `BoneScatter`, `Skull`, `IntroProp` and the scene flow above.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Verify in the browser.** Expected:
  - level 1 opens with him jogging, the prop knocking his head off, and the skull rolling ahead;
  - a trip scatters **only bones**, with no skull in the pile, and they rebuild headless;
  - at the end the skull stops, he catches it, it goes back on, and he waves;
  - jumping during the intro or the catch does nothing harmful, and touching an obstacle there doesn't trip him.
- [ ] **Step 6: Commit.**
  ```bash
  git add game && git commit -m "game: headless trip scatter, head-knock intro, catch ending"
  ```

### Task 8: HUD, pause and portrait guard

**Files:**
- Create: `game/src/game/Hud.js`, `game/src/scenes/RotateOverlay.js`
- Modify: `game/src/scenes/ChaseScene.js`, `game/src/main.js`

**Interfaces:**
- Produces: `new Hud(scene)` with:
  - `setStars(n)`, a live preview from `starsForTrips(flow.trips)`;
  - `setProgress(0..1)`, a mini skull icon moving along the bar;
  - `setLevel(n)`;
  - `onPause(cb)`, a big pause button at the top-right, at least 88×88 px.
- Pause: `scene.physics.pause()`, the world scroll stops, `flow.paused = true`, and a pause card shows a big play icon, a "levels" icon and a sound toggle. It's triggered by:
  - the pause button;
  - Esc/P;
  - `document.visibilitychange` when hidden;
  - `game.events` `blur`.
  
  It resumes only on a tap of the play icon, never automatically.
- `RotateOverlay`: when `innerHeight > innerWidth`, it shows a full-screen card with Azmoon `idle` and a rotate icon, and pauses the active `ChaseScene`. It hides on landscape but does not auto-resume.

- [ ] **Step 1: Implement** `Hud`, the pause card and the overlay.
- [ ] **Step 2: Verify in the browser.** Expected:
  - the HUD matches the mockup arrangement (stars on the left, bar in the middle, level number and pause on the right);
  - switching to another Browser pane tab and back leaves the game paused at the same distance with no new trip (check `__chase.flow.trips` before and after);
  - resizing the pane to portrait with `resize_window` shows the rotate card, and landscape shows the pause card, not a running game.
- [ ] **Step 3: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 4: Commit.**
  ```bash
  git add game && git commit -m "game: HUD, pause on blur/hidden, portrait guard"
  ```

### Task 9: Menus, results, language and progress flow

**Files:**
- Create: `game/src/logic/i18n.js`, `game/test/i18n.test.js`, `game/src/scenes/TitleScene.js`, `game/src/scenes/LevelSelectScene.js`, `game/src/scenes/ResultScene.js`
- Modify: `game/src/main.js` (scene order Boot → Title → LevelSelect → Chase → Result), `game/src/scenes/ChaseScene.js` (on `done`, save and go to Result)

**Interfaces:**
- Consumes: `progress.js` (Task 2), `starsForTrips` (Task 2), `LEVELS` (Task 4).
- Produces: `STRINGS = { ar: {...}, en: {...} }`, where the keys are `title`, `play`, `next`, `levels`, `start` and `catch` (arrays of 4–6 short Azmoon lines each), plus `turnDevice`.
- Produces: `pickDefaultLang(navigatorLanguages: string[]) -> 'ar'|'en'`, which returns `'ar'` if the first language starts with `ar`, otherwise `'en'`.
- Produces: `t(lang, key) -> string`, and `randomLine(lang, 'start'|'catch') -> string`.
- Title: the title in the current language, Azmoon `dance`, a big play icon, and an AR/EN toggle plus a sound toggle that save through `setSetting`.
- LevelSelect: 10 large tiles showing their stars. Locked tiles show a padlock and are not tappable (`isUnlocked`).
- Result: big stars animating in (`tada`), then next (if any), replay and levels. It calls `saveLevelResult` before showing.

- [ ] **Step 1: Write the failing tests.**
  - `pickDefaultLang(['ar-SA','en'])` gives `'ar'`. `(['en-US'])` gives `'en'`. `([])` gives `'en'`.
  - Every key in `STRINGS.en` exists in `STRINGS.ar` and vice versa.
  - The `start`/`catch` arrays are non-empty in both languages, and every line is ≤ 40 characters.
- [ ] **Step 2: Run** `npx vitest run test/i18n.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** the strings and scenes. Arabic text objects use `rtl: true`.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Verify in the browser.** Expected:
  - a fresh load shows only level 1 unlocked;
  - finishing it shows the stars and unlocks level 2;
  - reloading the page keeps the stars;
  - switching to Arabic changes the menu labels, and they read right-to-left.
- [ ] **Step 6: Commit.**
  ```bash
  git add game && git commit -m "game: title, level select, results, Arabic/English"
  ```

### Task 10: Sound, speech bubbles and voice

**Files:**
- Create: `game/src/logic/speech.js`, `game/test/speech.test.js`, `game/src/game/Bubble.js`
- Modify: `game/src/scenes/ChaseScene.js`, `game/src/game/Player.js`

**Interfaces:**
- Produces: `say(text, lang, synth = globalThis.speechSynthesis) -> boolean`. It returns false (and does nothing) when `synth` is missing, when `getVoices()` has no voice for `lang`, or when anything throws. It picks the voice the same way as `desktop/src/speech.js` `pickVoice`.
- Produces: `new Bubble(scene)` with `show(text, lang, anchorX, anchorY, ms = 1800)`. It's a rounded bubble in his colours, with `rtl` for Arabic, and stays on screen.
- Sfx mapping, played only when `progress.sound`:

  | Moment | Sound |
  |---|---|
  | jump | `boing` |
  | head pop | `pop` |
  | intro prop | `whoosh` |
  | trip | `crumble` + `rattle` (Task 7) |
  | rebuild | `slideup` |
  | catch | `sparkle` |
  | results | `tada` |
  | random flourish on catch, 30% of the time | `giggle` |

- A bubble with `randomLine(lang,'start')` shows right after the head pops off, and one with `randomLine(lang,'catch')` shows on catch. `say(...)` is called alongside when sound is on.
- iOS audio unlocks on the first tap on the Title screen. Phaser does this, but verify it.

- [ ] **Step 1: Write the failing tests.**
  - `say` with `synth` undefined gives false without throwing.
  - `say` with a fake synth whose `getVoices()` gives `[]` gives false.
  - `say` with a fake synth that has an `ar-SA` voice gives true, and `speak` is called once with `lang` = `ar-SA`.
  - `say` with a fake synth whose `speak` throws gives false.
- [ ] **Step 2: Run** `npx vitest run test/speech.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement** `speech.js`, `Bubble` and the sfx wiring.
- [ ] **Step 4: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 5: Verify in the browser.** Expected:
  - the sounds fire at the moments above;
  - the sound toggle silences everything;
  - bubbles appear in the chosen language;
  - no console errors when no voice exists. Simulate by running `speechSynthesis.getVoices = () => []` in the console.
- [ ] **Step 6: Commit.**
  ```bash
  git add game && git commit -m "game: sfx, bilingual speech bubbles, safe voice"
  ```

### Task 11: Generated art: headless jump + art pipeline

**Files:**
- Create: `tools/process_game_art.py`, `game/src/logic/artManifest.js`, `game/test/artManifest.test.js`, `game/art/prompts/headless-jump.md`, `game/public/art/headless-jump.png`, `game/public/art/headless-jump.json`
- Modify: `game/src/scenes/BootScene.js` (load `headless-jump` and create anim `headless-jump`), `game/src/game/Player.js` (use it while airborne)

**Interfaces:**
- Produces: `validateSheetManifest(manifest, { width, height }) -> string[]`. It requires:
  - `cell_width` 384, `cell_height` 416, `columns` 8, `baseline_y` 406;
  - `rows[]` with `state`, `row`, `frames`, `fps`, `loop`;
  - `rows.frames ≤ 8`;
  - the image size equal to `columns*cell_width` × `rowCount*cell_height`.
- Produces: `python3 tools/process_game_art.py sprite <in.png> --frames N --state headless-jump --fps 12 --out game/public/art/headless-jump`. It:
  - splits a generated strip or grid into frames;
  - removes the background (alpha threshold plus a 2 px fringe erode);
  - scales each frame so the body matches `headless-run` (the same rib cage width, measured from `headchase` row 1 frame 0);
  - aligns the soles to y = 406 and centres at x = 192;
  - writes `<out>.png` and `<out>.json`.
- Generation: load the Higgsfield tools (`ToolSearch "select:mcp__higgsfield__generate_image,mcp__higgsfield__media_upload,mcp__higgsfield__media_confirm,mcp__higgsfield__jobs_wait,mcp__higgsfield__estimate_image_cost"`). Upload `assets/azmoon.png` and a `headchase` row-1 strip as references. Use a GPT image model. Write the prompt verbatim to `game/art/prompts/headless-jump.md`, following `CHATGPT_PROMPT.md`'s rules:
  - 6 frames: crouch, take-off, tuck, descent, landing squash, recover;
  - bandana on the neck, no skull;
  - facing right;
  - transparent background;
  - the same clay style.
  
  **State the estimated credit cost to the user before the first generation.**

- [ ] **Step 1: Write the failing tests** `artManifest.test.js`:
  - a known-good manifest object gives `[]`;
  - `baseline_y: 400` gives an error;
  - a size mismatch gives an error;
  - `fs.existsSync('public/art/headless-jump.json')`, and if present, `validateSheetManifest` of it with its PNG size (read via a tiny PNG header parse: bytes 16–23) gives `[]`.
- [ ] **Step 2: Run** `npx vitest run test/artManifest.test.js`. Expected: FAIL (the module is missing).
- [ ] **Step 3: Implement** `artManifest.js` and `process_game_art.py`.
- [ ] **Step 4: Generate, process and review.**
  - Generate. Process into `game/public/art/headless-jump.*`.
  - Build a side-by-side contact sheet with `headless-run` (the same scale and baseline) and look at it.
  - **Accept only if** the colours, bandana, sneakers (orange on the right foot, teal on the left), lighting and clay look match, the skull is absent, and the edges are clean.
  - Otherwise regenerate. After 3 failed attempts, use the fallback: `core` row 4 `jumping`, with the skull removed per frame by cropping above the neck pivot y=175 (scaled), saved as the same `headless-jump.*`.
- [ ] **Step 5: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 6: Verify in the browser.** Expected: jumps use the new frames, and the feet land on the ground line with no pop or jitter between run and jump.
- [ ] **Step 7: Commit.**
  ```bash
  git add tools/process_game_art.py game && git commit -m "game: headless jump art and art pipeline"
  ```

### Task 12: Generated art: backyard layers, obstacles and props

**Files:**
- Create: `game/art/prompts/backyard-layers.md`, `game/art/prompts/obstacles.md`, `game/art/prompts/props.md`, `game/public/art/bg-*.png`, `game/public/art/obstacles.png`, `game/public/art/obstacles.json`, `game/public/art/props.png`, `game/public/art/props.json`
- Modify: `tools/process_game_art.py` (add `layer` and `atlas` modes), `game/src/scenes/BootScene.js` (load the real files under the stand-in keys from Task 6, falling back to the stand-in when a file is missing), `game/src/game/obstacles.js` (read `w`, `h` and `hit` from `obstacles.json` when loaded)

**Interfaces:**
- `process_game_art.py layer <in.png> --height H --tileable --out game/public/art/bg-<name>`: trims, makes the left and right edges tile seamlessly (cross-fade blend over 64 px), and scales to height `H`. The heights are sky 720, hills-far 320, hills-near 260, fence 140 and ground 120. The width is 2048.
- `process_game_art.py atlas <in.png> --names a,b,c --out ...`: splits the items, trims them, sits each on a bottom baseline, packs them into a grid, and writes a JSON of `{ name: { frame:{x,y,w,h}, hit:{x,y,w,h} } }`. The hitbox defaults to the centred 70% width × 75% height of the trimmed bounds. Override it per item in the prompts file if needed.
- Obstacle names must equal the `OBSTACLES` keys. Prop names are `end-tree`, `bird`, `ball`, `sneeze`.
- **State the estimated credit cost for this batch to the user before generating.**

- [ ] **Step 1: Write the failing test** in `game/test/levels.test.js`: `if obstacles.json exists, every OBSTACLES key has an entry and every hit box lies inside its frame`. Also re-run `every shipped level is valid` with the sizes from the manifest.
- [ ] **Step 2: Run** `npx vitest run test/levels.test.js`. Expected: FAIL once `obstacles.json` exists with missing keys. If the art isn't generated yet, the test is skipped. Generate first, then run.
- [ ] **Step 3: Generate, process and review** each layer and sheet against `assets/azmoon.png` and the mockup A palette:
  - soft daylight from the top-left;
  - pale blue sky, rounded green hills, cream picket fence, chunky grass;
  - strong obstacle silhouettes with soft contact shadows;
  - nothing scary.
  
  Regenerate anything that drifts.
- [ ] **Step 4: Implement the loading** with stand-in fallback, and obstacle sizes from the manifest. If the new sizes break `validateLevel`, adjust the level x positions, not the validator.
- [ ] **Step 5: Run** `npx vitest run`. Expected: PASS.
- [ ] **Step 6: Verify in the browser.** Expected:
  - the parallax tiles with no visible seams;
  - obstacles sit on the ground with shadows;
  - trips trigger on the visible obstacle (forgiving), not on empty space;
  - the intro props and the end tree appear.
  
  Take a screenshot and compare it with the mockup A layout.
- [ ] **Step 7: Commit.**
  ```bash
  git add tools/process_game_art.py game && git commit -m "game: clay backyard art, obstacles and props"
  ```

### Task 13: Build, playtest pass, publish and PR

**Files:**
- Modify: `README.md` (add a "Play Azmoon's Skull Chase" link under Download), `game/src/config.js` and `game/src/levels/*.json` (tuning only)

- [ ] **Step 1: Playtest levels 1, 5 and 10 in the browser** at desktop size and the `tablet` preset. Tune `PHYSICS`, speeds and gaps so that level 1 can be finished by tapping late, and level 10 is busy but fair.
- [ ] **Step 2: Run** `npx vitest run`. Expected: PASS, with all levels still valid after tuning.
- [ ] **Step 3: Run** `npm run build`. Expected: `game/dist/` builds with no errors. `npx vite preview` plays the full flow Title → Level 1 → Result → Level 2.
- [ ] **Step 4: Ask the user to approve publishing**, then publish `game/dist` as a new here.now site using the here-now skill (`publish.sh game/dist --client claude-code`). Expected: an `https://…here.now/` URL that loads and plays on the Browser pane's `tablet` preset.
- [ ] **Step 5: Add the play link** to `README.md` under Download.
- [ ] **Step 6: Commit, push** `game/skull-chase` and open a PR to `main`. End the description with the Claude Code attribution line.
  ```bash
  git add README.md game && git commit -m "game: tune levels, link playable build in README"
  ```

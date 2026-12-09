# Azmoon's Skull Chase: game design

Date: 2026-12-09
Status: draft, awaiting approval

## Intent and the why

A small, silly web game built around Azmoon, the skeleton from the desktop pet in this repo. It's made **just for fun**, for **kids aged 6 to 10**, played in **short sessions of about 5 minutes**.

The game is built around the character's funniest moment: **his skull pops off and rolls away, and his headless body chases after it.** The kid plays the headless body.

Success means a 6-year-old understands it within a few seconds without reading, laughs when Azmoon trips or catches his head, and wants "one more level" to get 3 stars.

## Goals

- One-button play: tap anywhere on a touch screen, or press Space or ↑ on a keyboard, to jump. Holding gives a higher jump.
- Short levels: each is a 45–60 second chase that ends when he catches his skull.
- Up to 3 stars per level, earned by tripping less.
- About 10 levels in one world, the **soft clay backyard**, with difficulty ramping gently.
- Runs in a browser on iPad, Android tablet, phone (landscape) and desktop, with no install. It's shared as a link.
- Reuses Azmoon's existing art, sound effects and bilingual (Arabic/English) personality.

## Non-goals

- No other worlds in v1. "Spooky-cute night" (mockup C) is a good later world but is out of scope now.
- No accounts, online leaderboards, ads, in-app purchases or analytics.
- No app-store packaging. It is a web page only.
- No level editor UI. Levels are data files edited by hand.
- No multiplayer.

## Anti-goals (would make it a failure even if it works)

- **Frustrating for a 6-year-old.** There is no game over. Tripping never ends a level, and a level can always be finished.
- **Scary.** He's a skeleton, but everything stays warm and goofy.
- **Needs reading to play.** All instructions are shown by animation or icons. Text is only flavour.
- **Feels like a different character.** Any new art must match his existing soft-clay 3D look exactly.

## Core loop (what the kid sees)

1. **Level start** *(my call: the existing `head-pop` is drawn mid-stride, so there's no standing intro)*: Azmoon is already jogging into the backyard (`running-right`, with his head on). Something silly hits him, like a bird, a ball or a sneeze puff. The skull pops off (`head-pop`) and rolls away to the right (`head-roll`), and he carries straight on into the headless run.
2. **Chase:** the headless body runs automatically to the right (`headless-run`). The world scrolls. Obstacles come toward him: rocks, puddles, a flower pot, a garden hose, a sleeping cat. The kid taps to jump, and holds for a higher jump.
3. **Trip** *(decided with the user: a bones-only scatter built in code)*: if he hits an obstacle, his headless body bursts into its separate bone pieces (bones rows 0–1, every layer except the skull). The pieces tumble to the ground with a `crumble`/`rattle` sound, sit for a beat, then fly back together into the running pose, the same technique the desktop app uses when he's thrown. The skull is never in the pile; it keeps rolling far ahead. He loses about 1.5 seconds, the skull gets a bit further ahead, and the run continues. A trip costs time and star rating, never the level.
4. **Catch:** at the end of the level the skull rolls to a stop (it bumps a tree or a wall). He reaches it, plays `head-catch`, the skull clicks back on, and he waves (`waving`). The stars appear.
5. **Between levels:** a short celebration, then the next level. In this backyard world, the next level begins with a new silly head-knock.

A **progress bar** at the top shows a mini skull icon moving toward the finish, so kids can see how close they are.

### Stars

- 3 stars: 0 trips.
- 2 stars: 1–2 trips.
- 1 star: 3 or more trips. Finishing always gives at least 1 star.

## Look: soft clay backyard (chosen from mockups)

- Soft daylight from the top-left, a pale blue sky, rounded green hills, a cream picket fence and a chunky grass ground strip. Everything is rounded, soft-shaded and toy-like, matching Azmoon's clay 3D style.
- Parallax: the sky is static, distant hills move slowly, the fence moves at medium speed, and the ground and obstacles move at full speed.
- Obstacles must read clearly at a glance: a strong silhouette, sitting on the ground line, with a soft contact shadow.
- The HUD has stars at the top-left, the progress bar in the middle with a skull icon, the level number at the top-right, and a pause button.

The mockup is in `.superpowers/brainstorm/…/content/level-style.html` (option A). It isn't committed.

## Characters and animation

Existing sheets (384×416 cells, 8 columns, baseline y=406, centre x=192):

| Use | Sheet / row |
|---|---|
| Head pops off | `azmoon-headchase-v3` `head-pop` |
| Headless run (loop) | `azmoon-headchase-v3` `headless-run` |
| Rolling skull | `azmoon-headchase-v3` `head-roll` |
| Catch and put back on | `azmoon-headchase-v3` `head-catch` |
| Trip scatter and rebuild (built in code, skull excluded) | `azmoon-bones-v3` `exploded-layers-0/1` (separate bone layers) |
| Celebrate | `azmoon-core-v3` `waving`; `azmoon-extras-v3` `laugh`, `dance` |
| Level-select idle | `azmoon-core-v3` `idle` |

**New art to request** (same rules as `CHATGPT_PROMPT.md`: same cell size, baseline, transparency, a JSON manifest):

- **`headless-jump`**, about 6 frames: crouch → take-off → airborne tuck → descent → landing squash. The bandana stays on the neck and there is no skull. Facing right.
- **Backyard background layers**, each a wide, horizontally tileable transparent PNG at a consistent height: `sky`, `hills-far`, `hills-near`, `fence`, `ground` (the ground strip tiles seamlessly).
- **Obstacle sheet**, with each obstacle on its own transparent cell and a JSON manifest giving its size and collision box: small rock, big rock, puddle, flower pot, garden hose loop, sleeping cat (which can have a 2-frame snore), a ball and a low hedge.
- **Level-end prop:** a tree trunk or garden wall that the skull bumps into.
- **Head-knock props** for level intros: a bird, a ball, a sneeze puff. These can be simple.

### Who makes the art and how (decided with the user)

- **Claude generates the art**, using a GPT image model through the image tool connected in the Claude app (Higgsfield). That spends the user's credits on that service. Prompts follow `CHATGPT_PROMPT.md`'s rules and attach the existing sheets as style references.
- **Order:** the game is built first with stand-in art drawn in code (like the mockup), so it's playable early. Real art is swapped in as each piece passes review.
- **Style check:** each generated sheet is compared against `assets/azmoon.png` and the v3 sheets, checking colours, lighting, the clay look, the baseline and the transparency. A sheet that drifts is regenerated rather than hand-fixed. Small fixes like trimming, fringe clean-up or alignment are done in code.
- **Fallback if `headless-jump` never comes out right:** use `azmoon-core-v3` `jumping` with the skull layer masked off.

## Controls

- Touch: tap anywhere to jump, and hold to jump higher. There's a big pause button in the corner.
- Keyboard: Space or ↑ to jump, hold for higher, Esc or P to pause.
- Holding the button doesn't repeat jumps. A new jump needs a new press after landing. A short "buffer" (about 120 ms) accepts a press just before landing, so kids don't feel cheated.

## Levels

- 10 levels in the backyard world. Each level is a small data file listing the obstacles by distance, the run speed and the head-knock intro.
- Difficulty ramps through more obstacles, closer spacing and a slightly faster run. There's no reaction-time cliff. Level 1 is nearly impossible to trip on.
- A level-select screen shows the 10 levels with their stars. A level unlocks once the previous one is finished, at any star count.

## Sound and voice

- Reuse `assets/sfx`:
  - `pop` for the head popping off.
  - `boing` for a jump.
  - `crumble` and `rattle` for a trip.
  - `slideup` for the rebuild.
  - `sparkle` and `tada` for a catch and the stars.
  - `whoosh` for a head-knock.
  - `giggle` as a random flourish.
- Light background music is optional and royalty-free. It isn't required for v1.
- There's a short Azmoon line at level start and on catch, picked from a small Arabic/English set, shown as a speech bubble and optionally spoken with Web Speech (as in the desktop app). There's a sound on/off toggle.

## Language

Arabic and English. There's a language toggle on the title screen, which defaults to the device language.

*My call:* the toggle switches Azmoon's speech bubbles and voice, plus the few menu labels (title, "play", "next"). The gameplay screen and HUD use icons and numbers only, so nothing needs mirroring. The run direction and progress bar stay left-to-right in both languages. Arabic text inside bubbles and menus renders right-to-left.

## Platform and tech (decided)

- **Phaser 3**, a web game library: scenes, scaling, touch and keyboard input, audio unlock on iOS, and arcade physics for jump and gravity.
- It's a static site with no server: HTML, JS and the assets.
- Landscape layout. On a portrait phone, show a friendly "turn your device" Azmoon animation.
- Progress (stars per level, language, sound setting) is saved on the device in `localStorage`.
- **Where it lives:** a new `game/` folder in this repo. Art is copied or built from `assets/`. *My call:* it's hosted as a **new, standalone here.now site**, separate from the download page, and linked from the README. Claude asks the user before each publish.

## Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| 1 | **Phaser 3** | Handles scaling, touch, iPad audio and scenes for free, and levels stay as simple data. Adds about 1 MB. | **Chosen** |
| 2 | Plain canvas, reusing the desktop app's sprite player | Nothing new to learn, but we'd rebuild what Phaser gives, and iPad touch and audio quirks are where home-made games usually break. | Rejected |
| 3 | Godot exported to web | Nice level editor, but a 30–40 MB download that loads slowly on kids' tablets. Too heavy for a 5-minute game. | Rejected |

Art approach: request new art from an image AI in the same strict sprite-sheet format used for Azmoon's existing sheets (`CHATGPT_PROMPT.md`), so the style matches. Chosen with the user.

## Decided with the user

- A game, made just for fun, for kids 6–10, in 5-minute sessions.
- A web game, playable on tablet, phone and computer.
- Core moment: the skull flies off and he chases it. The kid controls the headless body.
- Short levels with up to 3 stars.
- Look: soft clay backyard.
- Phaser 3. New `headless-jump` frames requested.
- A trip is a bones-only scatter built in code, with no skull in the pile.
- Claude generates the new art (GPT image model via the connected image tool), with stand-in art first.

## Left to the builder

- Exact jump physics, run speed, obstacle spacing per level, and the trip time penalty, tuned by playtesting against "a 6-year-old can finish level 1".
- Collision box sizes. These should be forgiving, smaller than the art.
- Exact HUD layout within the mockup's arrangement.
- How to pack the art into Phaser texture atlases.
- The wording of Azmoon's lines, kept short and kid-friendly in both languages.

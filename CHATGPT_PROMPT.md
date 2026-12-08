# Azmoon (عَظْمون): sprite sheet v3 request

Attach these two files to the message:
- `source-reference.png` (the original character art)
- `azmoon-spritesheet-v2.png` (the current sheet)

Then paste everything below the line.

---

Hi! I'm building **Azmoon (عَظْمون)**, a desktop pet for macOS: a mischievous cartoon skeleton who appears over every app, runs across the screen, waves, and reacts when the user clicks or drags him. The attached `azmoon-spritesheet-v2.png` is the sheet you made before. It works well, but I need **higher resolution**, **smoother versions of a few states**, and **new states**. Please produce the sheets below.

## Character (keep him identical in every frame)
- Same design as `source-reference.png` and the v2 sheet: soft clay / 3D-cartoon look, big round skull, big orange-amber eyes, a wide grin with **one missing tooth**, teal bandana tied at the neck, **orange sneaker on his right foot and teal sneaker on his left**, warm beige bones.
- Same proportions, colours and lighting in every frame and every sheet. No outlines added, no style drift, no extra props unless a state asks for one.

## Technical rules (all sheets; my code depends on these)
1. **PNG with real transparency** (RGBA). No background, no checkerboard, no chroma-key fringe, no drop shadow (I add the shadow in code).
2. **Cell size 384 × 416 px** (exactly 2× the v2 cells), **8 columns per row**. Unused cells stay fully transparent.
3. **Same scale everywhere:** a standing Azmoon is **396 px tall** (top of skull to sole), in every sheet.
4. **Feet baseline:** in every state where he stands, runs or lands, the soles touch **y = 406** of the cell (10 px above the bottom). Airborne frames may rise above it.
5. **Horizontal centre:** his body's centre stays at **x = 192** (cell centre) unless the motion itself needs to move.
6. Every looping state must **loop seamlessly** (the last frame flows into the first).
7. Running and walking states face **screen-right** unless stated otherwise. I mirror them in code for the left direction.
8. Light from the top-left, consistent across all frames.
9. Along with each sheet, give me a small **JSON manifest**: for each row, `state`, `row`, `frames`, suggested `fps`, `loop` (true/false), and any notes.

## Sheet A: `azmoon-core-v3.png` (11 rows, same order as v2, re-rendered at 2× with smoother motion)
| Row | State | Frames | What it shows |
|---|---|---|---|
| 0 | idle | 8 | Standing, gentle breathing, one slow blink, tiny head tilt |
| 1 | running-right | 8 | Full run cycle facing right, arms pumping, bandana flapping |
| 2 | running-left | 8 | Same run facing left (drawn, not just mirrored) |
| 3 | waving | 8 | Raises his right hand and waves side to side 2–3 times, big smile, then lowers it. Loopable from frame 2 to frame 5 |
| 4 | jumping | 8 | Crouch (anticipation) → launch → apex with arms and legs spread → falling → landing squash → recover |
| 5 | failed | 8 | Disappointed slump: shoulders drop, head hangs, sad eyes, then a small recovery |
| 6 | waiting | 6 | Shrug: hands open, "what?" expression |
| 7 | busy | 6 | Thinking: hand on chin, eyes looking up |
| 8 | review | 6 | Looking around curiously, left and right |
| 9 | look-000-to-157.5 | 8 | Head turns to the 8 directions 0°, 22.5° … 157.5°, as in v2 |
| 10 | look-180-to-337.5 | 8 | Head turns to 180° … 337.5°, as in v2 |

## Sheet B: `azmoon-headchase-v3.png` (his head falls off while running and he chases it)
| Row | State | Frames | What it shows |
|---|---|---|---|
| 0 | head-pop | 8 | Running right, he trips mid-stride, his **skull pops off** his neck and flies forward out of the cell; the body stumbles with arms reaching after it, a surprised "!" pose |
| 1 | headless-run | 8 | Run cycle facing right **with no head** (neck stump with the bandana still tied), arms stretched forward, reaching. Seamless loop |
| 2 | head-roll | 8 | **The skull alone**, centred in the cell, rolling: one full rotation over 8 frames, a panicked or dizzy face when the face shows. The skull is the same size as when attached. Centre the skull at (192, 300) |
| 3 | head-catch | 8 | Headless body grabs the skull with both hands, holds it up, **plops it back on his neck**, wiggles it into place, and gives a relieved grin with a thumbs-up |

In code I move the rolling head (row 2) ahead of the running headless body (row 1) across the screen, so the head must be a **separate, clean sprite** with nothing else in its cell.

## Sheet C: `azmoon-bones-v3.png` (falling apart into individual bones, NOT image tiles)
I need him to collapse into his **real separate bones**, which then fly back together.

**Rows 0–1: exploded layers, 16 pieces (8 per row).** Each cell is a full 384×416 canvas showing **only one bone or body piece**, drawn **exactly where it sits in the idle pose** (row 0, frame 0 of sheet A). Stacking all 16 cells on top of each other must rebuild the standing Azmoon perfectly. Pieces:
1. skull (with jaw)
2. neck vertebrae + bandana
3. ribcage
4. spine (lower)
5. pelvis
6. right upper arm
7. right forearm + hand
8. left upper arm
9. left forearm + hand
10. right thigh
11. right shin + orange sneaker
12. left thigh
13. left shin + teal sneaker
14. right shoulder ball joint
15. left shoulder ball joint
16. (spare) a single loose small bone, for comedy

Where pieces overlap in the assembled pose, **paint the hidden parts too**: each piece must be complete on its own (for example, the full top of the thigh that the pelvis normally hides), so pieces look right when they separate.

| Row | State | Frames | What it shows |
|---|---|---|---|
| 2 | collapse | 8 | Drawn collapse: he goes limp, then his bones clatter down into a **messy pile** with the skull on top, still grinning |
| 3 | reassemble | 8 | From the pile, the bones **spring back up** and snap together into a standing pose, ending with a "ta-da!" arms-out pose |
| 4 | pile-idle | 4 | The bone pile on the ground, the skull's eyes looking around, blinking (loop) |

## Sheet D: `azmoon-extras-v3.png` (more personality)
| Row | State | Frames | What it shows |
|---|---|---|---|
| 0 | laugh | 8 | Belly laugh: holding his ribs, leaning back, eyes squeezed shut, jaw bouncing (loop) for when he's clicked or tickled |
| 1 | dangle | 6 | **Held up by the top of his skull** (imagine an invisible hand pinching the top of the head at (192, 10)); body hanging, legs kicking, arms flailing, panicked face. Loop. The top of the skull stays fixed at the same point in every frame |
| 2 | fall | 6 | Falling through the air, arms and legs flailing, screaming face (loop) |
| 3 | land-dizzy | 8 | Hits the ground (squash), wobbles, swirly dizzy eyes, sways, shakes his head clear |
| 4 | hang-upside-down | 8 | **Upside down, hanging by his feet** from the top edge (soles at the TOP of the cell, at y = 10), arms dangling and waving, bandana hanging down, grinning; gentle swing (loop) |
| 5 | dance | 8 | Fun dance cycle: hip sway, arms up, a little kick, very rhythmic (loop) |
| 6 | moonwalk | 8 | Moonwalk: **facing left** but gliding to the right, classic heel-toe slide, one hand raised with a cool pose (loop) |
| 7 | peek | 6 | Peeking up from below a screen edge: only the top half matters (skull, eyes, one hand waving); seen from the waist up. Feet may be cut off by the cell bottom |
| 8 | talk | 4 | Standing, mouth open/closed talking frames (for lip sync while he speaks) |
| 9 | stretch | 8 | Big stretch: arms up overhead, yawn, back crack, satisfied smile, for "take a break" reminders |
| 10 | drink | 8 | Pulls out a small water bottle, drinks (water visibly goes through his ribs and splashes, comedic), wipes his mouth |
| 11 | sleep | 6 | Sitting on the floor asleep, head nodding, "Z" floating (loop) for when the pet is paused |
| 12 | sneak | 8 | Tiptoeing to the right, sneaky crouch, finger to teeth "shh" (loop) |
| 13 | spin | 8 | Pirouette, one full turn on one foot, arms out |

## Feel free to improve
If any state would read better with more or fewer frames, a stronger pose, or a different timing, change it and say what you changed in the manifest. If you have ideas for **extra funny states** that suit a desktop pet who keeps a busy person company (for example: tripping over the Dock, juggling his own skull, playing air guitar with his leg bone, peeking from behind a window corner), add them as extra rows at the end of sheet D and document them in the manifest.

## Delivery
- 4 PNG sheets (A–D) + 4 JSON manifests.
- Before sending, check that: the backgrounds are fully transparent, the cell grid is exact (384×416, 8 columns), the feet baseline is consistent, the character size is identical across sheets, and the sheet C pieces stack back into the idle pose.

Thank you!

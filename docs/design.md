# Design

> **Status: approved** (2026-11-23), including the sections from the owner's 2026-11-23 spec (approved the same day with the default answers: no colour shifts in built-in states, palette editing kept in the playground, no display face). Rewrite in place when it changes (git keeps the history).

Two things are designed here: **the orb** (the product, what developers ship) and **the site** (showcase, docs, playground).

## Feel

- **Orb**: alive, tactile, calm. A lit sphere of flowing pigment that never visibly loops or jumps. It reacts to voice without twitching. Never: a jittery audio visualiser, a neon "AI" glow, bars or waveforms.
- **Site** (F-120): an experience, not a brochure. Glass, living marble and daylight; big quiet words cut like stone; one scene a scroll. Never: pure black, flat colour, a generic AI landing page.

## The orb

Source of truth for the look: the original orb from the owner's earlier, private work (its WebGL2 shader), with the voice `level` and swirl from its native version. Reference frames of its look at rest live in `e2e/fixtures/fidelity/`. Ported faithfully: domain-warped fBm pigment on an analytic sphere, key light, softbox and ribbon highlights, rim and back light, ACES, sRGB, film grain, dithering.

### Anatomy

- **Sphere**: the shader, drawn in a WebGL2 canvas. Four colors: ground and three pigments.
- **Halo**: a soft radial light behind the sphere in pigments 1 and 2 (CSS, as the original orb's halo). Grows with level and activity. On by default, `halo={false}` turns it off.
- **Fallback**: a CSS radial-gradient picture of the orb in its own colors, shown until the shader is ready and when WebGL2 is unavailable.
- **Glass shell** (from the SwiftUI version): not in web v1; Apple Liquid Glass belongs to the SwiftUI port (Later).

### States and emotions (2026-11-23 spec)

**One material in every state.** The marble's pigment, colors and lighting never change between states (idle is the original orb, exactly). A state only changes three things, and the voice drives them:

- **Energy**: how fast the pigment flows, how deep it folds (turbulence), how fine or broad its veins are.
- **Motion**: how the pattern moves like water (swells rolling across, ripples travelling out or in, a slow whirlpool) and how the whole marble moves (turning, breathing, a beat, a bounce, a jelly swell with the voice, a short shake).
- **Brightness**: glow from within and overall brightness, rising with the voice.

| State | Energy | Motion | Brightness | Voice |
|-------|--------|--------|------------|-------|
| `idle` | the original flow | none | the original | no |
| `connecting` | slow | a slow whirlpool, ripples gathering inward to a steady beat, a little smaller | slightly dim | no |
| `listening` | calm, broad veins | slow swells; the user's voice pulls ripples inward and draws it closer | a little light from within | the user's voice, gently |
| `thinking` | fast, fine, deeply folded | a churning whirlpool, turning, rocking slowly | steady glow | no |
| `searching` | lively, a little finer | a lens magnifies the centre and the pattern streams out of it, rings travelling out, a ping of light sweeping outward (F-83) | a touch brighter, the ping | no |
| `speaking` | lively, crisp | each syllable sends a wave out, surges the flow and swells it like jelly; a light bounce | flashes brighter with the voice | the agent's voice, fully |
| `error` | restless, turbulent | choppy, turning backwards, a hard beat and a short shake on entry | dimmer | no |

Emotions layer on a state (`emotion` prop) and shift the same three dials (F-87: kept, eight in all): `happy` (quicker, brighter, bouncing), `excited` (fast, bright, bouncing to a quick beat), `calm` (slow long swells, softer), `curious` (tilting side to side and turning), `surprised` (grows, brightens, one jolt), `concerned` (slower, softer, a little dim, rocking gently), `sad` (small, dim, slow), `muted` (nearly still, dim, ignores audio). No colour shifts in built-in states or emotions (owner, Q-1): colours change only when a developer's preset sets them.

Every change springs from where the marble is now (critically damped, no overshoot), never jumps. Reduced motion: a still frame; states show through brightness only.

### Presets (2026-11-23 spec)

A preset is plain data with plain names and documented ranges, the same in every port: `speed`, `turbulence`, `veins` (size), `softness`, `detail`, `spin`, `waves`, `ripples` (+ direction), `whirl`, `chop`, `scan`, `glow`, `brightness`, `halo`, `breath`, `beat`, `bounce`, `wobble` (voice jelly), `shake`, `size`, `reactivity` (how strongly it answers audio), and optional `colors`. States, emotions and a developer's own states are all presets. The playground exports exactly this object.

### Sizes (2026-11-23 spec)

- **Sharp everywhere**: the canvas renders at the element's CSS size × device pixel ratio (up to 2×), within a total-pixel budget sized for a full-screen hero, not today's 512-pixel cap.
- **Small sizes have their own tuning** (below about 48 px): broader veins, less fine detail, no grain, no whole-marble movement (no bob, shake or swell that would jog the line of text), a tighter halo or none below 32 px, and slightly more contrast so a 20 px marble still reads as itself.
- **Many marbles on one page** (the state grid, chat messages): browsers allow only about 16 WebGL contexts per page, so every marble on a page shares one renderer and one context, each still drawn into its own element.

### Palettes

The six existing palettes, each ground plus three pigments: Pearl (default), Ember, Lagoon, Ink, Rose, Aurora. Developers can pass any four colors instead.

### Motion and performance

- Renders at up to 30 fps on every display (as the existing orbs), only while on screen and the tab is visible; still and costless otherwise.
- Audio level is smoothed (rate 10/s, as in the SwiftUI version) so the orb swells with speech instead of flickering.
- `prefers-reduced-motion`: the orb is still; states show through brightness and size only, and audio moves the halo, not the flow.

### Accessibility

- Decorative by default (`aria-hidden`). With `aria-label`, it becomes `role="img"` with that label.
- **(2026-11-23 spec)**: a correct label for each state, by default: with a `label` (e.g. the agent's name, default "Assistant"), the orb reads "Assistant, listening", "Assistant, speaking" and so on, updated as the state changes (custom states use their preset's name or `label`).
- No flashing: brightness changes stay well under three flashes a second.

## The site

Rebuilt from nothing on 2026-12-22 (F-120, owner: "ignore all previous old design think from scratch… my theme should be about liquid glass, marble nature, and luminosity… a website that's about experience… for builders"). It replaces the dark stage, the walk, Create's steps and the Franklin Gothic. Pages: `/`, `/docs/`, `/palantir/`.

**The idea**: a marble resting on a floor of living stone. When it speaks, its colours run through the stone's veins. Three materials carry everything: glass (the controls), marble (the ground) and light (the day).

### Language

- **Light is the theme.** The page runs through a day: morning at the top, day while it speaks, noon over the six, a low gold sun over yours, night for the Palantir (the only dark moment, which is what makes it special), dawn at the guide.
- **Colour**: ink `#1b2229` on stone by day, pale ink on slate by night. No accent colour of its own: every saturated colour comes from a marble, its light, or the veins it lights.
- **Type**: Marcellus, drawn after Roman letters cut in stone, for the few large words; the system font for everything read or pressed. Sentence case, no kickers, no · separators.
- **Liquid glass**: controls are lenses lying on the world. The world's shader bends its own stone inside every `[data-glass]` box, so it works in every browser; the hairline rim is CSS, so it stays sharp. The chosen option is a flat bright bead that slides. Chosen looks the same everywhere, in a switch or a chip: flat `--bead`, no shadow, no tint (F-123). **Buttons are short**: an icon, a word or two, or both; never an arrow (F-125).
- **Composition** (F-131): never crowded, never an awkward hole. One figure (the marble) and one group of words, balanced on the same line across the screen; `styles` alone is symmetrical, everything on the middle line. Three sizes with a clear jump between them: a great word, a sentence, a control. At most four things in a scene; whatever else there is waits behind a press. Inside the group 12 or 24 px; all the rest of the space goes around it. Upright screens: the words stand on the tube, from the thumb up, and the marble has all the rest. After Apple's layout guidance (group what belongs together, give what matters room) and the figure and ground, scale and asymmetrical balance of a first-year design course.
- **Interaction**: hover changes the light on a thing, never its place. The pointer moves the camera a little; a press on the stone sends a ripple through its veins; the marble itself is a button.
- **Copy** is for builders, not only developers: plain, short, what it does.

### `/`: six scenes, one day

| Scene | Light | Camera | What it says |
|-------|-------|--------|--------------|
| `top` | morning | level | The marble stands between "Talking" and "Marble" |
| `talk` | day | its own angle on each state: close, from above, far away, on the floor | It plays through a conversation by itself (listening, thinking, searching, speaking, 3.6 s each) in one great word; State and Feeling let you choose any |
| `styles` | noon | from high above | The six built-in palettes, laid on the stone. The mouse is a drop of glass that says "Choose one", then the marble's name (`home/Choose.tsx`); choosing one takes you to it, in `create` |
| `create` | gold | level | Your marble, and one bar: State, Feeling, Colours, Motion |
| `guide` | evening | level | Your marble's code: a prompt for an AI first, then React, then any website; Docs, GitHub |
| `palantir` | night | low | The special edition, last: the Eye, its fire in the veins, a door to its own page |

**A pager** (F-130, `src/world/pager.ts`): the page does not scroll. There is one number, how far from this scene to the next, and camera, light, marbles and words are all drawn from it, so nothing can fall out of step. One gesture moves it to the next scene and no further, and nothing is kept for later. It answers at once; a step takes 1.3 s, a jump across the room 1.7 s, straight there. A scroll that has not stopped may only go on once the scene has been there for 0.6 s and the turning is not dying away, which the tail of a trackpad flick always is. A finger holds the page directly: pull a little and let go, it returns; it can be caught on its way. The pager knows no browser, so `e2e/pager.spec.ts` plays it hundreds of ragged flicks. Why: the earlier versions guessed when a flick had ended and queued the next step, and a real trackpad fooled them.

**Words** hand over: the old drift off with the page while the new ones come, always some on the screen.

**The bar** (F-129, `home/Dock.tsx`): what you can change, each key saying what it is set to; pressing one opens that group alone, always in the same place. Nothing else on the screen moves.

**The run**: instead of a navbar, a glass tube with a marble in it, in your marble's own colours. It rolls to where you are; each dot is a scene, named on hover. At the right edge; on upright phones, under the thumb. Above: the name, pause, and Get it. The pause button stops all motion.

**Low screens**: what is taller than the screen (Create, Guide) scrolls in its own place, and at its end the next gesture moves on. A test checks that every control can be reached from 375 × 667 up, a phone on its side included.

### `/docs/`

The same marble slab, lying flat and still behind the words, under one bead of glass. A props table, the palettes as live marbles that re-tint the page, the preset format, audio, accessibility, performance and recipes. A slim numbered index at the side (top on phones); code and tables on frosted sheets.

### `/palantir/`: the special edition (F-119)

The home page's night, closer: one stone on dark slate, its fire warming the floor behind it, state by state. Until you choose, it tells its own story (idle to speaking, 5.2 s a state). Beside it: a line on what the stone is doing, State and Emotion; below, the code for React or HTML, and the not-affiliated line. The Eye follows the pointer.

How the film's stone maps to a voice agent: untouched, black with faint veins (idle); a hand over it, an ember wakes (connecting); fire winding inward (listening); the whole globe storming, light licking past the glass (thinking); the Eye opens and looks about (searching); the Eye fixed on you, flames on the voice (speaking); the slit snaps thin, with lightning and a shudder (error). The ring of lights seen on prop photos is a studio reflection and is left out on purpose.

### States every screen handles

No WebGL2: the stone becomes a plain gradient, the glass frosted, the marbles their CSS pictures; every word and control stays. Reduced motion: each shot is a still, and each step is a cut. A slow device draws the world smaller, down to half. Copy → a check for a moment.

## Requirements

### DES-01: Faithful port
- [ ] Side by side with the original orb at the same palette and time, the web orb is visually indistinguishable

### DES-02: States read at a glance
- [ ] Each of the seven states is distinguishable at 20, 48 and 240 px, on the dark stage, while the material stays the same

### DES-03: Reacts like a voice, not a meter
- [ ] With real speech, the orb swells and settles smoothly, with no visible flicker

## References

- F-120: RISD's foundation year (Drawing, Design, Spatial Dynamics: a material's potential; force, energy and time in space), https://www.risd.edu/academics/experimental-and-foundation-studies/foundation-year-program; Awwwards' Sites of the Day, December 2026, https://www.awwwards.com/websites/sites_of_the_day/ (objects in real light, large type, light grounds). Inspiration only.

- The original orb (the owner's earlier, private work): the shader, palettes, fallback and halo, ported in M1–M3; its look at rest is pinned by `e2e/fixtures/fidelity/`.
- Its native version: the voice level and swirl behavior (ported), and a glass shell (for the later SwiftUI port).

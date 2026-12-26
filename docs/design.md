# Design

> **Status: approved** (2026-11-23), including the sections from the owner's 2026-11-23 spec (approved the same day with the default answers: no colour shifts in built-in states, palette editing kept in the playground, no display face). Rewrite in place when it changes (git keeps the history).

Two things are designed here: **the orb** (the product, what developers ship) and **the site** (showcase, docs, playground).

## Feel

- **Orb**: alive, tactile, calm. A lit sphere of flowing pigment that never visibly loops or jumps. It reacts to voice without twitching. Never: a jittery audio visualiser, a neon "AI" glow, bars or waveforms.
- **Site** (F-133): Greek, minimal, nature. A marble in a real place, drawn round with a compass and a straightedge; few words; one scene a gesture. Never: pills, dots, puffy letters, cheap glass, pure black as a theme, a generic AI landing page.

## The orb

Source of truth for the look: `packages/core/shader/orb.frag.glsl`, described in `packages/core/spec.md`. Reference frames of it at rest live in `e2e/fixtures/fidelity/`.

**The material** (F-135, 0.29.0, replacing the original fBm pigment the owner called "dirty teeth"): colours folded into each other the way a glass marble is made. Long ribbons and pools with clean edges, softer when calm and finer when busy; mixed and shaded in OKLab, so two pigments never meet in grey; no film grain, no stains. A flat, painted disc with a little light and shade, not a 3D ball (F-121). Its edge is one soft pixel and always inside its box, so it is a whole circle even at 20 px.

### Anatomy

- **Sphere**: the shader, drawn in a WebGL2 canvas. Four colors: ground and three pigments.
- **Halo**: a soft radial light behind the sphere in pigments 1 and 2 (CSS, as the original orb's halo). Grows with level and activity. On by default, `halo={false}` turns it off.
- **Fallback**: a CSS radial-gradient picture of the orb in its own colors, shown until the shader is ready and when WebGL2 is unavailable.
- **Glass shell** (from the SwiftUI version): not in web v1; Apple Liquid Glass belongs to the SwiftUI port (Later).

### States and emotions (2026-11-23 spec)

**One material in every state.** The marble's pigment, colors and lighting never change between states (idle is the material at rest). A state only changes three things, and the voice drives them:

- **Energy**: how fast the pigment flows, how deep it folds (turbulence), how fine or broad its veins are.
- **Motion**: how the pattern moves like water (swells rolling across, ripples travelling out or in, a slow whirlpool) and how the whole marble moves (turning, breathing, a beat, a bounce, a jelly swell with the voice, a short shake).
- **Brightness**: glow from within and overall brightness, rising with the voice.

| State | Energy | Motion | Brightness | Voice |
|-------|--------|--------|------------|-------|
| `idle` | a slow flow | none | at rest | no |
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
- **Small sizes have their own tuning** (below about 48 px): broader veins, less fine detail, no whole-marble movement (no bob, shake or swell that would jog the line of text), a tighter halo or none below 32 px, and slightly more contrast so a 20 px marble still reads as itself.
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

Drawn again from nothing on 2026-12-22 (F-133, prototype approved by the owner: "Yes, build it all"). It replaces the liquid-colour site (F-132) and the stone world (F-120). Pages: `/`, `/docs/`, `/palantir/`, all from one set of parts in `apps/site/src/parts/`.

**The idea**: a living marble in real nature, and everything around it drawn as a Greek geometer would, with a compass and a straightedge.

### The six parts

Nothing on the site is made of anything else. `/parts.html` shows them alone (development only).

| Part | Is | Used for | Under a hand |
|------|----|----------|--------------|
| **Point** | a small marble | the only mark that ever means "chosen": it rolls to whatever is | |
| **Line** | a hairline with words on it (`Words`), or ticks (`Rule`) | two to four choices; a value | the ticks rise around the point |
| **Circle** | a clock round the marble (`Clock`), or a colour disc (`Disc`) | its state and emotion; its colours | see "The clock" |
| **Slab** | cut white marble | the one thing to do on a screen | the marble's colours run through its veins |
| **Frame** | four corner marks | the other thing to do | the lines meet |
| **Flute** | ribbed glass, like a column | a panel to read or copy from; the passage between two places | |

Square corners, one-pixel lines, one ink per place. Never an arrow (F-125).

**What a button says** (F-143): a sign when everyone knows it (copy, close, menu, play, sound, full screen, GitHub, X), one word when no sign says it as well (Guide, Docs, Create, Install, See it), both only for the main copy button and GitHub, which is its mark and "Repo" everywhere but the bar at the top, where the mark is enough. The signs (`parts/Icon.tsx`) are cut like the letters: hairlines, square ends, on a square of twenty. One that has done its work turns into a tick. A sign alone always has a name for a screen reader and a finger's worth of room.

**The films** (F-142): a circle with a play sign stands beside the name of what its film is about: Marble Weather by Talking Marble, Give It an Eye by Palantir. Under a hand sixty ticks go round it. It opens one player for both, with the same switch as Prompt, React and HTML at its head; one film turns into the other as a row of columns, and each waits where you left it. The time is the line with ticks. The film's own light falls on the room around it. Behind it the page holds still and the marbles are off, so the film has the whole machine. Closing fades the sound, then the picture.

**The clock** (F-137, F-140, F-141): one circle with two hands, so a state and an emotion are set as a pair, like the time. States stand on the right, emotions on the left. It has 60 marks, one a second: a state is four of them, an emotion three, so one lap of exactly a minute passes all 7 states and all 9 choices of emotion. Until it is touched a hand sweeps without a stop, with a crescent behind it, and the marble does what it points at; once you press a word or drag a hand, the pair stays. On a phone the hands stand still at the top (emotion) and the foot (state) and each half turns under the thumb; a flick carries on. Arrow keys too. Up and down still turns the page. In Create it does not run by itself.

**The sheet** (F-139): what to paste, step by step, on pale marble. It opens out of what was pressed as a row of columns, and closes the same way. The same three ways (Prompt, React, HTML; `waysFor` in `parts/code.ts`) feed it, the panel at the top of the home page and the lists in the Install scenes.

### Type and space

Titles in Italiana, words in Ysabeau Office, labels in 13 px capitals. Margins 48 px, 32 on a tablet, 24 on a phone; faint column lines carry the plan. Never crowded, never an awkward hole (F-131): one figure, the marble, with the title at the foot on the left and the one thing to do on the right.

### Three layouts (F-134)

Wide; upright (a phone or a tablet: marble above, controls under the thumb); and short and wide (a phone on its side, a small window). Everything fits from 360 × 640 up. A test goes through every scene, state and emotion at nine sizes and fails if anything is cut or covers something else.

### `/`: five scenes

| Scene | Place | What it says |
|-------|-------|--------------|
| Home | a statue | The name. A line leaves the statue's lips and reaches the marble: it is the marble's voice. Its film. A glass panel with the line to copy for a prompt, React or HTML, and nothing else in it (F-143); Guide (the sheet), Repo, Docs (F-138) |
| Marbles | each marble's own | The six marbles, by name; the clock for its state and emotion. Create |
| Create | light in shallow water | The clock for its state and emotion beside its colours on a disc, or its motion on three rules (on a phone, one of the three at a time); Use it, and a die for colours by chance |
| Install | a stoa | Your marble as a prompt for an AI, React or HTML; each opens the sheet |
| Palantir | a crater at night | The special edition, with the same clock; its film; See it |

**One gesture, one scene** (F-130, `parts/pager.ts`): the page does not scroll. One number says how far it is from this scene to the next, and the photograph, marbles and words are all drawn from it, so nothing falls out of step. A step takes 1.2 s, a jump further 1.7 s, straight there. A scroll that has not stopped may go on only once the scene has been there for 0.6 s and the turning is not dying away, as the tail of a trackpad flick always is. On a busy computer that tail can stutter or arrive as one big turn, so turns are timed by when the hand made them, and a dying flick may pause for half a second without counting as a new one. A finger holds the page: pull a little and let go, and it returns. One place becomes the next through fluted glass, as a row of columns passes; the marble itself travels to where it stands next.

### `/docs/` and `/palantir/`

Docs scroll: a sheet of pale stone over a photograph, with an index at the side and a window cut in it, through which you see the marble you try in its own place. Long code shows how it begins, the rest on request. The Palantir's page is two scenes of the same kind: the stone with its clock, then how to install it and the not-affiliated line.

How the film's stone maps to a voice agent: untouched, black with faint veins (idle); a hand over it, an ember wakes (connecting); fire winding inward (listening); the whole globe storming, light licking past the glass (thinking); the Eye opens and looks about (searching); the Eye fixed on you, flames on the voice (speaking); the slit snaps thin, with lightning and a shudder (error). The ring of lights seen on prop photos is a studio reflection and is left out on purpose. What its polished crystal does mirror is ours: a Greek colonnade at dusk, faint straight on and bright toward the edge (F-136).

### States every page handles

No WebGL2: the photographs stay, still, and the marbles are their CSS pictures; every word and control works. Reduced motion: each scene is simply there, the clock waits, the page holds still. Every word is measured against the real pixels behind it: 4.5 : 1, or 3 : 1 for titles.

### Music

In the films, both in the public domain. Marble Weather: Vivaldi, Winter, by the United States Air Force Band. Give It an Eye: Mussorgsky, Night on Bald Mountain, from Musopen. It opens on the Eye and shows the stone where people would use it: a call in an app, a site's help chat, a search at a desk, a game.

### Photographs

From Unsplash, free to use under its licence; two small specks were retouched (home, pearl). In `public/places/`: [home](https://unsplash.com/photos/gKueoYuUvs8) (statue), [pearl](https://unsplash.com/photos/cvQ6wD3bPYE) (sea at dusk), [lagoon](https://unsplash.com/photos/BVC32LJaSVU) (open water), [ink](https://unsplash.com/photos/K979sCwzIq8) (peak over clouds), [rose](https://unsplash.com/photos/RsRTIofe0HE) (pale dunes), [aurora](https://unsplash.com/photos/128bVLkKo7o) (northern lights), [water](https://unsplash.com/photos/Z0mwx0RgyKQ) (light through shallow water), [columns](https://unsplash.com/photos/pXqZs5TG2HU) (a stoa), [palantir](https://unsplash.com/photos/XoLnZ2EzAHI) (a crater at night), [slab](https://unsplash.com/photos/ZVMlab81PFY) (white marble), and `ember` (dunes at sunset, `images.unsplash.com/photo-1548272475-4a32d90e4f91`).

## Requirements

### DES-01: One look
- [x] The marble at rest matches the reference frames in `e2e/fixtures/fidelity/` (the original orb until 0.28, its own material since 0.29, F-135)

### DES-02: States read at a glance
- [ ] Each of the seven states is distinguishable at 20, 48 and 240 px, on a light and a dark ground, while the material stays the same

### DES-03: Reacts like a voice, not a meter
- [ ] With real speech, the orb swells and settles smoothly, with no visible flicker

## References

- RISD's foundation year (Drawing, Design, Spatial Dynamics), https://www.risd.edu/academics/experimental-and-foundation-studies/foundation-year-program; Awwwards' Sites of the Day, https://www.awwwards.com/websites/sites_of_the_day/; the owner's list for F-133 (nothing.tech, premotio.com, livetheresidency.com, spacex.com, omegawatches.com). Inspiration only.
- The original orb (the owner's earlier, private work): the palettes, fallback and halo, ported in M1 to M3.
- Its native version: the voice level and swirl behavior (ported), and a glass shell (for the later SwiftUI port).

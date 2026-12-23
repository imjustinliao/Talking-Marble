# Design

> **Status: approved** (2026-11-23), including the sections from the owner's 2026-11-23 spec (approved the same day with the default answers: no colour shifts in built-in states, palette editing kept in the playground, no display face). Rewrite in place when it changes (git keeps the history).

Two things are designed here: **the orb** (the product, what developers ship) and **the site** (showcase, docs, playground).

## Feel

- **Orb**: alive, tactile, calm. A lit sphere of flowing pigment that never visibly loops or jumps. It reacts to voice without twitching. Never: a jittery audio visualiser, a neon "AI" glow, bars or waveforms.
- **Site** (F-132): an experience, not a brochure. Living colour, liquid glass, one marble; big soft words; one scene a gesture. Never: pure black, a 3D room for its own sake, grey boxes, a generic AI landing page.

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

Rebuilt from nothing on 2026-12-22 (F-132, owner: "from scratch, make me feel the wow"; what they disliked: cheap buttons that did not match each other, glass that did not fit its colours, no design system, a whole room in 3D). It replaces the stone world (F-120). Pages: `/`, `/docs/`, `/palantir/`.

**The idea**: the page is the pigment the marble is made of. One pour of liquid colour fills the screen, in the colours of the marble you chose. Choose another and its colour is poured over the page, from where you pressed. Nothing is a 3D room: the liquid is flat, soft and slow, and the only object on it is the marble.

### The one rule for controls

**Glass is something to press. White is what is on, or what to press first. A dark groove is where a choice lives.** Nothing else looks pressable, and nothing pressable looks different. Everything comes from `apps/site/src/kit/kit.tsx`:

| Piece | Looks | Answers a hand by |
|-------|-------|-------------------|
| `Button`, `Copy` | clear glass that bends the liquid under it; `lit` is white, one a scene | ink in the marble's three pigments spreads from the very point you touched, and the label turns dark on it |
| `Switch` | a groove with a white pill under the chosen word; the pill stretches as it slides | pressing a word, arrow keys; as a `wheel` (more choices than fit) also by dragging, round and round, with dots for how many there are |
| `Toggle`, `Slider` | the same groove, the same white | the knob |
| Panel (code, chat, call) | dark milky glass | nothing: it holds things to read |

Buttons are short: an icon, a word or two, or both; never an arrow (F-125). A word in a wheel is there and can be read, or it is not there: never cut in half.

### Colour

Worked out from the marble in OKLCH (`stone/worlds.ts`), not picked by hand: the liquid takes the marble's deepest pigment and a neighbour of it, and is lit by whichever of its other pigments lies furthest round the colour wheel. So the marble always stands out from its page (Itten's contrast of hue): Pearl lies on sea green, Ember on red, Lagoon on petrol, Ink on indigo, Rose on plum, Aurora on violet. A marble with no colour yet lies on quicksilver. The Palantir has its own night: near-black violet with embers in it.

Words are white. The liquid knows where they are (`data-read`) and there it lies calmer and never brighter than its middle tone, so every word keeps 4.5 : 1 on every marble's colour; the edge of the calm follows the folds, so it is never seen. A test measures it on the real pixels.

### Type

One family, Google Sans Flex, wide and fully rounded (`wdth 110, ROND 100`), like something poured. Three sizes with a clear jump: a giant or a title, a sentence, a control. On `/` the titles are cast in glass by the same shader, and melt as they leave. The marble is the dot of the i in "Talking", and the o of "Docs". Sentence case, no · separators.

### Composition (F-131)

Never crowded, never an awkward hole. One figure (the marble) and one group of words on the same middle line; Choose alone is symmetrical, a wave of six. Each control has its name over it. Inside the group a small gap; all the rest of the space goes around it. Upright screens: title and marble above, controls under the thumb, the way round at the foot.

### `/`: six scenes

| Scene | What it says |
|-------|--------------|
| Home | The name, with the marble as the dot of its i. It listens, thinks and speaks by itself. Make yours, Install |
| Choose | Six marbles. The pointer over one is a round glass that magnifies it and says Choose; choosing takes you to it (F-128, F-130) |
| Customize | The marble's name; State, Emotion, Seen in (Marble, Chat, Call) and Halo, each a labelled switch. The arrows roll the next marble in |
| Create | Four drops of colour with Hue, Vivid and Light; Speed, Folds, Veins, Breath, Glow and Voice; Shuffle, Reset, Use it. The page takes the colour as you mix it |
| Guide | Your marble as a prompt for an AI, React or HTML, ready to copy; Docs |
| Palantir | The special edition by night: State, Emotion, a door to its own page |

**A pager** (F-130, `home/pager.ts`): the page does not scroll. There is one number, how far from this scene to the next, and liquid, marbles, glass and words are all drawn from it, so nothing can fall out of step. One gesture moves it to the next scene and no further, and nothing is kept for later. A step takes 1.2 s, a jump further 1.7 s, straight there. A scroll that has not stopped may only go on once the scene has been there for 0.6 s and the turning is not dying away, which the tail of a trackpad flick always is. A finger holds the page directly: pull a little and let go, it returns. The pager knows no browser, so `e2e/pager.spec.ts` plays hundreds of ragged flicks through it.

**Between scenes** the marble itself travels to its next place, so there is always something to follow; words melt first and the next ones pour in after. A test flicks as fast as a hand can and checks that a marble is always in sight.

### `/docs/` and `/palantir/`

They scroll, so their glass is the browser's own (`html.plain` in `kit.css`), with the same rules, colours and ink. Docs: a reading sheet of dark glass and an index with a white pill that travels as you read; pressing a palette pours it over the page. Palantir: the stone tells its own story (idle to speaking, 5.2 s a state) until you choose; below, "Swap one tag" with the code, and the not-affiliated line. On a phone the stone and its State switch share the first screen.

How the film's stone maps to a voice agent: untouched, black with faint veins (idle); a hand over it, an ember wakes (connecting); fire winding inward (listening); the whole globe storming, light licking past the glass (thinking); the Eye opens and looks about (searching); the Eye fixed on you, flames on the voice (speaking); the slit snaps thin, with lightning and a shudder (error). The ring of lights seen on prop photos is a studio reflection and is left out on purpose.

### States every screen handles

No WebGL2: a still colour, the browser's own glass, the marbles their CSS pictures; every word and control stays. Reduced motion: each scene is simply there, and then holds still. A slow device draws the liquid coarser; it is soft, so it hardly shows. Copy → a check for a moment. Every scene fits with nothing cut or covered from 360 × 640 up, a phone on its side included.

### Next (F-133, a prototype: not the site yet)

`/next.html`, and `/next.html?parts` for the components alone. The site is drawn with a compass and a straightedge, after Greek geometry, over real nature. Everything is one of these, and nothing else:

- **Point**: a small marble. It rolls to whatever is chosen; no other mark ever means "chosen".
- **Line**: words on a hairline (two to four choices), or a rule whose ticks rise around the point (a value).
- **Circle**: a dial round the marble for its state or emotion. On a phone the dial turns and the choice comes to its foot.
- **Slab**: cut stone, the one thing to do on a screen. Under a hand, the marble's colours run through its veins.
- **Frame**: four corner marks, the other thing to do. Under a hand, the lines meet.
- **Flute**: ribbed glass, like a column. Copy panels are made of it, and one place turns into the next through it.

Square corners, one-pixel lines, one ink per place. Titles in Italiana, words in Ysabeau Office, labels in 13 px capitals. Margins 48 px (32 on a tablet, 24 on a phone). Each marble has a place of its own. On the first screen a line leaves the statue's lips and reaches the marble; it is the marble's voice.

#### Photographs

From Unsplash, free to use under its licence; two small specks were retouched (home, pearl). In `public/places/`: [home](https://unsplash.com/photos/gKueoYuUvs8) (statue), [pearl](https://unsplash.com/photos/cvQ6wD3bPYE) (sea at dusk), [lagoon](https://unsplash.com/photos/BVC32LJaSVU) (open water), [ink](https://unsplash.com/photos/K979sCwzIq8) (peak over clouds), [rose](https://unsplash.com/photos/RsRTIofe0HE) (pale dunes), [aurora](https://unsplash.com/photos/128bVLkKo7o) (northern lights), [water](https://unsplash.com/photos/Z0mwx0RgyKQ) (light through shallow water), [columns](https://unsplash.com/photos/pXqZs5TG2HU) (a stoa), [palantir](https://unsplash.com/photos/XoLnZ2EzAHI) (a crater at night), [slab](https://unsplash.com/photos/ZVMlab81PFY) (white marble), and `ember` (dunes at sunset, `images.unsplash.com/photo-1548272475-4a32d90e4f91`).

## Requirements

### DES-01: Faithful port
- [ ] Side by side with the original orb at the same palette and time, the web orb is visually indistinguishable

### DES-02: States read at a glance
- [ ] Each of the seven states is distinguishable at 20, 48 and 240 px, on the site's liquid, while the material stays the same

### DES-03: Reacts like a voice, not a meter
- [ ] With real speech, the orb swells and settles smoothly, with no visible flicker

## References

- F-132, F-120: RISD's foundation year (Drawing, Design, Spatial Dynamics: a material's potential; force, energy and time in space), https://www.risd.edu/academics/experimental-and-foundation-studies/foundation-year-program; Awwwards' Sites of the Day, December 2026, https://www.awwwards.com/websites/sites_of_the_day/ (objects in real light, large type, light grounds). Inspiration only.

- The original orb (the owner's earlier, private work): the shader, palettes, fallback and halo, ported in M1–M3; its look at rest is pinned by `e2e/fixtures/fidelity/`.
- Its native version: the voice level and swirl behavior (ported), and a glass shell (for the later SwiftUI port).

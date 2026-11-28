# RAMA: Path of Dharma — Vertical Slice Build Spec

> This document is the single source of truth for building the first playable slice.
> If something here is ambiguous, make a reasonable decision, write it down in `DECISIONS.md`, and keep going.

---

## 1. Goal

Build a **playable 20–30 minute browser demo** of a 2D side-scrolling action game in which the player is **Rama** during the Aranya Kanda (forest exile) section of the Ramayana.

The demo covers: **Panchavati forest → the Golden Deer chase → the Maricha boss → the abduction of Sita (ending cutscene)**.

It must prove three things:
1. **Archery feels great** (aiming, drawing, releasing, hitting).
2. **The Dharma system is understandable and matters** (honourable play makes you stronger).
3. **The divine astra "mantra" mechanic is fun** (a rhythm input that unleashes a powerful attack).

---

## 2. Tech stack (fixed)

| Area | Choice |
|---|---|
| Language | TypeScript (strict mode) |
| Engine | **Phaser 3** (latest 3.x) with Arcade Physics |
| Bundler / dev server | **Vite** |
| Tests | **Vitest** for pure game logic (Dharma, damage, mantra timing, save data) |
| Art | **No external asset downloads.** All visuals are generated in code (Phaser Graphics → textures) or hand-written SVG in the repo |
| Audio | **Web Audio API**, synthesized in code (drones, drums, bow twang, hits). No downloaded audio files |
| Persistence | `localStorage` (wrapped in try/catch) for settings and checkpoint |

Commands that must work:
```bash
npm install
npm run dev      # play at http://localhost:5173
npm run build    # production build in dist/
npm test         # logic tests pass
```

---

## 3. Project structure

```
ramayana-game/
  index.html
  package.json
  vite.config.ts
  tsconfig.json
  DECISIONS.md            # running log of judgment calls
  src/
    main.ts               # Phaser game config
    config/
      balance.ts          # ALL tunable numbers live here
      controls.ts
    scenes/
      BootScene.ts        # generate textures + audio
      TitleScene.ts
      StoryScene.ts       # reusable narrated cutscene / dialogue scene
      PanchavatiScene.ts  # Level 1
      DeerChaseScene.ts   # Level 2
      MarichaBossScene.ts # Boss
      EndingScene.ts
      HUDScene.ts         # runs in parallel with gameplay scenes
      PauseScene.ts
    entities/
      Rama.ts
      Lakshmana.ts
      Arrow.ts
      enemies/
        Rakshasa.ts       # base melee demon
        RakshasaArcher.ts
        IllusionDeer.ts
        Maricha.ts
    systems/
      Dharma.ts           # pure logic, unit tested
      Mantra.ts           # pure logic, unit tested
      Combat.ts           # damage, hit-stop, knockback
      Dhyana.ts           # slow-motion focus
      Checkpoint.ts
    art/
      palette.ts
      textures.ts         # procedural sprite generation
    audio/
      synth.ts
    data/
      dialogue.ts         # all story text
  tests/
    dharma.test.ts
    mantra.test.ts
    combat.test.ts
```

---

## 4. Controls

| Action | Keyboard + mouse | Gamepad (stretch) |
|---|---|---|
| Move | A / D | Left stick |
| Jump | Space | A |
| Dodge roll (brief invulnerability) | Shift | B |
| Aim bow | Mouse position | Right stick |
| Draw / release arrow | Hold / release left mouse | Hold / release RT |
| Sword slash (close range) | Right mouse or F | X |
| Dhyana (slow-motion focus) | Hold Q | LT |
| Invoke astra (opens mantra input) | E | Y |
| Spare a surrendering enemy | R (when prompted) | Y (when prompted) |
| Command Lakshmana: Hold position / Follow | C | D-pad |
| Pause | Esc | Start |

---

## 5. Core mechanics

All numbers below go in `src/config/balance.ts` so they can be tuned.

### 5.1 Rama movement
- Run speed 220 px/s; jump velocity 520; gravity 1200.
- Coyote time 100 ms, jump buffer 100 ms.
- Dodge roll: 0.35 s, 260 px/s, invulnerable for the first 0.25 s, 0.8 s cooldown.
- Health: 100. Shown as a lotus-petal bar.

### 5.2 Archery (most important feature — polish this first)
- Holding the mouse draws Kodanda over **0.6 s**. Draw level 0→1 is shown by the bowstring stretching and a thin aim line that gets longer and steadier.
- Arrow damage scales with draw: `damage = 8 + 22 * drawLevel`. Arrow speed: 600–1400 px/s by draw.
- **Perfect release:** releasing within a 120 ms window right as the draw reaches full gives a golden arrow (+50% damage, pierces one enemy) and a soft chime.
- Arrows are affected lightly by gravity (so long shots arc).
- Hitting a weak point (marked on enemies with a faint glow) = 2× damage.
- Juice: 40 ms hit-stop on hits, small camera shake on perfect shots, damage numbers, enemy flash white.
- Arrows are unlimited (no ammo) — this is about skill, not resource scrounging.

### 5.3 Sword
- 3-hit combo, 10 / 10 / 18 damage, short range. Exists so close-up enemies aren't frustrating.

### 5.4 Dhyana (focus)
- Holding Q slows the world to 30% speed (Rama aims at normal speed).
- Drains a **Dhyana meter** (full meter = 4 s). Refills slowly over time and quickly on perfect releases.
- Visual: desaturate the world, add a warm golden vignette, low drone sound.

### 5.5 Divine astras + Mantra input
- Pressing E (with enough **Tapas**, earned by landing hits and acting honourably) opens the mantra prompt: the world freezes, a ring appears around Rama, and **4 syllables** (Devanagari glyphs with a transliteration under them, e.g. ॐ "Om") pulse toward the centre to a drum beat.
- The player presses the matching keys (W A S D, shown on each syllable) in time with the beat.
  - Timing: Perfect ≤ 60 ms, Good ≤ 140 ms, Miss beyond that.
  - Result quality = average of the 4 inputs → scales the astra's power (Miss on all 4 = the astra fizzles).
- Astras in this slice:
  1. **Agneyastra** (fire, unlocked from the start): a flaming arrow that explodes, damaging everything in a radius.
  2. **Vayavyastra** (wind, unlocked during Level 2): a gust that blows enemies back and **dispels illusions**. Required against Maricha.
- The **Dharma level changes the mantra**: high Dharma = slower beat, wider timing windows. Low Dharma = faster beat, tighter windows, and the syllables jitter. This is how Dharma makes you stronger in a way the player can feel.

### 5.6 The Dharma system (the core idea of the game)
Dharma runs from 0 to 100 and starts at 60. It is shown as a small flame near the health bar that burns brighter or dimmer. When it changes, show a short floating line of text explaining why (e.g. "+5 Dharma — mercy shown").

| Action | Change |
|---|---|
| Spare a rakshasa who surrenders (press R) | **+5** |
| Attack an enemy who is surrendering or fleeing | **−10** |
| Protect a sage / villager NPC through an encounter | **+8** |
| An NPC you were protecting gets hurt | **−3** per hit |
| Harm a forest animal (deer, birds, peacocks wander the level) | **−5** |
| Complete an optional promise quest | **+10** |

Dharma effects:
- **High (≥ 75):** wider mantra windows, Tapas fills 25% faster, sages bless you (heal once per level).
- **Middle (40–74):** normal.
- **Low (< 40):** narrow, jittery mantra, Tapas fills slowly, Lakshmana says something worried.
- Enemies have a chance to **surrender** when brought under 25% health: they kneel, drop their weapon, and a "Spare (R)" prompt appears for 3 s. Spared enemies run off into the forest. Some come back later as a small reward (e.g. a former rakshasa warns you about an ambush).
- Rama cannot "lose" because of low Dharma, but the ending text changes (see §7).

Put the Dharma logic in `systems/Dharma.ts` as pure functions with no Phaser imports, and unit-test it.

### 5.7 Lakshmana (AI companion)
- Follows Rama, keeps about 120 px away, jumps platforms with simple pathing (teleport him behind Rama if he gets stuck > 3 s off screen).
- Fights with his own bow at slower fire rate and 50% of Rama's damage. He never kills a surrendering enemy.
- Command C toggles **Follow** / **Hold here** (useful for guarding sages).
- Cannot die: at 0 HP he kneels for 5 s, then gets back up.
- Says short lines (speech bubbles) at key moments. Keep them respectful and in character.

---

## 6. Levels

Each level must take **5–10 minutes** and have a checkpoint halfway through.

### Level 1 — Panchavati (tutorial + core loop)
- Setting: a lush forest ashram by the Godavari river. Parallax layers: distant hills, tall sal trees, river, foreground ferns.
- Opens with a short StoryScene: Rama, Sita and Lakshmana living peacefully in the ashram. Sita tends a garden.
- Teaches, in order, with short on-screen prompts (no walls of text): move/jump → draw and release → perfect release → sword → dodge → Dhyana → spare a surrendering enemy → Agneyastra mantra.
- Main encounter: rakshasas attack a group of **3 sages** doing a yagna. Player must defend them (protect-NPC Dharma event). 3 waves.
- Optional promise quest: a forest-dweller child has lost a goat in the woods; find it on an alternate path and return it (+10 Dharma).
- Ends with the golden deer appearing near the ashram. Sita asks for it; Rama asks Lakshmana to guard Sita and sets out.

### Level 2 — The Golden Deer chase
- Rama alone (Lakshmana stays behind to guard Sita — matches the epic).
- A shimmering golden deer runs ahead. The level scrolls deeper into darker forest; colours shift from green to purple-blue.
- Mechanic: **illusions**. Fake deer and fake paths appear. The real deer leaves a golden footprint trail. Illusion enemies (shadow rakshasas) only take damage when Dhyana is active.
- Midway Rama gains **Vayavyastra** (a vision of Sage Agastya's blessing — short StoryScene).
- Platforming sections: fallen logs, vines, a stream crossing.
- Ends in a clearing where the deer turns and stares.

### Boss — Maricha
- The deer transforms into **Maricha**, a large rakshasa sorcerer.
- **Phase 1 (deer form):** fast dashes across the arena. Dodge and land arrows while he's stunned after a dash.
- **Phase 2 (illusion):** splits into 4 copies. Vayavyastra or Dhyana reveals the real one. Copies throw dark orbs.
- **Phase 3 (true form):** big health bar, summons small shadows, a weak point glows on his chest during an attack wind-up. A perfect-release golden arrow into the weak point staggers him.
- On defeat Maricha cries out in **Rama's voice**: "Ha Sita! Ha Lakshmana!" (shown as text). Rama realises the trick. Cut to the ending.
- Boss health ~600 total split across phases. Should take a first-time player 3–5 minutes.

---

## 7. Ending

StoryScene, illustrated with simple stylised scenes (silhouettes on painted gradient skies):
1. Lakshmana, hearing the cry, reluctantly leaves Sita, drawing a protective line around the ashram.
2. Ravana arrives disguised as a mendicant. Sita steps across the line to offer alms.
3. Ravana's Pushpaka chariot rises into the sky carrying Sita. Jatayu, the old vulture king, flies to stop him.
4. Rama and Lakshmana return to an empty ashram. Final line: *"The search for Sita begins…"*

Then a **results screen**: time, accuracy, perfect releases, enemies spared, final Dharma, and a closing line that depends on Dharma:
- High: "Your arrows were guided by Dharma."
- Middle: "The path of Dharma is long. Walk it with care."
- Low: "Strength without restraint is not the way of Rama."

Stretch goal: make the Jatayu vs. Ravana sky fight a short playable flying segment as Jatayu.

---

## 8. Art direction

- Inspired by **Indian miniature paintings and temple murals**: flat colour shapes, bold outlines, gold accents, decorative borders on UI.
- Palette (put in `art/palette.ts`): saffron `#F4A300`, vermilion `#D7263D`, indigo `#2E3A87`, peacock teal `#0F7173`, leaf green `#5B8C2A`, ivory `#F6EFD9`, gold `#D4AF37`, deep night `#1B1035`.
- **Rama** has blue-toned skin (traditional depiction), saffron dhoti, gold armlets, a tall bow taller than his body. **Lakshmana** fair-skinned, green-and-gold. **Sita** in red and gold. **Rakshasas** dark purples and reds, horns, glowing eyes — menacing but not gory.
- All characters can be built procedurally from simple shapes (circles, rounded rects, polygons) with 2–4 frame animations (idle bob, run, draw bow, hurt). Prioritise readable silhouettes over detail.
- UI frames use a simple repeating paisley/lotus border drawn in code.
- No blood. Defeated enemies dissolve into dark smoke.

## 9. Audio direction

- Synthesized with Web Audio: a tanpura-like drone (layered detuned saw/sine with slow filter movement), tabla/mridangam-style percussion (pitched noise bursts + sine thumps), a bowstring twang (plucked string synthesis), arrow whoosh, impact thuds, a soft bell for perfect releases.
- Mantra input uses the drum beat as the timing reference — audio and visuals must stay in sync (schedule with `AudioContext.currentTime`, not `setTimeout`).
- Master / music / SFX volume sliders in the pause menu.

---

## 10. Cultural and tone guidelines

- These are sacred figures to many people. Keep everything **respectful**: no jokes at the characters' expense, no comedic deaths of divine characters, no sexualised designs.
- Rama is calm, dignified, and compassionate even in battle. Lakshmana is loyal and protective. Sita is strong and gracious, not helpless.
- Use correct names and spellings: Rama, Sita, Lakshmana, Ravana, Maricha, Jatayu, Panchavati, Godavari, Agastya, Kodanda, Agneyastra, Vayavyastra.
- Dialogue should be simple, slightly formal English. A few Sanskrit words are welcome where natural.
- Put all dialogue in `data/dialogue.ts` so it can be reviewed and edited in one place.

---

## 11. Menus and UX

- Title screen: game name in a decorative frame, "Begin", "Continue" (if a checkpoint exists), "Controls", "Settings".
- Pause menu: Resume, Restart from checkpoint, Controls, Volume, Quit to title.
- Death: fade to dark, "Rise again" → restart from last checkpoint. Dharma is kept.
- Settings: volume sliders, screen shake on/off, **assist mode** (wider mantra windows + 50% less damage taken) for accessibility.
- Game renders at 1280×720 logical resolution and scales to fit the window (Phaser `Scale.FIT`), pixel-smooth.

---

## 12. Milestones (build in this order; each must be playable before moving on)

1. **Skeleton** — Vite + Phaser + TS project runs, Boot → Title → empty test level. `npm test` runs.
   ✅ *Done when:* `npm run dev` shows the title screen and a level you can walk around in.
2. **Rama + archery** — movement, bow aim/draw/release, perfect release, a training dummy that shows damage numbers.
   ✅ *Done when:* shooting the dummy feels responsive and satisfying.
3. **Enemies + combat** — Rakshasa (melee) and Rakshasa Archer, sword, dodge, hit-stop, health, death/checkpoint.
4. **Dharma + surrender + Dhyana** — full Dharma rules with tests, HUD flame, surrender/spare flow.
5. **Mantra + Agneyastra** — rhythm input with tests, Dharma affects timing.
6. **Lakshmana AI.**
7. **Level 1 complete** with story scenes, tutorial prompts, sage defence, promise quest.
8. **Level 2 complete** with illusions and Vayavyastra.
9. **Maricha boss.**
10. **Ending + results screen + menus + settings.**
11. **Polish pass** — tuning, juice, audio mix, bug fixing.

After each milestone: run `npm test` and `npm run build`, play-test it in the browser, and add a line to `DECISIONS.md` describing what was done and any judgment calls.

---

## 13. Verification checklist (final)

- [ ] `npm install && npm run build && npm test` all succeed with no errors.
- [ ] The whole demo can be played start to finish without crashes or soft-locks.
- [ ] No console errors during a full playthrough.
- [ ] Every mechanic in §5 is used at least once in the levels.
- [ ] Sparing enemies and protecting sages visibly changes Dharma, and Dharma visibly changes the mantra.
- [ ] Lakshmana never gets permanently stuck.
- [ ] Runs at 60 fps in Chrome on a normal laptop.
- [ ] No external asset downloads; everything is generated in code or committed in the repo.
- [ ] All story text is in `data/dialogue.ts` and follows §10.

---

## 14. Out of scope for this slice

Multiplayer, Hanuman / Sita playable chapters, the war chapters, skill trees, inventory/gear, voice acting, mobile touch controls, saving mid-level beyond checkpoints. These come later in the full game (see the overall concept: 7 Kandas, Hanuman's Lanka chapter, Rama Setu, Kumbhakarna, Indrajit, three-phase Ravana finale).

# DECISIONS.md — running log of judgment calls

Built against `BUILD_SPEC.md`. Each entry notes what was done for a milestone and any
place where the spec was ambiguous and a call had to be made.

## Milestone 1 — Skeleton
- Vite 6 + Phaser 3.90 + TypeScript (strict) + Vitest 3. `npm run build` runs `tsc --noEmit` first so type errors fail the build.
- Added `src/state/GameState.ts` (not in the spec's file list): a single store for Dharma, Tapas, stats, unlocks and settings, plus an event emitter the HUD listens to. Scenes restart often (death, vision cutscene), so run state must live outside any scene.
- Added `src/scenes/BaseLevelScene.ts`: the three gameplay scenes share ~90% of their logic (world building, Rama, arrows, Dhyana, mantra, Dharma events, checkpoints, death). Levels extend it and only implement layout + scripting.
- Added `src/ui/` (Ui kit, SettingsPanel, SpeechBubble, MantraOverlay). The spec's tree had no UI folder; these are shared by several scenes.

## Milestone 2 — Rama + archery
- The bow is a separate rotating sprite anchored at Rama's hand; the bowstring, nocked arrow and aim line are redrawn each frame with Graphics so the string visibly stretches with the draw. The aim line is dashed, lengthens with draw level, wobbles with amplitude `(1 - draw)^2`, and its tip ring turns gold inside the perfect window so the player can *see* the window.
- Draw time is accumulated from real (unscaled) frame delta so Dhyana does not slow the draw. The per-frame delta cap is 100 ms (not 50) so a 20–30 fps machine does not shorten the player's draw.
- Edge-triggered inputs (jump, dodge, sword, E, R, C, Tab, Esc) are captured from `keydown` events rather than polled with `JustDown`: Phaser clears `_justDown` on key-up, so a tap shorter than one frame is lost at low frame rates. Jump buffering is measured from the actual key event.
- Variable jump height (release Space early to cut the jump) was added; it is cheap and makes platforming feel better.
- Arrows use a 30% gravity factor (`ARCHERY.arrowGravityFactor`) by Arcade `setGravityY(-world * 0.7)`.
- Training dummies are `Enemy` subclasses with "infinite" HP so all the hit juice (flash, numbers, hit-stop, weak point) comes for free.

## Milestone 3 — Enemies + combat
- Enemy base class `entities/enemies/Enemy.ts` (added) owns health, flash, damage numbers, weak-point glow, surrender/spare, and death-into-smoke. Enemies use a Dhyana-scaled clock (`level.worldNow`) so their wind-ups slow down with the world; Rama's timings use real time.
- Surrender prompt lasts 3 s per spec. **If the player does not spare in time the enemy gets back up and fights on** (rather than fleeing for free) — this keeps the choice meaningful. An enemy surrenders at most once.
- Attacking a yielding enemy costs −10 Dharma **once per enemy** (not per sword hit), otherwise a 3-hit combo would triple-punish one decision.
- Hit-stop is implemented by pausing the Arcade world for 40 ms of real time.
- Falling into a gap/stream anywhere returns Rama to his last safe standing spot with 12 damage (and Lakshmana / the goat are brought along). This replaces an instant-death pit, which the spec does not ask for.

## Milestone 4 — Dharma + surrender + Dhyana
- Dharma, tier thresholds, Tapas multipliers and the mantra-parameter mapping are pure functions in `systems/Dharma.ts` (tested in `tests/dharma.test.ts`).
- Dhyana: world time scale 0.3 via Arcade `world.timeScale`, `time.timeScale`, `tweens.timeScale`, `anims.globalTimeScale`. Visuals: golden radial vignette (canvas gradient texture) + a camera ColorMatrix desaturation on WebGL (skipped on Canvas renderer).
- "Protect a sage" (+8) is awarded once, after the third wave, if no sage was knocked down; each hit on a sage is −3 during the encounter. Sages never die: at 0 HP they kneel until the encounter ends.
- Sages' blessing (high Dharma): one heal of 50 per level, given after the yagna is saved.

## Milestone 5 — Mantra + Agneyastra
- Syllables approach the ring from the direction of their key (W top, A left, S bottom, D right) — the layout teaches itself.
- Drums are scheduled on `AudioContext.currentTime`; syllable positions are computed from the same clock, so audio and visuals cannot drift. A 2-beat count-in precedes the four syllables.
- Presses more than `goodMs` before a beat are ignored (do not burn the syllable); a wrong key inside the window is a Miss; syllables whose window passes are auto-missed.
- Tapas is spent even when the mantra fizzles (all four missed). Astra power = `0.35 + 0.65 × quality` (`Combat.astraDamage`).
- Agneyastra ignores gravity and explodes on first contact (enemy or ground); Vayavyastra is instant in the facing direction and sets a 6 s `dispelledUntil` on illusions.

## Milestone 6 — Lakshmana
- Follows 120 px behind Rama (`rama.x - facing × 120`), jumps when blocked, when Rama is above, or when a probe finds a gap ahead. If off-screen (or below ground level) for >3 s he is teleported behind Rama with a small puff.
- Fires every 1.6 s at 50% of a full-draw arrow; `nearestHostile()` excludes yielding and currently-invulnerable illusions, so he never kills a surrendering enemy.
- At 0 HP he kneels 5 s, then returns at 60% HP.

## Milestone 7 — Level 1 (Panchavati)
- Geography: the level is a morning patrol *out* from the ashram (ashram at the start) to the sages' yagna; the golden deer appears in a StoryScene back at the ashram at the end. This keeps the "ashram at the start" intro and the "deer near the ashram" ending both true without backtracking.
- Tutorial prompts are a sequence, but all spawns (tutorial rakshasa, Agneyastra targets) are **position-triggered** so a player who runs ahead can never soft-lock the level. The tutorial rakshasa has a 100% surrender chance so mercy is always taught; Tapas is filled once to teach the mantra.
- Optional goat quest: child at x≈2450, goat on a high ledge reached by a stone staircase; R calls the goat, which then follows; returning it within 120 px of the child grants +10. Quest completion is saved in the checkpoint.
- If the player has spared anyone, a former rakshasa appears before the yagna and warns of "archers in the high trees".

## Milestone 8 — Level 2 (Golden Deer)
- The real deer floats along a waypoint path at ground level, waits when Rama is >420 px behind, and leaves glowing footprints every 44 px. False deer vanish when approached within 150 px or when shot.
- "Fake paths": `illusion_platform` tiles dissolve underfoot unless Dhyana is held (they also fade while Dhyana is on, and Vayavyastra blows them away). Standing on one never counts as a safe respawn point.
- The Agastya vision is a StoryScene that returns to the level at checkpoint 1; Vayavyastra is unlocked before leaving so a death afterwards keeps it.
- Ambient colour shift: trees/hills/sky are tinted toward purple-blue as a function of Rama's x.

## Milestone 9 — Maricha
- Phase health 150 / 150 / 300 (= 600). Phase 1 deer form: pace → 0.7 s telegraphed wind-up (tint, quiver, "!") → dash → 1.5 s stun with the weak point exposed. Phase 2: real body + 3 decoy sprites, all throw orbs; Dhyana or Vayavyastra reveals (decoys fade, real one glows); hitting a decoy bursts it; copies reshuffle every 6 s. Phase 3: slam with 1.1 s wind-up during which the chest weak point is active; a **perfect** golden arrow there staggers him for 2.5 s and deals +40.
- The boss's `takeHit` restores the phase's own texture after the base class's hurt-frame swap (the true-form frame is 180×220 and would otherwise shift the deer's body).
- Dying in the boss restarts at the boss (an in-memory checkpoint).

## Milestone 10 — Ending + results + menus
- The defeat lines and the four ending pages are played as one StoryScene, followed by `EndingScene` (results + Dharma-dependent closing line). The checkpoint is cleared on completion.
- The Jatayu stretch goal was **not** built; Jatayu appears in the illustrated ending only.

## Milestone 11 — Polish / verification
- Browser tools were unavailable in this session, so play-testing was done with a headless Chrome harness (puppeteer-core driving the installed Chrome via SwiftShader) that scripts inputs, reads game state through a dev-only `window.__RAMA__` hook, captures console/page errors and screenshots. Three full start-to-finish runs (title → both levels → boss → ending → results → title) completed with zero console or page errors. Bugs found and fixed this way: dropped key taps, a desaturation blend that read back a value `ColorMatrix.reset()` overwrites, Lakshmana stuck in a river, a restart crash in `shutdownLevel`, the boss sinking through the floor after a hit, sage-wave enemies idling out of aggro range.
- Not verifiable headlessly: real-GPU frame rate (SwiftShader ran ~15 fps; the scene is light — a few hundred display objects, no particle systems) and audio quality (synthesis code paths execute without errors but were not listened to here).

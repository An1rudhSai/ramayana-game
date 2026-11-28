Build the game described in `BUILD_SPEC.md` in this folder (`ramayana-game/`).

It's a 2D side-scrolling browser action game, built with Phaser 3, TypeScript and Vite. You play Rama in the forest exile section of the Ramayana: the Panchavati forest, then the Golden Deer chase, then the Maricha boss, then the ending cutscene where Sita is taken.

How to work:
- Read all of `BUILD_SPEC.md` before writing any code. It is the source of truth.
- Build the milestones in §12 in order. Each one must run before you start the next.
- After each milestone, run `npm test` and `npm run build`. Then open the game in the browser and play it to check it actually works. Fix problems before moving on.
- Put every tunable number in `src/config/balance.ts`. Keep the Dharma and Mantra logic as pure functions, with unit tests.
- Don't download any art or audio. Generate all of it in code, as described in §8 and §9.
- When something in the spec is unclear, choose something sensible, write it down in `DECISIONS.md`, and keep going. Don't stop to ask.
- Spend extra time polishing the archery (§5.2). The whole game depends on it feeling good.
- Follow the cultural and tone guidelines in §10 everywhere.

You're done when every box in the verification checklist in §13 is ticked. Finish with a short summary: what you built, how to run it, and anything that's left over or still rough.

# Rama: Path of Dharma — vertical slice

A 2D side-scrolling browser action game set in the Aranya Kanda of the Ramayana:
Panchavati forest → the Golden Deer chase → the Maricha boss → the abduction of Sita.

Built with Phaser 3, TypeScript and Vite. **All art and audio are generated in code** — no asset files.

```bash
npm install
npm run dev      # play at http://localhost:5173
npm run build    # type-check + production build in dist/
npm test         # Vitest unit tests for Dharma, Mantra, Combat, Dhyana and save data
npm run deploy   # build and publish dist/ to the gh-pages branch
```

**Play it online:** https://an1rudhsai.github.io/ramayana-game/

## Controls

| Action | Input |
|---|---|
| Move / jump | A, D / Space |
| Dodge roll | Shift |
| Aim · draw · release | Mouse · hold left button · release |
| Sword | Right mouse or F |
| Dhyana (slow-motion) | Hold Q |
| Invoke astra (mantra) | E · Tab switches astra |
| Spare / interact | R |
| Lakshmana hold / follow | C |
| Pause | Esc |

## Where things live

- `src/config/balance.ts` — every tunable number.
- `src/systems/` — pure game logic (no Phaser imports), unit-tested in `tests/`.
- `src/scenes/BaseLevelScene.ts` — shared gameplay scene; levels extend it.
- `src/art/textures.ts` — procedural sprite generation. `src/audio/synth.ts` — Web Audio synthesis.
- `src/data/dialogue.ts` — all story text.
- `DECISIONS.md` — judgment calls made while building.

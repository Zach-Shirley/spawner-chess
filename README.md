# Spawner Chess

Chess where a capture feeds a piece, and a fed piece can spawn a smaller one.

**[Play it in your browser](https://zach-shirley.github.io/spawner-chess/)**. It works on phones and offline after the first visit.

![Choosing where a fed queen spawns a rook](docs/spawning.jpg)

## The rules that differ from chess

1. **Capture to feed.** A queen, rook, bishop or knight that captures anything is fed. A red badge on it shows what it can spawn. Pawns and kings are never fed.
2. **Spend a turn to spawn.** On a later turn a fed piece may spawn instead of moving. It stays put, and a smaller piece appears on an empty square touching it.
3. **One step smaller.** Queen to rook, rook to bishop, bishop to knight, knight to pawn.
4. **One spawn per capture.** Captures don't stack. New pieces can capture, get fed and spawn too.
5. **Pawns** can't appear on either end rank or one step from promoting.

Everything else is ordinary chess, and checkmate wins.

Tap a fed piece once to move it and again to spawn. The Spawn button and the S key do the same.

## Status

Finished and playable, December 2026: five computer levels, or two players on one screen. Tested by scripts with mouse, touch and keyboard in Chrome. Not tested on a real phone, in Safari, or by a person playing the levels. STATUS.md has the measurements and known limits.

## Run it

```powershell
npm install
npm run dev
npm test
npm run build
```

`npm run arena -- fed 40 medium medium 2` plays the computer against itself. `half`, `deep` and `anywhere` are other spawning rules that were tried, and `standard` is plain chess.

## How it's made

- `src/variant/spawner.ts` holds the spawning rules, on top of the Foundry chess engine in `src/engine`.
- `tests/referee.ts` is a second rule book, written separately, that must agree with the engine on every move.
- `tests/browser.mjs` plays the built game with mouse, touch and keyboard.
- `src/explain.ts` says why a game ended.
- The home scene and board are rendered by the scripts in `art/`.

STATUS.md says what was measured and what wasn't checked.

## Credits

Built by Claude (Anthropic) agents for Zach Shirley, who set the idea and the requirements. The chess engine, interface and piece models come from the Foundry chess kit. The computer player's position tables are Tomasz Michniewski's "Simplified Evaluation Function". Fonts: Inter and Unbounded (SIL Open Font License, copies in `public/licenses`). Icons: Lucide (ISC).

All rights reserved; source is public to read.

# Spawner Chess: status

Checked 2026-12-24. Finished and playable. Live at https://zach-shirley.github.io/spawner-chess/.

**Play:** `npm run build`, then `npm run preview`, or `npm run dev`.

**The rule:** a queen, rook, bishop or knight that captures is fed. On a later turn it can stay put and spawn the next smaller piece beside it. Everything else is ordinary chess. The rule is our own design, chosen over spawning every few turns or anywhere on the board because it rewards play and keeps games short.

## Tested
- **Rules:** a second rule book, written separately, agreed on every move and board through 60 random games. Ordinary chess move counts match the published ones. 122 tests pass.
- **Fairness:** equal computer players from varied openings. Medium depth, 100 games: White 52, Black 45, 3 draws. Hard's scoring at a fixed depth, 30 games: White 17, Black 11, 2 draws. White may keep a small edge, as in ordinary chess, where the same Medium player scored 18 to 8 with 4 draws.
- **Snowballing:** the side that spawned first won 47 of 83 decided games between equal players, so an early spawn helps but doesn't settle it.
- **Length:** about 50 turns each at Medium (usually 24 to 77) and 41 at Hard. Ordinary chess took 62. About 7 or 8 spawns a game.
- **Levels:** Casual beat Easy 22 to 2, Medium beat Casual 19 to 5, Hard beat Medium 20 to 0, Expert beat Hard 11 to 6 with 3 draws. The last step is the smallest and least certain.
- **Speed:** at most 0.6 seconds of processor time a reply up to Medium and 1.3 on Hard (`tests/results/speed.txt`). Expert is set to stop at 3.2; its processor-time run was cut short, but whole games on the page took up to 3.2 on a quiet run. While other programs were loading this PC, single replies took up to 5.9 seconds.
- **Controls:** mouse, touch and keyboard on the built page at 1366 by 768, 390 by 700, and sideways at 812 by 375 and 667 by 375. A full game at every level by touch, a reload mid-game, and play with the network off. Sound muted throughout.

## Not tested
A real phone, Safari, the sounds by ear, and a person playing against the levels.

## Only Zach can judge
- Is spawning fun, and is it clear without reading the rules? The red badge marks a fed piece.
- Is tapping the piece twice to spawn comfortable, or is the Spawn button enough?
- Is Casual a fair first opponent? It is the starting level. Is Hard too big a jump after Medium?

## Known limits
- The computer had never seen this game before, so its judgement of when to spawn is only as good as its short look ahead.
- Tests that count moves are slow on a busy PC, so their limit is 60 seconds.

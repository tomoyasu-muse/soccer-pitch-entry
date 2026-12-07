# Azure Strikers

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/tomoyasu-muse/soccer-pitch-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/tomoyasu-muse/soccer-pitch-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 5-a-side football game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

Two minutes on the clock, Azure Strikers against Ember Rovers. You control
the ringed Azure player — control switches to the Azure player nearest the
ball — dribbling, passing and shooting against a side that presses, tackles
and shoots back, with keepers who dive for the corners. Score more than
Ember before the final whistle.

## How to play

- **Move:** WASD / Arrow keys · **Sprint:** Shift
- **Shoot:** hold Space to charge, release to strike (aims at goal)
- **Pass:** X · **Aim a shot with the mouse:** click the target
- **Pause:** P · **Restart:** R · **Mute:** M · **Kick off:** Enter / click

## Rules

- 5v5, one 2:00 period. The scoreboard always shows both scores, the
  shots and saves, and the match clock counting down.
- The ball is dribbled at feet, passed to the best-placed teammate, and
  shot with power by how long you hold Space. Opponents steal it if they
  stay glued to the carrier; keepers save shots they can reach and the
  woodwork bounces shots away.
- After every goal the conceding side kicks off again. At 0:00 the whistle
  blows and the full-time panel shows the result, the final score and the
  match stats — press R for a rematch.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

No build step, no network requests, no libraries — plain Canvas 2D and
synthesised WebAudio, all in `game/`. Screenshots live in `screenshots/`
(the first by name is the cover). `main.ts` hands the entry in for make.fun.

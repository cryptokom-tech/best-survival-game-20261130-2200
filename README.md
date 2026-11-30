# SALTBOUND — Three Tides on the Drowned Flats

[![make.fun bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/cryptokom-tech/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/cryptokom-tech/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A tidal survival game for the [make.fun best survival game bounty](https://make.fun/bounty/best-survival-game-20261130-2200).
You are washed up on a drowned flat that the sea reclaims every night. Gather
driftwood, stone, reed fiber, berries and shellfish by day; craft a campfire,
walls and a stilt shelter before dusk; then hold the firelight while the tide
crabs come ashore. Endure three nights to win.

## Play

Serve `game/` with any static file server and open it in a desktop browser:

```
node serve.ts
```

then open http://localhost:8080. The game runs fully offline from static
files, played with keyboard and mouse.

- Move: WASD or arrow keys. Sprint: Shift (burns hunger faster).
- Gather and fight: mouse click (or E near a resource).
- Craft and build: keys 1–5 or click the craft panel, then click to place.
- Eat berries: F. Eat a cooked meal: G. Use a bandage: Q.
- Pause: P. Mute: M. Restart after game over: R.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with `buildDossier` from
`vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.

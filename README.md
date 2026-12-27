# Southern Front

A real-time tactics game set in northern Australia in 2035: a small Australian force against the fictional Meridian Pact. It runs in a browser, from one HTML file.

**Play:** download `Southern Front.html` from the latest release and open it. Mouse and keyboard.

## Work on it

Needs Node 22.

```bash
npm ci
npm run dev        # http://localhost:5199
```

| Command | What it does |
|---|---|
| `npm run check` | types, code rules, sounds |
| `npm test` | all tests, a few minutes |
| `npm run balance` | computer against computer |
| `npm run build` | writes the one-file game to `dist/index.html` |

`dev.html?map=bigeast&t=1&team=0&q=high&sandbox=1` starts straight in a battle.

## Where things are

- `src/sim`: the rules. Fixed 20 steps a second, same seed gives the same battle, no drawing code.
- `src/render`, `src/ui`, `src/audio`: what you see and hear.
- `src/parts`: models, maps and features that plug in by being in the folder. See `docs/PLUGINS.md`.
- `docs`: the brief and a page for each round of changes.
- `voices`: voice lines and the scripts that cut them.

## Release

Push a tag such as `round-14`. GitHub tests it, builds it and attaches the playable file.

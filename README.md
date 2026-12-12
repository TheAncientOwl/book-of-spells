# Book of Spells

A League of Legends champion reference built with React, TypeScript, Vite, and Tailwind CSS. Book of Spells loads the current Data Dragon patch, lets you search champions, view OP.GG's recommended skill max order and per-level sequence, and inspect ability ranks, cooldowns, and resource costs by champion level.

Skill max orders are read from OP.GG's highest-pick skill-order row for each champion (Global, Ranked, Emerald+, OP.GG's default role). Since GitHub Pages is static and OP.GG does not allow browser-side cross-origin scraping, GitHub Actions refreshes a JSON snapshot daily and on deployment. The app reads that snapshot on load and uses the selected champion's recommendation.

Check it out live [here](https://theancientowl.github.io/book-of-spells/)! :D

## Run locally

```sh
npm install
npm run dev
```

## Verify

```sh
npm run build
npm run lint
npm test
```

To publish on GitHub Pages, set the repository's Pages source to **GitHub Actions** and push to `main`. The workflow also runs daily to refresh the OP.GG snapshot.

Champion data is loaded from Riot's public Data Dragon CDN and does not require an API key.

## Code layout

- `src/App.tsx` coordinates app state and page layout.
- `src/components/` contains the champion selector, profile, abilities, and skill-order UI.
- `src/hooks/` contains the champion-data and skill-order loading flows.
- `src/lib/` contains Data Dragon helpers and skill-order parsing/rank calculations.
- `src/types.ts` contains shared data types.

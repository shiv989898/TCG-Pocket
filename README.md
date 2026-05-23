# Pokemon TCG Pocket Arena

A modern Pokemon Trading Card Game web application built with Next.js App Router and TypeScript. The app integrates with:

- Pokemon TCG API (cards, sets, market values)
- Official Pokemon API (species, generation, flavor text)

Core gameplay/product modules included:

- Browse + advanced search + filters
- Interactive card viewer with holo/tilt treatment and metadata
- Featured cards, trending sets, latest expansions
- Personal collection management (binders, favorites, wishlist)
- Deck builder with official-style validation rules
- Turn-based battle simulator with AI opponent
- Booster pack opening simulator with rarity probabilities
- Trading interface with card exchange flow
- Market price snapshot + synthetic price history chart
- Trainer profile stats, achievements, and match history

## Environment Variables

Create `.env.local` with your existing keys:

```bash
POKEMON_TCG_API_KEY=your_tcg_key
POKEMON_API_KEY=your_pokemon_api_key
```

Supported fallbacks:

- `TCG_API_KEY`
- `POKEMON_TCG_KEY`
- `POKEAPI_KEY`

Keys are used server-side via Next.js route handlers so they are not exposed to the browser.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Scripts

- `npm run dev` - start dev server
- `npm run build` - production build
- `npm run start` - run production server
- `npm run lint` - lint checks
- `npm run typecheck` - TypeScript checks

## API Routes

- `GET /api/tcg/cards` - card search endpoint with advanced query mapping
- `GET /api/tcg/sets` - sets feed + trending/latest grouping
- `GET /api/pokemon/species/[name]` - Pokemon species metadata

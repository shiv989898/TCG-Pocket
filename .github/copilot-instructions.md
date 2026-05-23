# Project Instructions

- Stack: Next.js App Router + TypeScript + Tailwind CSS v4.
- Main app UI is in `src/app/page.tsx`.
- API proxy routes are in:
  - `src/app/api/tcg/cards/route.ts`
  - `src/app/api/tcg/sets/route.ts`
  - `src/app/api/pokemon/species/[name]/route.ts`
- Use server-side env keys for API access:
  - `POKEMON_TCG_API_KEY`
  - `POKEMON_API_KEY`
- Keep API keys out of client-side code.
- Validate deck changes with `src/lib/deck.ts` rules.
- Keep battle simulator state transitions in `src/lib/battle.ts`.

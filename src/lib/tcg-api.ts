import { TcgCard, TcgSet } from "@/types/tcg";

const TCG_BASE = "https://api.pokemontcg.io/v2";
const POKE_BASE = "https://pokeapi.co/api/v2";

const TCG_KEY =
  process.env.POKEMON_TCG_API_KEY ||
  process.env.TCG_API_KEY ||
  process.env.POKEMON_TCG_KEY ||
  "";

const POKEMON_KEY = process.env.POKEMON_API_KEY || process.env.POKEAPI_KEY || "";

function withHeaders(extra: HeadersInit = {}): HeadersInit {
  return {
    ...(TCG_KEY ? { "X-Api-Key": TCG_KEY } : {}),
    ...(POKEMON_KEY ? { "X-Api-Key": POKEMON_KEY } : {}),
    ...extra,
  };
}

export type CardSearchFilters = {
  q?: string;
  page?: number;
  pageSize?: number;
};

export async function searchCards(filters: CardSearchFilters = {}): Promise<TcgCard[]> {
  const url = new URL(`${TCG_BASE}/cards`);
  if (filters.q) {
    url.searchParams.set("q", filters.q);
  }
  url.searchParams.set("page", String(filters.page ?? 1));
  url.searchParams.set("pageSize", String(filters.pageSize ?? 30));
  url.searchParams.set("orderBy", "-set.releaseDate,-number");

  const response = await fetch(url, {
    headers: withHeaders(),
    next: { revalidate: 300 },
  });

  if (!response.ok) {
    throw new Error(`TCG cards API failed: ${response.status}`);
  }

  const json = await response.json();
  return (json.data ?? []) as TcgCard[];
}

export async function getCardById(id: string): Promise<TcgCard | null> {
  const response = await fetch(`${TCG_BASE}/cards/${id}`, {
    headers: withHeaders(),
    next: { revalidate: 600 },
  });

  if (!response.ok) {
    return null;
  }

  const json = await response.json();
  return (json.data ?? null) as TcgCard | null;
}

export async function getSets(pageSize = 24): Promise<TcgSet[]> {
  const url = new URL(`${TCG_BASE}/sets`);
  url.searchParams.set("orderBy", "-releaseDate");
  url.searchParams.set("pageSize", String(pageSize));

  const response = await fetch(url, {
    headers: withHeaders(),
    next: { revalidate: 1800 },
  });

  if (!response.ok) {
    throw new Error(`TCG sets API failed: ${response.status}`);
  }

  const json = await response.json();
  return (json.data ?? []) as TcgSet[];
}

export async function getPokemonSpecies(name: string): Promise<unknown> {
  const response = await fetch(`${POKE_BASE}/pokemon-species/${encodeURIComponent(name.toLowerCase())}`, {
    headers: withHeaders(),
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    return null;
  }

  return response.json();
}

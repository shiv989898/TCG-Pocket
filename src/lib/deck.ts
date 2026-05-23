import { TcgCard } from "@/types/tcg";

export type DeckValidation = {
  total: number;
  pokemon: number;
  trainer: number;
  energy: number;
  errors: string[];
  warnings: string[];
};

function isBasicEnergy(card: TcgCard): boolean {
  return card.name.includes(" Energy") && card.subtypes?.includes("Basic") === true;
}

function cardCountMap(cards: TcgCard[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const card of cards) {
    map.set(card.name, (map.get(card.name) ?? 0) + 1);
  }
  return map;
}

export function validateDeck(cards: TcgCard[]): DeckValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const total = cards.length;

  const pokemon = cards.filter((card) => card.supertype === "Pokémon").length;
  const trainer = cards.filter((card) => card.supertype === "Trainer").length;
  const energy = cards.filter((card) => card.supertype === "Energy").length;

  if (total !== 60) {
    errors.push(`Deck must contain exactly 60 cards. Current: ${total}.`);
  }

  const counts = cardCountMap(cards);
  for (const card of cards) {
    const count = counts.get(card.name) ?? 0;
    if (count > 4 && !isBasicEnergy(card)) {
      errors.push(`${card.name} exceeds the 4-card limit (${count}).`);
    }
  }

  if (energy < 10) {
    warnings.push("Energy count looks low. Competitive decks often run at least 10 energy cards.");
  }

  const evolutions = cards.filter((card) => card.evolvesFrom);
  for (const evo of evolutions) {
    const baseName = evo.evolvesFrom?.trim();
    if (!baseName) {
      continue;
    }
    const hasBase = cards.some((card) => card.name === baseName);
    if (!hasBase) {
      warnings.push(`${evo.name} may be hard to play because ${baseName} is missing.`);
    }
  }

  if (pokemon < 10) {
    warnings.push("Aethermon count is low for stable gameplay.");
  }

  if (trainer < 8) {
    warnings.push("Trainer count is low; consider adding consistency cards.");
  }

  return {
    total,
    pokemon,
    trainer,
    energy,
    errors: Array.from(new Set(errors)),
    warnings: Array.from(new Set(warnings)),
  };
}

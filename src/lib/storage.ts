import { CollectionState } from "@/types/tcg";

const STORAGE_KEY = "tcg-pocket-state-v2";

export const defaultCollectionState: CollectionState = {
  favorites: [],
  wishlist: [],
  binders: [{ id: "binder-main", name: "Main Binder", cardIds: [] }],
  decks: [{ id: "deck-main", name: "League Deck", cardIds: [] }],
  history: [],
  packs: [],
  packStaminaLastOpened: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago (starts full)
  wonderStaminaLastRefreshed: new Date(Date.now() - 10 * 60 * 60 * 1000).toISOString(), // 10 hours ago (starts full)
  packHourglasses: 24, // Start with generous amounts so player can rip immediately
  wonderHourglasses: 15,
  shopTickets: 30,
  packPoints: 0,
  collectedCards: {},
  activeWonderPicks: [],
  accessories: {
    activeSleeve: "classic-orb",
    activePlaymat: "classic",
    activeCoin: "sparky",
    unlockedSleeves: ["classic-orb"],
    unlockedPlaymats: ["classic"],
    unlockedCoins: ["sparky"],
  },
};

// Calculates current Pack Stamina (0 to 100).
// 100 stamina = 12 hours. Ticks +1 stamina every 7.2 minutes (432 seconds).
export function getPackStamina(state: CollectionState, now = Date.now()): {
  stamina: number;
  missingStamina: number;
  hourglassesNeeded: number;
  timeRemainingMs: number;
} {
  const lastOpened = new Date(state.packStaminaLastOpened).getTime();
  const elapsedMs = Math.max(0, now - lastOpened);
  const twelveHoursMs = 12 * 60 * 60 * 1000;

  const stamina = Math.min(100, Math.floor((elapsedMs / twelveHoursMs) * 100));
  const missingStamina = 100 - stamina;
  
  // Each pack hourglass speeds up by 1 hour (which is 1/12 of total stamina, i.e. 8.333 stamina)
  const staminaPerHourglass = 100 / 12;
  const hourglassesNeeded = missingStamina > 0 ? Math.ceil(missingStamina / staminaPerHourglass) : 0;
  const timeRemainingMs = Math.max(0, twelveHoursMs - elapsedMs);

  return {
    stamina,
    missingStamina,
    hourglassesNeeded,
    timeRemainingMs,
  };
}

// Calculates current Wonder Energy (0 to 5).
// Max 5 energy. 1 energy = 2 hours. Ticks +1 energy every 2 hours (7200 seconds).
export function getWonderStamina(state: CollectionState, now = Date.now()): {
  energy: number;
  timeRemainingMs: number;
  hourglassesNeeded: number;
} {
  const lastRefreshed = new Date(state.wonderStaminaLastRefreshed).getTime();
  const elapsedMs = Math.max(0, now - lastRefreshed);
  const twoHoursMs = 2 * 60 * 60 * 1000;

  const earnedEnergy = Math.floor(elapsedMs / twoHoursMs);
  const energy = Math.min(5, earnedEnergy);

  let timeRemainingMs = 0;
  let hourglassesNeeded = 0;
  if (energy < 5) {
    const nextTickElapse = elapsedMs % twoHoursMs;
    timeRemainingMs = twoHoursMs - nextTickElapse;
    // Speeding up: 1 energy costs 2 hours. 1 hourglass speeds up by 1 hour (half an energy).
    // Hourglasses needed to reach next full point
    hourglassesNeeded = Math.ceil(timeRemainingMs / (60 * 60 * 1000));
  }

  return {
    energy,
    timeRemainingMs,
    hourglassesNeeded,
  };
}

export function loadCollectionState(): CollectionState {
  if (typeof window === "undefined") {
    return defaultCollectionState;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      // Try migrating old state v1
      const oldRaw = window.localStorage.getItem("tcg-pocket-state-v1");
      if (oldRaw) {
        const parsed = JSON.parse(oldRaw);
        return {
          ...defaultCollectionState,
          ...parsed,
          binders: parsed.binders?.length ? parsed.binders : defaultCollectionState.binders,
          decks: parsed.decks?.length ? parsed.decks : defaultCollectionState.decks,
        };
      }
      return defaultCollectionState;
    }

    const parsed = JSON.parse(raw) as CollectionState;

    return {
      ...defaultCollectionState,
      ...parsed,
      binders: parsed.binders?.length ? parsed.binders : defaultCollectionState.binders,
      decks: parsed.decks?.length ? parsed.decks : defaultCollectionState.decks,
      accessories: parsed.accessories || defaultCollectionState.accessories,
    };
  } catch {
    return defaultCollectionState;
  }
}

export function saveCollectionState(state: CollectionState): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}


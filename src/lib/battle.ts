import { TcgCard } from "@/types/tcg";

export type BattleSide = {
  name: string;
  deck: TcgCard[];
  hand: TcgCard[];
  bench: TcgCard[];
  active: TcgCard | null;
  points: number; // Points scored: first to 3 wins!
  discard: TcgCard[];
  activeHp: number;
  activeBaseHp: number; // For keeping track of damage across evolution
  benchHp: Record<string, number>;
  benchBaseHp: Record<string, number>;
  hasAttachedEnergyThisTurn: boolean;
  hasRetreatedThisTurn: boolean;
};

export type GamePhase = "setup" | "main" | "game_over";

export type BattleState = {
  phase: GamePhase;
  turn: "player" | "ai";
  turnNumber: number;
  player: BattleSide;
  ai: BattleSide;
  log: string[];
  winner: "player" | "ai" | null;
};

export function getCardKey(card: TcgCard, index: number): string {
  return `${card.id}-${index}`;
}

export function toHp(value?: string): number {
  const parsed = Number.parseInt(value ?? "0", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 80;
}

export function isExCard(card: TcgCard | null): boolean {
  if (!card) return false;
  return card.name.toLowerCase().includes("ex") || (card.rarity?.toLowerCase().includes("ex") ?? false);
}

export function isBasic(card: TcgCard): boolean {
  if (card.supertype !== "Pokémon") return false;
  return card.subtypes?.includes("Basic") ?? false;
}

export function topAttack(card: TcgCard | null) {
  if (!card?.attacks?.length) {
    return { name: "Tackle", damage: 20, cost: 1 };
  }
  
  const sorted = [...card.attacks].sort((a, b) => {
    const dmgA = Number.parseInt((a.damage ?? "0").replace(/[^0-9]/g, "") || "0", 10);
    const dmgB = Number.parseInt((b.damage ?? "0").replace(/[^0-9]/g, "") || "0", 10);
    return dmgB - dmgA;
  });

  const best = sorted[0];
  const parsedDamage = Number.parseInt((best.damage ?? "20").replace(/[^0-9]/g, "") || "20", 10);
  
  return {
    name: best.name,
    damage: parsedDamage > 0 ? parsedDamage : 20,
    cost: best.convertedEnergyCost ?? best.cost?.length ?? 1,
  };
}

// Pocket Rule: Weakness is +20 damage, not x2
export function calculateWeakness(attacker: TcgCard | null, defender: TcgCard | null): number {
  if (!attacker?.types?.length || !defender?.weaknesses?.length) {
    return 0;
  }
  const type = attacker.types[0];
  const weak = defender.weaknesses.find((w) => w.type === type);
  return weak ? 20 : 0; 
}

// Shuffle helper
function shuffleArray<T>(array: T[]): T[] {
  const newArr = [...array];
  for (let i = newArr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArr[i], newArr[j]] = [newArr[j], newArr[i]];
  }
  return newArr;
}

// Draw starting hand with mulligan logic
function drawStartingHand(deck: TcgCard[]): { hand: TcgCard[], remaining: TcgCard[] } {
  let shuffled = shuffleArray(deck);
  let hand = shuffled.slice(0, 5);
  
  // Auto-Mulligan: Keep drawing until we get at least one Basic
  let attempts = 0;
  while (!hand.some(isBasic) && attempts < 10) {
    shuffled = shuffleArray(deck);
    hand = shuffled.slice(0, 5);
    attempts++;
  }
  
  return { hand, remaining: shuffled.slice(5) };
}

export function createBattleState(
  playerDeck: TcgCard[], 
  aiDeck: TcgCard[],
  playerEnergyTypes: string[] = ["Colorless"],
  aiEnergyTypes: string[] = ["Colorless"]
): BattleState {
  
  const pDraw = drawStartingHand(playerDeck.slice(0, 20));
  const aDraw = drawStartingHand(aiDeck.slice(0, 20));

  return {
    phase: "setup",
    turn: "player", // Setup phase player goes first
    turnNumber: 0,
    winner: null,
    player: {
      name: "You",
      deck: pDraw.remaining,
      hand: pDraw.hand,
      bench: [],
      active: null,
      points: 0,
      discard: [],
      energyZoneTypes: playerEnergyTypes.length > 0 ? playerEnergyTypes : ["Colorless"],
      energyPool: [],
      attachedEnergy: {},
      activeHp: 0,
      activeBaseHp: 0,
      benchHp: {},
      benchBaseHp: {},
      hasAttachedEnergyThisTurn: false,
      hasRetreatedThisTurn: false,
    },
    ai: {
      name: "Rival AI",
      deck: aDraw.remaining,
      hand: aDraw.hand,
      bench: [],
      active: null,
      points: 0,
      discard: [],
      energyZoneTypes: aiEnergyTypes.length > 0 ? aiEnergyTypes : ["Colorless"],
      energyPool: [],
      attachedEnergy: {},
      activeHp: 0,
      activeBaseHp: 0,
      benchHp: {},
      benchBaseHp: {},
      hasAttachedEnergyThisTurn: false,
      hasRetreatedThisTurn: false,
    },
    log: ["Battle initialized! Please place an Active Pokémon to begin."],
  };
}

// Action: Play Basic Pokémon to Active or Bench
export function playBasicPokemon(state: BattleState, side: "player" | "ai", cardIndexInHand: number, target: "active" | "bench"): BattleState {
  const actor = side === "player" ? state.player : state.ai;
  const card = actor.hand[cardIndexInHand];
  
  if (!card || !isBasic(card)) return state;
  if (target === "active" && actor.active) return state; // Already has active
  if (target === "bench" && actor.bench.length >= 3) return state; // Bench full

  const newHand = [...actor.hand];
  newHand.splice(cardIndexInHand, 1);

  let newActive = actor.active;
  let newBench = [...actor.bench];
  let newActiveHp = actor.activeHp;
  let newActiveBaseHp = actor.activeBaseHp;
  let newBenchHp = { ...actor.benchHp };
  let newBenchBaseHp = { ...actor.benchBaseHp };

  if (target === "active") {
    newActive = card;
    newActiveHp = toHp(card.hp);
    newActiveBaseHp = newActiveHp;
  } else {
    newBench.push(card);
    const key = getCardKey(card, newBench.length - 1 + 6); // Base index 6 for bench to avoid collision
    newBenchHp[key] = toHp(card.hp);
    newBenchBaseHp[key] = newBenchHp[key];
  }

  const newState = {
    ...state,
    player: side === "player" ? { ...state.player, hand: newHand, active: newActive, activeHp: newActiveHp, activeBaseHp: newActiveBaseHp, bench: newBench, benchHp: newBenchHp, benchBaseHp: newBenchBaseHp } : state.player,
    ai: side === "ai" ? { ...state.ai, hand: newHand, active: newActive, activeHp: newActiveHp, activeBaseHp: newActiveBaseHp, bench: newBench, benchHp: newBenchHp, benchBaseHp: newBenchBaseHp } : state.ai,
    log: [`${actor.name} played ${card.name} to the ${target}.`, ...state.log],
  };

  // If both players have placed an active, transition from setup to main phase turn 1
  if (newState.phase === "setup" && newState.player.active && newState.ai.active) {
    newState.phase = "main";
    newState.turnNumber = 1;
    // Coin flip for first turn (we'll just hardcode player for now to keep UI simple)
    newState.turn = "player";
    newState.log = ["Setup complete! Match begin!", ...newState.log];
    return startTurn(newState, "player");
  }

  return newState;
}

export function startTurn(state: BattleState, turn: "player" | "ai"): BattleState {
  if (state.winner) return state;

  const actor = turn === "player" ? state.player : state.ai;
  
  // 1. Draw a card (if not turn 1 player going first)
  let newDeck = [...actor.deck];
  let newHand = [...actor.hand];
  if (state.turnNumber > 1 || turn === "ai") {
    if (newDeck.length > 0) {
      newHand.push(newDeck.shift()!);
    }
  }

  // 2. Generate Energy in Zone
  const energyTypes = actor.energyZoneTypes;
  const randomEnergy = energyTypes[Math.floor(Math.random() * energyTypes.length)];
  const newEnergyPool = [...actor.energyPool, randomEnergy];

  const updatedActor = {
    ...actor,
    deck: newDeck,
    hand: newHand,
    energyPool: newEnergyPool,
    hasAttachedEnergyThisTurn: false,
    hasRetreatedThisTurn: false,
  };

  return {
    ...state,
    turn,
    player: turn === "player" ? updatedActor : state.player,
    ai: turn === "ai" ? updatedActor : state.ai,
    log: [
      `--- Turn ${state.turnNumber}: ${actor.name} ---`,
      `${actor.name} generated 1 ${randomEnergy} Energy.`,
      ...state.log,
    ],
  };
}

export function attachEnergyToCard(state: BattleState, side: "player" | "ai", cardKey: string, energyIndexInPool: number): BattleState {
  if (state.phase !== "main") return state;
  const actor = side === "player" ? state.player : state.ai;
  
  if (actor.hasAttachedEnergyThisTurn) {
    return { ...state, log: ["You can only attach 1 Energy per turn!", ...state.log] };
  }
  if (actor.energyPool.length === 0) return state;

  const energyType = actor.energyPool[energyIndexInPool];
  const newPool = [...actor.energyPool];
  newPool.splice(energyIndexInPool, 1);

  const currentAttached = actor.attachedEnergy[cardKey] || [];
  
  return {
    ...state,
    player: side === "player" ? {
      ...state.player,
      energyPool: newPool,
      attachedEnergy: { ...state.player.attachedEnergy, [cardKey]: [...currentAttached, energyType] },
      hasAttachedEnergyThisTurn: true,
    } : state.player,
    ai: side === "ai" ? {
      ...state.ai,
      energyPool: newPool,
      attachedEnergy: { ...state.ai.attachedEnergy, [cardKey]: [...currentAttached, energyType] },
      hasAttachedEnergyThisTurn: true,
    } : state.ai,
    log: [
      `${actor.name} attached 1 ${energyType} Energy.`,
      ...state.log,
    ],
  };
}

export function evolvePokemon(state: BattleState, side: "player" | "ai", handIndex: number, target: "active" | "bench", benchIndex?: number): BattleState {
  if (state.phase !== "main") return state;
  const actor = side === "player" ? state.player : state.ai;
  const evoCard = actor.hand[handIndex];
  
  if (!evoCard || !evoCard.evolvesFrom) {
    return { ...state, log: ["This card cannot evolve!", ...state.log] };
  }

  const targetCard = target === "active" ? actor.active : actor.bench[benchIndex!];
  if (!targetCard) return state;

  if (evoCard.evolvesFrom !== targetCard.name) {
    return { ...state, log: [`${evoCard.name} does not evolve from ${targetCard.name}!`, ...state.log] };
  }

  const newHand = [...actor.hand];
  newHand.splice(handIndex, 1);

  let newActive = actor.active;
  let newBench = [...actor.bench];
  let newActiveHp = actor.activeHp;
  let newActiveBaseHp = actor.activeBaseHp;
  let newBenchHp = { ...actor.benchHp };
  let newBenchBaseHp = { ...actor.benchBaseHp };
  let newAttached = { ...actor.attachedEnergy };

  const targetOldKey = target === "active" ? getCardKey(targetCard, 0) : getCardKey(targetCard, benchIndex! + 6);
  const targetNewKey = target === "active" ? getCardKey(evoCard, 0) : getCardKey(evoCard, benchIndex! + 6);

  // Transfer Energy
  if (newAttached[targetOldKey]) {
    newAttached[targetNewKey] = newAttached[targetOldKey];
    delete newAttached[targetOldKey];
  }

  const evoMaxHp = toHp(evoCard.hp);

  if (target === "active") {
    newActive = evoCard;
    const damageTaken = actor.activeBaseHp - actor.activeHp;
    newActiveBaseHp = evoMaxHp;
    newActiveHp = Math.max(10, evoMaxHp - damageTaken); // Ensure it doesn't instantly die due to max hp diff logic, though Pocket rules say damage carries over linearly
  } else {
    newBench[benchIndex!] = evoCard;
    const damageTaken = actor.benchBaseHp[targetOldKey] - actor.benchHp[targetOldKey];
    newBenchBaseHp[targetNewKey] = evoMaxHp;
    newBenchHp[targetNewKey] = Math.max(10, evoMaxHp - damageTaken);
    delete newBenchBaseHp[targetOldKey];
    delete newBenchHp[targetOldKey];
  }

  const updatedActor = {
    ...actor,
    hand: newHand,
    active: newActive,
    activeHp: newActiveHp,
    activeBaseHp: newActiveBaseHp,
    bench: newBench,
    benchHp: newBenchHp,
    benchBaseHp: newBenchBaseHp,
    attachedEnergy: newAttached,
  };

  return {
    ...state,
    player: side === "player" ? updatedActor : state.player,
    ai: side === "ai" ? updatedActor : state.ai,
    log: [`${actor.name}'s ${targetCard.name} evolved into ${evoCard.name}!`, ...state.log],
  };
}

export function retreatPokemon(state: BattleState, side: "player" | "ai", benchIndex: number): BattleState {
  if (state.phase !== "main") return state;
  const actor = side === "player" ? state.player : state.ai;

  if (actor.hasRetreatedThisTurn) {
    return { ...state, log: ["You can only retreat once per turn!", ...state.log] };
  }
  if (!actor.active) return state;
  if (!actor.bench[benchIndex]) return state;

  const retreatCost = actor.active.convertedRetreatCost ?? actor.active.retreatCost?.length ?? 1;
  const activeKey = getCardKey(actor.active, 0);
  const attachedEnergy = actor.attachedEnergy[activeKey] || [];

  if (attachedEnergy.length < retreatCost) {
    return { ...state, log: [`Not enough energy to retreat! Needs ${retreatCost}.`, ...state.log] };
  }

  // Deduct energy
  const newAttachedEnergy = [...attachedEnergy];
  newAttachedEnergy.splice(0, retreatCost);

  // Swap
  const oldActive = actor.active;
  const oldActiveHp = actor.activeHp;
  const oldActiveBaseHp = actor.activeBaseHp;
  const newActive = actor.bench[benchIndex];
  
  const benchKey = getCardKey(newActive, benchIndex + 6);
  const newActiveHp = actor.benchHp[benchKey] ?? toHp(newActive.hp);
  const newActiveBaseHp = actor.benchBaseHp[benchKey] ?? toHp(newActive.hp);

  const newBench = [...actor.bench];
  newBench[benchIndex] = oldActive;
  
  const newBenchHp = { ...actor.benchHp };
  const newBenchBaseHp = { ...actor.benchBaseHp };
  delete newBenchHp[benchKey]; // Remove the one moving up
  delete newBenchBaseHp[benchKey];

  newBenchHp[getCardKey(oldActive, benchIndex + 6)] = oldActiveHp; // Save old active's HP to bench slot
  newBenchBaseHp[getCardKey(oldActive, benchIndex + 6)] = oldActiveBaseHp;

  // Transfer remaining energy key
  const attachedState = { ...actor.attachedEnergy };
  delete attachedState[activeKey];
  attachedState[getCardKey(newActive, 0)] = actor.attachedEnergy[benchKey] || [];
  attachedState[getCardKey(oldActive, benchIndex + 6)] = newAttachedEnergy;

  const updatedActor = {
    ...actor,
    active: newActive,
    activeHp: newActiveHp,
    activeBaseHp: newActiveBaseHp,
    bench: newBench,
    benchHp: newBenchHp,
    benchBaseHp: newBenchBaseHp,
    attachedEnergy: attachedState,
    hasRetreatedThisTurn: true,
  };

  return {
    ...state,
    player: side === "player" ? updatedActor : state.player,
    ai: side === "ai" ? updatedActor : state.ai,
    log: [`${actor.name} retreated ${oldActive.name} for ${newActive.name}!`, ...state.log],
  };
}

export function executeAttack(state: BattleState): BattleState {
  if (state.winner || state.phase !== "main") return state;

  const attackerSide = state.turn === "player" ? state.player : state.ai;
  const defenderSide = state.turn === "player" ? state.ai : state.player;

  // Rule: Cannot attack on Turn 1 going first
  if (state.turnNumber === 1 && state.turn === "player") {
    return {
      ...state,
      log: ["You cannot attack on the first turn!", ...state.log]
    };
  }

  if (!attackerSide.active) return state;

  const attack = topAttack(attackerSide.active);
  const activeKey = getCardKey(attackerSide.active, 0);
  const attached = attackerSide.attachedEnergy[activeKey]?.length || 0;

  if (attached < attack.cost) {
    return {
      ...state,
      log: [`Not enough energy to use ${attack.name}!`, ...state.log],
    };
  }

  const weaknessBonus = calculateWeakness(attackerSide.active, defenderSide.active);
  const finalDamage = attack.damage + weaknessBonus;

  const targetHp = defenderSide.activeHp;
  const nextHp = Math.max(0, targetHp - finalDamage);
  const isKnockedOut = nextHp <= 0;

  let pointsGained = 0;
  let nextActive = defenderSide.active;
  let nextBench = [...defenderSide.bench];
  let nextDiscard = [...defenderSide.discard];
  let nextActiveHp = nextHp;
  let nextActiveBaseHp = defenderSide.activeBaseHp;
  let newBenchHp = { ...defenderSide.benchHp };
  let newBenchBaseHp = { ...defenderSide.benchBaseHp };

  if (isKnockedOut && defenderSide.active) {
    pointsGained = isExCard(defenderSide.active) ? 2 : 1;
    nextDiscard.push(defenderSide.active);
    
    // Auto-promote bench if available
    if (defenderSide.bench.length > 0) {
      nextActive = defenderSide.bench[0];
      const newLeadKey = getCardKey(nextActive, 6);
      nextActiveHp = defenderSide.benchHp[newLeadKey] ?? toHp(nextActive.hp);
      nextActiveBaseHp = defenderSide.benchBaseHp[newLeadKey] ?? toHp(nextActive.hp);
      nextBench.shift();
      // Wait we shifted bench, so bench keys changed, but for auto-promote it's okay if we just recalculate next turn, but let's properly shift keys
      // Actually shifting bench changes all keys. We need to re-index benchHp.
      const shiftedBenchHp: Record<string, number> = {};
      const shiftedBenchBaseHp: Record<string, number> = {};
      nextBench.forEach((c, idx) => {
        shiftedBenchHp[getCardKey(c, idx + 6)] = newBenchHp[getCardKey(c, idx + 1 + 6)] ?? toHp(c.hp);
        shiftedBenchBaseHp[getCardKey(c, idx + 6)] = newBenchBaseHp[getCardKey(c, idx + 1 + 6)] ?? toHp(c.hp);
      });
      newBenchHp = shiftedBenchHp;
      newBenchBaseHp = shiftedBenchBaseHp;
    } else {
      nextActive = null;
      nextActiveHp = 0;
      nextActiveBaseHp = 0;
    }
  }

  const updatedDefender: BattleSide = {
    ...defenderSide,
    active: nextActive,
    bench: nextBench,
    discard: nextDiscard,
    activeHp: nextActiveHp,
    activeBaseHp: nextActiveBaseHp,
    benchHp: newBenchHp,
    benchBaseHp: newBenchBaseHp,
  };

  const updatedAttacker: BattleSide = {
    ...attackerSide,
    points: Math.min(3, attackerSide.points + pointsGained),
  };

  const winPlayer = state.turn === "player" && updatedAttacker.points >= 3;
  const winAi = state.turn === "ai" && updatedAttacker.points >= 3;
  // Alternative win condition: no active Pokemon
  const winByTableOutPlayer = state.turn === "player" && !updatedDefender.active;
  const winByTableOutAi = state.turn === "ai" && !updatedDefender.active;

  const isMatchOver = winPlayer || winAi || winByTableOutPlayer || winByTableOutAi;

  let winnerName = null;
  if (winPlayer || winByTableOutPlayer) winnerName = "player";
  else if (winAi || winByTableOutAi) winnerName = "ai";

  const newState: BattleState = {
    ...state,
    winner: winnerName as "player" | "ai" | null,
    phase: isMatchOver ? "game_over" : "main",
    player: state.turn === "player" ? updatedAttacker : updatedDefender,
    ai: state.turn === "ai" ? updatedAttacker : updatedDefender,
    log: [
      `${attackerSide.name}'s ${attackerSide.active.name} used ${attack.name}! ${weaknessBonus > 0 ? "It's super effective! " : ""}${finalDamage} damage!${
        isKnockedOut ? ` KO! (+${pointsGained} Pt)` : ""
      }`,
      ...state.log,
    ],
  };

  if (isMatchOver) {
    newState.log = [`Match Over! ${winnerName === "player" ? "You" : "Rival AI"} wins!`, ...newState.log];
    return newState;
  }

  // End turn automatically after attack
  return passTurn(newState);
}

export function passTurn(state: BattleState): BattleState {
  if (state.winner || state.phase !== "main") return state;
  const nextTurn = state.turn === "player" ? "ai" : "player";
  const nextTurnNumber = nextTurn === "player" ? state.turnNumber + 1 : state.turnNumber;
  
  const newState = {
    ...state,
    turn: nextTurn,
    turnNumber: nextTurnNumber,
  };

  return startTurn(newState, nextTurn);
}

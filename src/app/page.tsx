"use client";

import { useEffect, useMemo, useState } from "react";
import { defaultCollectionState, loadCollectionState, saveCollectionState, getPackStamina, getWonderStamina } from "@/lib/storage";
import { CollectionState, TcgCard, TcgSet } from "@/types/tcg";
import BoosterOpener from "@/components/BoosterOpener";
import CardCreator from "@/components/CardCreator";
import CardVisualizer from "@/components/CardVisualizer";
import PocketBattle from "@/components/PocketBattle";
import PocketDeckBuilder from "@/components/PocketDeckBuilder";
import PocketDex from "@/components/PocketDex";
import PocketShop from "@/components/PocketShop";
import WonderPick from "@/components/WonderPick";
import { 
  Home as HomeIcon, Book, Users, Layers, Menu, Ticket, Mail, Gift, Battery, Sparkles, ShoppingBag, Hourglass 
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

function cardPower(card: TcgCard): number {
  const hp = Number.parseInt(card.hp ?? "70", 10);
  const attack = card.attacks?.length
    ? Math.max(...card.attacks.map((a) => Number.parseInt((a.damage ?? "20").replace(/[^0-9]/g, "") || "20", 10)))
    : 20;
  return hp + attack * 2;
}

// Generate simulated wonder picks from the card pool
function generateSimulatedWonderPicks(pool: TcgCard[], count = 4): CollectionState["activeWonderPicks"] {
  if (!pool.length) return [];
  const playerNames = ["Red", "Ash Ketchum", "Misty", "Brock", "Gary Oak", "Cynthia", "Steven Stone", "Lance", "Giovanni", "Professor Oak", "Serena", "Lillie"];
  
  return Array.from({ length: count }).map((_, idx) => {
    const playerName = playerNames[Math.floor(Math.random() * playerNames.length)];
    
    // Choose 5 random cards from the pool
    const packCards: string[] = [];
    let containsRare = false;
    for (let i = 0; i < 5; i++) {
      const roll = Math.random();
      let pickedCard: TcgCard;
      if (roll > 0.8) {
        // High rarity card
        const highRarityPool = pool.filter(c => c.rarity && ["Rare", "Holo", "Ultra", "Secret", "Gold", "ex", "EX"].some(k => c.rarity?.includes(k)));
        pickedCard = highRarityPool.length > 0 ? highRarityPool[Math.floor(Math.random() * highRarityPool.length)] : pool[Math.floor(Math.random() * pool.length)];
      } else {
        pickedCard = pool[Math.floor(Math.random() * pool.length)];
      }
      packCards.push(pickedCard.id);
      
      const isRare = pickedCard.rarity && ["Rare", "Holo", "Secret", "Gold", "ex", "EX"].some(k => pickedCard.rarity?.includes(k));
      if (isRare) containsRare = true;
    }
    
    return {
      id: `wonder-pick-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 5)}`,
      playerName,
      openedAt: new Date(Date.now() - Math.random() * 4 * 60 * 60 * 1000).toISOString(),
      cardIds: packCards,
      wonderCost: containsRare ? 2 : 1,
      picked: false,
    };
  });
}

export default function Home() {
  const [cards, setCards] = useState<TcgCard[]>([]);
  const [featured, setFeatured] = useState<TcgCard[]>([]);
  const [selectedCard, setSelectedCard] = useState<TcgCard | null>(null);
  const [collection, setCollection] = useState<CollectionState>(defaultCollectionState);
  
  const [tab, setTab] = useState<"home" | "dex" | "packs" | "wonder" | "creator" | "battle" | "shop" | "decks">("home");
  const [initialPack, setInitialPack] = useState<"koraidon" | "miraidon" | "arcanine">("koraidon");
  const [shopTab, setShopTab] = useState<"accessories" | "crafting" | "missions">("accessories");
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: "", visible: false });
  const [activeModal, setActiveModal] = useState<"none" | "profile" | "mail" | "gift">("none");
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState<number>(0);
  const [mounted, setMounted] = useState(false);

  const showToast = (message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => setToast({ message: "", visible: false }), 3000);
  };

  // 60-second interval loop for real-time stamina ticking (prevents massive rerenders)
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 60000); // 60 seconds instead of 1 second!
    return () => clearInterval(interval);
  }, []);

  // Initialize client-side state
  useEffect(() => {
    setCollection(loadCollectionState());
    setNow(Date.now());
    setMounted(true);
  }, []);

  // Persist collection state on changes
  useEffect(() => {
    if (mounted) {
      saveCollectionState(collection);
    }
  }, [collection, mounted]);

  // Boot API fetch
  useEffect(() => {
    const boot = async () => {
      setLoading(true);
      try {
        let cardJson: { data?: TcgCard[] } = {};
        const CACHE_KEY = "pokemon_tcg_cache_sv1";

        // 1. Check offline cache first
        const cachedData = typeof window !== "undefined" ? localStorage.getItem(CACHE_KEY) : null;
        
        if (cachedData) {
          cardJson = JSON.parse(cachedData);
          console.log("Loaded SV1 data from offline cache!");
        } else {
          // 2. Fallback to API download if cache is empty
          console.log("Downloading SV1 data from API...");
          const [cardsRes, setsRes] = await Promise.all([
            fetch("https://api.pokemontcg.io/v2/cards?q=set.id:sv1&pageSize=250"),
            fetch("https://api.pokemontcg.io/v2/sets?q=id:sv1")
          ]);
          
          if (cardsRes.ok) {
            cardJson = (await cardsRes.json()) as { data?: TcgCard[] };
            // Save payload offline for future boots
            if (typeof window !== "undefined" && cardJson.data && cardJson.data.length > 0) {
              try {
                localStorage.setItem(CACHE_KEY, JSON.stringify(cardJson));
              } catch (e) {
                console.warn("Could not save to localStorage (quota exceeded?)", e);
              }
            }
          }
        }

        const initialCards = (cardJson.data ?? []) as TcgCard[];
        
        // Merge with local minted custom cards!
        const savedCustom = typeof window !== "undefined" ? localStorage.getItem("aethermon_custom_cards") : null;
        const customList: TcgCard[] = savedCustom ? JSON.parse(savedCustom) : [];
        const mergedCards = [...initialCards, ...customList];

        setCards(mergedCards);
        setFeatured(mergedCards.slice(0, 20));
      } catch (err) {
        console.error("Failed to boot Aethermon TCG cards:", err);
      } finally {
        setLoading(false);
      }
    };
    void boot();
  }, []);

  // Populate simulated wonder picks on boot if empty
  useEffect(() => {
    if (cards.length > 0 && collection.activeWonderPicks.length === 0) {
      setCollection((current) => {
        if (current.activeWonderPicks.length > 0) return current;
        return {
          ...current,
          activeWonderPicks: generateSimulatedWonderPicks(cards, 4),
        };
      });
    }
  }, [cards, collection.activeWonderPicks.length]);

  // Resolving card maps for quick lookup
  const byId = useMemo(() => {
    const map = new Map<string, TcgCard>();
    [...cards, ...featured].forEach((card) => map.set(card.id, card));
    return map;
  }, [cards, featured]);

  // Tickers computed real-time stamina values
  const packStaminaInfo = useMemo(() => {
    return getPackStamina(collection, now);
  }, [collection, now]);

  const wonderStaminaInfo = useMemo(() => {
    return getWonderStamina(collection, now);
  }, [collection, now]);

  // Active decks compiler
  const activeDeckConfig = useMemo(() => {
    // If the user built a deck, use their first deck
    if (collection.decks.length > 0) {
      const firstDeck = collection.decks[0];
      const deckCards = firstDeck.cardIds.map(id => byId.get(id)).filter(Boolean) as TcgCard[];
      // Only return if it's a valid 20-card deck
      if (deckCards.length === 20) {
        return {
          cards: deckCards,
          energyTypes: firstDeck.energyTypes || ["Colorless"],
        };
      }
    }

    // Fallback deck builder for new players
    const ownedIds = Object.keys(collection.collectedCards).filter(id => collection.collectedCards[id] > 0);
    const ownedCards = ownedIds.map(id => byId.get(id)).filter(Boolean) as TcgCard[];
    
    if (ownedCards.length >= 20) {
      return { cards: ownedCards.slice(0, 20), energyTypes: ["Colorless"] };
    }
    // Fallback standard deck from featured pool
    const pool = cards.length ? cards : featured;
    return { cards: pool.slice(0, 20), energyTypes: ["Colorless"] };
  }, [collection.decks, collection.collectedCards, byId, cards, featured]);

  const aiDeck = useMemo(() => {
    const pool = cards.length ? cards : featured;
    return [...pool].sort((a, b) => cardPower(b) - cardPower(a)).slice(0, 20);
  }, [cards, featured]);

  const completionPercentage = useMemo(() => {
    const totalCardsCount = cards.length || 150;
    const uniqueCollectedCount = cards.filter((card) => (collection.collectedCards[card.id] ?? 0) > 0).length;
    return totalCardsCount > 0 ? Math.round((uniqueCollectedCount / totalCardsCount) * 100) : 0;
  }, [cards, collection.collectedCards]);

  const uniqueCollectedCount = useMemo(() => {
    return cards.filter((card) => (collection.collectedCards[card.id] ?? 0) > 0).length;
  }, [cards, collection.collectedCards]);

  // Time shifting hourglass rechargers
  const handleUsePackHourglasses = (count: number) => {
    if (collection.packHourglasses < count) return;
    setCollection((current) => {
      const shiftMs = count * 60 * 60 * 1000; // 1 hour per clock
      const currentLastOpened = new Date(current.packStaminaLastOpened).getTime();
      const nextLastOpened = new Date(currentLastOpened - shiftMs).toISOString();
      return {
        ...current,
        packHourglasses: Math.max(0, current.packHourglasses - count),
        packStaminaLastOpened: nextLastOpened,
      };
    });
  };

  const handleUseWonderHourglasses = (count: number) => {
    if (collection.wonderHourglasses < count) return;
    setCollection((current) => {
      const shiftMs = count * 60 * 60 * 1000;
      const currentLastRefreshed = new Date(current.wonderStaminaLastRefreshed).getTime();
      const nextLastRefreshed = new Date(currentLastRefreshed - shiftMs).toISOString();
      return {
        ...current,
        wonderHourglasses: Math.max(0, current.wonderHourglasses - count),
        wonderStaminaLastRefreshed: nextLastRefreshed,
      };
    });
  };

  // Booster opener pack pull callback
  const handleOpenPack = async (packType: "koraidon" | "miraidon" | "arcanine", spentHourglasses: number): Promise<TcgCard[]> => {
    const pool = cards.length ? cards : featured;
    
    const config = {
      koraidon: ["Fighting", "Fire", "Colorless", "Darkness"],
      miraidon: ["Lightning", "Psychic", "Colorless", "Metal"],
      arcanine: ["Grass", "Water", "Fairy"],
    };
    
    const allowedTypes = config[packType] || [];
    const packPool = pool.filter((card) => {
      if (card.supertype !== "Pokémon") return true;
      const type = card.types?.[0] ?? "Colorless";
      return allowedTypes.includes(type);
    });
    
    const chosenPool = packPool.length > 5 ? packPool : pool;
    const pulls: TcgCard[] = [];
    
    for (let i = 0; i < 5; i += 1) {
      const roll = Math.random();
      let rarityTarget = "Common";
      if (roll > 0.98) rarityTarget = "Secret Rare";
      else if (roll > 0.95) rarityTarget = "Gold";
      else if (roll > 0.9) rarityTarget = "Ultra Rare";
      else if (roll > 0.8) rarityTarget = "Holo Rare";
      else if (roll > 0.6) rarityTarget = "Rare";
      else if (roll > 0.35) rarityTarget = "Uncommon";
      
      const picks = chosenPool.filter((card) => card.rarity?.includes(rarityTarget));
      const pick = (picks.length > 0 ? picks[Math.floor(Math.random() * picks.length)] : null) 
                   || chosenPool[Math.floor(Math.random() * chosenPool.length)];
      
      pulls.push(pick);
    }
    
    setCollection((current) => {
      const updatedCollected = { ...current.collectedCards };
      pulls.forEach((c) => {
        updatedCollected[c.id] = (updatedCollected[c.id] ?? 0) + 1;
      });
      
      // Seed a simulated wonder pick from other players
      const newWonderPicks = generateSimulatedWonderPicks(pool, 1);
      const updatedWonderPicks = [...newWonderPicks, ...current.activeWonderPicks].slice(0, 15);
      const newStaminaLastOpened = spentHourglasses === 0 ? new Date().toISOString() : current.packStaminaLastOpened;
      
      return {
        ...current,
        collectedCards: updatedCollected,
        packHourglasses: Math.max(0, current.packHourglasses - spentHourglasses),
        packStaminaLastOpened: newStaminaLastOpened,
        packPoints: current.packPoints + 5,
        activeWonderPicks: updatedWonderPicks,
        packs: [{ setId: pulls[0]?.set.id ?? "unknown", openedAt: new Date().toISOString(), pulls: pulls.map((item) => item.id) }, ...current.packs].slice(0, 20),
        binders: [{ ...current.binders[0], cardIds: [...new Set([...(current.binders[0]?.cardIds ?? []), ...pulls.map((p) => p.id)])] }, ...current.binders.slice(1)],
      };
    });
    
    return pulls;
  };

  // Wonder pick card claim callback
  const handleWonderPickSuccess = (pickId: string, wonCard: TcgCard) => {
    setCollection((current) => {
      const updatedCollected = { ...current.collectedCards };
      updatedCollected[wonCard.id] = (updatedCollected[wonCard.id] ?? 0) + 1;
      
      const pick = current.activeWonderPicks.find((p) => p.id === pickId);
      const cost = pick?.wonderCost ?? 1;
      
      const twoHoursMs = 2 * 60 * 60 * 1000;
      const currentLastRefreshed = new Date(current.wonderStaminaLastRefreshed).getTime();
      const nextLastRefreshed = new Date(Math.min(Date.now(), currentLastRefreshed + cost * twoHoursMs)).toISOString();
      
      const updatedPicks = current.activeWonderPicks.map((p) => {
        if (p.id === pickId) {
          return { ...p, picked: true, pickedCardId: wonCard.id };
        }
        return p;
      });
      
      return {
        ...current,
        collectedCards: updatedCollected,
        wonderStaminaLastRefreshed: nextLastRefreshed,
        activeWonderPicks: updatedPicks,
        binders: [{ ...current.binders[0], cardIds: [...new Set([...(current.binders[0]?.cardIds ?? []), wonCard.id])] }, ...current.binders.slice(1)],
      };
    });
  };

  // Accessories unlocking callback
  const handleUnlockAccessory = (type: "unlockedSleeves" | "unlockedPlaymats" | "unlockedCoins", id: string, cost: number) => {
    if (collection.shopTickets < cost) return;
    setCollection((current) => {
      const list = current.accessories[type] || [];
      if (list.includes(id)) return current;
      return {
        ...current,
        shopTickets: Math.max(0, current.shopTickets - cost),
        accessories: {
          ...current.accessories,
          [type]: [...list, id],
        },
      };
    });
  };

  // Accessories equipping callback
  const handleSelectActiveAccessory = (category: "activeSleeve" | "activePlaymat" | "activeCoin", id: string) => {
    setCollection((current) => {
      return {
        ...current,
        accessories: {
          ...current.accessories,
          [category]: id,
        },
      };
    });
  };

  // Mint user-created custom card
  const handleMintCard = (newCard: TcgCard) => {
    const savedCustom = typeof window !== "undefined" ? localStorage.getItem("aethermon_custom_cards") : null;
    const customList: TcgCard[] = savedCustom ? JSON.parse(savedCustom) : [];
    const updatedCustom = [...customList, newCard];
    if (typeof window !== "undefined") {
      localStorage.setItem("aethermon_custom_cards", JSON.stringify(updatedCustom));
    }

    setCards((prev) => [...prev, newCard]);

    setCollection((current) => {
      const updatedCollected = { ...current.collectedCards };
      updatedCollected[newCard.id] = (updatedCollected[newCard.id] ?? 0) + 1;
      return {
        ...current,
        collectedCards: updatedCollected,
        binders: [{ ...current.binders[0], cardIds: [...new Set([...(current.binders[0]?.cardIds ?? []), newCard.id])] }, ...current.binders.slice(1)]
      };
    });
  };

  // Card crafting point redemption callback
  const handleCraftCard = (card: TcgCard, pointCost: number) => {
    if (collection.packPoints < pointCost) return;
    setCollection((current) => {
      const updatedCollected = { ...current.collectedCards };
      updatedCollected[card.id] = (updatedCollected[card.id] ?? 0) + 1;
      return {
        ...current,
        packPoints: Math.max(0, current.packPoints - pointCost),
        collectedCards: updatedCollected,
        binders: [{ ...current.binders[0], cardIds: [...new Set([...(current.binders[0]?.cardIds ?? []), card.id])] }, ...current.binders.slice(1)],
      };
    });
  };

  // Claims daily missions reward
  const handleClaimReward = (tickets: number, packHourglass: number, wonderHourglass: number) => {
    setCollection((current) => {
      return {
        ...current,
        shopTickets: current.shopTickets + tickets,
        packHourglasses: current.packHourglasses + packHourglass,
        wonderHourglasses: current.wonderHourglasses + wonderHourglass,
      };
    });
  };

  // Match ended logger
  const handleBattleEnd = (result: "win" | "loss") => {
    setCollection((current) => {
      const newHistoryItem = {
        id: `battle-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        at: new Date().toISOString(),
        result,
        against: "Rival AI",
      };
      return {
        ...current,
        history: [newHistoryItem, ...current.history].slice(0, 30),
      };
    });
    setTab("home");
  };

  // Format countdown text for boosters
  const formattedBoosterTime = useMemo(() => {
    if (packStaminaInfo.stamina >= 100) return "FULL ENERGY";
    const minutes = Math.floor(packStaminaInfo.timeRemainingMs / 60000);
    const secs = Math.floor((packStaminaInfo.timeRemainingMs % 60000) / 1000);
    return `${minutes}m ${secs}s`;
  }, [packStaminaInfo]);

  if (!mounted) return null;

  return (
    <div className="app-shell bg-[#f8fafc]">
      <div className="flex flex-col w-full h-full relative z-10">

        {/* Top iOS Info status line */}
        <header className={`flex justify-between items-center px-6 pt-12 pb-2 text-[11px] font-bold text-slate-500 tracking-wider z-20 ${tab === 'packs' ? 'absolute top-0 left-0 right-0 pointer-events-none' : ''}`}>
          <span>9:41</span>
          <div className="flex items-center gap-1.5 font-bold">
            <Battery size={14} strokeWidth={2.5} />
            <span>100%</span>
          </div>
        </header>

        {/* Dynamic header panel showing level details */}
        {tab !== "packs" && (
          <header className="px-4 py-2 flex items-center justify-between bg-transparent z-10 relative">
            {/* Left Side: Mini Cards Carousel */}
            <div 
              onClick={() => setTab("dex")}
              className="flex bg-white/40 backdrop-blur-md rounded-full px-2 py-1 items-center shadow-sm border border-white/60 cursor-pointer hover:bg-white/60 transition-colors"
            >
              <div className="flex gap-1 mr-2">
                <img src="/zacian.png" alt="mini" className="w-5 h-7 rounded-[2px] object-cover shadow-[0_1px_3px_rgba(0,0,0,0.3)] bg-black" />
                <img src="/zamazenta.png" alt="mini" className="w-5 h-7 rounded-[2px] object-cover shadow-[0_1px_3px_rgba(0,0,0,0.3)] bg-black" />
              </div>
              <button className="w-6 h-6 bg-white rounded-full flex items-center justify-center shadow-sm hover:bg-slate-50 border border-slate-200">
                <span className="text-slate-400 font-bold text-[10px]">★</span>
              </button>
              <span className="text-slate-400 mx-1">&gt;</span>
            </div>

            {/* Center: Avatar & Level progress */}
            <button onClick={() => setActiveModal("profile")} className="flex flex-col items-center absolute left-1/2 -translate-x-1/2 top-0 cursor-pointer active:scale-95 transition-transform">
              <div className="w-[52px] h-[52px] rounded-full p-[3px] bg-gradient-to-tr from-sky-300 via-teal-300 to-emerald-300 shadow-sm">
                <div className="w-full h-full bg-white rounded-full flex items-center justify-center overflow-hidden border-2 border-white relative">
                  <div className="w-full h-full bg-amber-200 flex items-center justify-center text-xl font-bold">P</div>
                </div>
              </div>
              <span className="text-[10px] font-bold text-slate-600 mt-1 tracking-wide">Lv. 44</span>
            </button>

            {/* Right Side: Three Icons (Binder, Mail, Gift) */}
            <div className="flex gap-2">
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setTab("dex")} className="w-[34px] h-[34px] bg-[#f8fafc]/80 backdrop-blur border border-white rounded-full shadow-sm flex items-center justify-center hover:bg-white transition-colors cursor-pointer">
                <Book size={16} className="text-[#64748b]" />
              </motion.button>
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setActiveModal("mail")} className="w-[34px] h-[34px] bg-[#f8fafc]/80 backdrop-blur border border-white rounded-full shadow-sm flex items-center justify-center hover:bg-white transition-colors cursor-pointer">
                <Mail size={16} className="text-[#64748b]" />
              </motion.button>
              <motion.button whileTap={{ scale: 0.9 }} onClick={() => setActiveModal("gift")} className="w-[34px] h-[34px] bg-[#f8fafc]/80 backdrop-blur border border-white rounded-full shadow-sm flex items-center justify-center hover:bg-white transition-colors cursor-pointer">
                <Gift size={16} className="text-[#64748b]" />
              </motion.button>
            </div>
          </header>
        )}

        {/* SCREEN SWITCHER CONTENT CANVAS */}
        <main className="content flex-1 flex flex-col overflow-hidden relative z-10 ambient-mesh-bg">
          <AnimatePresence mode="wait">
            {loading && (
              <motion.div 
                key="loading"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                transition={{ duration: 0.4, ease: [0.25, 1, 0.5, 1] }}
                className="flex-1 flex flex-col items-center justify-center text-slate-400 text-xs absolute inset-0"
              >
                <span className="text-3xl animate-spin mb-3">🔄</span>
                <span>Ripping Apex Expansion Data...</span>
              </motion.div>
            )}

            {!loading && tab === "home" && (
              <motion.section 
                key="home"
                initial={{ opacity: 0, y: 20, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -20, scale: 0.98 }}
                transition={{ duration: 0.4, ease: [0.25, 1, 0.5, 1] }}
                className="flex-1 flex flex-col justify-between overflow-hidden relative w-full h-full"
              >
                {/* Main content area containing packs and buttons */}
                <div className="flex-1 flex flex-col items-center justify-start px-4 w-full h-full pt-4 pb-8 relative">
                  
                  {/* Packs Display Panel Background Card */}
                  <div className="absolute top-10 left-4 right-4 h-[240px] bg-white rounded-3xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] overflow-hidden">
                    <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-r from-teal-400 via-orange-400 to-pink-400 opacity-90" />
                    
                    {/* Top right card icon on the panel */}
                    <div className="absolute top-2 right-2 w-8 h-6 bg-white/90 backdrop-blur rounded flex items-center justify-center shadow-sm">
                      <span className="text-[10px] text-slate-600">🎴&gt;</span>
                    </div>
                  </div>

                  {/* Pack Carousel */}
                  <div className="w-full relative flex items-center justify-center mt-6 z-10">
                    <div className="flex justify-center gap-3 w-full overflow-x-auto hide-scrollbar pb-6 px-4">
                      
                      {/* Pack 1 */}
                      <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setInitialPack("arcanine"); setTab("packs"); }} className="flex-shrink-0 w-[110px] aspect-[1/2.1] rounded bg-black relative shadow-lg">
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-300 to-teal-500 rounded p-1">
                          <img src="/zacian.png" alt="Paldean Wonders" className="w-full h-full object-cover rounded-sm" />
                        </div>
                        <div className="absolute bottom-2 left-0 right-0 text-center text-[8px] font-black text-white text-shadow uppercase">Paldean Wonders</div>
                      </motion.button>
                      
                      {/* Pack 2 */}
                      <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setInitialPack("miraidon"); setTab("packs"); }} className="flex-shrink-0 w-[110px] aspect-[1/2.1] rounded bg-black relative shadow-lg scale-105 z-10">
                        <div className="absolute inset-0 bg-gradient-to-br from-red-500 to-orange-500 rounded p-1">
                          <img src="/zamazenta.png" alt="Pulsing Aura" className="w-full h-full object-cover rounded-sm" />
                        </div>
                        <div className="absolute bottom-2 left-0 right-0 text-center text-[8px] font-black text-white text-shadow uppercase">Pulsing Aura</div>
                      </motion.button>

                      {/* Pack 3 */}
                      <motion.button whileTap={{ scale: 0.9 }} onClick={() => { setInitialPack("koraidon"); setTab("packs"); }} className="flex-shrink-0 w-[110px] aspect-[1/2.1] rounded bg-black relative shadow-lg">
                        <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-300 to-pink-500 rounded p-1">
                          <img src="/zacian.png" alt="Mega Shine" className="w-full h-full object-cover rounded-sm" />
                        </div>
                        <div className="absolute bottom-2 left-0 right-0 text-center text-[8px] font-black text-white text-shadow uppercase">Mega Shine</div>
                      </motion.button>

                    </div>
                  </div>

                  {/* Stamina Timer Pill */}
                  <div className="w-full max-w-[340px] flex items-center justify-center gap-2 -mt-4 z-20">
                    <div className="bg-white/90 backdrop-blur rounded-full pl-3 pr-4 py-1.5 shadow-[0_2px_8px_rgba(0,0,0,0.06)] border border-slate-100 flex items-center gap-3">
                      <div className="flex -space-x-2">
                        <div className="w-6 h-8 bg-gradient-to-br from-pink-300 to-purple-400 rounded-sm transform -rotate-6 shadow-sm border border-white" />
                        <div className="w-6 h-8 bg-gradient-to-br from-pink-300 to-purple-400 rounded-sm transform rotate-3 shadow-sm border border-white" />
                      </div>
                      <div className="flex flex-col items-center">
                        <div className="w-full h-1.5 bg-slate-200 rounded-full mb-0.5 overflow-hidden w-16">
                          <div className="h-full bg-teal-400 w-full" />
                        </div>
                        <span className="text-[10px] font-black text-teal-500 uppercase tracking-widest leading-none">MAX</span>
                      </div>
                    </div>
                    
                    <div className="bg-white/90 backdrop-blur rounded-full px-2 py-1 shadow-sm border border-slate-100 flex items-center gap-1">
                      <Hourglass size={14} className="text-blue-500 drop-shadow" />
                      <span className="text-[11px] font-bold text-slate-600">{collection.packHourglasses}</span>
                    </div>
                  </div>

                  {/* Big Action Buttons (Wonder Pick & Shop) */}
                  <div className="w-full max-w-[350px] grid grid-cols-2 gap-3 mt-8">
                    {/* Wonder Pick */}
                    <motion.button 
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setTab("wonder")}
                      className="glass-panel rounded-[24px] h-[130px] p-4 flex flex-col relative overflow-hidden text-left"
                    >
                      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
                      <div className="absolute top-4 left-4 flex gap-1">
                         <div className="w-6 h-8 border-[3px] border-amber-300 rounded-[3px] bg-white shadow-sm" />
                         <div className="w-6 h-8 border-[3px] border-amber-300 rounded-[3px] bg-white shadow-sm -ml-3 rotate-6" />
                         <div className="w-6 h-8 border-[3px] border-amber-300 rounded-[3px] bg-white shadow-sm -ml-3 rotate-12" />
                      </div>
                      <div className="absolute top-3 right-3 text-amber-400 drop-shadow-md animate-pulse">
                        <Sparkles size={24} />
                      </div>
                      <div className="mt-auto">
                        <span className="text-[15px] font-black text-slate-800 block">Wonder Pick</span>
                        <div className="flex items-center gap-1 opacity-80 mt-1">
                          <Ticket size={12} className="text-amber-500" />
                          <span className="text-[11px] font-bold text-slate-500">{formattedBoosterTime}</span>
                        </div>
                      </div>
                    </motion.button>

                    {/* Shop */}
                    <motion.button 
                      whileTap={{ scale: 0.95 }}
                      onClick={() => { setShopTab("accessories"); setTab("shop"); }}
                      className="glass-panel rounded-[24px] h-[130px] p-4 flex flex-col relative overflow-hidden text-left"
                    >
                      <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/40 to-transparent pointer-events-none" />
                      {/* Tooltip bubble */}
                      <div className="absolute -top-1 right-2 bg-white rounded-lg shadow-md px-2 py-1 border border-slate-100 z-10 text-[9px] font-bold text-slate-600 animate-pulse">
                        Daily gifts!
                      </div>
                      <div className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white shadow-sm z-20" />
                      
                      <div className="absolute top-8 left-1/2 -translate-x-1/2">
                         <ShoppingBag size={42} strokeWidth={1.5} className="text-slate-300 drop-shadow-sm" />
                      </div>
                      <div className="mt-auto flex flex-col items-center w-full">
                        <span className="text-[15px] font-black text-slate-800 block text-center">Shop</span>
                      </div>
                    </motion.button>
                  </div>
                  
                  {/* Floating Missions Button */}
                  <motion.div whileTap={{ scale: 0.9 }} className="absolute bottom-6 right-6 z-20">
                    <button onClick={() => { setShopTab("missions"); setTab("shop"); }} className="w-16 h-16 bg-white/90 backdrop-blur-md rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.12)] border border-slate-100 flex flex-col items-center justify-center cursor-pointer">
                      <Book size={24} className="text-slate-400 mb-0.5" />
                      <span className="text-[10px] font-black text-slate-600">Missions</span>
                    </button>
                  </motion.div>

                </div>
              </motion.section>
            )}

            {!loading && tab === "dex" && (
              <motion.div key="dex" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="flex-1 w-full h-full absolute inset-0">
                <PocketDex pool={cards} collectedCards={collection.collectedCards} onSelectCard={(c) => setSelectedCard(c)} />
              </motion.div>
            )}

            {!loading && tab === "packs" && (
              <motion.div key="packs" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.5, ease: [0.25, 1, 0.5, 1] }} className="flex-1 w-full h-full absolute inset-0">
                <BoosterOpener pool={cards} packHourglasses={collection.packHourglasses} onOpenPack={handleOpenPack} packStaminaInfo={packStaminaInfo} onUseHourglasses={handleUsePackHourglasses} initialPack={initialPack} onShowToast={showToast} onSelectCard={(c) => setSelectedCard(c)} />
              </motion.div>
            )}

            {!loading && tab === "wonder" && (
              <motion.div key="wonder" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex-1 w-full h-full absolute inset-0">
                <WonderPick pool={cards} wonderStaminaInfo={wonderStaminaInfo} wonderHourglasses={collection.wonderHourglasses} activeWonderPicks={collection.activeWonderPicks} onUseWonderHourglasses={handleUseWonderHourglasses} onWonderPickSuccess={handleWonderPickSuccess} onShowToast={showToast} />
              </motion.div>
            )}

            {!loading && tab === "battle" && (
              <motion.div key="battle" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} className="flex-1 w-full h-full absolute inset-0">
                <PocketBattle 
                  playerDeck={activeDeckConfig.cards} 
                  playerEnergyTypes={activeDeckConfig.energyTypes}
                  aiDeck={aiDeck} 
                  aiEnergyTypes={["Colorless", "Fire"]}
                  onBattleEnd={handleBattleEnd} 
                />
              </motion.div>
            )}

            {!loading && tab === "creator" && (
              <motion.div key="creator" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex-1 w-full h-full absolute inset-0">
                <CardCreator onMintCard={handleMintCard} />
              </motion.div>
            )}

            {!loading && tab === "shop" && (
              <motion.div key="shop" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="flex-1 w-full h-full absolute inset-0">
                <PocketShop pool={cards} shopTickets={collection.shopTickets} packPoints={collection.packPoints} accessories={collection.accessories} onUnlockAccessory={handleUnlockAccessory} onSelectActiveAccessory={handleSelectActiveAccessory} onCraftCard={handleCraftCard} collectedCards={collection.collectedCards} packStaminaLastOpened={collection.packStaminaLastOpened} history={collection.history} onClaimReward={handleClaimReward} packHourglasses={collection.packHourglasses} wonderHourglasses={collection.wonderHourglasses} initialTab={shopTab} onShowToast={showToast} />
              </motion.div>
            )}

            {!loading && tab === "decks" && (
              <motion.div key="decks" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.1 }} className="flex-1 w-full h-full absolute inset-0">
                <PocketDeckBuilder 
                  collection={collection} 
                  cards={cards} 
                  onSaveDecks={(decks) => setCollection(c => ({ ...c, decks }))}
                  onClose={() => setTab("home")}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* BOTTOM NAVIGATION NAV-STRIP (5-Tab matching official app) */}
        <nav className="tabs nav-strip bg-white/80 backdrop-blur-xl border-t border-slate-200/50" aria-label="Primary navigation">
          
          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "home" ? "active" : ""}`} onClick={() => setTab("home")}>
            {tab === "home" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
            <HomeIcon size={24} />
          </motion.button>
          
          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "dex" ? "active" : ""}`} onClick={() => setTab("dex")}>
            {tab === "dex" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
            <Book size={24} />
          </motion.button>
          
          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "battle" ? "active" : ""}`} onClick={() => setTab("battle")}>
            {tab === "battle" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
            <Users size={24} />
          </motion.button>

          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "decks" ? "active" : ""}`} onClick={() => setTab("decks")}>
            {tab === "decks" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
            <Layers size={24} />
          </motion.button>

          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "creator" ? "active" : ""}`} onClick={() => setTab("creator")}>
            {tab === "creator" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
             <div className="relative">
               <Layers size={24} className="opacity-50" />
               <Sparkles size={12} className="absolute -top-1 -right-1 text-amber-500" />
             </div>
          </motion.button>

          <motion.button whileTap={{ scale: 0.8 }} className={`dock-button relative ${tab === "shop" ? "active" : ""}`} onClick={() => setTab("shop")}>
            {tab === "shop" && <motion.div layoutId="nav-glow" className="absolute inset-0 bg-blue-100 rounded-xl -z-10" transition={{ type: "spring", stiffness: 300, damping: 30 }} />}
            <Menu size={24} />
          </motion.button>
        </nav>
      </div>

      {/* FULL-SCREEN IMMERSIVE 3D PARALLAX SHOWCASE METADATA MODAL */}
      {selectedCard && (
        <CardVisualizer 
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}

      {/* GLOBAL TOAST SYSTEM */}
      <AnimatePresence>
        {toast.visible && (
          <motion.div 
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="fixed top-16 left-1/2 -translate-x-1/2 z-[100] bg-slate-900/90 backdrop-blur-md text-white px-6 py-3 rounded-full shadow-2xl border border-slate-700 flex items-center gap-2"
          >
            <Sparkles size={16} className="text-amber-400" />
            <span className="text-sm font-bold tracking-wide">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      <AnimatePresence>
        {activeModal !== "none" && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-sm flex items-center justify-center p-6"
            onClick={() => setActiveModal("none")}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl border border-slate-200"
            >
              {activeModal === "profile" && (
                <div className="text-center flex flex-col items-center">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-sky-300 to-emerald-300 p-1 mb-3">
                    <div className="w-full h-full bg-amber-200 border-2 border-white rounded-full flex items-center justify-center text-3xl font-black">P</div>
                  </div>
                  <h2 className="text-xl font-black text-slate-800">Trainer Profile</h2>
                  <p className="text-sm text-slate-500 font-bold mb-6">Level 44 • Aethermon Master</p>
                  
                  <div className="grid grid-cols-2 gap-3 w-full text-left">
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                      <p className="text-[10px] uppercase font-black text-slate-400">Total Cards</p>
                      <p className="text-lg font-black text-slate-700">{uniqueCollectedCount} / {cards.length}</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
                      <p className="text-[10px] uppercase font-black text-slate-400">Win Rate</p>
                      <p className="text-lg font-black text-emerald-500">
                        {collection.history.length > 0 
                          ? Math.round((collection.history.filter(h => h.result === "win").length / collection.history.length) * 100) 
                          : 0}%
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setActiveModal("none")} className="mt-6 w-full py-3 bg-slate-100 hover:bg-slate-200 font-bold text-slate-600 rounded-xl transition-colors cursor-pointer">Close Profile</button>
                </div>
              )}
              
              {activeModal === "mail" && (
                <div className="text-center">
                  <Mail size={48} className="mx-auto text-sky-400 mb-4" />
                  <h2 className="text-xl font-black text-slate-800 mb-2">Trainer Mailbox</h2>
                  <div className="bg-sky-50 border border-sky-100 p-4 rounded-xl text-left mb-6">
                    <p className="text-xs font-black text-sky-700 mb-1">Welcome to Aethermon TCG!</p>
                    <p className="text-[10px] text-sky-600">Enjoy exploring the ultimate mobile card collecting experience. Open packs, battle, and collect them all!</p>
                  </div>
                  <button onClick={() => setActiveModal("none")} className="w-full py-3 bg-slate-100 hover:bg-slate-200 font-bold text-slate-600 rounded-xl transition-colors cursor-pointer">Close Mailbox</button>
                </div>
              )}
              
              {activeModal === "gift" && (
                <div className="text-center">
                  <Gift size={48} className="mx-auto text-amber-400 mb-4" />
                  <h2 className="text-xl font-black text-slate-800 mb-2">Daily Gift</h2>
                  <p className="text-sm text-slate-500 mb-6">Come back tomorrow for another free Hourglass!</p>
                  <button 
                    onClick={() => {
                      handleClaimReward(0, 1, 0);
                      showToast("+1 Pack Hourglass claimed!");
                      setActiveModal("none");
                    }} 
                    className="w-full py-3 bg-gradient-to-r from-amber-400 to-orange-400 text-white font-black rounded-xl shadow-lg hover:-translate-y-0.5 transition-transform cursor-pointer"
                  >
                    Claim Free Hourglass
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

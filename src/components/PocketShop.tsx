"use client";

import React, { useState, useMemo } from "react";
import { TcgCard, CollectionState } from "@/types/tcg";
import { Ticket, Coins, Hourglass, ShoppingBag, Pickaxe, Target, CheckCircle2, Circle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type PocketShopProps = {
  pool: TcgCard[];
  shopTickets: number;
  packPoints: number;
  accessories: CollectionState["accessories"];
  onUnlockAccessory: (type: "unlockedSleeves" | "unlockedPlaymats" | "unlockedCoins", id: string, cost: number) => void;
  onSelectActiveAccessory: (category: "activeSleeve" | "activePlaymat" | "activeCoin", id: string) => void;
  onCraftCard: (card: TcgCard, pointCost: number) => void;
  collectedCards: Record<string, number>;
  
  // Mission fields
  packStaminaLastOpened: string;
  history: CollectionState["history"];
  onClaimReward: (tickets: number, hourglasses: number, wonderHourglasses: number) => void;
  packHourglasses: number;
  wonderHourglasses: number;
  initialTab?: "accessories" | "crafting" | "missions";
  onShowToast?: (message: string) => void;
};

const ACCESSORIES_ITEMS = {
  unlockedSleeves: [
    { id: "classic-orb", name: "Classic Aether Orb Sleeve", cost: 0, preview: "🔮" },
    { id: "solaris-plasma", name: "Solaris Plasma Orange Sleeve", cost: 6, preview: "🔥" },
    { id: "voltcore-storm", name: "Voltcore Stormborn Sleeve", cost: 6, preview: "⚡" },
    { id: "nebulon-void", name: "Nebulon Voidstar Sleeve", cost: 6, preview: "🔮" },
  ],
  unlockedPlaymats: [
    { id: "classic", name: "Classic Arena Mat", cost: 0, preview: "🟦" },
    { id: "volcano", name: "Volcanic Crater Playmat", cost: 12, preview: "🌋" },
    { id: "storm", name: "Stormy Sky Playmat", cost: 12, preview: "⛈️" },
    { id: "galaxy", name: "Cosmic Nebula Playmat", cost: 12, preview: "🌌" },
  ],
  unlockedCoins: [
    { id: "sparky", name: "Lucky Sparky Coin", cost: 0, preview: "🪙" },
    { id: "zephyrin", name: "Zephyrin Storm Coin", cost: 4, preview: "🍃" },
    { id: "voidstar", name: "Voidstar Cosmic Coin", cost: 4, preview: "✨" },
  ],
};

export default function PocketShop({
  pool,
  shopTickets,
  packPoints,
  accessories,
  onUnlockAccessory,
  onSelectActiveAccessory,
  onCraftCard,
  collectedCards,
  
  // Missions
  packStaminaLastOpened,
  history,
  onClaimReward,
  packHourglasses,
  wonderHourglasses,
  initialTab = "accessories",
  onShowToast,
}: PocketShopProps) {
  const [activeTab, setActiveTab] = useState<"accessories" | "crafting" | "missions">(initialTab);
  const [claimedMissions, setClaimedMissions] = useState<Record<string, boolean>>({});
  const [craftConfirmId, setCraftConfirmId] = useState<string | null>(null);

  React.useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // 1. Mission tracking states
  const todayDateString = new Date().toISOString().slice(0, 10);
  const openedPackToday = new Date(packStaminaLastOpened).toISOString().slice(0, 10) === todayDateString;
  const wonBattleToday = history.some((match) => {
    return match.result === "win" && match.at.slice(0, 10) === todayDateString;
  });

  const missionsList = [
    {
      id: "daily_login",
      title: "Daily Login Reward",
      detail: "Log in to Aethermon TCG Pocket Arena today.",
      progress: 1,
      total: 1,
      reward: { tickets: 2, packHourglasses: 2, wonderHourglasses: 1 },
      completed: true, // Always true if they are logged in and looking at this
    },
    {
      id: "open_pack",
      title: "Open a Booster Pack",
      detail: "Rip open 1 Genetic Apex pack today.",
      progress: openedPackToday ? 1 : 0,
      total: 1,
      reward: { tickets: 5, packHourglasses: 3, wonderHourglasses: 2 },
      completed: openedPackToday,
    },
    {
      id: "win_battle",
      title: "Defeat Rival AI",
      detail: "Win 1 Pocket rules battle today.",
      progress: wonBattleToday ? 1 : 0,
      total: 1,
      reward: { tickets: 8, packHourglasses: 5, wonderHourglasses: 3 },
      completed: wonBattleToday,
    },
  ];

  const handleClaim = (missionId: string, r: typeof missionsList[0]["reward"]) => {
    if (claimedMissions[missionId]) return;
    
    setClaimedMissions((prev) => ({ ...prev, [missionId]: true }));
    onClaimReward(r.tickets, r.packHourglasses, r.wonderHourglasses);
    
    // Play reward sound
    if (typeof window !== "undefined" && window.AudioContext) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.2); // G5
        osc.frequency.setValueAtTime(1046.50, ctx.currentTime + 0.3); // C6
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      } catch (e) {}
    }
  };

  // 2. Crafting list: unique cards from pool to redeem with Pack Points
  const craftableCards = useMemo(() => {
    if (!pool.length) return [];
    // Select a nice array of iconic Aethermon of varying rarities
    return pool.slice(0, 36).filter(Boolean);
  }, [pool]);

  const getCraftingCost = (card: TcgCard): number => {
    const isRare = card.rarity && ["Rare", "Holo Rare", "Ultra Rare", "Secret Rare", "Gold", "Rainbow Rare"].some(r => card.rarity?.includes(r));
    const isEx = card.name.toLowerCase().includes("ex") || (card.rarity?.toLowerCase().includes("ex") ?? false);
    if (isEx) return 400;
    if (isRare) return 150;
    if (card.rarity === "Uncommon") return 70;
    return 30; // Common
  };

  const handleCraft = (card: TcgCard) => {
    const cost = getCraftingCost(card);
    if (packPoints < cost) {
      if (onShowToast) onShowToast(`Need ${cost} Pack Points. You have ${packPoints}.`);
      return;
    }
    
    if (craftConfirmId !== card.id) {
      setCraftConfirmId(card.id);
      setTimeout(() => setCraftConfirmId(null), 3000);
      return;
    }

    onCraftCard(card, cost);
    setCraftConfirmId(null);
    if (onShowToast) onShowToast(`Crafted ${card.name}!`);
  };

  return (
    <div className="pocket-shop flex flex-col h-full text-left bg-[#f4f7f9] p-4">
      
      {/* Wallet currency display */}
      <div className="shop-header bg-white border border-slate-200 rounded-3xl p-4 flex justify-between gap-3 mb-5 shadow-[0_8px_20px_rgba(0,0,0,0.03)] text-xs">
        <div className="flex flex-col text-left items-center flex-1">
          <span className="text-slate-500 font-bold flex items-center gap-1 uppercase tracking-wider text-[10px] mb-1">
            <Ticket size={12} className="text-amber-500" /> Tickets
          </span>
          <span className="text-base font-black text-amber-500 font-mono leading-none">{shopTickets}</span>
        </div>
        <div className="w-px bg-slate-100" />
        <div className="flex flex-col text-left items-center flex-1">
          <span className="text-slate-500 font-bold flex items-center gap-1 uppercase tracking-wider text-[10px] mb-1">
            <Coins size={12} className="text-violet-500" /> Pack Pts
          </span>
          <span className="text-base font-black text-violet-500 font-mono leading-none">{packPoints}</span>
        </div>
        <div className="w-px bg-slate-100" />
        <div className="flex flex-col text-left items-center flex-1">
          <span className="text-slate-500 font-bold flex items-center gap-1 uppercase tracking-wider text-[10px] mb-1">
            <Hourglass size={12} className="text-emerald-500" /> Time
          </span>
          <div className="flex gap-2">
            <span className="text-sm font-black text-amber-500 font-mono leading-none">{packHourglasses}</span>
            <span className="text-sm font-black text-rose-400 font-mono leading-none">{wonderHourglasses}</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 mb-5 shadow-inner">
        {(["accessories", "crafting", "missions"] as const).map((tab) => (
          <motion.button
            whileTap={{ scale: 0.95 }}
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 text-xs font-black py-2.5 rounded-lg capitalize cursor-pointer flex justify-center items-center gap-1.5 ${
              activeTab === tab ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"
            }`}
          >
            {tab === "accessories" && <ShoppingBag size={14} />}
            {tab === "crafting" && <Pickaxe size={14} />}
            {tab === "missions" && <Target size={14} />}
            {tab}
          </motion.button>
        ))}
      </div>

      {/* SHOP BODY */}
      <div className="flex-1 overflow-y-auto pr-1">
        
        {/* ACCESSORIES SHOP */}
        {activeTab === "accessories" && (
          <div className="space-y-4 pb-6">
            
            {/* Sleeves Section */}
            <div>
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2 ml-1">Card Sleeves (Backs)</h4>
              <div className="grid grid-cols-2 gap-3">
                {ACCESSORIES_ITEMS.unlockedSleeves.map((item) => {
                  const unlocked = accessories.unlockedSleeves.includes(item.id);
                  const active = accessories.activeSleeve === item.id;
                  
                  return (
                    <div 
                      key={item.id}
                      className={`p-3 rounded-2xl border bg-white flex flex-col justify-between h-28 text-left transition-all ${
                        active ? "border-amber-400 shadow-[0_4px_12px_rgba(251,191,36,0.15)] ring-1 ring-amber-400" : unlocked ? "border-slate-200" : "border-slate-100 bg-slate-50/50"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-2xl filter drop-shadow-sm">{item.preview}</span>
                        {active && <span className="text-[9px] bg-amber-400 text-white font-black px-1.5 py-0.5 rounded shadow-sm">ACTIVE</span>}
                      </div>
                      <div className="mt-2">
                        <span className="text-[10px] font-bold text-slate-700 block truncate max-w-full">{item.name}</span>
                        
                        {unlocked ? (
                          !active && (
                            <button
                              onClick={() => onSelectActiveAccessory("activeSleeve", item.id)}
                              className="text-[9px] font-bold text-sky-500 mt-1 cursor-pointer hover:text-sky-600 transition-colors uppercase tracking-wider"
                            >
                              Equip Sleeve
                            </button>
                          )
                        ) : (
                          <button
                            onClick={() => onUnlockAccessory("unlockedSleeves", item.id, item.cost)}
                            className="bg-amber-100 hover:bg-amber-400 text-amber-700 hover:text-white border-transparent text-[9px] font-black px-2 py-1.5 rounded mt-1.5 cursor-pointer transition-all flex items-center gap-1 shadow-sm uppercase tracking-wide"
                          >
                            <Ticket size={10} /> {item.cost}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Playmats Section */}
            <div>
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2 mt-4 ml-1">Custom Battle Arenas</h4>
              <div className="grid grid-cols-2 gap-3">
                {ACCESSORIES_ITEMS.unlockedPlaymats.map((item) => {
                  const unlocked = accessories.unlockedPlaymats.includes(item.id);
                  const active = accessories.activePlaymat === item.id;
                  
                  return (
                    <div 
                      key={item.id}
                      className={`p-3 rounded-2xl border bg-white flex flex-col justify-between h-28 text-left transition-all ${
                        active ? "border-amber-400 shadow-[0_4px_12px_rgba(251,191,36,0.15)] ring-1 ring-amber-400" : unlocked ? "border-slate-200" : "border-slate-100 bg-slate-50/50"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-2xl filter drop-shadow-sm">{item.preview}</span>
                        {active && <span className="text-[9px] bg-amber-400 text-white font-black px-1.5 py-0.5 rounded shadow-sm">ACTIVE</span>}
                      </div>
                      <div className="mt-2">
                        <span className="text-[10px] font-bold text-slate-700 block truncate max-w-full">{item.name}</span>
                        
                        {unlocked ? (
                          !active && (
                            <button
                              onClick={() => onSelectActiveAccessory("activePlaymat", item.id)}
                              className="text-[9px] font-bold text-sky-500 mt-1 cursor-pointer hover:text-sky-600 transition-colors uppercase tracking-wider"
                            >
                              Equip Playmat
                            </button>
                          )
                        ) : (
                          <button
                            onClick={() => onUnlockAccessory("unlockedPlaymats", item.id, item.cost)}
                            className="bg-amber-100 hover:bg-amber-400 text-amber-700 hover:text-white border-transparent text-[9px] font-black px-2 py-1.5 rounded mt-1.5 cursor-pointer transition-all flex items-center gap-1 shadow-sm uppercase tracking-wide"
                          >
                            <Ticket size={10} /> {item.cost}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Coins Section */}
            <div>
              <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider mb-2 mt-4 ml-1">Toss Coins</h4>
              <div className="grid grid-cols-2 gap-3">
                {ACCESSORIES_ITEMS.unlockedCoins.map((item) => {
                  const unlocked = accessories.unlockedCoins.includes(item.id);
                  const active = accessories.activeCoin === item.id;
                  
                  return (
                    <div 
                      key={item.id}
                      className={`p-3 rounded-2xl border bg-white flex flex-col justify-between h-28 text-left transition-all ${
                        active ? "border-amber-400 shadow-[0_4px_12px_rgba(251,191,36,0.15)] ring-1 ring-amber-400" : unlocked ? "border-slate-200" : "border-slate-100 bg-slate-50/50"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-2xl filter drop-shadow-sm">{item.preview}</span>
                        {active && <span className="text-[9px] bg-amber-400 text-white font-black px-1.5 py-0.5 rounded shadow-sm">ACTIVE</span>}
                      </div>
                      <div className="mt-2">
                        <span className="text-[10px] font-bold text-slate-700 block truncate max-w-full">{item.name}</span>
                        
                        {unlocked ? (
                          !active && (
                            <button
                              onClick={() => onSelectActiveAccessory("activeCoin", item.id)}
                              className="text-[9px] font-bold text-sky-500 mt-1 cursor-pointer hover:text-sky-600 transition-colors uppercase tracking-wider"
                            >
                              Equip Coin
                            </button>
                          )
                        ) : (
                          <button
                            onClick={() => onUnlockAccessory("unlockedCoins", item.id, item.cost)}
                            className="bg-amber-100 hover:bg-amber-400 text-amber-700 hover:text-white border-transparent text-[9px] font-black px-2 py-1.5 rounded mt-1.5 cursor-pointer transition-all flex items-center gap-1 shadow-sm uppercase tracking-wide"
                          >
                            <Ticket size={10} /> {item.cost}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        )}

        {/* CRAFTING SHOP */}
        {activeTab === "crafting" && (
          <motion.div 
            className="tcg-grid gap-2 pb-6"
            initial="hidden"
            animate="visible"
            variants={{
              visible: { transition: { staggerChildren: 0.03 } },
              hidden: {}
            }}
          >
            {craftableCards.map((card) => {
              const cost = getCraftingCost(card);
              const count = collectedCards[card.id] ?? 0;
              const isRare = card.rarity && ["Rare", "Holo Rare", "Ultra Rare", "Secret Rare", "Gold", "Rainbow Rare"].some(r => card.rarity?.includes(r));
              
              return (
                <motion.div 
                  key={card.id} 
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    visible: { opacity: 1, y: 0 }
                  }}
                  className="flex flex-col items-center bg-white rounded-2xl p-1.5 border border-slate-200 shadow-sm relative"
                >
                  <div className="tcg-card-aspect w-full rounded-xl overflow-hidden bg-slate-100 shadow-sm">
                    <img src={card.images.small || card.images.large} alt={card.name} className="w-full h-full object-fill" />
                  </div>
                  
                  {isRare && (
                    <div className="absolute top-0 right-0 bg-amber-400 text-white font-black text-[7px] px-1.5 rounded-bl-lg rounded-tr-xl leading-none py-1 uppercase z-10 shadow-sm border-b border-l border-amber-300">
                      rare
                    </div>
                  )}

                  <span className="text-[9px] font-bold text-slate-700 mt-2 truncate w-full px-1 text-center leading-tight block">
                    {card.name}
                  </span>
                  
                  {count > 0 && <span className="text-[8px] font-black text-sky-500 font-mono mt-0.5">OWNED: {count}</span>}

                  <button
                    onClick={() => handleCraft(card)}
                    className={`w-full mt-2 font-black text-[9px] py-1.5 rounded-xl transition-all shadow-[0_2px_4px_rgba(0,0,0,0.1)] border flex items-center justify-center gap-1 uppercase tracking-wide cursor-pointer ${
                      craftConfirmId === card.id 
                        ? "bg-amber-400 text-white border-amber-500 hover:bg-amber-500" 
                        : "bg-slate-50 hover:bg-violet-50 text-violet-600 border-violet-200 hover:border-violet-300"
                    }`}
                  >
                    {craftConfirmId === card.id ? "CONFIRM?" : <><Coins size={10} /> {cost}</>}
                  </button>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {/* MISSIONS LOG */}
        {activeTab === "missions" && (
          <div className="space-y-3 pb-6">
            {missionsList.map((m) => {
              const claimed = claimedMissions[m.id];
              const isReady = m.completed && !claimed;
              
              return (
                <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-3 shadow-sm relative overflow-hidden flex flex-col">
                  {claimed && <div className="absolute inset-0 bg-slate-100/60 backdrop-blur-[1px] z-10 pointer-events-none" />}
                  
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <h4 className="text-xs font-black text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
                        {m.completed ? <CheckCircle2 size={14} className="text-emerald-500" /> : <Circle size={14} className="text-slate-300" />} {m.title}
                      </h4>
                      <p className="text-[10px] text-slate-500 mt-0.5 leading-snug font-medium pr-8">{m.detail}</p>
                    </div>
                  </div>

                  {/* Rewards preview */}
                  <div className="flex gap-2 mt-2 bg-slate-50 rounded-lg p-2 border border-slate-100 items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-bold text-slate-500 uppercase">Rewards:</span>
                      <div className="flex gap-2">
                        {m.reward.tickets > 0 && <span className="text-[10px] font-black text-amber-500 flex items-center gap-0.5"><Ticket size={10} /> {m.reward.tickets}</span>}
                        {m.reward.packHourglasses > 0 && <span className="text-[10px] font-black text-amber-500 flex items-center gap-0.5"><Hourglass size={10} /> {m.reward.packHourglasses}</span>}
                        {m.reward.wonderHourglasses > 0 && <span className="text-[10px] font-black text-rose-400 flex items-center gap-0.5"><Hourglass size={10} /> {m.reward.wonderHourglasses}</span>}
                      </div>
                    </div>
                    
                    {claimed ? (
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest bg-slate-100 px-2 py-1 rounded-md">CLAIMED</span>
                    ) : isReady ? (
                      <button
                        onClick={() => handleClaim(m.id, m.reward)}
                        className="bg-emerald-500 hover:bg-emerald-400 text-white border-transparent text-[10px] font-black px-3 py-1.5 rounded-lg shadow-md hover:-translate-y-0.5 transition-all cursor-pointer uppercase tracking-wide"
                      >
                        CLAIM
                      </button>
                    ) : (
                      <span className="text-[10px] font-black text-slate-400 font-mono tracking-widest px-2 py-1 border border-slate-200 rounded-md bg-white">
                        {m.progress} / {m.total}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

    </div>
  );
}

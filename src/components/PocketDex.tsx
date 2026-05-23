"use client";

import React, { useState, useMemo } from "react";
import { TcgCard } from "@/types/tcg";
import { Search, Filter, BookOpen, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import R3FCard from "./R3FCard";

type PocketDexProps = {
  pool: TcgCard[];
  collectedCards: Record<string, number>;
  onSelectCard: (card: TcgCard) => void;
};

const ELEMENT_DISPLAY_NAMES: Record<string, string> = {
  Grass: "Grass",
  Fire: "Fire",
  Water: "Water",
  Lightning: "Lightning",
  Psychic: "Psychic",
  Fighting: "Fighting",
  Darkness: "Darkness",
  Metal: "Metal",
  Dragon: "Dragon",
  Colorless: "Colorless",
};

export default function PocketDex({ pool, collectedCards, onSelectCard }: PocketDexProps) {
  const [filterType, setFilterType] = useState<string>("All");
  const [filterObtained, setFilterObtained] = useState<"all" | "collected" | "missing">("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Calculate statistics
  const totalCardsCount = pool.length || 150; // Fallback to 150 if pool empty
  const uniqueCollectedCount = useMemo(() => {
    return pool.filter((card) => (collectedCards[card.id] ?? 0) > 0).length;
  }, [pool, collectedCards]);

  const completionPercentage = Math.round((uniqueCollectedCount / totalCardsCount) * 100);

  // Filtered Cards List
  const filteredCards = useMemo(() => {
    return pool.filter((card) => {
      // Obtained filter
      const count = collectedCards[card.id] ?? 0;
      if (filterObtained === "collected" && count === 0) return false;
      if (filterObtained === "missing" && count > 0) return false;

      // Type filter
      if (filterType !== "All") {
        const type = card.types?.[0] ?? "Colorless";
        if (type !== filterType) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = card.name.toLowerCase().includes(query);
        const matchesNumber = card.number.includes(query);
        const matchesArtist = card.artist?.toLowerCase().includes(query) ?? false;
        if (!matchesName && !matchesNumber && !matchesArtist) return false;
      }

      return true;
    });
  }, [pool, collectedCards, filterType, filterObtained, searchQuery]);

  const [activeCard, setActiveCard] = useState<TcgCard | null>(null);

  return (
    <div className="pocket-dex flex flex-col h-full text-left bg-[#f4f7f9] p-4 relative">
      
      <AnimatePresence>
        {activeCard && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-slate-900/90 backdrop-blur-xl flex flex-col items-center justify-center p-6"
          >
            <button 
              onClick={() => setActiveCard(null)}
              className="absolute top-8 right-8 text-white/50 hover:text-white bg-white/10 p-2 rounded-full backdrop-blur-md z-50 transition-colors"
            >
              <X size={24} />
            </button>
            
            <motion.div 
              layoutId={`card-${activeCard.id}`}
              className="w-full max-w-sm aspect-[2.5/3.5] relative"
            >
              {/* Render the true 3D R3F Card with shaders */}
              <R3FCard card={activeCard} />
            </motion.div>
            
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.3 }}
              className="mt-12 text-center"
            >
              <h2 className="text-2xl font-black text-white tracking-widest uppercase drop-shadow-md">{activeCard.name}</h2>
              <p className="text-sky-300 font-mono mt-2">{activeCard.supertype} - {activeCard.rarity || "Common"}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Header Radial Meter Section */}
      <div className="dex-header bg-white border border-slate-200 rounded-[2rem] p-5 flex items-center gap-5 mb-5 shadow-[0_8px_20px_rgba(0,0,0,0.03)]">
        <div className="relative w-[70px] h-[70px] flex items-center justify-center bg-slate-50 rounded-full border border-slate-100 shadow-inner shrink-0">
          <svg className="absolute w-full h-full -rotate-90">
            <circle 
              cx="35" 
              cy="35" 
              r="30" 
              stroke="#f1f5f9" 
              strokeWidth="5" 
              fill="transparent" 
            />
            <circle 
              cx="35" 
              cy="35" 
              r="30" 
              stroke="#38bdf8" 
              strokeWidth="5" 
              fill="transparent" 
              strokeDasharray={`${2 * Math.PI * 30}`}
              strokeDashoffset={`${2 * Math.PI * 30 * (1 - completionPercentage / 100)}`}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          </svg>
          <span className="text-sm font-black text-slate-700 font-mono leading-none">
            {completionPercentage}%
          </span>
        </div>

        <div className="flex-1">
          <h3 className="text-sm font-black text-slate-800 leading-tight uppercase tracking-wider flex items-center gap-1.5">
            <BookOpen size={16} className="text-rose-500" /> Card Dex
          </h3>
          <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
            Collection Progress: <strong className="text-sky-500 font-mono text-[11px]">{uniqueCollectedCount}</strong> / {totalCardsCount} unique cards collected.
          </p>
        </div>
      </div>

      {/* FILTER CONTROLS */}
      <div className="filter-panel bg-white border border-slate-200/60 p-4 rounded-2xl flex flex-col gap-3 mb-4 shadow-sm">
        
        {/* Search Input */}
        <div className="relative w-full">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search by name, illustrator or number..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-2.5 text-slate-700 text-xs focus:outline-none focus:border-sky-400 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex flex-wrap gap-2 justify-between items-center">
          
          {/* Obtained Quick Badges */}
          <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
            {(["all", "collected", "missing"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilterObtained(mode)}
                className={`text-[10px] font-bold px-3 py-1.5 rounded-md capitalize transition-all cursor-pointer ${
                  filterObtained === mode ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Type Select Dropdown */}
          <div className="relative">
            <Filter size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-600 text-[10px] font-bold rounded-lg pl-7 pr-6 py-1.5 focus:outline-none focus:border-sky-400 appearance-none shadow-sm cursor-pointer"
            >
              <option value="All">All Types</option>
              {Object.keys(ELEMENT_DISPLAY_NAMES).map((type) => (
                <option key={type} value={type}>
                  {ELEMENT_DISPLAY_NAMES[type]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* DEX GRID LIST */}
      <div className="flex-1 overflow-y-auto pr-1 pb-24 overscroll-contain" style={{ WebkitOverflowScrolling: 'touch' }}>
        <motion.div 
          className="tcg-grid pb-6"
          initial="hidden"
          animate="visible"
          variants={{
            visible: { transition: { staggerChildren: 0.02 } },
            hidden: {}
          }}
        >
          <AnimatePresence>
          {filteredCards.map((card, idx) => {
            const count = collectedCards[card.id] ?? 0;
            const isOwned = count > 0;
            const isRare = card.rarity && ["Rare", "Holo Rare", "Ultra Rare", "Secret Rare", "Gold", "Rainbow Rare"].some(r => card.rarity?.includes(r));

            return (
              <motion.button
                layout
                variants={{
                  hidden: { opacity: 0, scale: 0.8 },
                  visible: { opacity: 1, scale: 1 }
                }}
                initial="hidden"
                animate="visible"
                exit={{ opacity: 0, scale: 0.8 }}
                whileTap={isOwned ? { scale: 0.95 } : {}}
                layoutId={`card-${card.id}`}
                key={card.id}
                onClick={() => isOwned && setActiveCard(card)}
                disabled={!isOwned}
                className={`flex flex-col items-center bg-white rounded-2xl p-1.5 border transition-all duration-300 transform select-none relative will-change-transform ${
                  isOwned 
                    ? isRare 
                      ? "border-amber-200 active:scale-95 shadow-[0_4px_12px_rgba(251,191,36,0.15)] cursor-pointer hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(251,191,36,0.25)]"
                      : "border-slate-100 active:scale-95 shadow-[0_2px_8px_rgba(0,0,0,0.02)] cursor-pointer hover:-translate-y-1 hover:shadow-md"
                    : "border-slate-100 opacity-40 grayscale contrast-125 cursor-not-allowed"
                }`}
              >
                {/* Visual Card Image Slot */}
                <div className="tcg-card-aspect w-full rounded-xl overflow-hidden bg-slate-100 relative shadow-sm">
                  {isOwned ? (
                    <>
                      <img src={card.images.small || card.images.large} alt={card.name} className="w-full h-full object-fill" />
                      
                      {/* Floating duplication count badge */}
                      {count > 1 && (
                        <div className="absolute bottom-1 right-1 bg-white/90 text-sky-600 font-black text-[9px] px-1.5 py-0.5 rounded-full leading-none border border-sky-100 shadow-sm font-mono">
                          x{count}
                        </div>
                      )}
                    </>
                  ) : (
                    /* SILHOUETTES VIEW FOR MISSING CARDS */
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 text-slate-300">
                      <BookOpen size={20} className="opacity-30 mb-1" />
                      <span className="text-[8px] font-black text-slate-400 font-mono tracking-widest mt-1">LOCKED</span>
                    </div>
                  )}
                </div>

                {/* Meta details below the card */}
                <span className="text-[9px] font-bold text-slate-700 mt-2 truncate w-full px-1 text-center leading-tight block">
                  {card.name}
                </span>

                {/* ex glowing indicator for rare items */}
                {isOwned && isRare && (
                  <div className="absolute top-0 right-0 bg-amber-400 text-white font-black text-[7px] px-1.5 rounded-bl-lg rounded-tr-xl leading-none py-1 uppercase z-10 shadow-sm border-b border-l border-amber-300">
                    rare
                  </div>
                )}
              </motion.button>
            );
          })}
          </AnimatePresence>
        </motion.div>
          {filteredCards.length === 0 && (
            <div className="col-span-4 py-12 text-center text-slate-400 text-xs font-bold uppercase tracking-wider">
              No matching dex cards found
            </div>
          )}
      </div>

    </div>
  );
}

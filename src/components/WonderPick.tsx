"use client";

import React, { useState, useEffect, useMemo } from "react";
import { TcgCard, CollectionState } from "@/types/tcg";
import { Sparkles, Hourglass, ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";

type WonderPickProps = {
  pool: TcgCard[];
  wonderStaminaInfo: {
    energy: number;
    timeRemainingMs: number;
    hourglassesNeeded: number;
  };
  wonderHourglasses: number;
  activeWonderPicks: CollectionState["activeWonderPicks"];
  onUseWonderHourglasses: (count: number) => void;
  onWonderPickSuccess: (pickId: string, wonCard: TcgCard) => void;
  onShowToast?: (message: string) => void;
};

export default function WonderPick({
  pool,
  wonderStaminaInfo,
  wonderHourglasses,
  activeWonderPicks,
  onUseWonderHourglasses,
  onWonderPickSuccess,
  onShowToast,
}: WonderPickProps) {
  const [selectedPickId, setSelectedPickId] = useState<string | null>(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const [shuffleStep, setShuffleStep] = useState<"preview" | "shuffle" | "pick" | "reveal">("preview");
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [randomizedIndices, setRandomizedIndices] = useState<number[]>([0, 1, 2, 3, 4]);
  const [confirmSpendId, setConfirmSpendId] = useState<string | null>(null);

  // Find the selected pick
  const activePick = useMemo(() => {
    return activeWonderPicks.find((p) => p.id === selectedPickId) || null;
  }, [activeWonderPicks, selectedPickId]);

  // Resolve card objects from pool based on activePick card IDs
  const cardsInPack = useMemo(() => {
    if (!activePick || !pool.length) return [];
    return activePick.cardIds.map((id) => {
      return pool.find((c) => c.id === id) || pool[Math.floor(Math.random() * pool.length)];
    }).filter(Boolean) as TcgCard[];
  }, [activePick, pool]);

  const handleStartPick = () => {
    if (!activePick) return;
    if (activePick.picked) {
      if (onShowToast) onShowToast("You have already performed this Wonder Pick!");
      return;
    }

    if (wonderStaminaInfo.energy < activePick.wonderCost) {
      const needed = activePick.wonderCost - wonderStaminaInfo.energy;
      // Wonder hourglasses: 1 hourglass speeds up by 1 hour (0.5 energy).
      // So to gain 1 energy, we need 2 hourglasses!
      const hourglassesNeeded = needed * 2;
      
      if (wonderHourglasses < hourglassesNeeded) {
        if (onShowToast) onShowToast(`Need ${activePick.wonderCost} Wonder Energy. (You have ${wonderStaminaInfo.energy})`);
        return;
      }
      
      if (confirmSpendId !== activePick.id) {
        setConfirmSpendId(activePick.id);
        if (onShowToast) onShowToast(`Tap again to spend ${hourglassesNeeded} Hourglasses to play.`);
        setTimeout(() => setConfirmSpendId(null), 4000);
        return;
      }
      
      onUseWonderHourglasses(hourglassesNeeded);
      setConfirmSpendId(null);
    }

    setShuffleStep("shuffle");
    setIsShuffling(true);
    setPickedIndex(null);

    // Dynamic orbital shuffling
    setTimeout(() => {
      setIsShuffling(false);
      // Randomize card slots index map
      const shuffled = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
      setRandomizedIndices(shuffled);
      setShuffleStep("pick");
    }, 2800);
  };

  const handleSelectCard = (uiIndex: number) => {
    if (shuffleStep !== "pick" || pickedIndex !== null || !activePick) return;

    // Resolve the original card index that this UI slot points to
    const originalIndex = randomizedIndices[uiIndex];
    const wonCard = cardsInPack[originalIndex];
    if (!wonCard) return;

    setPickedIndex(uiIndex);
    setShuffleStep("reveal");

    // Play reveal sound
    if (typeof window !== "undefined" && window.AudioContext) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(440, ctx.currentTime); // A4
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.2); // A5
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } catch (e) {}
    }

    // Delay calling complete callback to allow reveal animation
    setTimeout(() => {
      onWonderPickSuccess(activePick.id, wonCard);
    }, 1800);
  };

  return (
    <div className="wonderpick-container flex flex-col h-full bg-[#f4f7f9]">
      {/* SELECTION OVERVIEW SCREEN */}
      {!selectedPickId ? (
        <div className="flex flex-col flex-1 py-6 px-4 text-center">
          <div className="mb-4">
            <h2 className="text-xl font-black text-rose-500 tracking-wider uppercase drop-shadow-sm">Wonder Pick Board</h2>
            <p className="text-xs text-slate-500 mt-1 font-medium">Claim a random card pulled by other trainers worldwide!</p>
          </div>

          {/* Stamina Meter */}
          <div className="bg-white border border-slate-200 rounded-full h-[48px] px-5 max-w-[340px] mx-auto w-full flex items-center justify-between text-xs text-slate-600 my-2 shadow-[0_8px_15px_rgba(0,0,0,0.02)]">
            <div className="flex flex-col text-left">
              <span className="text-slate-500 font-bold flex items-center gap-1.5 uppercase tracking-wider text-[10px]"><Sparkles size={14} className="text-rose-500" /> Energy</span>
              {wonderStaminaInfo.energy < 5 && (
                <span className="text-slate-400 font-mono text-[9px]">
                  Next: {Math.floor(wonderStaminaInfo.timeRemainingMs / 60000)}m
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-1.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <span 
                  key={i} 
                  className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-[10px] border shadow-sm transition-colors ${
                    i < wonderStaminaInfo.energy
                      ? "bg-rose-500 border-rose-400 text-white"
                      : "bg-slate-100 border-slate-200 text-slate-300"
                  }`}
                >
                  {i < wonderStaminaInfo.energy ? <Sparkles size={10} /> : "•"}
                </span>
              ))}
            </div>
            
            <div className="flex flex-col text-right pl-3 border-l border-slate-100">
              <span className="text-slate-400 text-[9px] font-bold uppercase">Hourglasses</span>
              <span className="font-bold text-slate-700 text-[11px] flex items-center gap-1 justify-end mt-0.5"><Hourglass size={10} className="text-amber-500" /> {wonderHourglasses}</span>
            </div>
          </div>

          {/* Active Wonder Picks feed */}
          <div className="picks-feed flex-1 overflow-y-auto my-4 space-y-3 pr-1 custom-scrollbar">
            {activeWonderPicks.map((pick) => {
              // Get standard name representing the highest rarity card in the pack
              const cardPreviews = pick.cardIds.map(id => pool.find(c => c.id === id)).filter(Boolean);
              const hasRare = cardPreviews.some(c => c?.rarity && ["Rare", "Holo", "Secret", "Gold", "ex", "EX"].some(k => c?.rarity?.includes(k)));

              return (
                <button
                  key={pick.id}
                  onClick={() => setSelectedPickId(pick.id)}
                  disabled={pick.picked}
                  className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left bg-white ${
                    pick.picked
                      ? "border-slate-100 opacity-60 grayscale"
                      : hasRare
                      ? "border-rose-200 hover:border-rose-400 shadow-[0_4px_12px_rgba(244,63,94,0.1)] ring-1 ring-rose-100"
                      : "border-slate-200 hover:border-slate-300 shadow-[0_2px_8px_rgba(0,0,0,0.02)]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center text-lg shadow-sm text-slate-400 font-bold">
                      {pick.playerName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-700 leading-none">{pick.playerName}</span>
                        <span className="text-[8px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-bold uppercase">Booster Pull</span>
                      </div>
                      <p className="text-[9px] text-slate-500 mt-1 font-medium">
                        Includes {cardPreviews[0]?.name || "Aethermon Card"} & {cardPreviews.length - 1} others
                      </p>
                    </div>
                  </div>

                  <div className="text-right flex flex-col items-end">
                    <span className="text-[9px] font-black text-rose-500 flex items-center gap-1 bg-rose-50 px-2 py-1 rounded-full border border-rose-100">
                      <Sparkles size={10} /> {pick.wonderCost}
                    </span>
                    <span className="text-[8px] text-slate-400 mt-2 font-bold uppercase tracking-wider">
                      {pick.picked ? <span className="flex items-center gap-0.5 text-emerald-500"><CheckCircle2 size={10} /> CLAIMED</span> : "AVAILABLE"}
                    </span>
                  </div>
                </button>
              );
            })}

            {activeWonderPicks.length === 0 && (
              <div className="py-8 text-slate-400 text-xs font-bold uppercase tracking-wider">
                No active wonder picks. Open a booster pack to refresh!
              </div>
            )}
          </div>
        </div>
      ) : (
        /* WONDER PICK ACTIVE BOARD OVERLAY */
        <div className="active-pick-overlay fixed inset-0 flex flex-col items-center justify-between bg-slate-100 z-40 p-4 text-center select-none overflow-hidden">
          <div className="header flex justify-between items-center w-full max-w-[340px] pt-4">
            <div className="text-left bg-white px-4 py-2 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-sm font-black text-slate-800">{activePick?.playerName}'s Pull</h3>
              <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold flex items-center gap-1 mt-0.5"><Sparkles size={10} className="text-rose-500" /> COST: {activePick?.wonderCost}</p>
            </div>
            
            {shuffleStep === "preview" && (
              <motion.button 
                whileTap={{ scale: 0.9 }}
                onClick={() => setSelectedPickId(null)}
                className="bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 p-2.5 rounded-xl border border-slate-200 shadow-sm cursor-pointer flex items-center gap-1"
              >
                <ArrowLeft size={16} />
              </motion.button>
            )}
          </div>

          {/* PREVIEW STEP: Cards are shown face up */}
          {shuffleStep === "preview" && (
            <div className="flex flex-col items-center justify-center flex-1 w-full max-w-[340px] my-auto">
              <p className="text-[10px] text-rose-500 font-bold mb-6 bg-rose-50 px-3 py-1.5 rounded-full border border-rose-100 uppercase tracking-wider shadow-sm">
                Preview pack contents. You will receive ONE random card!
              </p>
              
              <div className="grid grid-cols-5 gap-2 w-full">
                {cardsInPack.map((card, idx) => (
                  <div key={idx} className="flex flex-col items-center bg-white border border-slate-200 shadow-sm rounded-xl p-1 relative overflow-hidden">
                    <img 
                      src={card.images.small || card.images.large} 
                      alt={card.name} 
                      className="aspect-[3/4] w-full rounded-lg object-cover" 
                    />
                    <span className="text-[7px] font-bold text-slate-700 mt-1.5 truncate max-w-full leading-tight block text-center px-0.5">{card.name}</span>
                    <span className="text-[6px] text-slate-400 mt-0.5 truncate max-w-full leading-none block uppercase font-bold">{card.rarity?.replace(" Rare", "") || "Common"}</span>
                  </div>
                ))}
              </div>

              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleStartPick}
                className="w-full bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-black text-sm uppercase py-4 px-6 rounded-3xl shadow-[0_8px_20px_rgba(244,63,94,0.3)] mt-10 cursor-pointer border border-rose-400 flex items-center justify-center gap-2"
              >
                {confirmSpendId === activePick?.id ? "CONFIRM SPEND HOURGLASSES?" : <>Start Wonder Pick <Sparkles size={16} /></>}
              </motion.button>
            </div>
          )}

          {/* SHUFFLING STEP & DECISION STEP: Orbiting face down cards */}
          {(shuffleStep === "shuffle" || shuffleStep === "pick") && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-[340px] my-auto perspective-1000 relative">
              <p className="text-[11px] text-slate-600 bg-white/80 backdrop-blur-md px-4 py-2 rounded-full shadow-sm font-bold uppercase mb-8 z-10 border border-slate-200 flex items-center gap-2">
                {shuffleStep === "shuffle" ? <><Loader2 size={12} className="animate-spin text-rose-500" /> SHUFFLING CARDS...</> : <><Sparkles size={12} className="text-rose-500 animate-pulse" /> PICK ONE CARD TO REVEAL!</>}
              </p>

              {/* Orbital circular cards placement */}
              <div className="relative w-72 h-72 flex items-center justify-center z-10">
                {Array.from({ length: 5 }).map((_, uiIndex) => {
                  const angle = (uiIndex * 2 * Math.PI) / 5;
                  const radius = 135; // increased radius for larger screen coverage
                  const tx = Math.sin(angle) * radius;
                  const ty = Math.cos(angle) * radius * 0.45; // slightly squished ellipse for a 3D feel!

                  return (
                    <motion.div
                      key={uiIndex}
                      whileHover={shuffleStep === "pick" ? { scale: 1.1 } : {}}
                      whileTap={shuffleStep === "pick" ? { scale: 0.95 } : {}}
                      onClick={() => shuffleStep === "pick" && handleSelectCard(uiIndex)}
                      className={`absolute w-28 h-40 rounded-xl border-2 border-white bg-slate-800 p-2 flex flex-col items-center justify-between shadow-xl transition-all duration-300 ${
                        shuffleStep === "pick" 
                          ? "cursor-pointer hover:border-rose-400 hover:shadow-rose-500/20" 
                          : "pointer-events-none"
                      } ${isShuffling ? "animate-orbital-shuffle" : ""}`}
                      style={{
                        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${1 + ty/600})`,
                        animationDelay: `${uiIndex * 150}ms`,
                        animationDuration: "1.2s",
                        zIndex: Math.round(ty + 200),
                      }}
                    >
                      <div className="w-full flex justify-between items-center text-[7px] font-black text-slate-400 tracking-widest uppercase">
                        <span>WONDER</span>
                        <span>PICK</span>
                      </div>
                      
                      {/* Elegant Aether Sphere symbol */}
                      <div className="w-12 h-12 rounded-full border border-slate-600 flex items-center justify-center relative bg-gradient-to-br from-slate-700 to-slate-900 shadow-inner overflow-hidden">
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.1)_0%,transparent_70%)]" />
                        <div className="w-5 h-5 rounded-full border-2 border-white/50 flex items-center justify-center bg-slate-800 shadow-[0_0_8px_rgba(255,255,255,0.2)]">
                          <div className="w-1.5 h-1.5 bg-white/80 rotate-45 rounded-sm" />
                        </div>
                      </div>

                      <div className="text-[8px] font-bold text-slate-400 tracking-wider uppercase leading-none bg-slate-900/50 px-2 py-1 rounded-full">
                        SELECT
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          )}

          {/* REVEAL STEP: Flips selected card and displays what was won */}
          {shuffleStep === "reveal" && pickedIndex !== null && (
            <div className="flex-1 flex flex-col items-center justify-center w-full max-w-[340px] my-auto relative">
              <div className="animate-reveal-glow absolute w-56 h-56 rounded-full bg-rose-400/20 filter blur-3xl z-0 pointer-events-none" />
              
              <p className="text-[12px] text-rose-500 font-black uppercase tracking-widest mb-6 animate-pulse z-10 drop-shadow-sm bg-white/80 px-4 py-1.5 rounded-full shadow-sm border border-rose-100">
                PULL REVEALED!
              </p>

              {/* 3D Flips the specific won card */}
              <div className="w-56 h-80 rounded-2xl overflow-hidden relative shadow-[0_20px_50px_rgba(0,0,0,0.15)] z-10 border border-slate-200 animate-reveal-card bg-white">
                <img 
                  src={cardsInPack[randomizedIndices[pickedIndex]]?.images.large || cardsInPack[randomizedIndices[pickedIndex]]?.images.small} 
                  alt="Won Card" 
                  className="w-full h-full object-fill" 
                />
                
                {/* Shiny holographic overlays for nice pulls */}
                <div className="absolute inset-0 pointer-events-none mix-blend-color-dodge bg-gradient-to-tr from-transparent via-white/40 to-transparent rotate-45 translate-y-[-100%] animate-holo-shimmer" />
              </div>

              <div className="bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-200 mt-6 z-10 flex flex-col items-center min-w-[200px]">
                <h4 className="text-sm font-black text-slate-800 leading-none">
                  {cardsInPack[randomizedIndices[pickedIndex]]?.name}
                </h4>
                <p className="text-[10px] text-slate-500 mt-2 font-bold uppercase tracking-wider">
                  {cardsInPack[randomizedIndices[pickedIndex]]?.rarity ?? "Common"} • Added to Binder
                </p>
              </div>
            </div>
          )}

          <div className="h-4" />
        </div>
      )}

      {/* Styled JSX for the elliptical orbital shuffling and entry animations */}
      <style jsx global>{`
        @keyframes orbital-shuffle {
          0% {
            transform: rotate(0deg) translate3d(0, 0, 0);
          }
          100% {
            transform: rotate(360deg) translate3d(0, 0, 0);
          }
        }
        
        .animate-orbital-shuffle {
          animation: orbital-shuffle 1.4s cubic-bezier(0.445, 0.05, 0.55, 0.95) infinite;
        }

        @keyframes reveal-card {
          0% {
            transform: scale(0.6) rotateY(0deg) rotateX(15deg);
            opacity: 0;
          }
          50% {
            transform: scale(1.08) rotateY(90deg);
          }
          100% {
            transform: scale(1) rotateY(180deg);
            opacity: 1;
          }
        }

        .animate-reveal-card {
          animation: reveal-card 1.2s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          transform-style: preserve-3d;
        }

        @keyframes reveal-glow {
          0% {
            transform: scale(0.6);
            opacity: 0;
          }
          100% {
            transform: scale(1.2);
            opacity: 1;
          }
        }

        .animate-reveal-glow {
          animation: reveal-glow 1.5s ease-out infinite alternate;
        }
      `}</style>
    </div>
  );
}

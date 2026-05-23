"use client";

import React, { useState, useEffect } from "react";
import { TcgCard } from "@/types/tcg";
import { 
  createBattleState, 
  startTurn, 
  attachEnergyToCard, 
  executeAttack, 
  playBasicPokemon,
  evolvePokemon,
  retreatPokemon,
  passTurn,
  getCardKey, 
  toHp, 
  isBasic,
  topAttack,
  type BattleState 
} from "@/lib/battle";
import TcgCard3D from "./TcgCard3D";
import { Shield, Cpu, Sparkles, Heart, Zap, Swords, Trophy, Skull, Loader2, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type PocketBattleProps = {
  playerDeck: TcgCard[];
  playerEnergyTypes: string[];
  aiDeck: TcgCard[];
  aiEnergyTypes: string[];
  onBattleEnd: (result: "win" | "loss") => void;
};

export default function PocketBattle({ playerDeck, playerEnergyTypes, aiDeck, aiEnergyTypes, onBattleEnd }: PocketBattleProps) {
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [damageNumber, setDamageNumber] = useState<{ amount: number; side: "player" | "ai" } | null>(null);
  const [activeTab, setActiveTab] = useState<"board" | "log">("board");
  const [aiIsThinking, setAiIsThinking] = useState(false);
  const [selectedHandCard, setSelectedHandCard] = useState<number | null>(null);
  const [selectedEnergy, setSelectedEnergy] = useState<number | null>(null);
  const [isRetreating, setIsRetreating] = useState(false);

  // Initialize Match
  useEffect(() => {
    if (playerDeck.length > 0 && aiDeck.length > 0) {
      setBattle(createBattleState(playerDeck, aiDeck, playerEnergyTypes, aiEnergyTypes));
    }
  }, [playerDeck, aiDeck, playerEnergyTypes, aiEnergyTypes]);

  // AI Turn Automator
  useEffect(() => {
    if (!battle || battle.winner || battle.turn !== "ai" || aiIsThinking) return;

    setAiIsThinking(true);
    
    // Simulate AI thinking and executing actions step-by-step
    setTimeout(() => {
      setBattle((curr) => {
        if (!curr) return null;

        // If setup phase, AI plays a basic
        if (curr.phase === "setup") {
          const basicIndex = curr.ai.hand.findIndex(isBasic);
          if (basicIndex >= 0) {
            return playBasicPokemon(curr, "ai", basicIndex, "active");
          }
          return curr; // Should have mulliganed properly
        }

        // Main Phase AI Logic
        let nextState = curr;
        
        // Try playing basics to bench
        for (let i = nextState.ai.hand.length - 1; i >= 0; i--) {
          if (isBasic(nextState.ai.hand[i]) && nextState.ai.bench.length < 3) {
            nextState = playBasicPokemon(nextState, "ai", i, "bench");
          }
        }

        // Attach energy to active if possible
        if (nextState.ai.energyPool.length > 0 && nextState.ai.active && !nextState.ai.hasAttachedEnergyThisTurn) {
          const key = getCardKey(nextState.ai.active, 0);
          nextState = attachEnergyToCard(nextState, "ai", key, 0);
        }

        // Try Attack
        setTimeout(() => {
          setBattle((s) => {
            if (!s) return null;
            if (s.phase !== "main") return s;

            // Trigger attack damage numbers if possible
            if (s.ai.active) {
              const attack = topAttack(s.ai.active);
              const activeKey = getCardKey(s.ai.active, 0);
              const attached = s.ai.attachedEnergy[activeKey]?.length ?? 0;
              
              if (attached >= attack.cost && s.turnNumber > 1) {
                setDamageNumber({ amount: attack.damage, side: "player" });
                setTimeout(() => setDamageNumber(null), 1000);
                const afterAttack = executeAttack(s);
                setAiIsThinking(false);
                return afterAttack;
              }
            }
            
            // If can't attack, pass
            setAiIsThinking(false);
            return passTurn(s);
          });
        }, 1200);

        return nextState;
      });
    }, 1000);

  }, [battle?.turn, battle?.phase, aiIsThinking]);

  // Trigger win callback when a winner is decided
  useEffect(() => {
    if (battle?.winner) {
      setTimeout(() => {
        onBattleEnd(battle.winner === "player" ? "win" : "loss");
      }, 3500);
    }
  }, [battle?.winner, onBattleEnd]);

  if (!battle) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-500 font-bold uppercase tracking-wider text-xs gap-2">
        <Loader2 className="animate-spin text-violet-500" />
        Loading Playmat Arena...
      </div>
    );
  }

  const handleSpotClick = (target: "active" | "bench", cardKey?: string, benchIdx?: number) => {
    if (battle.turn !== "player" || battle.winner) return;

    // Handle playing a Pokemon from hand
    if (selectedHandCard !== null) {
      const card = battle.player.hand[selectedHandCard];
      
      setBattle((curr) => {
        if (!curr) return null;
        
        // If it's an evolution card and we clicked a spot with a Pokemon
        if (card.evolvesFrom) {
           return evolvePokemon(curr, "player", selectedHandCard, target, benchIdx);
        }
        
        // Otherwise try playing as Basic
        return playBasicPokemon(curr, "player", selectedHandCard, target);
      });
      setSelectedHandCard(null);
      return;
    }

    // Handle Retreating
    if (isRetreating && target === "bench" && benchIdx !== undefined) {
      setBattle((curr) => {
        if (!curr) return null;
        return retreatPokemon(curr, "player", benchIdx);
      });
      setIsRetreating(false);
      return;
    }

    // Handle attaching Energy
    if (selectedEnergy !== null && cardKey && battle.phase === "main") {
      setBattle((curr) => {
        if (!curr) return null;
        return attachEnergyToCard(curr, "player", cardKey, selectedEnergy);
      });
      setSelectedEnergy(null);
      return;
    }
  };

  const handlePlayerAttack = () => {
    if (battle.turn !== "player" || battle.phase !== "main" || !battle.player.active) return;
    
    const attack = topAttack(battle.player.active);
    const activeKey = getCardKey(battle.player.active, 0);
    const attached = battle.player.attachedEnergy[activeKey]?.length ?? 0;

    if (battle.turnNumber === 1) {
       alert("You cannot attack on the first turn!");
       return;
    }

    if (attached < attack.cost) {
      alert(`Not enough Energy! Needs ${attack.cost} (Attached: ${attached}). Click an Energy from your pool, then click your Pokémon to attach!`);
      return;
    }

    // Trigger damage popup on AI
    setDamageNumber({ amount: attack.damage, side: "ai" });
    setTimeout(() => setDamageNumber(null), 1000);

    setBattle((curr) => {
      if (!curr) return null;
      return executeAttack(curr);
    });
  };

  const handlePassTurn = () => {
    if (battle.turn !== "player" || battle.phase !== "main") return;
    setBattle((curr) => curr ? passTurn(curr) : null);
    setSelectedHandCard(null);
    setSelectedEnergy(null);
    setIsRetreating(false);
  };

  const handleReset = () => {
    setBattle(createBattleState(playerDeck, aiDeck, playerEnergyTypes, aiEnergyTypes));
    setDamageNumber(null);
    setAiIsThinking(false);
    setSelectedHandCard(null);
    setSelectedEnergy(null);
    setIsRetreating(false);
  };

  return (
    <div className="pocket-playmat flex flex-col h-full relative select-none bg-[#f4f7f9] p-2">
      
      {/* Top Section: Navigation tabs */}
      <div className="flex justify-between items-center bg-white px-3 py-2 rounded-2xl shadow-sm border border-slate-200 mb-2">
        <span className="text-[10px] font-black text-slate-600 uppercase tracking-widest flex items-center gap-1.5">
          <Shield size={12} className="text-violet-500" /> TCG Pocket Arena
        </span>
        <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
          <button 
            onClick={() => setActiveTab("board")}
            className={`text-[9px] font-bold px-3 py-1 rounded transition-colors ${activeTab === "board" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            Playmat
          </button>
          <button 
            onClick={() => setActiveTab("log")}
            className={`text-[9px] font-bold px-3 py-1 rounded transition-colors ${activeTab === "log" ? "bg-white text-slate-800 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
          >
            Logs ({battle.log.length})
          </button>
        </div>
      </div>

      {activeTab === "log" ? (
        <div className="flex-1 bg-white border border-slate-200 rounded-2xl p-4 overflow-y-auto text-left space-y-2 font-mono text-[9px] text-slate-600 shadow-sm custom-scrollbar">
          {battle.log.map((line, idx) => (
            <p key={idx} className={`leading-relaxed border-b border-slate-50 pb-1 last:border-0 ${line.includes("KO!") ? "text-amber-500 font-bold" : line.includes("Rival AI") ? "text-slate-500" : "text-sky-600"}`}>
              • {line}
            </p>
          ))}
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between relative bg-white border border-slate-200 rounded-2xl p-3 overflow-hidden shadow-sm">
          
          {/* DAMAGE OVERLAY POPUP */}
          {damageNumber && (
            <div 
              className={`absolute left-1/2 -translate-x-1/2 z-40 font-black text-4xl text-rose-500 filter drop-shadow-[0_2px_10px_rgba(244,63,94,0.3)] animate-bounce leading-none ${
                damageNumber.side === "player" ? "bottom-24" : "top-24"
              }`}
            >
              -{damageNumber.amount}
            </div>
          )}

          {/* RIVAL AI ZONE (TOP SIDE) */}
          <div className="ai-side flex flex-col gap-2 relative bg-rose-50/50 border border-rose-100 p-2.5 rounded-xl shadow-inner">
            <div className="flex justify-between items-center text-[10px] text-slate-500 px-1 font-bold leading-none">
              <span className="flex items-center gap-1"><Cpu size={12} className="text-rose-400" /> Rival AI <small className="text-slate-400 font-normal ml-0.5">Hand: {battle.ai.hand.length}</small></span>
              <span className="font-mono text-[9px] bg-white px-2 py-0.5 rounded shadow-sm border border-slate-100 flex items-center gap-1 text-slate-600">Spheres: {battle.ai.points}/3</span>
            </div>

            <div className="flex gap-1.5 mt-0.5 justify-end">
              {Array.from({ length: 3 }).map((_, i) => (
                <span key={i} className={`w-4 h-4 rounded-full border shadow-sm flex items-center justify-center text-[8px] leading-none transition-colors ${i < battle.ai.points ? "bg-violet-500 border-violet-400" : "bg-slate-100 border-slate-200"}`}>
                  <Sparkles size={8} className={i < battle.ai.points ? "text-white" : "text-transparent"} />
                </span>
              ))}
            </div>

            <div className="flex gap-3 items-center justify-between mt-1">
              {/* AI Bench slots */}
              <div className="flex gap-1.5">
                {battle.ai.bench.map((card, idx) => (
                  <div key={idx} className="tcg-card-aspect w-[46px] bg-white border border-slate-200 rounded-lg overflow-hidden relative shadow-sm pointer-events-none">
                    <div className="absolute inset-0 scale-[0.18] origin-top-left" style={{ width: '550%', height: '550%' }}>
                      <TcgCard3D card={card} enableTilt={false} className="w-full h-full border-0" />
                    </div>
                  </div>
                ))}
                {Array.from({ length: 3 - battle.ai.bench.length }).map((_, idx) => (
                  <div key={`ai-empty-${idx}`} className="tcg-card-aspect w-[46px] border border-dashed border-slate-200 rounded-lg flex items-center justify-center bg-slate-50">
                    <span className="text-[7px] text-slate-400 font-bold uppercase tracking-wider -rotate-90 block">Empty</span>
                  </div>
                ))}
              </div>

              {/* AI Active Spot */}
              {battle.ai.active ? (
                <div className="flex gap-2 items-center bg-white border border-slate-200 p-2 rounded-xl shadow-md min-w-[170px]">
                  <div className="tcg-card-aspect w-[64px] bg-slate-50 border border-slate-200 rounded-lg overflow-hidden shadow-sm relative pointer-events-none shrink-0">
                    <div className="absolute inset-0 scale-[0.25] origin-top-left" style={{ width: '400%', height: '400%' }}>
                      <TcgCard3D card={battle.ai.active} enableTilt={false} className="w-full h-full border-0" />
                    </div>
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <h5 className="text-[11px] font-black text-slate-800 leading-tight truncate">{battle.ai.active.name}</h5>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-2 border border-slate-200">
                      <div className="bg-rose-500 h-full rounded-full transition-all duration-300" style={{ width: `${(battle.ai.activeHp / toHp(battle.ai.active.hp)) * 100}%` }} />
                    </div>
                    <span className="text-[9px] text-slate-600 font-mono mt-1.5 flex items-center gap-1 font-bold">
                      <Heart size={8} className="text-rose-500" fill="currentColor" /> {battle.ai.activeHp} / {toHp(battle.ai.active.hp)}
                    </span>
                    <span className="text-[9px] text-amber-500 flex items-center gap-1 font-mono mt-0.5 font-bold">
                      <Zap size={8} className="text-amber-500" fill="currentColor" /> Atch: {battle.ai.attachedEnergy[getCardKey(battle.ai.active, 0)]?.length ?? 0}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="w-[170px] h-20 border border-dashed border-rose-200 bg-rose-50 rounded-xl flex items-center justify-center text-[10px] text-rose-400 font-bold uppercase tracking-wider">
                  {battle.phase === "setup" ? "Waiting for Active" : "Defeated"}
                </div>
              )}
            </div>
          </div>

          {/* PLAYMAT CONTROLS / TURN INDICATOR */}
          <div className="playmat-divider flex items-center justify-between px-3 py-2 bg-slate-50 rounded-xl border border-slate-100 my-2 z-10 text-xs shadow-inner">
            <div className="text-left">
              <span className="text-[9px] text-slate-500 leading-none font-bold uppercase tracking-wider bg-white px-2 py-0.5 rounded shadow-sm border border-slate-100">
                {battle.phase === "setup" ? "SETUP PHASE" : `TURN ${battle.turnNumber}`}
              </span>
              <h4 className={`text-[10px] font-black tracking-wider uppercase mt-1.5 flex items-center gap-1.5 ${battle.turn === "player" ? "text-sky-500 animate-pulse" : "text-rose-400"}`}>
                {battle.turn === "player" ? <><div className="w-2 h-2 rounded-full bg-sky-500" /> YOUR TURN</> : <><div className="w-2 h-2 rounded-full bg-rose-400" /> AI IS PLAYING...</>}
              </h4>
            </div>
            
            <div className="flex gap-2">
              {battle.turn === "player" && battle.phase === "main" && (
                <>
                  <button onClick={handlePassTurn} className="bg-slate-200 hover:bg-slate-300 text-slate-600 font-black text-[10px] uppercase px-4 py-2 rounded-xl transition-all cursor-pointer">
                    Pass
                  </button>
                  {battle.player.active && (
                    <button onClick={handlePlayerAttack} className="bg-sky-500 hover:bg-sky-600 text-white font-black text-[11px] uppercase px-5 py-2.5 rounded-xl shadow-[0_4px_12px_rgba(14,165,233,0.3)] hover:-translate-y-0.5 transition-all cursor-pointer flex items-center gap-1.5">
                      Attack <Swords size={12} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* PLAYER ZONE (BOTTOM SIDE) */}
          <div className="player-side flex flex-col gap-2 relative bg-sky-50/50 border border-sky-100 p-2.5 rounded-xl shadow-inner mb-[100px]">
            {/* Player Board Placements */}
            <div className="flex gap-3 items-center justify-between">
              
              {/* Player Active Spot */}
              {battle.player.active ? (
                <div className="flex gap-2 items-center bg-white border border-slate-200 p-2 rounded-xl shadow-md min-w-[170px]">
                  <div 
                    onClick={() => handleSpotClick("active", getCardKey(battle.player.active!, 0))}
                    className={`tcg-card-aspect w-[64px] bg-slate-50 border rounded-lg overflow-hidden shadow-sm relative cursor-pointer group shrink-0 transition-colors ${
                      selectedEnergy !== null ? "border-amber-400 ring-2 ring-amber-400/30 animate-pulse shadow-[0_0_15px_rgba(251,191,36,0.2)]" : "border-slate-200"
                    }`}
                  >
                    <div className="absolute inset-0 scale-[0.25] origin-top-left pointer-events-none" style={{ width: '400%', height: '400%' }}>
                      <TcgCard3D card={battle.player.active} enableTilt={false} className="w-full h-full border-0" />
                    </div>
                    {selectedEnergy !== null && (
                      <div className="absolute inset-0 bg-amber-400/20 backdrop-blur-[1px] flex items-center justify-center text-[10px] text-white font-black opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wider text-shadow-sm">ATTACH</div>
                    )}
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <h5 className="text-[11px] font-black text-slate-800 leading-tight truncate">{battle.player.active.name}</h5>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mt-1.5 border border-slate-200">
                      <div className="bg-emerald-500 h-full rounded-full transition-all duration-300" style={{ width: `${(battle.player.activeHp / toHp(battle.player.active.hp)) * 100}%` }} />
                    </div>
                    <span className="text-[9px] text-slate-600 font-mono mt-1 flex items-center gap-1 font-bold">
                      <Heart size={8} className="text-rose-500" fill="currentColor" /> {battle.player.activeHp} / {toHp(battle.player.active.hp)}
                    </span>
                    <div className="flex justify-between items-center mt-1">
                      <span className="text-[9px] text-amber-500 flex items-center gap-1 font-mono font-bold">
                        <Zap size={8} className="text-amber-500" fill="currentColor" /> Atch: {battle.player.attachedEnergy[getCardKey(battle.player.active, 0)]?.length ?? 0}
                      </span>
                      {battle.turn === "player" && battle.phase === "main" && !battle.player.hasRetreatedThisTurn && battle.player.bench.length > 0 && (
                        <button 
                          onClick={() => setIsRetreating(!isRetreating)}
                          className={`text-[8px] font-bold uppercase px-1.5 py-0.5 rounded border transition-colors ${
                            isRetreating ? "bg-amber-100 text-amber-600 border-amber-300 animate-pulse" : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          {isRetreating ? "Cancel Retreat" : "Retreat"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div 
                  onClick={() => handleSpotClick("active")}
                  className={`w-[170px] h-20 border-2 border-dashed rounded-xl flex items-center justify-center text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                    selectedHandCard !== null ? "border-sky-400 bg-sky-100 text-sky-500 animate-pulse" : "border-slate-300 bg-slate-50 text-slate-400"
                  }`}
                >
                  {selectedHandCard !== null ? "Place Active Here" : "Need Active Pokémon"}
                </div>
              )}

              {/* Player Bench slots */}
              <div className="flex gap-1.5">
                {battle.player.bench.map((card, idx) => {
                  const key = getCardKey(card, idx + 6);
                  return (
                    <div 
                      key={idx} 
                      onClick={() => handleSpotClick("bench", key, idx)}
                      className={`tcg-card-aspect w-[46px] bg-white border rounded-lg overflow-hidden relative shadow-sm cursor-pointer group transition-all ${
                        selectedEnergy !== null ? "border-amber-300 hover:border-amber-400 hover:ring-2 hover:ring-amber-400/20 hover:scale-105 animate-pulse" : 
                        isRetreating ? "border-sky-400 hover:border-sky-500 ring-2 ring-sky-400/30 animate-pulse shadow-[0_0_15px_rgba(56,189,248,0.3)]" :
                        "border-slate-200 hover:-translate-y-0.5"
                      }`}
                    >
                      <div className="absolute inset-0 scale-[0.18] origin-top-left pointer-events-none" style={{ width: '550%', height: '550%' }}>
                        <TcgCard3D card={card} enableTilt={false} className="w-full h-full border-0" />
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 bg-white/90 backdrop-blur-sm text-amber-500 text-[8px] px-1 py-0.5 font-mono font-bold flex justify-center items-center border-t border-slate-100">
                        {battle.player.attachedEnergy[key]?.length ?? 0} <Zap size={6} className="ml-0.5" fill="currentColor" />
                      </div>
                      {isRetreating && (
                         <div className="absolute inset-0 bg-sky-500/20 backdrop-blur-[1px] flex items-center justify-center text-[8px] text-white font-black opacity-0 group-hover:opacity-100 transition-opacity uppercase tracking-wider text-shadow-sm text-center">Swap Here</div>
                      )}
                    </div>
                  );
                })}
                {Array.from({ length: 3 - battle.player.bench.length }).map((_, idx) => (
                  <div 
                    key={`empty-bench-${idx}`}
                    onClick={() => handleSpotClick("bench")}
                    className={`tcg-card-aspect w-[46px] border border-dashed rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                      selectedHandCard !== null ? "border-sky-400 bg-sky-100 text-sky-500" : "border-slate-200 bg-slate-50 text-slate-400"
                    }`}
                  >
                    <span className="text-[7px] font-bold uppercase tracking-wider -rotate-90 block">Bench</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Dashboard: Energy Pool & Prizes */}
            <div className="flex justify-between items-center mt-2 border-t border-slate-200/60 pt-3 px-1">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest bg-slate-100 px-2 py-1 rounded">Energy Zone</span>
                <div className="flex gap-1">
                  {battle.player.energyPool.map((energy, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        if (battle.turn !== "player" || battle.player.hasAttachedEnergyThisTurn) return;
                        setSelectedEnergy(selectedEnergy === idx ? null : idx);
                        setSelectedHandCard(null); // Deselect hand
                        setIsRetreating(false); // Deselect retreat
                      }}
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-[10px] border transition-all ${
                        selectedEnergy === idx ? "bg-amber-400 border-amber-500 text-white shadow-lg scale-110 -translate-y-1" : 
                        battle.player.hasAttachedEnergyThisTurn ? "bg-slate-100 border-slate-200 text-slate-300 cursor-not-allowed" : 
                        "bg-white border-amber-200 text-amber-500 hover:bg-amber-50 hover:scale-105 shadow-sm"
                      }`}
                    >
                      {energy[0]}
                    </button>
                  ))}
                  {battle.player.energyPool.length === 0 && (
                    <span className="text-[10px] font-mono text-slate-400 italic">Empty</span>
                  )}
                </div>
              </div>

              <div className="flex gap-1.5 bg-white p-1.5 rounded-lg border border-slate-200 shadow-sm">
                {Array.from({ length: 3 }).map((_, i) => (
                  <span key={i} className={`w-4 h-4 rounded-full border shadow-inner flex items-center justify-center text-[8px] transition-colors ${i < battle.player.points ? "bg-violet-500 border-violet-400" : "bg-slate-100 border-slate-200"}`}>
                    <Sparkles size={8} className={i < battle.player.points ? "text-white" : "text-transparent"} />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FIXED PLAYER HAND OVERLAY */}
      {activeTab === "board" && (
        <div className="absolute bottom-0 left-0 right-0 h-[110px] bg-gradient-to-t from-slate-900 via-slate-800 to-transparent pt-10 px-2 flex justify-center items-end pb-2 z-30">
          <div className="flex gap-[-10px] justify-center items-end w-full max-w-[400px]">
            {battle.player.hand.map((card, idx) => {
              const isSelected = selectedHandCard === idx;
              return (
                <div 
                  key={idx}
                  onClick={() => {
                    if (battle.turn !== "player") return;
                    setSelectedHandCard(isSelected ? null : idx);
                    setSelectedEnergy(null); // Deselect energy
                    setIsRetreating(false); // Deselect retreat
                  }}
                  className={`tcg-card-aspect w-[60px] sm:w-[70px] -ml-2 first:ml-0 rounded-lg shadow-xl border border-white/20 cursor-pointer transition-all duration-300 relative group bg-black origin-bottom ${
                    isSelected ? "-translate-y-8 scale-125 z-50 ring-2 ring-sky-400 shadow-[0_10px_30px_rgba(56,189,248,0.4)]" : "hover:-translate-y-4 hover:z-40 z-10"
                  }`}
                  style={{
                    transform: isSelected ? undefined : `rotate(${(idx - (battle.player.hand.length - 1)/2) * 5}deg) translateY(${Math.abs(idx - (battle.player.hand.length - 1)/2) * 2}px)`
                  }}
                >
                  <div className="absolute inset-0 scale-[0.28] origin-top-left pointer-events-none" style={{ width: '350%', height: '350%' }}>
                    <TcgCard3D card={card} enableTilt={false} className="w-full h-full border-0" />
                  </div>
                  {isSelected && (
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-sky-500 text-white text-[9px] font-black uppercase px-2 py-1 rounded shadow-lg whitespace-nowrap animate-bounce">
                      Play Where?
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* GAME OVER SPLASH */}
      {battle.winner && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white/90 backdrop-blur-md p-6 text-center animate-fade-in border border-slate-200 rounded-2xl">
          <div className={`w-24 h-24 rounded-full border-4 flex items-center justify-center shadow-xl animate-pulse bg-white ${battle.winner === "player" ? "border-amber-400 shadow-[0_0_40px_rgba(251,191,36,0.3)] text-amber-500" : "border-slate-300 shadow-sm text-slate-400"}`}>
            {battle.winner === "player" ? <Trophy size={48} /> : <Skull size={48} />}
          </div>
          <h2 className={`text-3xl font-black uppercase mt-6 tracking-widest ${battle.winner === "player" ? "text-amber-500 drop-shadow-sm" : "text-slate-600"}`}>
            {battle.winner === "player" ? "VICTORY!" : "DEFEAT!"}
          </h2>
          <div className="flex mt-8 w-full max-w-[200px]">
            <button onClick={handleReset} className="flex-1 bg-slate-800 hover:bg-slate-900 text-white font-black text-sm uppercase tracking-wider py-4 rounded-2xl shadow-md transition-all cursor-pointer">
              Return to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

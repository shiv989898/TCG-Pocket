"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { TcgCard } from "@/types/tcg";
import TcgCard3D from "./TcgCard3D";
import { Zap, Hourglass, Sparkles } from "lucide-react";
import { motion, AnimatePresence, useMotionValue, useTransform, useAnimation, PanInfo } from "framer-motion";
import R3FPack from "./R3FPack";

type BoosterOpenerProps = {
  pool: TcgCard[];
  packHourglasses: number;
  onOpenPack: (packType: "koraidon" | "miraidon" | "arcanine", spentHourglasses: number) => Promise<TcgCard[]>;
  packStaminaInfo: {
    stamina: number;
    hourglassesNeeded: number;
    timeRemainingMs: number;
  };
  onUseHourglasses: (count: number) => void;
  initialPack?: "koraidon" | "miraidon" | "arcanine";
  onShowToast?: (message: string) => void;
  onSelectCard?: (card: TcgCard) => void;
};

const PACKS_LIST = ["koraidon", "miraidon", "arcanine"] as const;
type PackType = typeof PACKS_LIST[number];

const PACKS_CONFIG: Record<PackType, any> = {
  koraidon: {
    id: "koraidon",
    name: "Scarlet & Violet - Koraidon Pack",
    themeColor: "#dc2626",
    types: ["Fighting", "Fire", "Colorless", "Darkness"],
    img: "/zacian.png",
  },
  miraidon: {
    id: "miraidon",
    name: "Scarlet & Violet - Miraidon Pack",
    themeColor: "#7c3aed",
    types: ["Lightning", "Psychic", "Colorless", "Metal"],
    img: "/zamazenta.png",
  },
  arcanine: {
    id: "arcanine",
    name: "Scarlet & Violet - Arcanine Pack",
    themeColor: "#f59e0b",
    types: ["Grass", "Water", "Fairy"],
    img: "/zacian.png", // fallback image
  },
};

// Sound generator (Humanized, tactile, soft)
const playSound = (type: "tear" | "flip" | "rare" | "epic") => {
  if (typeof window === "undefined" || !window.AudioContext) return;
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    
    // Add organic muffled warmth
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(800, ctx.currentTime);
    
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    
    // Slight human detune
    const detune = (Math.random() - 0.5) * 10;
    
    // Haptic Feedback for physical interaction
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      if (type === "tear") navigator.vibrate([15, 30, 15]); // A rippling physical tear
      else if (type === "flip") navigator.vibrate(10); // A crisp, subtle snap
      else if (type === "rare") navigator.vibrate([20, 10, 40]); // A heavy, satisfying thud
      else if (type === "epic") navigator.vibrate([30, 20, 50, 20, 30]); // A lingering resonance
    }
    
    if (type === "tear") {
      osc.type = "triangle"; // Softer than sawtooth, rougher than sine
      osc.frequency.setValueAtTime(80 + detune, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.35);
      
      filter.frequency.setValueAtTime(400, ctx.currentTime);
      filter.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.35);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.05); // Organic attack
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      
      osc.start(); osc.stop(ctx.currentTime + 0.4);
    } else if (type === "flip") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(180 + detune, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(350, ctx.currentTime + 0.15);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.015, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      
      osc.start(); osc.stop(ctx.currentTime + 0.2);
    } else if (type === "rare") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(440 + detune, ctx.currentTime); // A4
      osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.5); // E5
      
      filter.frequency.setValueAtTime(1200, ctx.currentTime);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.02, ctx.currentTime + 0.1); // Hesitant swell
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.0);
      
      osc.start(); osc.stop(ctx.currentTime + 1.0);
    } else if (type === "epic") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(349.23 + detune, ctx.currentTime); // F4
      osc.frequency.linearRampToValueAtTime(523.25, ctx.currentTime + 1.2); // C5
      
      filter.frequency.setValueAtTime(2000, ctx.currentTime);
      
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.6); // Deep emotional breath
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 2.5);
      
      osc.start(); osc.stop(ctx.currentTime + 2.5);
    }
  } catch (e) {}
};

const isRareCard = (card: TcgCard) => {
  if (!card.rarity) return false;
  const rareKeywords = ["ex", "EX", "Rare", "Holo", "Secret", "Gold", "Rainbow", "Illustration", "Ultra"];
  return rareKeywords.some((keyword) => card.rarity?.toLowerCase().includes(keyword.toLowerCase()) || card.name.toLowerCase().includes("ex"));
};

export default function BoosterOpener({
  pool,
  packHourglasses,
  onOpenPack,
  packStaminaInfo,
  onUseHourglasses,
  initialPack = "koraidon",
  onShowToast,
  onSelectCard,
}: BoosterOpenerProps) {
  const [selectedPackIndex, setSelectedPackIndex] = useState(PACKS_LIST.indexOf(initialPack));
  const [step, setStep] = useState<"select" | "inspect" | "tear" | "draw" | "summary">("select");
  const [isTearing, setIsTearing] = useState(false);
  const [pulledCards, setPulledCards] = useState<TcgCard[]>([]);
  const [revealedIndex, setRevealedIndex] = useState<number>(0);
  const [flippedStates, setFlippedStates] = useState<boolean[]>([false, false, false, false, false]);

  const selectedPack = PACKS_LIST[selectedPackIndex];
  const packConfig = PACKS_CONFIG[selectedPack];

  // Carousel physics
  const carouselX = useMotionValue(0);
  const packWidth = 180;

  // Tear physics
  const tearX = useMotionValue(0);
  const tearRotation = useTransform(tearX, [0, 200], [0, 45]);
  const tearY = useTransform(tearX, [0, 200], [0, 40]);
  // SVG Path morphing for stretching foil
  const tearClipPath = useTransform(tearX, [0, 100, 200], [
    "polygon(0 0, 100% 0, 100% 12%, 0 12%)", 
    "polygon(0 0, 100% 0, 100% 16%, 0 8%)",
    "polygon(0 0, 100% 0, 100% 25%, 0 0%)"
  ]);

  // Card Draw Swipe Physics
  const cardDragX = useMotionValue(0);
  const cardDragY = useMotionValue(0);
  const cardRotation = useTransform(cardDragX, [-200, 200], [-8, 8]); // Reduced tilt constraint
  
  // Random organic offsets generated once per mount
  const organicOffsets = useMemo(() => Array.from({ length: 5 }, () => ({
    x: (Math.random() - 0.5) * 2,
    y: (Math.random() - 0.5) * 2,
    rot: (Math.random() - 0.5) * 1.5,
    stiffness: 250 + (Math.random() - 0.5) * 20,
    damping: 40 + (Math.random() - 0.5) * 4
  })), []);

  useEffect(() => {
    setSelectedPackIndex(PACKS_LIST.indexOf(initialPack));
  }, [initialPack]);

  const handleCarouselDragEnd = (e: any, info: PanInfo) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    
    if (offset < -50 || velocity < -200) {
      setSelectedPackIndex(Math.min(PACKS_LIST.length - 1, selectedPackIndex + 1));
    } else if (offset > 50 || velocity > 200) {
      setSelectedPackIndex(Math.max(0, selectedPackIndex - 1));
    }
  };

  const handleStartTear = () => {
    setStep("tear");
    setPulledCards([]);
    setRevealedIndex(0);
    setFlippedStates([false, false, false, false, false]);
    tearX.set(0);
  };

  const handleTearDragEnd = async (e: any, info: PanInfo) => {
    if (isTearing) return;
    
    if (info.offset.x > 140 || info.velocity.x > 300) {
      setIsTearing(true);
      playSound("tear");
      
      try {
        const spentHourglasses = packStaminaInfo.stamina < 100 ? packStaminaInfo.hourglassesNeeded : 0;
        const pulls = await onOpenPack(selectedPack, spentHourglasses);
        setPulledCards(pulls);
        
        // Emotional hesitation: delay the draw phase slightly longer with natural pacing
        setTimeout(() => {
          setStep("draw");
          setIsTearing(false);
        }, 1400 + Math.random() * 200);
      } catch (err) {
        setStep("inspect");
        setIsTearing(false);
      }
    }
  };

  const handleCardDragEnd = (e: any, info: PanInfo) => {
    const isRare = pulledCards[revealedIndex] && isRareCard(pulledCards[revealedIndex]);
    
    // Swipe left or right to flip/dismiss card
    if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 400) {
      if (!flippedStates[revealedIndex]) {
        // Micro hesitation before the flip registers
        setTimeout(() => {
          setFlippedStates(prev => {
            const next = [...prev];
            next[revealedIndex] = true;
            return next;
          });
          playSound(isRare ? "epic" : "flip");
        }, isRare ? 150 : 50); // Longer hesitation for rare card
      } else {
        // Move to next card
        if (revealedIndex < 4) {
          // Emotional breathing gap between cards
          setTimeout(() => {
            setRevealedIndex(prev => prev + 1);
            playSound("flip");
          }, 100);
        } else {
          setTimeout(() => {
            setStep("summary");
          }, 400); // Let the final card linger slightly before summary
        }
      }
    }
  };

  return (
    <div className="booster-manager flex flex-col h-full bg-[#1e293b] text-white">
      <AnimatePresence mode="wait">

        {/* ======================= */}
        {/* STEP 1: CAROUSEL SELECT */}
        {/* ======================= */}
        {step === "select" && (
          <motion.div 
            key="select"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.1 }}
            className="flex-1 relative flex flex-col items-center justify-center overflow-hidden"
          >
            {/* Cinematic Background */}
            <div className={`absolute inset-0 bg-gradient-to-b ${packConfig.color || "from-slate-800 to-black"} opacity-40 transition-colors duration-500`} />
            <div className="absolute top-10 text-center z-20">
              <h2 className="text-[11px] uppercase tracking-[0.2em] text-white/50 font-black mb-1">Select Expansion</h2>
              <h1 className="text-xl font-black text-white drop-shadow-md">{packConfig.name}</h1>
            </div>

            <div className="w-full h-[400px] relative flex items-center justify-center perspective-[1200px]">
              <motion.div 
                className="flex items-center"
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={handleCarouselDragEnd}
                animate={{ x: -selectedPackIndex * packWidth }}
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              >
                {PACKS_LIST.map((packKey, i) => {
                  const isActive = i === selectedPackIndex;
                  const config = PACKS_CONFIG[packKey];
                  return (
                    <motion.div
                      key={packKey}
                      onClick={() => isActive ? setStep("inspect") : setSelectedPackIndex(i)}
                      className="w-[180px] h-[320px] flex-shrink-0 flex items-center justify-center transform-style-3d cursor-pointer"
                      animate={{
                        scale: isActive ? 1.0 : 0.9,
                        opacity: isActive ? 1 : 0.6,
                        rotateY: isActive ? 0 : (i < selectedPackIndex ? 10 : -10),
                        z: isActive ? 50 : 0
                      }}
                      transition={{ type: "spring", stiffness: 250, damping: 40 }}
                    >
                      <div className="w-[140px] h-[260px] rounded-md shadow-2xl relative">
                        <img src={config.img} className="w-full h-full object-cover rounded-md" />
                        {!isActive && <div className="absolute inset-0 bg-black/40 rounded-md backdrop-blur-[2px]" />}
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>

            <div className="absolute bottom-12 flex justify-center gap-2">
              {PACKS_LIST.map((_, i) => (
                <div key={i} className={`w-2 h-2 rounded-full transition-all ${i === selectedPackIndex ? 'bg-white scale-125' : 'bg-white/30'}`} />
              ))}
            </div>
          </motion.div>
        )}


        {/* ======================= */}
        {/* STEP 2: INSPECT PACK    */}
        {/* ======================= */}
        {step === "inspect" && (
          <motion.div 
            key="inspect"
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="flex-1 relative flex flex-col items-center justify-center"
          >
            <div className="absolute inset-0 bg-black/80 z-0" />
            <button onClick={() => setStep("select")} className="absolute top-6 left-6 z-20 text-white/50 text-xs font-bold uppercase tracking-widest cursor-pointer hover:text-white">&lt; Back</button>
            
            <div className="relative w-[300px] h-[450px] z-10 cursor-grab active:cursor-grabbing mb-10">
              <R3FPack imgUrl={packConfig.img} themeColor={packConfig.themeColor} />
            </div>

            <motion.button 
              whileTap={{ scale: 0.9 }}
              onClick={handleStartTear}
              className="z-20 bg-white text-black font-black uppercase tracking-[0.2em] py-4 px-12 rounded-full shadow-[0_0_30px_rgba(255,255,255,0.3)] border border-white/50"
            >
              Open Pack
            </motion.button>
          </motion.div>
        )}


        {/* ======================= */}
        {/* STEP 3: TEAR MECHANIC   */}
        {/* ======================= */}
        {step === "tear" && (
          <motion.div 
            key="tear"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 relative flex flex-col items-center justify-center overflow-hidden bg-[#0f172a]"
          >
            {/* Spotlight - More subtle */}
            <div className="absolute top-0 w-[400px] h-[400px] bg-white/5 blur-[80px] rounded-full pointer-events-none" />
            
            <h3 className={`absolute top-20 text-white/40 font-black tracking-[0.3em] text-xs uppercase transition-opacity duration-300 ${isTearing ? "opacity-0" : "animate-pulse"}`}>
              Swipe Right to Tear
            </h3>

            <div className="relative w-[280px] h-[450px] perspective-[1200px] z-10">
              {/* Back of Pack / Inside */}
              <div className="absolute inset-0 bg-gradient-to-b from-slate-300 to-slate-400 rounded-lg shadow-inner" />
              
              {/* Cards rising up when tearing completes */}
              {isTearing && (
                <div className="absolute inset-0 flex justify-center pt-6 z-10">
                  <div className="w-[200px] h-[280px] bg-slate-100 rounded-[10px] shadow-2xl border border-slate-300 animate-pull-cards" />
                </div>
              )}

              {/* Bottom half of pack */}
              <div className="absolute inset-0 rounded-lg pointer-events-none overflow-hidden z-20" style={{ clipPath: "polygon(0 12%, 100% 8%, 100% 100%, 0 100%)" }}>
                <img src={packConfig.img} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-br from-white/20 to-transparent mix-blend-overlay" />
              </div>

              {/* Top tearable half */}
              <motion.div 
                className="absolute inset-0 z-30 cursor-grab active:cursor-grabbing origin-bottom-right"
                style={{ clipPath: tearClipPath, x: tearX, y: tearY, rotateZ: tearRotation }}
                drag={!isTearing ? "x" : false}
                dragConstraints={{ left: 0, right: 300 }}
                dragElastic={0.02} // Extremely stiff feel, authentic foil
                onDragEnd={handleTearDragEnd}
                animate={isTearing ? { x: 300, y: 150, rotateZ: 30, opacity: 0 } : undefined}
                transition={{ type: "spring", stiffness: 300, damping: 35 }}
              >
                <img src={packConfig.img} className="w-full h-full object-cover" />
                {/* Glow Seam - Subtle */}
                <div className="absolute top-[10%] w-full h-[2px] bg-white/40 opacity-30" />
              </motion.div>
            </div>
          </motion.div>
        )}


        {/* ======================= */}
        {/* STEP 4: CARD REVEAL     */}
        {/* ======================= */}
        {step === "draw" && (
          <motion.div 
            key="draw"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-slate-800 to-black"
          >
            {/* Dramatic background changes on rare cards */}
            {flippedStates[revealedIndex] && pulledCards[revealedIndex] && isRareCard(pulledCards[revealedIndex]) && (
              <motion.div 
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(234,179,8,0.3)_0%,transparent_70%)] pointer-events-none"
              />
            )}

            <div className="absolute top-12 flex gap-2">
              {pulledCards.map((_, i) => (
                <div key={i} className={`w-12 h-1 rounded-full transition-colors ${i === revealedIndex ? 'bg-white' : i < revealedIndex ? 'bg-white/20' : 'bg-white/10'}`} />
              ))}
            </div>

            <div className="relative w-[300px] h-[420px] perspective-[1200px] z-10 flex items-center justify-center">
              {pulledCards.map((card, idx) => {
                if (idx < revealedIndex - 1) return null; // Optimization
                
                const isCurrent = idx === revealedIndex;
                const isFlipped = flippedStates[idx];
                const isPassed = idx < revealedIndex;
                const isRare = isRareCard(card);
                const org = organicOffsets[idx];

                return (
                  <motion.div
                    key={`${card.id}-${idx}`}
                    className={`absolute w-full h-full transform-style-3d cursor-grab active:cursor-grabbing ${isCurrent ? 'z-30' : 'z-10 pointer-events-none'}`}
                    style={{ 
                      x: isCurrent ? cardDragX : org.x, 
                      y: isCurrent ? cardDragY : org.y, 
                      rotateZ: isCurrent ? cardRotation : org.rot 
                    }}
                    drag={isCurrent}
                    dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
                    dragElastic={isRare && !isFlipped ? 0.005 : 0.03} // Almost rigid, incredibly premium tactile response
                    onDragEnd={handleCardDragEnd}
                    initial={false}
                    animate={{
                      scale: isPassed ? 0.8 : isCurrent ? 1 : 0.98 - (idx - revealedIndex) * 0.015,
                      y: isPassed ? -500 : isCurrent ? 0 : (idx - revealedIndex) * 4 + org.y,
                      rotateY: isFlipped ? 180 : 0,
                      opacity: isPassed ? 0 : 1,
                      boxShadow: isFlipped && isRare && isCurrent ? "0 0 15px rgba(250,204,21,0.15)" : "0 3px 8px rgba(0,0,0,0.1)"
                    }}
                    transition={{ type: "spring", stiffness: org.stiffness, damping: org.damping }} // Organic per-card settling
                  >
                    {/* BACK */}
                    <div className="absolute inset-0 rounded-[14px] overflow-hidden backface-hidden bg-[#1a202c]">
                      <img src="https://upload.wikimedia.org/wikipedia/en/3/3b/Pokemon_Trading_Card_Game_cardback.jpg" className="w-full h-full object-fill opacity-90" />
                    </div>

                    {/* FRONT */}
                    <div className="absolute inset-0 rounded-[14px] overflow-hidden backface-hidden rotate-y-180 bg-white border border-white/20 flex flex-col pointer-events-none">
                      <TcgCard3D card={card} className="w-full h-full border-0" enableTilt={isFlipped && isCurrent} />
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="absolute bottom-10 text-white/50 text-xs font-black tracking-[0.2em] uppercase animate-pulse pointer-events-none">
              Swipe Card to Flip / Next
            </div>
          </motion.div>
        )}


        {/* ======================= */}
        {/* STEP 5: SUMMARY         */}
        {/* ======================= */}
        {step === "summary" && (
          <motion.div 
            key="summary"
            initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }}
            className="flex-1 relative flex flex-col items-center pt-20 px-6 bg-gradient-to-b from-[#e9f0f5] to-[#f4f7f9] text-slate-800"
          >
            <h2 className="text-2xl font-black mb-8 tracking-widest uppercase">Results</h2>
            
            <motion.div 
              className="flex flex-wrap justify-center gap-4 w-full max-w-[350px]"
              initial="hidden" animate="visible"
              variants={{
                visible: { transition: { staggerChildren: 0.1 } }
              }}
            >
              {pulledCards.map((card, idx) => (
                <motion.div 
                  key={`summary-${idx}`}
                  variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                  onClick={() => onSelectCard && onSelectCard(card)}
                  className={`relative rounded-lg shadow-lg border border-slate-200 bg-white ${isRareCard(card) ? 'w-[45%] ring-2 ring-yellow-400 cursor-pointer hover:scale-105 transition-transform' : 'w-[30%] cursor-pointer hover:scale-105 transition-transform'}`}
                >
                  <img src={card.images.small} className="w-full h-full object-cover rounded-lg" />
                </motion.div>
              ))}
            </motion.div>

            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={() => setStep("select")}
              className="mt-auto mb-12 bg-white text-blue-500 font-black uppercase tracking-widest py-4 px-16 rounded-full shadow-xl border border-blue-100"
            >
              Finish
            </motion.button>
          </motion.div>
        )}

      </AnimatePresence>

      <style jsx global>{`
        .transform-style-3d { transform-style: preserve-3d; }
        .backface-hidden { backface-visibility: hidden; }
        .rotate-y-180 { transform: rotateY(180deg); }
        
        @keyframes pull-cards {
          0% { transform: translateY(100px); opacity: 0; }
          100% { transform: translateY(-20px); opacity: 1; }
        }
        .animate-pull-cards {
          animation: pull-cards 1.2s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
        }
      `}</style>
    </div>
  );
}

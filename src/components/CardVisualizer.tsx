"use client";

import React, { useState, useRef } from "react";
import { TcgCard } from "@/types/tcg";
import TcgCard3D from "./TcgCard3D";
import R3FCard from "./R3FCard";

type CardVisualizerProps = {
  card: TcgCard;
  onClose: () => void;
};

type ParallaxTheme = {
  bg: string;
  elementsColor: string;
  particles: string[];
  fgSvg: React.ReactNode;
  midSvg: React.ReactNode;
  bgSvg: React.ReactNode;
};

const ELEMENT_DISPLAY_NAMES: Record<string, string> = {
  Grass: "Flora",
  Fire: "Solar",
  Water: "Aqua",
  Lightning: "Storm",
  Psychic: "Void",
  Fighting: "Terra",
  Darkness: "Void",
  Metal: "Terra",
  Dragon: "Celestial",
  Colorless: "Aero",
};

const IMMERSIVE_THEMES: Record<string, ParallaxTheme> = {
  Fire: {
    bg: "from-red-950 via-orange-950 to-slate-950",
    elementsColor: "text-orange-500",
    particles: ["🔥", "🌋", "✨", "💥"],
    // Volcanic background
    bgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full opacity-40">
        <path d="M 0,400 L 250,150 L 500,450 L 750,200 L 1000,500 L 1000,600 L 0,600 Z" fill="#7f1d1d" />
        <path d="M 150,400 L 400,200 L 650,450 Z" fill="#991b1b" />
        <circle cx="500" cy="180" r="100" fill="#f97316" filter="blur(40px)" />
      </svg>
    ),
    // Molten rocky middleground
    midSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M 0,500 Q 200,400 450,480 T 1000,450 L 1000,600 L 0,600 Z" fill="#450a0a" />
        {/* Glowing cracks */}
        <path d="M 0,510 Q 200,410 450,490 T 1000,460" stroke="#f97316" strokeWidth="6" fill="none" filter="blur(2px)" />
      </svg>
    ),
    // Craggy rocks foreground
    fgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M -50,600 L 200,480 L 350,600 M 600,600 L 800,450 L 1100,600" fill="#1e0202" />
        <circle cx="200" cy="480" r="20" fill="#ef4444" filter="blur(8px)" />
        <circle cx="800" cy="450" r="15" fill="#f97316" filter="blur(6px)" />
      </svg>
    ),
  },
  Lightning: {
    bg: "from-blue-950 via-slate-900 to-amber-950",
    elementsColor: "text-yellow-400",
    particles: ["⚡", "✨", "🟡", "☄️"],
    // Lightning storm sky
    bgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full opacity-40">
        <circle cx="300" cy="150" r="150" fill="#eab308" filter="blur(60px)" />
        <path d="M 0,100 Q 200,50 400,120 T 800,50 T 1000,150 L 1000,600 L 0,600 Z" fill="#1e1b4b" />
      </svg>
    ),
    // Forest / Towers middleground
    midSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M 0,450 L 150,300 L 300,500 L 500,320 L 700,480 L 850,280 L 1000,500 L 1000,600 L 0,600 Z" fill="#0f172a" />
        {/* Lightning bolt strike */}
        <path d="M 500,0 L 480,180 L 530,160 L 500,320" stroke="#fef08a" strokeWidth="8" fill="none" filter="blur(3px)" />
      </svg>
    ),
    // Electric pylons foreground
    fgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M 100,600 L 120,400 L 140,600 M 850,600 L 870,380 L 890,600" stroke="#020617" strokeWidth="18" fill="none" />
        <circle cx="120" cy="400" r="12" fill="#eab308" filter="blur(6px)" />
        <circle cx="870" cy="380" r="12" fill="#eab308" filter="blur(6px)" />
      </svg>
    ),
  },
  Psychic: {
    bg: "from-purple-950 via-fuchsia-950 to-slate-950",
    elementsColor: "text-fuchsia-400",
    particles: ["👁️", "✨", "🔮", "🟣", "🪐"],
    // Interstellar galaxy background
    bgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full opacity-40">
        <circle cx="500" cy="300" r="220" fill="#a21caf" filter="blur(80px)" />
        <circle cx="300" cy="200" r="4" fill="#ffffff" />
        <circle cx="700" cy="400" r="6" fill="#ffffff" filter="blur(1px)" />
        <circle cx="800" cy="150" r="3" fill="#ffffff" />
        <circle cx="150" cy="450" r="5" fill="#ffffff" />
      </svg>
    ),
    // Floating cosmic temples/structures
    midSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        {/* Floating geometric platforms */}
        <polygon points="150,320 280,280 400,320 280,360" fill="#4a044e" stroke="#d946ef" strokeWidth="2" />
        <polygon points="650,250 780,210 900,250 780,290" fill="#4a044e" stroke="#d946ef" strokeWidth="2" />
        <circle cx="280" cy="220" r="25" fill="#e879f9" filter="blur(10px)" />
        <circle cx="780" cy="150" r="20" fill="#e879f9" filter="blur(8px)" />
      </svg>
    ),
    // Orbiting crystals foreground
    fgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <polygon points="50,600 150,450 250,600" fill="#1e1b4b" />
        <polygon points="750,600 850,420 950,600" fill="#1e1b4b" />
        {/* Glowing orbs */}
        <circle cx="150" cy="450" r="16" fill="#d946ef" filter="blur(4px)" />
        <circle cx="850" cy="420" r="12" fill="#d946ef" filter="blur(4px)" />
      </svg>
    ),
  },
  Water: {
    bg: "from-sky-950 via-blue-900 to-indigo-950",
    elementsColor: "text-sky-300",
    particles: ["💧", "🫧", "✨", "🔵"],
    bgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full opacity-30">
        <circle cx="500" cy="600" r="300" fill="#0284c7" filter="blur(80px)" />
      </svg>
    ),
    midSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M 0,380 Q 250,300 500,420 T 1000,390 L 1000,600 L 0,600 Z" fill="#0c4a6e" opacity="0.8" />
        <path d="M 0,420 Q 300,460 600,380 T 1000,430 L 1000,600 L 0,600 Z" fill="#082f49" />
      </svg>
    ),
    fgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M -50,600 Q 150,500 300,600" stroke="#38bdf8" strokeWidth="8" fill="none" />
        <path d="M 700,600 Q 850,510 1050,600" stroke="#38bdf8" strokeWidth="6" fill="none" />
      </svg>
    ),
  },
  Default: {
    bg: "from-slate-950 via-slate-900 to-zinc-950",
    elementsColor: "text-slate-400",
    particles: ["✨", "⚪", "⭐", "💫"],
    bgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full opacity-20">
        <circle cx="500" cy="300" r="250" fill="#475569" filter="blur(100px)" />
      </svg>
    ),
    midSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <path d="M 0,480 Q 300,420 500,500 T 1000,460 L 1000,600 L 0,600 Z" fill="#1e293b" />
      </svg>
    ),
    fgSvg: (
      <svg viewBox="0 0 1000 600" className="w-full h-full">
        <circle cx="150" cy="500" r="10" fill="#94a3b8" filter="blur(3px)" />
        <circle cx="850" cy="480" r="8" fill="#94a3b8" filter="blur(2px)" />
      </svg>
    ),
  },
};

export default function CardVisualizer({ card, onClose }: CardVisualizerProps) {
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [sheenStyle, setSheenStyle] = useState<React.CSSProperties>({});
  const [immersive, setImmersive] = useState(false);
  const [parallaxOffset, setParallaxOffset] = useState({ x: 0, y: 0 });

  const cardRef = useRef<HTMLDivElement>(null);
  const immersiveContainerRef = useRef<HTMLDivElement>(null);

  const mainType = card.types?.[0] ?? "Default";
  const theme = IMMERSIVE_THEMES[mainType] ?? IMMERSIVE_THEMES.Default;

  // Handles standard 3D tilt tracking
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const rect = cardEl.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const px = x / rect.width;
    const py = y / rect.height;

    const rx = (py - 0.5) * -22; // up-down tilt
    const ry = (px - 0.5) * 22;  // left-right tilt

    setTiltStyle({
      transform: `perspective(1000px) rotateX(${rx}deg) rotateY(${ry}deg) scale3d(1.04, 1.04, 1.04)`,
      transition: "transform 0.1s ease",
    });

    // Sweeping diagonal gloss light gradient
    setSheenStyle({
      background: `radial-gradient(circle at ${px * 100}% ${py * 100}%, rgba(255, 255, 255, 0.42) 0%, transparent 55%)`,
      opacity: 1,
      mixBlendMode: "color-dodge",
    });
  };

  const handleMouseLeave = () => {
    setTiltStyle({
      transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)",
      transition: "transform 0.5s ease",
    });
    setSheenStyle({
      opacity: 0,
      transition: "opacity 0.5s ease",
    });
  };

  // Handles immersive panoramic parallax tracking
  const handleImmersiveMouseMove = (e: React.MouseEvent) => {
    if (!immersive) return;
    const container = immersiveContainerRef.current;
    if (!container) return;

    const { width, height } = container.getBoundingClientRect();
    const px = (e.clientX / width - 0.5) * 2; // -1 to 1
    const py = (e.clientY / height - 0.5) * 2; // -1 to 1

    setParallaxOffset({
      x: px,
      y: py,
    });
  };

  const isRare = card.rarity && ["Rare", "Holo Rare", "Ultra Rare", "Secret Rare", "Gold", "Rainbow Rare"].some(r => card.rarity?.includes(r));
  const isImmersiveEligible = isRare || card.name.toLowerCase().includes("ex") || mainType === "Fire" || mainType === "Lightning" || mainType === "Psychic" || mainType === "Water";

  return (
    <div className="card-viewer-overlay fixed inset-0 flex items-center justify-center bg-black/85 backdrop-blur-md z-50 p-4 select-none">
      
      {/* IMMERSIVE MODE DOCK */}
      {immersive ? (
        <div 
          ref={immersiveContainerRef}
          onMouseMove={handleImmersiveMouseMove}
          className={`fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-gradient-to-b ${theme.bg}`}
        >
          {/* Parallax Layer 1: Stars / Sky / Deep Background */}
          <div 
            className="absolute inset-0 transition-transform duration-100 ease-out z-10 pointer-events-none scale-105"
            style={{ transform: `translate3d(${parallaxOffset.x * -12}px, ${parallaxOffset.y * -12}px, 0)` }}
          >
            {theme.bgSvg}
          </div>

          {/* Parallax Layer 2: Main Illustration Character (Card Image floating) */}
          <div 
            className="absolute transition-transform duration-100 ease-out z-20 pointer-events-none w-64 h-96 shadow-2xl rounded-2xl overflow-hidden scale-110"
            style={{ 
              transform: `translate3d(${parallaxOffset.x * -24}px, ${parallaxOffset.y * -24}px, 0) rotateY(${parallaxOffset.x * 12}deg)`,
              boxShadow: "0 25px 60px rgba(0,0,0,0.6)"
            }}
          >
            <TcgCard3D card={card} enableTilt={false} className="w-full h-full border-0" />
            {/* Gloss sheen overlay */}
            <div className="absolute inset-0 mix-blend-color-dodge bg-gradient-to-tr from-transparent via-white/20 to-transparent rotate-45 translate-y-[-100%] animate-holo-shimmer" />
          </div>

          {/* Parallax Layer 3: Middle ground platforms/structures */}
          <div 
            className="absolute inset-0 transition-transform duration-100 ease-out z-35 pointer-events-none scale-110"
            style={{ transform: `translate3d(${parallaxOffset.x * -35}px, ${parallaxOffset.y * -35}px, 0)` }}
          >
            {theme.midSvg}
          </div>

          {/* Parallax Layer 4: Foregrounds rock/plants */}
          <div 
            className="absolute inset-0 transition-transform duration-100 ease-out z-40 pointer-events-none scale-115"
            style={{ transform: `translate3d(${parallaxOffset.x * -55}px, ${parallaxOffset.y * -55}px, 0)` }}
          >
            {theme.fgSvg}
          </div>

          {/* Atmospheric Particle System */}
          <div className="absolute inset-0 pointer-events-none z-30 overflow-hidden">
            {Array.from({ length: 28 }).map((_, i) => {
              const particle = theme.particles[i % theme.particles.length];
              const left = Math.random() * 100;
              const delay = Math.random() * 8;
              const duration = 5 + Math.random() * 8;
              const size = 12 + Math.random() * 22;
              return (
                <span
                  key={i}
                  className="absolute bottom-[-50px] animate-float-particle opacity-60"
                  style={{
                    left: `${left}%`,
                    animationDelay: `${delay}s`,
                    animationDuration: `${duration}s`,
                    fontSize: `${size}px`,
                  }}
                >
                  {particle}
                </span>
              );
            })}
          </div>

          {/* Immersive Controls */}
          <div className="absolute top-6 left-6 right-6 z-50 flex justify-between items-center text-white">
            <div>
              <h2 className="text-xl font-black uppercase tracking-wider text-amber-400">{card.name} ex</h2>
              <p className="text-[10px] text-white/50 tracking-widest uppercase">IMMERSIVE 3D ART EXPERIMENTAL VIEW</p>
            </div>
            <button 
              onClick={() => setImmersive(false)}
              className="bg-black/60 hover:bg-black/80 border border-white/20 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              Exit Art
            </button>
          </div>
        </div>
      ) : (
        /* STANDARD 3D ROTATION MODE */
        <div className="viewer-panel bg-slate-950 border border-slate-800 rounded-3xl p-5 w-full max-w-2xl flex flex-col md:flex-row gap-6 relative shadow-2xl">
          
          <button 
            onClick={onClose}
            className="absolute top-4 right-4 bg-slate-900 hover:bg-slate-850 text-slate-400 hover:text-white w-9 h-9 rounded-full flex items-center justify-center border border-slate-800 transition-colors cursor-pointer"
          >
            ✕
          </button>

          {/* Interactive Card Canvas */}
          <div className="flex flex-col items-center justify-center flex-1 py-4 w-full h-[500px]">
            <R3FCard card={card} />
            
            {isImmersiveEligible && (
              <button
                onClick={() => setImmersive(true)}
                className="mt-4 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs uppercase px-5 py-2.5 rounded-full shadow-[0_4px_15px_rgba(245,158,11,0.25)] flex items-center gap-1.5 transition-all transform hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
              >
                ✨ Immersive Parallax Art
              </button>
            )}
          </div>

          {/* Card Metadata Specifications */}
          <div className="flex-1 flex flex-col justify-between text-left text-slate-300 md:max-h-96 overflow-y-auto pr-1">
            <div className="card-specs flex flex-col gap-2">
              <h2 className="text-xl font-black text-white">{card.name}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 text-slate-400 uppercase tracking-widest border border-slate-800">
                  {card.supertype}
                </span>
                {card.types?.[0] && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 text-amber-400 border border-slate-800 uppercase">
                    {ELEMENT_DISPLAY_NAMES[card.types[0]] || card.types[0]} Type
                  </span>
                )}
                {card.hp && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded bg-red-950/40 text-red-400 border border-red-900/30 font-mono">
                    {card.hp} HP
                  </span>
                )}
              </div>

              <div className="mt-3 pt-3 border-t border-slate-900 text-xs text-slate-400 flex flex-col gap-1.5">
                <div><span className="font-semibold text-slate-300">Set:</span> {card.set.name} (#{card.number})</div>
                <div><span className="font-semibold text-slate-300">Rarity:</span> {card.rarity ?? "Common"}</div>
                {card.artist && <div><span className="font-semibold text-slate-300">Illustrator:</span> {card.artist}</div>}
              </div>

              {card.abilities && card.abilities.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-900">
                  <h4 className="text-xs font-black text-amber-400 uppercase tracking-wider">Abilities</h4>
                  {card.abilities.map((ability) => (
                    <div key={ability.name} className="mt-1 bg-slate-900/60 p-2 rounded-lg border border-slate-900 text-xs">
                      <strong className="text-white block">{ability.name}</strong>
                      <p className="text-slate-400 mt-0.5">{ability.text}</p>
                    </div>
                  ))}
                </div>
              )}

              {card.attacks && card.attacks.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-900">
                  <h4 className="text-xs font-black text-sky-400 uppercase tracking-wider">Attacks</h4>
                  <div className="flex flex-col gap-1.5 mt-1">
                    {card.attacks.map((atk) => (
                      <div key={atk.name} className="bg-slate-900/40 p-2 rounded-lg border border-slate-900 text-xs flex justify-between gap-4">
                        <div className="flex-1">
                          <strong className="text-white block">{atk.name}</strong>
                          {atk.text && <p className="text-slate-400 text-[11px] mt-0.5">{atk.text}</p>}
                        </div>
                        <div className="text-right">
                          {atk.damage && <span className="font-bold text-sky-400 font-mono text-sm">{atk.damage}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {card.flavorText && (
                <p className="mt-3 pt-3 border-t border-slate-900 italic text-[11px] text-slate-500 leading-normal">
                  "{card.flavorText}"
                </p>
              )}
            </div>

            <div className="viewer-footer mt-4 pt-4 border-t border-slate-900 flex justify-between items-center text-[10px] text-slate-500">
              <span>Aethermon TCG Pocket Arena</span>
              <button 
                onClick={onClose}
                className="bg-slate-900 hover:bg-slate-850 text-slate-300 font-bold px-4 py-2 rounded-lg border border-slate-800 transition-all cursor-pointer"
              >
                Close specs
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Styled JSX for the special float animation */}
      <style jsx global>{`
        @keyframes float-particle {
          0% {
            transform: translateY(0) rotate(0deg);
            opacity: 0;
          }
          10% {
            opacity: 0.6;
          }
          90% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(-700px) rotate(360deg);
            opacity: 0;
          }
        }
        
        .animate-float-particle {
          animation: float-particle 8s linear infinite;
        }

        .z-35 {
          z-index: 35;
        }
      `}</style>
    </div>
  );
}

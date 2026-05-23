"use client";

import React, { useState, useRef } from "react";
import { TcgCard } from "@/types/tcg";

type CardCreatorProps = {
  onMintCard: (card: TcgCard) => void;
};

const ELEMENT_STYLES: Record<string, { label: string; icon: string; bg: string; text: string; glow: string }> = {
  Fire: { label: "Solar", icon: "☀️", bg: "from-orange-600 to-red-950", text: "text-orange-400", glow: "shadow-orange-500/30" },
  Lightning: { label: "Storm", icon: "⚡", bg: "from-yellow-400 to-amber-700", text: "text-yellow-400", glow: "shadow-yellow-500/30" },
  Water: { label: "Aqua", icon: "💧", bg: "from-blue-600 to-cyan-950", text: "text-cyan-400", glow: "shadow-cyan-500/30" },
  Grass: { label: "Flora", icon: "🌿", bg: "from-emerald-600 to-green-950", text: "text-emerald-400", glow: "shadow-emerald-500/30" },
  Psychic: { label: "Void", icon: "🔮", bg: "from-purple-700 to-indigo-950", text: "text-violet-400", glow: "shadow-violet-500/30" },
  Fighting: { label: "Terra", icon: "🛡️", bg: "from-amber-800 to-yellow-950", text: "text-amber-600", glow: "shadow-amber-500/30" },
  Colorless: { label: "Aero", icon: "🍃", bg: "from-slate-600 to-slate-900", text: "text-slate-400", glow: "shadow-slate-500/30" }
};

const ART_PRESETS = [
  { label: "Solar Flare", url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500" },
  { label: "Storm Core", url: "https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?w=500" },
  { label: "Void Singularity", url: "https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=500" },
  { label: "Nebula Abyss", url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=500" },
  { label: "Aqua Reef", url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=500" },
  { label: "Deep Forest", url: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?w=500" }
];

export default function CardCreator({ onMintCard }: CardCreatorProps) {
  const [name, setName] = useState("Ignisfang");
  const [hp, setHp] = useState("120");
  const [elementType, setElementType] = useState("Fire");
  const [rarity, setRarity] = useState("⭐3 ex");
  const [flavorText, setFlavorText] = useState("A rare fire-wolf Aethermon that breathes liquid sunlight.");
  const [customArtUrl, setCustomArtUrl] = useState("");
  const [selectedArtUrl, setSelectedArtUrl] = useState(ART_PRESETS[0].url);
  const [artist, setArtist] = useState("Trainer");

  // Attack 1 state
  const [atk1Name, setAtk1Name] = useState("Bite");
  const [atk1Damage, setAtk1Damage] = useState("30");
  const [atk1Cost, setAtk1Cost] = useState("1"); // 1 energy cost of elements

  // Attack 2 state
  const [atk2Name, setAtk2Name] = useState("Solar Beam");
  const [atk2Damage, setAtk2Damage] = useState("90");
  const [atk2Cost, setAtk2Cost] = useState("3");

  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const previewRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!previewRef.current) return;
    const box = previewRef.current.getBoundingClientRect();
    const x = e.clientX - box.left - box.width / 2;
    const y = e.clientY - box.top - box.height / 2;
    setTilt({
      x: (x / (box.width / 2)) * 15,
      y: -(y / (box.height / 2)) * 15
    });
  };

  const handleMouseLeave = () => {
    setTilt({ x: 0, y: 0 });
  };

  const handleMint = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      alert("Please provide a name!");
      return;
    }

    const finalArt = customArtUrl.trim() || selectedArtUrl;
    const isEx = rarity.includes("ex");

    const newCard: TcgCard = {
      id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name,
      supertype: "Pokémon",
      subtypes: isEx ? ["Basic", "EX"] : ["Basic"],
      hp: String(Math.min(250, Math.max(30, Number(hp) || 60))),
      types: [elementType],
      number: String(Math.floor(Math.random() * 900) + 100),
      artist: artist || "Custom Designer",
      rarity,
      flavorText,
      images: {
        small: finalArt,
        large: finalArt
      },
      attacks: [
        {
          name: atk1Name || "Strike",
          damage: atk1Damage || "20",
          cost: Array(Number(atk1Cost) || 1).fill(elementType),
          convertedEnergyCost: Number(atk1Cost) || 1
        },
        ...(atk2Name
          ? [
              {
                name: atk2Name,
                damage: atk2Damage || "50",
                cost: [
                  ...Array(Math.max(0, (Number(atk2Cost) || 2) - 1)).fill(elementType),
                  "Colorless"
                ],
                convertedEnergyCost: Number(atk2Cost) || 2
              }
            ]
          : [])
      ],
      set: {
        id: "apex",
        name: "Genetic Apex",
        releaseDate: new Date().toISOString().slice(0, 10)
      }
    };

    onMintCard(newCard);

    // Play synthesis chime
    if (typeof window !== "undefined" && window.AudioContext) {
      try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.setValueAtTime(440, ctx.currentTime);
        osc.frequency.setValueAtTime(554.37, ctx.currentTime + 0.1);
        osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.2);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      } catch (err) {}
    }

    alert(`Successfully minted ${name}! Added to your card list.`);
  };

  const style = ELEMENT_STYLES[elementType] || ELEMENT_STYLES.Colorless;
  const isEx = rarity.includes("ex");

  return (
    <div className="card-creator flex flex-col h-full text-left overflow-y-auto pr-1 pb-6">
      <h3 className="text-sm font-black text-white leading-none uppercase tracking-wider mb-1">Aethermon Lab</h3>
      <p className="text-[10px] text-slate-500 mb-4 leading-normal">
        Mint your custom creatures to immediately add them to your Booster pack pulls, Dex inventory, and arena Decks.
      </p>

      <div className="flex flex-col gap-4">
        
        {/* Dynamic Card Tilt Preview Box */}
        <div className="flex justify-center select-none py-1 relative">
          <div
            ref={previewRef}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
              transform: `perspective(800px) rotateY(${tilt.x}deg) rotateX(${tilt.y}deg)`,
              transition: "transform 0.05s ease-out"
            }}
            className={`aspect-[3/4] w-48 rounded-2xl p-2.5 bg-gradient-to-b ${style.bg} border border-white/20 relative shadow-xl overflow-hidden ${style.glow} transition-shadow`}
          >
            {/* Gloss sheen overlay */}
            <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/5 to-transparent rotate-45 pointer-events-none translate-y-[-50%]" />

            {/* Level & HP bar */}
            <div className="flex justify-between items-center text-white mb-1.5 font-sans">
              <span className="text-[8px] font-black tracking-widest uppercase text-slate-300">Basic Aethermon</span>
              <div className="flex items-center gap-1">
                <span className="text-[7px] text-slate-400 font-bold">HP</span>
                <span className="text-xs font-black font-mono leading-none">{hp || 100}</span>
              </div>
            </div>

            {/* Illustration Canvas frame */}
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-slate-900 border border-black/40 relative">
              <img
                src={customArtUrl.trim() || selectedArtUrl}
                alt="preview"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 left-1 bg-slate-950/80 px-1 rounded text-[6px] text-slate-400 font-bold uppercase">
                {style.label} {style.icon}
              </span>
            </div>

            {/* Creature Name & Element logo */}
            <div className="flex justify-between items-center text-white mt-2 mb-1.5 border-b border-white/10 pb-0.5">
              <span className="text-[11px] font-black truncate max-w-[80%] leading-none">{name || "Ignisfang"}</span>
              <span className="text-xs">{style.icon}</span>
            </div>

            {/* Custom Attacks preview */}
            <div className="space-y-1.5 min-h-[55px] flex flex-col justify-center">
              <div className="flex justify-between items-center text-white leading-none">
                <div className="flex items-center gap-1 max-w-[80%]">
                  <span className="text-[6px] font-mono shrink-0 bg-white/10 px-1 py-0.5 rounded">
                    {Array(Number(atk1Cost) || 1).fill(style.icon).join("")}
                  </span>
                  <span className="text-[9px] font-bold truncate leading-none">{atk1Name || "Bite"}</span>
                </div>
                <span className="text-[9px] font-black font-mono">{atk1Damage || "30"}</span>
              </div>

              {atk2Name && (
                <div className="flex justify-between items-center text-white leading-none border-t border-white/5 pt-1">
                  <div className="flex items-center gap-1 max-w-[80%]">
                    <span className="text-[6px] font-mono shrink-0 bg-white/10 px-1 py-0.5 rounded">
                      {Array(Math.max(0, (Number(atk2Cost) || 2) - 1)).fill(style.icon).join("")}🍃
                    </span>
                    <span className="text-[9px] font-bold truncate leading-none">{atk2Name}</span>
                  </div>
                  <span className="text-[9px] font-black font-mono">{atk2Damage || "60"}</span>
                </div>
              )}
            </div>

            {/* Flavor descriptions */}
            <p className="text-[6.5px] text-slate-400 mt-2 truncate max-w-full leading-normal italic">
              {flavorText || "A mysterious wild creature."}
            </p>

            {/* Card footer details */}
            <div className="absolute bottom-1 left-2.5 right-2.5 flex justify-between text-[5px] text-slate-400 font-mono">
              <span>Ill. {artist || "Lab"}</span>
              <span>#{String(hp).padStart(3, "0")} / 999</span>
            </div>

            {/* ex glow bar */}
            {isEx && (
              <div className="absolute top-1.5 right-1.5 bg-amber-400 text-slate-950 font-black text-[6.5px] px-1 rounded-bl leading-none py-0.5 uppercase z-10 shadow animate-pulse">
                ex
              </div>
            )}
          </div>
        </div>

        {/* Input Configuration Form */}
        <form onSubmit={handleMint} className="space-y-3 bg-slate-950/40 border border-slate-900 p-4 rounded-2xl text-xs">
          
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Aethermon Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.substring(0, 16))}
                placeholder="Creature Name"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Max HP (30 - 250)</label>
              <input
                type="number"
                value={hp}
                onChange={(e) => setHp(e.target.value)}
                placeholder="HP"
                min="30"
                max="250"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Element</label>
              <select
                value={elementType}
                onChange={(e) => setElementType(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              >
                {Object.keys(ELEMENT_STYLES).map((type) => (
                  <option key={type} value={type}>
                    {ELEMENT_STYLES[type].icon} {ELEMENT_STYLES[type].label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Rarity Class</label>
              <select
                value={rarity}
                onChange={(e) => setRarity(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              >
                <option value="Common">Common</option>
                <option value="Uncommon">Uncommon</option>
                <option value="Rare">Rare</option>
                <option value="⭐2 ex">⭐2 Epic ex</option>
                <option value="⭐3 ex">⭐3 Legendary ex</option>
              </select>
            </div>
          </div>

          {/* Attack 1 config */}
          <div className="border-t border-slate-900 pt-2 grid grid-cols-3 gap-1.5">
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Attack 1</label>
              <input
                type="text"
                value={atk1Name}
                onChange={(e) => setAtk1Name(e.target.value.substring(0, 12))}
                placeholder="Attack 1"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Dmg</label>
              <input
                type="number"
                value={atk1Damage}
                onChange={(e) => setAtk1Damage(e.target.value)}
                placeholder="Dmg"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Cost</label>
              <select
                value={atk1Cost}
                onChange={(e) => setAtk1Cost(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none"
              >
                <option value="1">1 Energy</option>
                <option value="2">2 Energy</option>
              </select>
            </div>
          </div>

          {/* Attack 2 config */}
          <div className="border-t border-slate-900 pt-2 grid grid-cols-3 gap-1.5">
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Attack 2 (Opt)</label>
              <input
                type="text"
                value={atk2Name}
                onChange={(e) => setAtk2Name(e.target.value.substring(0, 12))}
                placeholder="Attack 2"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Dmg</label>
              <input
                type="number"
                value={atk2Damage}
                onChange={(e) => setAtk2Damage(e.target.value)}
                placeholder="Dmg"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none focus:border-violet-500"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Cost</label>
              <select
                value={atk2Cost}
                onChange={(e) => setAtk2Cost(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-slate-300 text-xs focus:outline-none"
              >
                <option value="2">2 Energy</option>
                <option value="3">3 Energy</option>
                <option value="4">4 Energy</option>
              </select>
            </div>
          </div>

          {/* Artwork selection */}
          <div className="border-t border-slate-900 pt-2 flex flex-col text-left">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Select Aether Preset Art</label>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              {ART_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setSelectedArtUrl(preset.url);
                    setCustomArtUrl("");
                  }}
                  className={`py-1 text-[8.5px] rounded-lg border text-center font-black transition-all ${
                    selectedArtUrl === preset.url && !customArtUrl
                      ? "border-amber-400 bg-amber-400/10 text-white"
                      : "border-slate-800 bg-slate-950/20 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <label className="text-[9px] text-slate-500 font-bold uppercase mb-1">Or Paste Custom Illustration Image URL</label>
            <input
              type="text"
              value={customArtUrl}
              onChange={(e) => setCustomArtUrl(e.target.value)}
              placeholder="https://..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-[10px] focus:outline-none focus:border-violet-500"
            />
          </div>

          {/* Artist & Description */}
          <div className="border-t border-slate-900 pt-2 grid grid-cols-2 gap-2">
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Illustrator</label>
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value.substring(0, 16))}
                placeholder="Illustrator name"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none"
              />
            </div>
            <div className="flex flex-col text-left">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1">Aether Dex Details</label>
              <input
                type="text"
                value={flavorText}
                onChange={(e) => setFlavorText(e.target.value.substring(0, 80))}
                placeholder="Short bio description"
                className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-slate-300 text-xs focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:from-violet-600 hover:to-fuchsia-600 text-white font-black text-xs uppercase py-3 rounded-xl mt-3 cursor-pointer shadow-lg shadow-violet-500/10 transition-transform active:scale-95"
          >
            ✨ Mint & Register to Aether Dex
          </button>
        </form>

      </div>
    </div>
  );
}

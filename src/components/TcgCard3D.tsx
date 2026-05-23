"use client";

import React, { useRef, useEffect } from "react";
import { TcgCard } from "@/types/tcg";
import { motion, useMotionValue, useSpring, useTransform, useMotionTemplate } from "framer-motion";

type TcgCard3DProps = {
  card: TcgCard;
  className?: string;
  isFacedown?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  enableTilt?: boolean;
};

export default function TcgCard3D({ card, className = "", isFacedown = false, onClick, style, enableTilt = true }: TcgCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const isRare = card.rarity && ["Rare", "ex", "EX", "Holo"].some(r => card.rarity?.includes(r));

  // Framer Motion zero-render state
  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const isActive = useMotionValue(0);

  const springConfig = { damping: 25, stiffness: 300, mass: 0.5 };
  const springX = useSpring(mouseX, springConfig);
  const springY = useSpring(mouseY, springConfig);
  const springActive = useSpring(isActive, springConfig);

  const rotateX = useTransform(springY, [0, 1], [15, -15]);
  const rotateY = useTransform(springX, [0, 1], [-15, 15]);
  const scale = useTransform(springActive, [0, 1], [1, 1.05]);

  const bgPosX = useTransform(springX, [0, 1], ["0%", "100%"]);
  const bgPosY = useTransform(springY, [0, 1], ["0%", "100%"]);
  
  const foilBackgroundPosition = useMotionTemplate`${bgPosX} ${bgPosY}`;
  const sheenBackground = useMotionTemplate`radial-gradient(circle at ${bgPosX} ${bgPosY}, rgba(255, 255, 255, 0.4) 0%, transparent 50%)`;

  const shadowX = useTransform(springX, [0, 1], [20, -20]);
  const shadowY = useTransform(springY, [0, 1], [20, -20]);
  const activeBoxShadow = useMotionTemplate`${shadowX}px ${shadowY}px 30px rgba(0,0,0,0.4)`;
  const inactiveBoxShadow = "0px 10px 20px rgba(0,0,0,0.2)";
  
  const boxShadow = useTransform(springActive, (active) => active > 0.5 ? activeBoxShadow.get() : inactiveBoxShadow);
  
  // Sheen opacity should show up either when active OR when tilted via gyroscope 
  // We use the distance from center (0.5, 0.5) to determine if it's tilted
  const tiltMagnitude = useTransform([springX, springY], ([x, y]) => {
    const dist = Math.sqrt(Math.pow((x as number) - 0.5, 2) + Math.pow((y as number) - 0.5, 2));
    return Math.min(1, dist * 2);
  });
  
  const sheenOpacity = useTransform([springActive, tiltMagnitude], ([active, tilt]) => {
    return Math.max(active as number, (tilt as number) * 0.6);
  });
  
  const foilOpacity = useTransform([springActive, tiltMagnitude], ([active, tilt]) => {
    return Math.max((active as number) * 0.8, (tilt as number) * 0.5);
  });

  const applyTilt = (clientX: number, clientY: number) => {
    if (!enableTilt) return;
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const rect = cardEl.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    
    // Clamp to boundaries
    const px = Math.max(0, Math.min(1, x / rect.width));
    const py = Math.max(0, Math.min(1, y / rect.height));

    mouseX.set(px);
    mouseY.set(py);
    isActive.set(1);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => applyTilt(e.clientX, e.clientY);
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => applyTilt(e.touches[0].clientX, e.touches[0].clientY);

  const resetTilt = () => {
    if (!enableTilt) return;
    mouseX.set(0.5);
    mouseY.set(0.5);
    isActive.set(0);
  };

  const handleMouseLeave = resetTilt;
  const handleTouchEnd = resetTilt;

  useEffect(() => {
    if (!enableTilt) return;
    
    const handleDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (!e.beta || !e.gamma) return;
      
      const normalizedBeta = Math.max(-45, Math.min(45, e.beta - 45)); 
      const normalizedGamma = Math.max(-45, Math.min(45, e.gamma));
      
      // Map orientation to mouse coordinates, but keep isActive at 0 
      // so it doesn't pop out (scale up) just from holding the phone.
      // This allows the foil shaders and 3D rotation to react naturally.
      if (isActive.get() === 0) {
        mouseX.set(0.5 + (normalizedGamma / 90));
        mouseY.set(0.5 + (normalizedBeta / 90));
      }
    };

    if (typeof window !== "undefined" && window.DeviceOrientationEvent) {
      window.addEventListener("deviceorientation", handleDeviceOrientation);
    }
    
    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("deviceorientation", handleDeviceOrientation);
      }
    };
  }, [enableTilt, isActive, mouseX, mouseY]);

  return (
    <div 
      className={`perspective-1200 w-64 h-96 z-10 ${className}`}
      style={style}
    >
      <motion.div 
        ref={cardRef}
        className="relative w-full h-full preserve-3d cursor-pointer rounded-2xl will-change-transform"
        style={{ 
          rotateX: enableTilt ? rotateX : 0, 
          rotateY: enableTilt ? rotateY : 0, 
          scale: enableTilt ? scale : 1,
          boxShadow: enableTilt ? boxShadow : inactiveBoxShadow
        }}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onTouchStart={(e) => applyTilt(e.touches[0].clientX, e.touches[0].clientY)}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        {/* Front */}
        <div className={`absolute inset-0 backface-hidden rounded-2xl flex flex-col overflow-hidden bg-black ${isFacedown ? "rotate-y-180" : "rotate-y-0"}`}>
          <img src={card.images.large || card.images.small} alt={card.name} className="w-full h-full object-fill" />
          
          {/* Advanced Foil Layers for Rares */}
          {isRare && (
            <>
              <motion.div className="absolute inset-0 card-foil" style={{ backgroundPosition: foilBackgroundPosition, opacity: foilOpacity }} />
              <motion.div className="absolute inset-0 card-glitter" style={{ opacity: foilOpacity }} />
            </>
          )}

          {/* Global Light Sheen */}
          {enableTilt && <motion.div className="absolute inset-0 pointer-events-none mix-blend-overlay z-20" style={{ background: sheenBackground, opacity: sheenOpacity }} />}
          
          {/* Premium Border Highlight */}
          <div className="absolute inset-0 border border-white/20 rounded-2xl pointer-events-none" />
        </div>

        {/* Back */}
        <div className={`absolute inset-0 backface-hidden rounded-2xl flex flex-col overflow-hidden bg-black ${isFacedown ? "rotate-y-0" : "rotate-y-180"}`}>
          <img src="https://upload.wikimedia.org/wikipedia/en/3/3b/Pokemon_Trading_Card_Game_cardback.jpg" alt="Pokemon Card Back" className="w-full h-full object-fill" />
        </div>
    </motion.div>
    </div>
  );
}

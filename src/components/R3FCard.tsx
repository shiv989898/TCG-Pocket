"use client";

import React, { useRef, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useTexture, RoundedBox, Environment, ContactShadows, PresentationControls } from "@react-three/drei";
import * as THREE from "three";
import { TcgCard } from "@/types/tcg";

type R3FCardProps = {
  card: TcgCard;
  isFacedown?: boolean;
};

// Custom Shader for the Holographic Foil Effect & Fake Parallax Depth
const HoloShaderMaterial = {
  uniforms: {
    time: { value: 0 },
    resolution: { value: new THREE.Vector2() },
    baseTexture: { value: null as THREE.Texture | null },
    isRare: { value: 0.0 }
  },
  vertexShader: `
    varying vec3 vViewPosition;
    varying vec3 vNormal;
    varying vec2 vUv;
    
    void main() {
      vUv = uv;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform float time;
    uniform sampler2D baseTexture;
    uniform float isRare;
    varying vec3 vViewPosition;
    varying vec3 vNormal;
    varying vec2 vUv;

    // HSV to RGB conversion
    vec3 hsv2rgb(vec3 c) {
      vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
      vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
      return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
    }

    // Simple 2D noise for iridescent texturing
    float hash(vec2 p) { return fract(1e4 * sin(17.0 * p.x + p.y * 0.1) * (0.1 + abs(sin(p.y * 13.0 + p.x)))); }
    float noise(vec2 x) {
      vec2 i = floor(x);
      vec2 f = fract(x);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
    }

    void main() {
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);
      
      // PARALLAX DEPTH CALCULATION
      // Center of card is "closer", edges are "further"
      float distToCenter = length(vUv - vec2(0.5));
      float depthMap = 1.0 - smoothstep(0.0, 0.8, distToCenter);
      
      // Shift UVs based on viewing angle * depth
      vec2 parallaxUv = vUv + (viewDir.xy * depthMap * 0.04 * isRare);
      
      // Sample Base Texture with Parallax
      vec4 baseColor = texture2D(baseTexture, parallaxUv);
      
      float dotVN = dot(normal, viewDir);
      
      // Calculate a complex iridescent gradient using noise and viewing angle
      float n1 = noise(parallaxUv * 8.0 + time * 0.2);
      float n2 = noise(parallaxUv * 15.0 - time * 0.15);
      float hue = fract(dotVN * 1.8 + parallaxUv.x * 1.2 - parallaxUv.y * 0.8 + time * 0.1 + n1 * 0.3 + n2 * 0.2);
      
      vec3 foilColor = hsv2rgb(vec3(hue, 0.85, 1.0));
      
      // We use a low alpha to keep the effect subtle and additive, stronger at grazing angles
      float foilAlpha = smoothstep(0.1, 0.9, dotVN) * 0.45 * isRare;

      gl_FragColor = vec4(baseColor.rgb + (foilColor * foilAlpha), baseColor.a);
    }
  `,
};

function CardMesh({ card, isFacedown }: { card: TcgCard; isFacedown: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = React.useState<THREE.Texture | null>(null);
  
  const isRare = card.rarity && ["Rare", "Holo", "Secret", "Ultra", "Gold", "ex", "EX"].some(r => card.rarity?.includes(r));

  // Need to recreate the material so it holds its own uniforms
  const shaderMaterial = useMemo(() => new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      resolution: { value: new THREE.Vector2() },
      baseTexture: { value: null },
      isRare: { value: isRare ? 1.0 : 0.0 }
    },
    vertexShader: HoloShaderMaterial.vertexShader,
    fragmentShader: HoloShaderMaterial.fragmentShader,
    transparent: true,
    depthWrite: false
  }), [isRare]);

  // Safely load front texture avoiding Suspense crashes on CORS
  // Use fetch with cache: "reload" to guarantee bypassing poisoned browser cache from <img> tags
  React.useEffect(() => {
    let objectUrl = "";
    const primaryUrl = card.images.large || card.images.small;
    
    const loadTexture = async (urlToFetch: string) => {
      const res = await fetch(urlToFetch, { cache: "reload", mode: "cors" });
      if (!res.ok) throw new Error("Failed to fetch image");
      const blob = await res.blob();
      objectUrl = URL.createObjectURL(blob);
      
      return new Promise<void>((resolve, reject) => {
        const loader = new THREE.TextureLoader();
        loader.load(objectUrl, (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          setTexture(tex);
          if (shaderMaterial) {
            shaderMaterial.uniforms.baseTexture.value = tex;
            shaderMaterial.needsUpdate = true;
          }
          resolve();
        }, undefined, reject);
      });
    };

    loadTexture(primaryUrl).catch((err) => {
      // Fallback to small image if large fails
      if (primaryUrl === card.images.large && card.images.small) {
        console.warn(`High-res texture missing for ${card.name}, falling back to standard resolution.`);
        loadTexture(card.images.small).catch((fallbackErr) => {
          console.error("Fallback texture ALSO failed to load (CORS or network error):", card.images.small, fallbackErr);
        });
      } else {
        console.error("Failed to load texture for R3F card:", primaryUrl, err);
      }
    });

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [card.images.large, card.images.small, card.name, shaderMaterial]);
  const timeRef = useRef(0);
  
  // Physics & Animation Loop
  useFrame((state, delta) => {
    timeRef.current += delta;
    
    if (groupRef.current) {
      // Add a subtle floating animation idle
      const idleY = Math.sin(timeRef.current) * 0.05;
      const idleX = Math.cos(timeRef.current * 0.8) * 0.02;

      // Smooth interpolation for floating (position instead of rotation, as PresentationControls handles rotation)
      groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, idleX, 0.1);
      groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, idleY, 0.1);
    }

    if (shaderMaterial) {
      shaderMaterial.uniforms.time.value = timeRef.current;
    }
  });
  return (
    <group ref={groupRef} rotation={[0, isFacedown ? Math.PI : 0, 0]}>
      {/* 1. Base Physical Card Geometry (Silver/Gold metallic bevel edges) */}
      <RoundedBox args={[3, 4.2, 0.06]} radius={0.1} smoothness={4}>
        <meshStandardMaterial 
          color={isRare ? "#d4af37" : "#cbd5e1"} 
          metalness={0.8} 
          roughness={0.2} 
        />
      </RoundedBox>

      {/* 2. Unified Front Face (Base Texture + Parallax + Foil handled by Shader) */}
      <mesh position={[0, 0, 0.032]} material={shaderMaterial}>
        <planeGeometry args={[2.95, 4.15]} />
      </mesh>

      {/* 3. Back Face (Generic TCG Back) */}
      <mesh position={[0, 0, -0.031]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2.95, 4.15]} />
        <meshStandardMaterial 
          color="#1e3a8a" // Deep blue background for the back
          roughness={0.4} 
          metalness={0.2} 
        />
      </mesh>
    </group>
  );
}

export default function R3FCard({ card, isFacedown = false }: R3FCardProps) {
  return (
    <div className="w-full h-full min-h-[500px]" style={{ touchAction: 'none' }}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 7], fov: 45 }}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[5, 10, 5]} intensity={1.5} />
        <directionalLight position={[-5, -10, -5]} intensity={0.5} color="#4338ca" />
        
        {/* Adds realistic HDRI reflections to the metallic materials */}
        <Environment preset="studio" />

        <React.Suspense fallback={null}>
          <PresentationControls
            global
            rotation={[0, 0, 0]}
            polar={[-Math.PI / 3, Math.PI / 3]}
            azimuth={[-Math.PI, Math.PI]}
            config={{ mass: 2, tension: 400 }}
            snap={{ mass: 4, tension: 150 }}
          >
            <CardMesh card={card} isFacedown={isFacedown} />
          </PresentationControls>
          {/* Dynamic soft drop shadow that reacts to the card tilt */}
          <ContactShadows position={[0, -2.6, 0]} opacity={0.65} scale={18} blur={2.5} far={4} color="#0f172a" />
        </React.Suspense>
      </Canvas>
    </div>
  );
}

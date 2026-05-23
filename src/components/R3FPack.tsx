"use client";

import React, { useRef, useState, useMemo } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, PresentationControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three";

type R3FPackProps = {
  imgUrl: string;
  themeColor: string;
};

// Holographic Foil Shader for the Pack
const PackFoilMaterial = {
  uniforms: {
    time: { value: 0 },
    resolution: { value: new THREE.Vector2() },
    baseTexture: { value: null as THREE.Texture | null },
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
    varying vec3 vViewPosition;
    varying vec3 vNormal;
    varying vec2 vUv;

    void main() {
      vec4 texColor = texture2D(baseTexture, vUv);
      vec3 normal = normalize(vNormal);
      vec3 viewDir = normalize(vViewPosition);
      float dotVN = dot(normal, viewDir);
      
      // Authentic Foil sheen effect with extremely subtle crinkle simulation
      float crinkle = sin(vUv.x * 80.0) * cos(vUv.y * 80.0) * 0.005;
      float sheen = pow(1.0 - dotVN + crinkle, 3.0) * 0.15;
      
      // Extremely subtle, luxurious anisotropic reflection
      vec3 rainbow = vec3(
        sin(vUv.y * 6.0 + time * 0.2 + crinkle * 2.0) * 0.5 + 0.5,
        sin(vUv.y * 6.0 + time * 0.2 + 1.0 + crinkle * 2.0) * 0.5 + 0.5,
        sin(vUv.y * 6.0 + time * 0.2 + 2.0 + crinkle * 2.0) * 0.5 + 0.5
      );
      
      float metallicReflection = smoothstep(0.5, 0.7, fract(vUv.y * 1.5 + vUv.x * 1.0 + time * 0.1)) * 0.08;
      
      vec3 finalColor = texColor.rgb + vec3(sheen) + (rainbow * metallicReflection);
      
      // Edge darkening for thickness perception
      float edgeFresnel = pow(1.0 - dotVN, 4.0) * 0.2;
      finalColor = mix(finalColor, vec3(0.1), edgeFresnel);
      
      gl_FragColor = vec4(finalColor, texColor.a);
    }
  `,
};

function PackMesh({ imgUrl, themeColor }: { imgUrl: string; themeColor: string }) {
  const meshRef = useRef<THREE.Group>(null);
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  const targetRotation = useRef(new THREE.Vector2(0, 0));
  const currentRotation = useRef(new THREE.Vector2(0, 0));

  React.useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      // Map pointer to screen coords -1 to 1
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = -(e.clientY / window.innerHeight) * 2 + 1;
      
      // Target rotation (Micro movements for weight simulation)
      targetRotation.current.x = y * 0.08;
      targetRotation.current.y = x * 0.06;
    };
    
    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const x = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
        const y = -(e.touches[0].clientY / window.innerHeight) * 2 + 1;
        targetRotation.current.x = y * 0.08;
        targetRotation.current.y = x * 0.06;
      }
    };
    
    // Gyroscope / Accelerometer support for true physical immersion
    const handleDeviceOrientation = (e: DeviceOrientationEvent) => {
      if (!e.beta || !e.gamma) return;
      
      // Beta: front-to-back tilt [-180, 180] (Usually around 45 when held)
      // Gamma: left-to-right tilt [-90, 90]
      
      // Normalize beta to assume 45deg is flat viewing angle
      const normalizedBeta = Math.max(-45, Math.min(45, e.beta - 45)); 
      const normalizedGamma = Math.max(-45, Math.min(45, e.gamma));
      
      // Add very subtle device rotation to target
      // We don't overwrite touch, we just add to it gently if not touching
      targetRotation.current.x = (normalizedBeta / 45) * 0.15;
      targetRotation.current.y = (normalizedGamma / 45) * 0.15;
    };
    
    // Reset on up
    const handleUp = () => {
      targetRotation.current.x = 0;
      targetRotation.current.y = 0;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleUp);
    
    // Some devices require explicit permission for device orientation, but many browsers allow it implicitly
    if (typeof window !== "undefined" && window.DeviceOrientationEvent) {
      window.addEventListener("deviceorientation", handleDeviceOrientation);
    }
    
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleUp);
      window.removeEventListener("deviceorientation", handleDeviceOrientation);
    };
  }, []);

  React.useEffect(() => {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(imgUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      setTexture(tex);
    });
  }, [imgUrl]);

  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (meshRef.current) {
      // Imperceptible floating to keep it alive but grounded
      meshRef.current.position.y = Math.sin(timeRef.current * 0.8) * 0.01;
      
      // High-damping physics interpolation for heavy, confident stopping
      currentRotation.current.x = THREE.MathUtils.lerp(currentRotation.current.x, targetRotation.current.x, delta * 8);
      currentRotation.current.y = THREE.MathUtils.lerp(currentRotation.current.y, targetRotation.current.y, delta * 8);
      
      meshRef.current.rotation.x = currentRotation.current.x;
      meshRef.current.rotation.y = currentRotation.current.y;
    }
  });

  return (
    <group ref={meshRef}>
        {/* Main Pack Body (Puffy wrapper) */}
        <RoundedBox args={[2.8, 4.8, 0.2]} radius={0.06} smoothness={6}>
          <meshStandardMaterial 
            color="#e2e8f0" // Off-white foil base
            metalness={0.4}
            roughness={0.5}
          />
        </RoundedBox>

        {/* Front Face Texture */}
        {texture && (
          <mesh position={[0, 0, 0.101]}>
            <planeGeometry args={[2.72, 4.72]} />
            <meshStandardMaterial
              map={texture}
              metalness={0.2} // Lowered to prevent synthetic gloss
              roughness={0.4} // Softer, more matte reflections
              transparent
            />
          </mesh>
        )}

        {/* Back Face (Silver metallic foil) */}
        <mesh position={[0, 0, -0.101]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[2.75, 4.75]} />
          <meshStandardMaterial
            color="#94a3b8" // Silver color
            metalness={0.9}
            roughness={0.1}
          />
        </mesh>
        
        {/* Top Crimp */}
        <mesh position={[0, 2.45, 0]}>
          <boxGeometry args={[2.8, 0.2, 0.02]} />
          <meshStandardMaterial color={themeColor} metalness={0.8} roughness={0.3} />
        </mesh>

        {/* Bottom Crimp */}
        <mesh position={[0, -2.45, 0]}>
          <boxGeometry args={[2.8, 0.2, 0.02]} />
          <meshStandardMaterial color={themeColor} metalness={0.8} roughness={0.3} />
        </mesh>
    </group>
  );
}

export default function R3FPack({ imgUrl, themeColor }: R3FPackProps) {
  return (
    <div className="w-full h-full min-h-[400px]" style={{ touchAction: 'none' }}>
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 8], fov: 40 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 10, 5]} intensity={1.5} />
        <directionalLight position={[-5, -10, -5]} intensity={0.8} color="#ffffff" />
        
        {/* Studio lighting reflections for the metallic wrapper */}
        <Environment preset="studio" />

        <React.Suspense fallback={null}>
          <PackMesh imgUrl={imgUrl} themeColor={themeColor} />
        </React.Suspense>
      </Canvas>
    </div>
  );
}

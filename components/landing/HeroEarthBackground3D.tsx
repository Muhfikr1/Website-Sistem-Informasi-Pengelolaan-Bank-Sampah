"use client";

import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Center, Environment, Float, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

const MODEL_PATH = "/models/eco-earth.glb";

function EcoEarthModel({ scrollYRef }: { scrollYRef: React.RefObject<number> }) {
  const { scene } = useGLTF(MODEL_PATH);
  const groupRef = useRef<THREE.Group>(null);
  const smoothScroll = useRef(0);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    // Hanya memutar objek dengan lembut saat scroll & pointer bergerak; posisi, jarak kamera, & ukuran selalu tetap
    const targetProgress = Math.min(Math.max(scrollYRef.current / 700, 0), 1.5);
    smoothScroll.current = THREE.MathUtils.damp(smoothScroll.current, targetProgress, 4.5, delta);

    const targetRotY = smoothScroll.current * Math.PI * 0.75 + state.pointer.x * 0.16;
    const targetRotX = -state.pointer.y * 0.1;

    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, targetRotY, 5, delta);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, targetRotX, 5, delta);
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.2} rotationIntensity={0.18} floatIntensity={0.22}>
        <Center>
          <primitive object={scene} scale={1.35} />
        </Center>
      </Float>
    </group>
  );
}

useGLTF.preload(MODEL_PATH);

export default function HeroEarthBackground3D() {
  const scrollYRef = useRef(0);

  useEffect(() => {
    const handleScroll = () => {
      scrollYRef.current = window.scrollY;
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="h-full w-full touch-pan-y cursor-grab active:cursor-grabbing"
    >
      <Canvas
        dpr={[1, 1.5]}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.15, 4.5], fov: 38 }}
        className="h-full w-full"
      >
        <ambientLight intensity={0.65} />
        <directionalLight position={[5, 6, 4]} intensity={1.1} />
        <directionalLight position={[-4, -2, -3]} intensity={0.35} />
        <Suspense fallback={null}>
          <Environment preset="city" />
          <EcoEarthModel scrollYRef={scrollYRef} />
        </Suspense>
        <OrbitControls
          makeDefault
          enableZoom={false}
          enablePan={false}
          enableDamping
          dampingFactor={0.05}
          autoRotate
          autoRotateSpeed={0.8}
        />
      </Canvas>
    </div>
  );
}

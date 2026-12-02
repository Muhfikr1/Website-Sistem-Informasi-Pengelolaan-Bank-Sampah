"use client";

import dynamic from "next/dynamic";

const HeroEarthBackground3D = dynamic(() => import("./HeroEarthBackground3D"), {
  ssr: false,
});

export default function HeroEarthClientWrapper() {
  return <HeroEarthBackground3D />;
}

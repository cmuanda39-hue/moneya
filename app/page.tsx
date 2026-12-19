"use client";

import Image from "next/image";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.replace("/login");
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [router]);

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#0B3D2E] px-6 text-white">
      <div className="flex flex-col items-center text-center">
        <Image
          src="/moneya-logo.webp"
          alt="Logo officiel MONEYA"
          width={1536}
          height={1024}
          priority
          className="h-auto w-[min(78vw,560px)] mix-blend-screen"
        />

        <p className="mt-5 text-lg font-medium tracking-wide sm:text-2xl">
          Votre argent, votre sécurité
        </p>
      </div>

      <div
        className="absolute bottom-16 flex items-center gap-3"
        role="status"
        aria-label="Chargement de MONEYA"
      >
        <span className="h-3 w-3 animate-pulse rounded-full bg-[#397260]" />
        <span className="h-3 w-3 animate-pulse rounded-full bg-[#F69E0A] [animation-delay:200ms]" />
        <span className="h-3 w-3 animate-pulse rounded-full bg-[#397260] [animation-delay:400ms]" />
      </div>
    </main>
  );
}


import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

type MoneyaLayoutProps = {
  title: string;
  subtitle: string;
  active: "dashboard" | "history" | "savings" | "settings";
  children: ReactNode;
};

const navigation = [
  { id: "dashboard", label: "Tableau de bord", href: "/dashboard", icon: "▦" },
  { id: "history", label: "Historique", href: "/history", icon: "◷" },
  { id: "savings", label: "Épargne", href: "/savings", icon: "◇" },
  { id: "settings", label: "Paramètres", href: "/settings", icon: "⚙" },
] as const;

export default function MoneyaLayout({
  title,
  subtitle,
  active,
  children,
}: MoneyaLayoutProps) {
  return (
    <div className="min-h-screen bg-[#F5F7F5] text-[#24372F] md:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-[#0B3D2E] px-6 py-7 text-white md:flex">
        <Link href="/dashboard" className="mb-10 block">
          <Image
            src="/moneya-logo.webp"
            alt="MONEYA"
            width={1536}
            height={1024}
            priority
            className="h-auto w-36 mix-blend-screen"
          />
        </Link>

        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/50">
          Menu principal
        </p>

        <nav className="space-y-2">
          {navigation.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                active === item.id
                  ? "bg-white/15 font-semibold text-white"
                  : "text-white/75 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto border-t border-white/15 pt-5">
          <p className="text-xs text-white/50">
            Votre argent, votre sécurité.
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <div className="bg-[#0B3D2E] px-4 py-4 text-white md:hidden">
          <Link href="/dashboard" className="block">
            <Image
              src="/moneya-logo.webp"
              alt="MONEYA"
              width={1536}
              height={1024}
              className="h-auto w-28 mix-blend-screen"
            />
          </Link>
          <nav className="mt-4 flex gap-2 overflow-x-auto pb-1">
            {navigation.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs ${
                  active === item.id
                    ? "bg-white/20 font-semibold text-white"
                    : "text-white/75"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <header className="border-b border-gray-100 bg-white px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-7xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#0B3D2E]/60">
              Votre espace financier
            </p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm text-gray-500">{subtitle}</p>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

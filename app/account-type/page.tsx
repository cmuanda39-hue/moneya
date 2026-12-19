
"use client";

import Image from "next/image";
import { useState } from "react";

const accountTypes = [
  {
    id: "personnel",
    title: "Personnel",
    description:
      "Gérez vos revenus, dépenses et économies personnelles.",
    icon: "user",
  },
  {
    id: "entreprise",
    title: "Entreprise",
    description:
      "Gérez les finances de votre entreprise et de ses activités.",
    icon: "building",
  },
  {
    id: "hybride",
    title: "Personnel / Entreprise",
    description:
      "Gérez vos finances personnelles et professionnelles dans des espaces séparés.",
    icon: "briefcase",
  },
];

export default function AccountTypePage() {
  const [selected, setSelected] = useState("");

  return (
    <main className="min-h-screen bg-[#0B3D2E] px-4 py-10">
      <div className="mx-auto max-w-2xl">

        <header className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/moneya-logo.webp"
            alt="Logo Moneya"
            width={1536}
            height={1024}
            priority
            className="h-auto w-44 mix-blend-screen"
          />
          <p className="mt-2 text-sm text-white">
            Votre argent, votre sécurité
          </p>
        </header>

        <section className="rounded-2xl bg-white p-6 shadow-xl sm:p-9">

          <div className="mb-8 text-center">
            <h1 className="text-2xl font-semibold text-[#173D30]">
              Choisissez votre type de compte
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Sélectionnez l'espace qui correspond à vos besoins.
            </p>
          </div>

          <div className="space-y-4">
            {accountTypes.map((account) => {
              const active = selected === account.id;

              return (
                <button
                  key={account.id}
                  type="button"
                  onClick={() => setSelected(account.id)}
                  className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition ${
                    active
                      ? "border-[#F5A000] bg-[#FFF9ED] ring-2 ring-[#F5A000]/20"
                      : "border-gray-200 bg-white hover:border-[#0B7653]"
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0B3D2E] text-white">
                    {account.icon === "user" && (
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <circle cx="12" cy="8" r="3.5" />
                        <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                      </svg>
                    )}

                    {account.icon === "building" && (
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="4" y="3" width="16" height="18" rx="1" />
                        <path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3" />
                      </svg>
                    )}

                    {account.icon === "briefcase" && (
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6">
                        <rect x="3" y="7" width="18" height="14" rx="2" />
                        <path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2" />
                      </svg>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold text-[#173D30]">
                      {account.title}
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-gray-500">
                      {account.description}
                    </p>
                  </div>

                  <div className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    active
                      ? "border-[#F5A000] bg-[#F5A000]"
                      : "border-gray-300"
                  }`}>
                    {active && (
                      <span className="h-2 w-2 rounded-full bg-white" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!selected}
            onClick={() =>
              alert(
                "Votre choix est sélectionné. L'enregistrement sera activé lors de la prochaine étape."
              )
            }
            className="mt-8 w-full rounded-lg bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#125640] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continuer
          </button>

          <p className="mt-5 text-center text-xs text-gray-400">
            Un seul compte MONEYA par utilisateur.
          </p>

        </section>
      </div>
    </main>
  );
}

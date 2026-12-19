"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

type AccountType = "personnel" | "entreprise" | "personnel_entreprise";

const accountTypes: {
  id: AccountType;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    id: "personnel",
    title: "Personnel",
    description: "Gérez vos revenus, dépenses et économies personnelles.",
    icon: "user",
  },
  {
    id: "entreprise",
    title: "Entreprise",
    description: "Gérez les finances de votre entreprise et de ses activités.",
    icon: "building",
  },
  {
    id: "personnel_entreprise",
    title: "Personnel / Entreprise",
    description:
      "Gérez vos finances personnelles et professionnelles dans des espaces séparés.",
    icon: "briefcase",
  },
];

export default function AccountTypePage() {
  const router = useRouter();
  const [selected, setSelected] = useState<AccountType | "">("");
  const [companyName, setCompanyName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleContinue() {
    if (!selected) return;

    const needsCompany = selected !== "personnel";

    if (needsCompany && !companyName.trim()) {
      setError("Veuillez saisir le nom de votre entreprise.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();

      if (userError) throw userError;

      if (!userData.user) {
        throw new Error("Votre session a expiré. Veuillez vous reconnecter.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("account_type")
        .eq("user_id", userData.user.id)
        .single();

      if (profileError) throw profileError;

      if (profile.account_type) {
        router.replace("/dashboard");
        return;
      }

      const { error: onboardingError } = await supabase.rpc(
        "complete_moneya_onboarding",
        {
          p_account_type: selected,
          p_company_name: needsCompany ? companyName.trim() : null,
        }
      );

      if (onboardingError) throw onboardingError;

      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue. Veuillez réessayer."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0B3D2E] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        <header className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/moneya-logo.webp"
            alt="Logo MONEYA"
            width={1536}
            height={1024}
            priority
            className="h-auto w-40 mix-blend-screen sm:w-44"
          />
          <p className="mt-2 text-sm text-white">
            Votre argent, votre sécurité
          </p>
        </header>

        <section className="rounded-2xl bg-white p-5 shadow-xl sm:p-9">
          <div className="mb-8 text-center">
            <h1 className="text-2xl font-semibold text-[#173D30] sm:text-3xl">
              Choisissez votre type de compte
            </h1>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-gray-500">
              Sélectionnez l’espace qui correspond à vos besoins. Ce choix est
              définitif et ne pourra pas être modifié ensuite.
            </p>
          </div>

          <div className="space-y-3">
            {accountTypes.map((account) => {
              const active = selected === account.id;

              return (
                <button
                  key={account.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={active}
                  onClick={() => {
                    setSelected(account.id);
                    setError("");
                  }}
                  className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B7653] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                    active
                      ? "border-[#F5A000] bg-[#FFF9ED] ring-2 ring-[#F5A000]/20"
                      : "border-gray-200 bg-white hover:border-[#0B7653]"
                  }`}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0B3D2E] text-white">
                    {account.icon === "user" && (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="8" r="3.5" />
                        <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                      </svg>
                    )}
                    {account.icon === "building" && (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="4" y="3" width="16" height="18" rx="1" />
                        <path d="M9 7h2m2 0h2M9 11h2m2 0h2M9 15h2m2 0h2M10 21v-3h4v3" />
                      </svg>
                    )}
                    {account.icon === "briefcase" && (
                      <svg
                        viewBox="0 0 24 24"
                        className="h-6 w-6"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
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

                  <div
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      active
                        ? "border-[#F5A000] bg-[#F5A000]"
                        : "border-gray-300"
                    }`}
                    aria-hidden="true"
                  >
                    {active && (
                      <span className="h-2 w-2 rounded-full bg-white" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {(selected === "entreprise" ||
            selected === "personnel_entreprise") && (
            <div className="mt-6">
              <label
                htmlFor="companyName"
                className="mb-2 block text-sm font-medium text-[#24372F]"
              >
                Nom de votre entreprise
              </label>
              <input
                id="companyName"
                type="text"
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                placeholder="Ex. : Moneya Services"
                disabled={loading}
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0B7653] focus:ring-2 focus:ring-[#0B7653]/10 disabled:bg-gray-100"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-red-100 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={!selected || loading}
            onClick={handleContinue}
            className="mt-8 w-full rounded-lg bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#125640] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3D2E] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Enregistrement..." : "Continuer"}
          </button>

          <p className="mt-5 text-center text-xs text-gray-400">
            Un seul compte MONEYA par utilisateur.
          </p>
        </section>
      </div>
    </main>
  );
}

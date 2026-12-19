"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");

    try {
      const { data, error: loginError } =
        await supabase.auth.signInWithPassword({ email, password });

      if (loginError) throw loginError;
      if (!data.user) {
        throw new Error("Impossible de récupérer votre compte.");
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("account_type")
        .eq("user_id", data.user.id)
        .single();

      if (profileError) throw profileError;

      router.replace(
        profile.account_type ? "/dashboard" : "/account-type"
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Connexion impossible. Vérifiez vos identifiants."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B3D2E] px-5 py-10">
      <div className="w-full max-w-[440px]">
        <header className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/moneya-logo.webp"
            alt="Logo MONEYA"
            width={1536}
            height={1024}
            priority
            className="h-auto w-52 mix-blend-screen"
          />

          <p className="mt-3 text-sm tracking-wide text-white/90">
            Votre argent, votre sécurité
          </p>
        </header>

        <section className="rounded-3xl border border-white/40 bg-white p-7 shadow-2xl shadow-black/10 sm:p-10">
          <div className="mb-8">
            <div className="mb-3 h-1 w-10 rounded-full bg-[#F5A000]" />

            <h1 className="text-3xl font-semibold tracking-tight text-[#173D30]">
              Bienvenue
            </h1>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Connectez-vous pour retrouver votre espace financier.
            </p>
          </div>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-[#24372F]"
              >
                Adresse e-mail
              </label>

              <input
                id="email"
                name="email"
                type="email"
                placeholder="exemple@email.com"
                autoComplete="email"
                required
                className="w-full rounded-xl border border-gray-200 bg-[#FAFBFA] px-4 py-3.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0B7653] focus:bg-white focus:ring-4 focus:ring-[#0B7653]/10"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-[#24372F]"
              >
                Mot de passe
              </label>

              <div className="flex items-center rounded-xl border border-gray-200 bg-[#FAFBFA] transition focus-within:border-[#0B7653] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B7653]/10">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Votre mot de passe"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-xl bg-transparent px-4 py-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                  className="px-4 text-xs font-medium text-[#64756D] transition hover:text-[#0B3D2E]"
                >
                  {showPassword ? "Masquer" : "Afficher"}
                </button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm leading-5 text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0B3D2E] px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#125640] focus:outline-none focus:ring-4 focus:ring-[#0B3D2E]/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Connexion en cours..." : "Se connecter"}
            </button>
          </form>

          <div className="mt-8 border-t border-gray-100 pt-6 text-center">
            <p className="text-sm text-gray-500">
              Vous n'avez pas encore de compte ?
            </p>

            <Link
              href="/register"
              className="mt-2 inline-block text-sm font-semibold text-[#A66B00] transition hover:text-[#0B3D2E] hover:underline"
            >
              Créer un compte
            </Link>
          </div>
        </section>

        <footer className="mt-7 text-center text-xs text-white/60">
          © 2026 MONEYA. Tous droits réservés.
        </footer>
      </div>
    </main>
  );
}

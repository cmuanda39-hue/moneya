
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B3D2E] px-4 py-10">
      <div className="w-full max-w-md">
        <header className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/moneya-logo.webp"
            alt="Logo Moneya"
            width={1536}
            height={1024}
            priority
            className="h-auto w-52 mix-blend-screen"
          />
          <p className="mt-2 text-sm tracking-wide text-white">
            Votre argent, votre sécurité
          </p>
        </header>

        <section className="rounded-2xl bg-white p-7 shadow-xl sm:p-9">
          <h1 className="text-2xl font-semibold text-[#173D30]">
            Bienvenue
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Connectez-vous à votre espace financier.
          </p>

          <form
            className="mt-8 space-y-5"
            onSubmit={(event) => event.preventDefault()}
          >
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-[#24372F]"
              >
                Adresse e-mail
              </label>
              <input
                id="email"
                type="email"
                placeholder="exemple@email.com"
                autoComplete="email"
                required
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#0B7653] focus:ring-2 focus:ring-[#0B7653]/10"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-sm font-medium text-[#24372F]"
                >
                  Mot de passe
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-[#B47713] hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>

              <div className="flex items-center rounded-lg border border-gray-200 focus-within:border-[#0B7653] focus-within:ring-2 focus-within:ring-[#0B7653]/10">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Votre mot de passe"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg px-4 py-3 text-sm text-gray-900 outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="px-4 text-xs font-medium text-gray-500 hover:text-[#0B3D2E]"
                >
                  {showPassword ? "Masquer" : "Afficher"}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#125640]"
            >
              Se connecter
            </button>
          </form>

          <div className="mt-7 border-t border-gray-100 pt-6 text-center">
            <p className="text-sm text-gray-500">
              Vous n'avez pas encore de compte ?
            </p>
            <Link
              href="/register"
              className="mt-2 inline-block text-sm font-semibold text-[#B47713] hover:underline"
            >
              Créer un compte
            </Link>
          </div>
        </section>

        <p className="mt-7 text-center text-xs text-white/60">
          © 2026 MONEYA. Tous droits réservés.
        </p>
      </div>
    </main>
  );
}

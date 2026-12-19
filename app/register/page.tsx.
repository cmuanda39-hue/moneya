
"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

export default function RegisterPage() {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  return (
    <main className="min-h-screen bg-[#0B3D2E] px-4 py-10">
      <div className="mx-auto max-w-3xl">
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
          <h1 className="text-2xl font-semibold text-[#173D30]">
            Créer votre compte
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Renseignez vos informations pour commencer.
          </p>

          <form
            className="mt-8 space-y-6"
            onSubmit={(event) => event.preventDefault()}
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Nom" name="nom" />
              <Field label="Postnom" name="postnom" />
              <Field label="Prénom" name="prenom" />

              <div>
                <label className="mb-2 block text-sm font-medium text-[#24372F]">
                  Sexe
                </label>
                <select
                  name="sexe"
                  required
                  defaultValue=""
                  className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-[#0B7653]"
                >
                  <option value="" disabled>
                    Sélectionner
                  </option>
                  <option value="homme">Homme</option>
                  <option value="femme">Femme</option>
                  <option value="autre">Autre / préfère ne pas préciser</option>
                </select>
              </div>

              <Field label="Métier" name="metier" />
              <div>
                <label
                  htmlFor="dateNaissance"
                  className="mb-2 block text-sm font-medium text-[#24372F]"
                >
                  Date de naissance
                </label>
                <input
                  id="dateNaissance"
                  name="dateNaissance"
                  type="date"
                  required
                  className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-800 outline-none focus:border-[#0B7653]"
                />
              </div>

              <div className="sm:col-span-2">
                <Field
                  label="Adresse e-mail"
                  name="email"
                  type="email"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-sm font-medium text-[#24372F]"
                >
                  Mot de passe
                </label>
                <div className="flex rounded-lg border border-gray-200 focus-within:border-[#0B7653]">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="8 caractères minimum"
                    className="w-full min-w-0 rounded-lg px-4 py-3 text-sm text-gray-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="px-3 text-xs text-gray-500"
                  >
                    {showPassword ? "Masquer" : "Afficher"}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirmation"
                  className="mb-2 block text-sm font-medium text-[#24372F]"
                >
                  Confirmer le mot de passe
                </label>
                <div className="flex rounded-lg border border-gray-200 focus-within:border-[#0B7653]">
                  <input
                    id="confirmation"
                    name="confirmation"
                    type={showConfirmation ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="Répétez le mot de passe"
                    className="w-full min-w-0 rounded-lg px-4 py-3 text-sm text-gray-900 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmation(!showConfirmation)
                    }
                    className="px-3 text-xs text-gray-500"
                  >
                    {showConfirmation ? "Masquer" : "Afficher"}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#125640]"
            >
              Continuer
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-500">
            Vous avez déjà un compte ?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#B47713] hover:underline"
            >
              Se connecter
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

function Field({
  label,
  name,
  type = "text",
}: {
  label: string;
  name: string;
  type?: string;
}) {
  return (
    <div>
      <label
        htmlFor={name}
        className="mb-2 block text-sm font-medium text-[#24372F]"
      >
        {label}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        required
        autoComplete={type === "email" ? "email" : "on"}
        className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-[#0B7653] focus:ring-2 focus:ring-[#0B7653]/10"
      />
    </div>
  );
}

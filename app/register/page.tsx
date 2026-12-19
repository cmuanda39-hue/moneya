"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const nom = String(form.get("nom") || "").trim();
    const postnom = String(form.get("postnom") || "").trim();
    const prenom = String(form.get("prenom") || "").trim();
    const sexe = String(form.get("sexe") || "");
    const metier = String(form.get("metier") || "").trim();
    const dateNaissance = String(form.get("dateNaissance") || "");
    const email = String(form.get("email") || "").trim();
    const password = String(form.get("password") || "");
    const confirmation = String(form.get("confirmation") || "");

    if (password !== confirmation) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    if (new Date(dateNaissance) >= new Date()) {
      setError("La date de naissance doit être dans le passé.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nom,
            postnom,
            prenom,
            sexe,
            metier,
            date_naissance: dateNaissance,
            full_name: `${nom} ${postnom} ${prenom}`.trim(),
          },
          emailRedirectTo: `${window.location.origin}/account-type`,
        },
      });

      if (signupError) throw signupError;

      if (data.session) {
        router.push("/account-type");
        return;
      }

      setSuccess(
        "Votre inscription est enregistrée ! Consultez votre boîte e-mail pour confirmer votre adresse avant de continuer."
      );

      formElement.reset();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue pendant l'inscription."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#0B3D2E] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl">

        <header className="mb-8 flex flex-col items-center text-center">
          <Image
            src="/moneya-logo.webp"
            alt="Logo MONEYA"
            width={1536}
            height={1024}
            priority
            className="h-auto w-48 mix-blend-screen"
          />

          <p className="mt-3 text-sm tracking-wide text-white/90">
            Votre argent, votre sécurité
          </p>
        </header>

        <section className="rounded-3xl border border-white/40 bg-white p-6 shadow-2xl shadow-black/10 sm:p-10">

          <div className="mb-8">
            <div className="mb-3 h-1 w-10 rounded-full bg-[#F5A000]" />

            <h1 className="text-3xl font-semibold tracking-tight text-[#173D30]">
              Créer votre compte
            </h1>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Quelques informations pour commencer à gérer votre argent en toute confiance.
            </p>
          </div>

          <form className="space-y-7" onSubmit={handleSubmit}>

            <div>
              <h2 className="mb-4 text-sm font-semibold text-[#173D30]">
                Informations personnelles
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Nom" name="nom" />
                <Field label="Postnom" name="postnom" />
                <Field label="Prénom" name="prenom" />

                <div>
                  <label
                    htmlFor="sexe"
                    className="mb-2 block text-sm font-medium text-[#24372F]"
                  >
                    Sexe
                  </label>

                  <select
                    id="sexe"
                    name="sexe"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFBFA] px-4 py-3.5 text-sm text-gray-800 outline-none transition focus:border-[#0B7653] focus:bg-white focus:ring-4 focus:ring-[#0B7653]/10"
                  >
                    <option value="" disabled>Sélectionner</option>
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
                    className="w-full rounded-xl border border-gray-200 bg-[#FAFBFA] px-4 py-3.5 text-sm text-gray-800 outline-none transition focus:border-[#0B7653] focus:bg-white focus:ring-4 focus:ring-[#0B7653]/10"
                  />
                </div>
              </div>
            </div>

            <div className="border-t border-gray-100 pt-6">
              <h2 className="mb-4 text-sm font-semibold text-[#173D30]">
                Informations de connexion
              </h2>

              <div className="grid gap-5 sm:grid-cols-2">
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

                  <div className="flex items-center rounded-xl border border-gray-200 bg-[#FAFBFA] transition focus-within:border-[#0B7653] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B7653]/10">
                    <input
                      id="password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      placeholder="8 caractères minimum"
                      className="w-full min-w-0 rounded-xl bg-transparent px-4 py-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="px-3 text-xs font-medium text-[#64756D] hover:text-[#0B3D2E]"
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

                  <div className="flex items-center rounded-xl border border-gray-200 bg-[#FAFBFA] transition focus-within:border-[#0B7653] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#0B7653]/10">
                    <input
                      id="confirmation"
                      name="confirmation"
                      type={showConfirmation ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      placeholder="Répétez le mot de passe"
                      className="w-full min-w-0 rounded-xl bg-transparent px-4 py-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400"
                    />

                    <button
                      type="button"
                      onClick={() => setShowConfirmation(!showConfirmation)}
                      className="px-3 text-xs font-medium text-[#64756D] hover:text-[#0B3D2E]"
                    >
                      {showConfirmation ? "Masquer" : "Afficher"}
                    </button>
                  </div>
                </div>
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

            {success && (
              <p
                role="status"
                className="rounded-xl border border-green-100 bg-green-50 p-3 text-sm leading-5 text-green-800"
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0B3D2E] px-5 py-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#125640] focus:outline-none focus:ring-4 focus:ring-[#0B3D2E]/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Création de votre compte..." : "Continuer"}
            </button>
          </form>

          <div className="mt-8 border-t border-gray-100 pt-6 text-center">
            <p className="text-sm text-gray-500">
              Vous avez déjà  un compte ?
            </p>

            <Link
              href="/login"
              className="mt-2 inline-block text-sm font-semibold text-[#A66B00] transition hover:text-[#0B3D2E] hover:underline"
            >
              Se connecter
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
        className="w-full rounded-xl border border-gray-200 bg-[#FAFBFA] px-4 py-3.5 text-sm text-gray-900 outline-none transition placeholder:text-gray-400 focus:border-[#0B7653] focus:bg-white focus:ring-4 focus:ring-[#0B7653]/10"
      />
    </div>
  );
}

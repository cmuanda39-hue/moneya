
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../../lib/supabase/client";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [message, setMessage] = useState(
    "Vérification de votre adresse e-mail..."
  );
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;

    async function confirmEmail() {
      const url = new URL(window.location.href);
      const code = url.searchParams.get("code");
      const tokenHash = url.searchParams.get("token_hash");
      const type = url.searchParams.get("type");

      try {
        if (code) {
          const { error: exchangeError } =
            await supabase.auth.exchangeCodeForSession(code);

          if (exchangeError) throw exchangeError;
        } else if (
          tokenHash &&
          (type === "signup" || type === "email")
        ) {
          const { error: verifyError } =
            await supabase.auth.verifyOtp({
              token_hash: tokenHash,
              type,
            });

          if (verifyError) throw verifyError;
        } else {
          throw new Error(
            "Lien de confirmation invalide ou expiré. Demandez un nouveau lien."
          );
        }

        const { data, error: sessionError } =
          await supabase.auth.getSession();

        if (sessionError) throw sessionError;

        if (!data.session) {
          throw new Error(
            "Confirmation effectuée, mais session introuvable. Veuillez vous connecter."
          );
        }

        if (!active) return;

        setMessage("Adresse confirmée ! Ouverture de votre espace...");

        router.replace("/account-type");
        router.refresh();
      } catch (err) {
        if (!active) return;

        setError(true);
        setMessage(
          err instanceof Error
            ? err.message
            : "Une erreur est survenue pendant la confirmation."
        );
      }
    }

    confirmEmail();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B3D2E] px-5 py-10">
      <section className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-2xl">
        <Image
          src="/moneya-logo.webp"
          alt="Logo MONEYA"
          width={1536}
          height={1024}
          priority
          className="mx-auto mb-5 h-auto w-36"
        />

        <h1 className="mb-3 text-2xl font-semibold text-[#173D30]">
          Confirmation MONEYA
        </h1>

        <p
          role={error ? "alert" : "status"}
          className={`text-sm leading-6 ${
            error ? "text-red-700" : "text-gray-600"
          }`}
        >
          {message}
        </p>

        {error && (
          <button
            onClick={() => router.replace("/login")}
            className="mt-6 w-full rounded-xl bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#125640]"
          >
            Aller à la connexion
          </button>
        )}
      </section>
    </main>
  );
}

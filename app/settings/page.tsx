"use client";

import { useEffect, useState, type FormEvent } from "react";
import MoneyaLayout from "../../components/MoneyaLayout";
import { supabase } from "../../lib/supabase/client";

type Profile = {
  nom: string;
  postnom: string;
  prenom: string;
  sexe: string;
  metier: string;
  date_naissance: string;
  full_name: string;
  account_type: string;
};

export default function SettingsPage() {
  const [profile, setProfile] = useState<Profile>({
    nom: "",
    postnom: "",
    prenom: "",
    sexe: "",
    metier: "",
    date_naissance: "",
    full_name: "",
    account_type: "",
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;
        if (!authData.user) {
          window.location.href = "/login";
          return;
        }

        setEmail(authData.user.email || "");

        const { data, error: profileError } = await supabase
          .from("profiles")
          .select(
            "nom, postnom, prenom, sexe, metier, date_naissance, full_name, account_type"
          )
          .eq("user_id", authData.user.id)
          .single();

        if (profileError) throw profileError;

        setProfile({
          nom: data.nom || "",
          postnom: data.postnom || "",
          prenom: data.prenom || "",
          sexe: data.sexe || "",
          metier: data.metier || "",
          date_naissance: data.date_naissance || "",
          full_name: data.full_name || "",
          account_type: data.account_type || "",
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger votre profil."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData.user) throw new Error("Session expirée.");

      const fullName =
        `${profile.nom} ${profile.postnom} ${profile.prenom}`.trim();

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          nom: profile.nom,
          postnom: profile.postnom,
          prenom: profile.prenom,
          sexe: profile.sexe,
          metier: profile.metier,
          date_naissance: profile.date_naissance || null,
          full_name: fullName,
        })
        .eq("user_id", authData.user.id);

      if (updateError) throw updateError;

      setProfile((current) => ({ ...current, full_name: fullName }));
      setMessage("Vos informations ont été enregistrées.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur lors de l'enregistrement."
      );
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setSaving(true);

    try {
      const { error: passwordError } = await supabase.auth.updateUser({
        password,
      });

      if (passwordError) throw passwordError;

      setPassword("");
      setConfirmPassword("");
      setMessage("Votre mot de passe a été modifié.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de changer le mot de passe."
      );
    } finally {
      setSaving(false);
    }
  }

  async function logout() {
    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
      return;
    }

    window.location.href = "/login";
  }

  const fieldClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-[#0B3D2E]";

  return (
    <MoneyaLayout
      title="Paramètres"
      subtitle="Gérez vos informations personnelles et la sécurité de votre compte."
      active="settings"
    >
      <div className="mx-auto max-w-5xl">
        {loading ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
            <p className="text-sm text-gray-500">Chargement des paramètres...</p>
          </div>
        ) : (
          <>
            <section
              id="settings-categories"
              className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              <a href="#profile" className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-[#0B3D2E]/40">
                <span className="text-lg text-[#24372F]">◉</span>
                <h2 className="mt-2 font-bold">Mon profil</h2>
                <p className="mt-1 text-xs text-gray-500">Informations personnelles</p>
              </a>
              <a href="#security" className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-[#0B3D2E]/40">
                <span className="text-lg text-[#24372F]">♙</span>
                <h2 className="mt-2 font-bold">Sécurité et confidentialité</h2>
                <p className="mt-1 text-xs text-gray-500">Mot de passe et sécurité</p>
              </a>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">▤</span>
                <h2 className="mt-2 font-bold">Comptes financiers</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">▦</span>
                <h2 className="mt-2 font-bold">Espaces et activités</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">♧</span>
                <h2 className="mt-2 font-bold">Notifications et rappels</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">⚙</span>
                <h2 className="mt-2 font-bold">Préférences</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">▥</span>
                <h2 className="mt-2 font-bold">Rapports et données</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">✧</span>
                <h2 className="mt-2 font-bold">Assistant MONEYA</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
                <span className="text-lg text-[#24372F]">?</span>
                <h2 className="mt-2 font-bold">Aide et assistance</h2>
                <p className="mt-1 text-xs text-gray-500">Bientôt disponible</p>
              </div>
              <a href="#account" className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:border-[#0B3D2E]/40">
                <span className="text-lg text-[#24372F]">◎</span>
                <h2 className="mt-2 font-bold">Gestion du compte</h2>
                <p className="mt-1 text-xs text-gray-500">Informations et déconnexion</p>
              </a>
            </section>

            {error && (
              <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}

            {message && (
              <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                {message}
              </div>
            )}

            <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 id="profile" className="text-lg font-bold">Informations personnelles</h2>
              <p className="mb-6 mt-1 text-sm text-gray-500">
                Modifiez les informations associées à votre profil.
              </p>

              <form onSubmit={saveProfile} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Nom
                    <input
                      className={fieldClass + " mt-2"}
                      value={profile.nom}
                      onChange={(e) =>
                        setProfile({ ...profile, nom: e.target.value })
                      }
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Postnom
                    <input
                      className={fieldClass + " mt-2"}
                      value={profile.postnom}
                      onChange={(e) =>
                        setProfile({ ...profile, postnom: e.target.value })
                      }
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Prénom
                    <input
                      className={fieldClass + " mt-2"}
                      value={profile.prenom}
                      onChange={(e) =>
                        setProfile({ ...profile, prenom: e.target.value })
                      }
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Sexe
                    <select
                      className={fieldClass + " mt-2"}
                      value={profile.sexe}
                      onChange={(e) =>
                        setProfile({ ...profile, sexe: e.target.value })
                      }
                    >
                      <option value="">Non renseigné</option>
                      <option value="Masculin">Masculin</option>
                      <option value="Féminin">Féminin</option>
                    </select>
                  </label>

                  <label className="block text-sm font-medium">
                    Profession
                    <input
                      className={fieldClass + " mt-2"}
                      value={profile.metier}
                      onChange={(e) =>
                        setProfile({ ...profile, metier: e.target.value })
                      }
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Date de naissance
                    <input
                      type="date"
                      className={fieldClass + " mt-2"}
                      value={profile.date_naissance?.slice(0, 10) || ""}
                      onChange={(e) =>
                        setProfile({
                          ...profile,
                          date_naissance: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                <div className="border-t border-gray-100 pt-5">
                  <p className="text-xs text-gray-500">Adresse e-mail du compte</p>
                  <p className="mt-1 text-sm font-semibold">{email}</p>
                  <p className="mt-1 text-xs text-gray-400">
                    L'adresse e-mail ne peut pas être modifiée ici.
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0B3D2E] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#145640] disabled:opacity-50"
                >
                  {saving ? "Enregistrement..." : "Enregistrer les modifications"}
                </button>
              </form>
            </section>

            <section className="mb-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 id="security" className="text-lg font-bold">Sécurité du compte</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">
                Choisissez un nouveau mot de passe pour protéger votre compte.
              </p>

              <form onSubmit={changePassword} className="space-y-4">
                <label className="block text-sm font-medium">
                  Nouveau mot de passe
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    className={fieldClass + " mt-2"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 caractères minimum"
                  />
                </label>

                <label className="block text-sm font-medium">
                  Confirmer le mot de passe
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    className={fieldClass + " mt-2"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Répétez le mot de passe"
                  />
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl border border-[#0B3D2E] px-6 py-3 text-sm font-semibold text-[#0B3D2E] transition hover:bg-[#F0F5F1] disabled:opacity-50"
                >
                  {saving ? "Modification..." : "Modifier le mot de passe"}
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 id="account" className="text-lg font-bold">Votre compte MONEYA</h2>
              <p className="mt-2 text-sm text-gray-500">
                Type de compte :{" "}
                <span className="font-semibold text-[#24372F]">
                  {profile.account_type || "Non renseigné"}
                </span>
              </p>

              <div className="mt-6 border-t border-gray-100 pt-5">
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-xl border border-red-200 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                >
                  Se déconnecter
                </button>
              </div>
            </section>

            <p className="mt-8 text-center text-xs text-gray-400">
              MONEYA — Votre argent, votre sécurité.
            </p>
          </>
        )}
      </div>
    </MoneyaLayout>
  );
}

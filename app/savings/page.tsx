"use client";

import { useEffect, useState, type FormEvent } from "react";
import MoneyaLayout from "../../components/MoneyaLayout";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";
import {
  addLocalSavingsGoal,
  addLocalSavingsMovement,
  getLocalSavings,
  saveSavingsSnapshot,
} from "../../lib/offline/store";
import { syncPendingTransactions } from "../../lib/offline/sync";

type Workspace = { id: string; name: string };

type Goal = {
  id: string;
  workspace_id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  currency: string;
  target_date: string | null;
};

type Movement = {
  id: string;
  goal_id: string;
  movement_type: "deposit" | "withdrawal";
  amount: number;
  created_at: string;
};

function money(value: number, currency: string) {
  return `${Number(value).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  })} ${currency === "CDF" ? "FC" : "$"}`;
}

export default function SavingsPage() {
  const router = useRouter();

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [targetDate, setTargetDate] = useState("");
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [online, setOnline] = useState(true);

  function makeId() {
    return typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  async function loadData() {
    setError("");
    const { data: sessionData } = await supabase.auth.getSession();
    const currentUserId = sessionData.session?.user?.id;
    if (!currentUserId) {
      router.replace("/login");
      return;
    }
    setUserId(currentUserId);

    if (typeof navigator !== "undefined") setOnline(navigator.onLine);

    if (typeof navigator !== "undefined" && navigator.onLine) {
      try {
        const { data: memberships, error: memberError } = await supabase
          .from("workspace_members")
          .select("workspace_id")
          .eq("user_id", currentUserId);
        if (memberError) throw memberError;
        const ids = [...new Set((memberships || []).map((m) => m.workspace_id))];

        if (!ids.length) {
          setWorkspaces([]);
          setGoals([]);
          setMovements([]);
          setLoading(false);
          return;
        }

        const [{ data: spaces, error: spacesError }, { data: saved, error: savedError }] =
          await Promise.all([
            supabase.from("workspaces").select("id, name").in("id", ids),
            supabase.from("savings_goals").select("*").in("workspace_id", ids)
              .order("created_at", { ascending: false }),
          ]);
        if (spacesError) throw spacesError;
        if (savedError) throw savedError;

        const loadedGoals = ((saved || []) as Goal[]).map((goal) => ({
          ...goal,
          saved_amount: Number(goal.saved_amount || 0),
          created_at: (goal as Goal & { created_at?: string }).created_at || new Date().toISOString(),
        }));
        const goalIds = loadedGoals.map((goal) => goal.id);
        let loadedMovements: Movement[] = [];
        if (goalIds.length) {
          const { data, error: movementError } = await supabase
            .from("savings_movements")
            .select("id, goal_id, movement_type, amount, created_at")
            .in("goal_id", goalIds).order("created_at", { ascending: false });
          if (movementError) throw movementError;
          loadedMovements = (data || []) as Movement[];
        }

        setWorkspaces(spaces || []);
        setGoals(loadedGoals);
        setMovements(loadedMovements);
        setWorkspaceId((current) => current || spaces?.[0]?.id || "");
        await saveSavingsSnapshot(
          currentUserId,
          loadedGoals as (Goal & { created_at: string })[],
          loadedMovements
        );
        setLoading(false);
        return;
      } catch (onlineError) {
        // Si le réseau ou Supabase échoue, utiliser le dernier instantané local.
        console.warn("Chargement Épargne en ligne impossible, lecture locale.", onlineError);
      }
    }

    try {
      const local = await getLocalSavings(currentUserId);
      const localGoals = local.goals.map((goal) => ({
        id: goal.id,
        workspace_id: goal.workspace_id,
        name: goal.name,
        target_amount: goal.target_amount,
        saved_amount: goal.saved_amount,
        currency: goal.currency,
        target_date: goal.target_date,
      }));
      const localMovements = local.movements.map((movement) => ({
        id: movement.id,
        goal_id: movement.goal_id,
        movement_type: movement.movement_type,
        amount: movement.amount,
        created_at: movement.created_at,
      })) as Movement[];
      setWorkspaces(local.workspaces);
      setGoals(localGoals);
      setMovements(localMovements);
      setWorkspaceId((current) => current || local.workspaces[0]?.id || "");
      if (!local.workspaces.length && !local.goals.length) {
        setError("Aucune donnée d'épargne n'est encore enregistrée sur cet appareil. Connectez-vous à Internet une première fois.");
      }
    } catch (localError) {
      setError(localError instanceof Error ? localError.message : "Impossible de lire les données locales.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData().catch((e) => {
      setError(e.message || "Impossible de charger les données.");
      setLoading(false);
    });

    const handleOnline = async () => {
      setOnline(true);
      try {
        const { data } = await supabase.auth.getSession();
        const id = data.session?.user?.id;
        if (id) await syncPendingTransactions(id);
      } catch (e) {
        console.warn("Synchronisation Épargne en attente.", e);
      }
      await loadData();
    };
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  async function createGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError("");
    if (!workspaceId || !name.trim() || Number(target) <= 0) {
      setError("Complétez le nom, l'espace et le montant cible.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const currentUserId = data.session?.user?.id || userId;
      if (!currentUserId) throw new Error("Session locale introuvable. Connectez-vous d'abord avec Internet.");
      const now = new Date().toISOString();
      await addLocalSavingsGoal(currentUserId, {
        id: makeId(),
        workspace_id: workspaceId,
        name: name.trim(),
        target_amount: Number(target),
        saved_amount: 0,
        currency,
        target_date: targetDate || null,
        created_at: now,
      });
      setName("");
      setTarget("");
      setTargetDate("");
      await loadData();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const result = await syncPendingTransactions(currentUserId);
        setMessage(result.pending
          ? "Objectif enregistré sur cet appareil. Synchronisation en attente."
          : "Objectif créé et synchronisé avec succès.");
        if (!result.pending) await loadData();
      } else {
        setMessage("Objectif enregistré sur cet appareil. Il sera synchronisé au retour d'Internet.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'enregistrer l'objectif.");
    } finally {
      setBusy(false);
    }
  }

  async function changeSavings(goal: Goal, direction: "deposit" | "withdrawal") {
    setMessage("");
    setError("");
    const amount = Number(amounts[goal.id]);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Saisissez un montant valide.");
      return;
    }
    if (direction === "withdrawal" && amount > Number(goal.saved_amount)) {
      setError("Le retrait dépasse le montant économisé.");
      return;
    }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const currentUserId = data.session?.user?.id || userId;
      if (!currentUserId) throw new Error("Session locale introuvable. Connectez-vous d'abord avec Internet.");
      await addLocalSavingsMovement(currentUserId, {
        id: makeId(),
        goal_id: goal.id,
        movement_type: direction,
        amount,
        created_at: new Date().toISOString(),
      });
      setAmounts((old) => ({ ...old, [goal.id]: "" }));
      await loadData();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        const result = await syncPendingTransactions(currentUserId);
        setMessage(result.pending
          ? "Mouvement enregistré sur cet appareil. Synchronisation en attente."
          : direction === "deposit" ? "Dépôt enregistré avec succès." : "Retrait enregistré avec succès.");
        if (!result.pending) await loadData();
      } else {
        setMessage("Mouvement enregistré sur cet appareil. Il sera synchronisé au retour d'Internet.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible d'enregistrer le mouvement.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <MoneyaLayout
      title="Épargne"
      subtitle="Préparez vos projets, un objectif à la fois."
      active="savings"
    >
      <div className="mx-auto max-w-5xl">

        {!online && (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            Mode hors connexion : vos objectifs et mouvements sont enregistrés sur cet appareil et seront synchronisés au retour d'Internet.
          </p>
        )}

        {message && (
          <p className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">
            {message}
          </p>
        )}

        {error && (
          <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}

        <section className="mb-8 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-bold">Créer un objectif</h2>

          {workspaces.length === 0 && !loading ? (
            <p className="text-sm text-gray-500">
              Aucun espace financier disponible. Vérifiez votre compte.
            </p>
          ) : (
            <form onSubmit={createGoal} className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Nom de l'objectif
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Acheter une voiture"
                  className="mt-2 w-full rounded-xl border border-gray-200 p-3"
                  required
                />
              </label>

              <label className="text-sm font-medium">
                Espace financier
                <select
                  value={workspaceId}
                  onChange={(e) => setWorkspaceId(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white p-3"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-medium">
                Montant cible
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="Ex. 1000"
                  className="mt-2 w-full rounded-xl border border-gray-200 p-3"
                  required
                />
              </label>

              <label className="text-sm font-medium">
                Devise
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-gray-200 bg-white p-3"
                >
                  <option value="USD">USD ($)</option>
                  <option value="CDF">CDF (FC)</option>
                </select>
              </label>

              <label className="text-sm font-medium">
                Date souhaitée (facultatif)
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-gray-200 p-3"
                />
              </label>

              <div className="flex items-end">
                <button
                  disabled={busy || loading || !workspaces.length}
                  className="w-full rounded-xl bg-[#0b3d2e] px-5 py-3 font-semibold text-white disabled:opacity-50"
                >
                  {busy ? "Enregistrement..." : "Créer mon objectif"}
                </button>
              </div>
            </form>
          )}
        </section>

        <section>
          <h2 className="mb-4 text-xl font-bold">Mes objectifs</h2>

          {loading ? (
            <p className="text-gray-500">Chargement...</p>
          ) : goals.length === 0 ? (
            <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center text-gray-500">
              Vous n'avez pas encore d'objectif. Créez-en un pour commencer à
              épargner.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {goals.map((goal) => {
                const progress = Math.min(
                  100,
                  Math.max(
                    0,
                    (Number(goal.saved_amount) / Number(goal.target_amount)) *
                      100
                  )
                );

                const goalMovements = movements.filter(
                  (movement) => movement.goal_id === goal.id
                );

                return (
                  <article
                    key={goal.id}
                    className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-lg font-bold">{goal.name}</h3>
                      <span className="rounded-full bg-[#edf3ef] px-3 py-1 text-xs font-semibold text-[#0b3d2e]">
                        {goal.currency}
                      </span>
                    </div>

                    <div className="mt-5 flex justify-between text-sm">
                      <span className="text-gray-500">Déjà économisé</span>
                      <strong>
                        {money(Number(goal.saved_amount), goal.currency)}
                      </strong>
                    </div>

                    <div className="mt-1 flex justify-between text-sm">
                      <span className="text-gray-500">Objectif</span>
                      <strong>
                        {money(Number(goal.target_amount), goal.currency)}
                      </strong>
                    </div>

                    <div className="mt-4 h-3 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-[#0b3d2e] transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <p className="mt-2 text-right text-xs font-semibold text-[#0b3d2e]">
                      {progress.toFixed(1)} % atteint
                    </p>

                    {goal.target_date && (
                      <p className="mt-2 text-xs text-gray-500">
                        Date souhaitée :{" "}
                        {new Date(
                          goal.target_date + "T00:00:00"
                        ).toLocaleDateString("fr-FR")}
                      </p>
                    )}

                    <div className="mt-5 flex gap-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={amounts[goal.id] || ""}
                        onChange={(e) =>
                          setAmounts((old) => ({
                            ...old,
                            [goal.id]: e.target.value,
                          }))
                        }
                        placeholder="Montant"
                        className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm"
                      />

                      <button
                        disabled={busy}
                        onClick={() => changeSavings(goal, "deposit")}
                        className="rounded-xl bg-[#0b3d2e] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                      >
                        Ajouter
                      </button>

                      <button
                        disabled={busy}
                        onClick={() => changeSavings(goal, "withdrawal")}
                        className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                      >
                        Retirer
                      </button>
                    </div>

                    <div className="mt-6 border-t border-gray-100 pt-5">
                      <h4 className="mb-3 text-sm font-bold">
                        Historique des mouvements
                      </h4>

                      {goalMovements.length === 0 ? (
                        <p className="text-xs text-gray-400">
                          Aucun mouvement enregistré pour le moment.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {goalMovements.map((movement) => (
                            <div
                              key={movement.id}
                              className="flex items-center justify-between gap-3 text-sm"
                            >
                              <div>
                                <p className="font-medium">
                                  {movement.movement_type === "deposit"
                                    ? "Dépôt"
                                    : "Retrait"}
                                </p>
                                <p className="text-xs text-gray-400">
                                  {new Date(
                                    movement.created_at
                                  ).toLocaleString("fr-FR")}
                                </p>
                              </div>

                              <strong
                                className={
                                  movement.movement_type === "deposit"
                                    ? "text-[#0b3d2e]"
                                    : "text-red-600"
                                }
                              >
                                {movement.movement_type === "deposit"
                                  ? "+"
                                  : "−"}
                                {money(
                                  Number(movement.amount),
                                  goal.currency
                                )}
                              </strong>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-10 text-center text-xs text-gray-400">
          MONEYA vous aide à suivre votre argent. MONEYA n'est pas une banque.
        </p>
      </div>
    </MoneyaLayout>
  );
}

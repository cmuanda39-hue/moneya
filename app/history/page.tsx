"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MoneyaLayout from "../../components/MoneyaLayout";
import { supabase } from "../../lib/supabase/client";
import { saveDashboardSnapshot, getLocalDashboard, addLocalTransaction, updateLocalTransaction, deleteLocalTransaction } from "../../lib/offline/store";
import { syncPendingTransactions } from "../../lib/offline/sync";

type Transaction = {
  id: string;
  workspace_id: string;
  account_id: string;
  transaction_type: "income" | "expense";
  amount: number;
  category: string | null;
  description: string | null;
  transaction_date: string;
  payment_method: string | null;
};

type Account = {
  id: string;
  workspace_id: string;
  name: string;
  currency: string;
};

type Workspace = {
  id: string;
  name: string;
};

function today() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function money(value: number, currency: string) {
  const amount = Math.abs(value).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });

  return currency === "CDF" ? `${amount} FC` : `${amount} $`;
}

function formatDate(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString("fr-FR");
}

export default function HistoryPage() {
  const router = useRouter();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [userId, setUserId] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");

  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [currency, setCurrency] = useState("all");
  const [accountFilter, setAccountFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");

  const [formType, setFormType] = useState<"income" | "expense">("expense");
  const [formAccountId, setFormAccountId] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formPayment, setFormPayment] = useState("cash");
  const [formError, setFormError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();
      if (sessionError) throw sessionError;

      const user = sessionData.session?.user;
      if (!user) {
        router.replace("/login");
        return;
      }
      setUserId(user.id);

      const loadFromLocal = async () => {
        const local = await getLocalDashboard(user.id);
        if (!local.profile || local.workspaces.length === 0) {
          throw new Error(
            "Aucune donnée n'est encore enregistrée sur cet appareil. Connecte-toi à Internet une première fois pour charger ton compte."
          );
        }

        setWorkspaces(local.workspaces.map((item) => ({
          id: item.id,
          name: item.name,
        })));
        setAccounts(local.accounts.map((item) => ({
          id: item.id,
          workspace_id: item.workspace_id,
          name: item.name,
          currency: item.currency,
        })));
        setTransactions(local.transactions as Transaction[]);
        setWorkspaceId((previous) =>
          local.workspaces.some((item) => item.id === previous)
            ? previous
            : local.workspaces[0]?.id || ""
        );
        setFormAccountId((previous) =>
          local.accounts.some((item) => item.id === previous)
            ? previous
            : local.accounts[0]?.id || ""
        );
        setConnectionMessage("Mode hors connexion : les opérations sont conservées sur cet appareil.");
      };

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await loadFromLocal();
        return;
      }

      try {
        const [profileResult, membershipResult] = await Promise.all([
          supabase
            .from("profiles")
            .select("nom, prenom, full_name, account_type")
            .eq("user_id", user.id)
            .single(),
          supabase
            .from("workspace_members")
            .select("workspace_id")
            .eq("user_id", user.id),
        ]);

        if (profileResult.error) throw profileResult.error;
        if (membershipResult.error) throw membershipResult.error;

        const ids = [
          ...new Set((membershipResult.data || []).map((item) => item.workspace_id)),
        ];
        if (!ids.length) throw new Error("Aucun espace financier trouvé.");

        const [workspaceResult, accountResult, transactionResult] =
          await Promise.all([
            supabase
              .from("workspaces")
              .select("id, name, kind, sector")
              .in("id", ids),
            supabase
              .from("financial_accounts")
              .select("id, workspace_id, name, currency, initial_balance")
              .in("workspace_id", ids),
            supabase
              .from("financial_transactions")
              .select("id, workspace_id, account_id, transaction_type, amount, category, description, transaction_date, payment_method")
              .in("workspace_id", ids)
              .order("transaction_date", { ascending: false }),
          ]);

        if (workspaceResult.error) throw workspaceResult.error;
        if (accountResult.error) throw accountResult.error;
        if (transactionResult.error) throw transactionResult.error;

        await saveDashboardSnapshot({
          userId: user.id,
          profile: { ...profileResult.data, user_id: user.id },
          workspaces: workspaceResult.data || [],
          accounts: accountResult.data || [],
          transactions: transactionResult.data || [],
        });
        const cached = await getLocalDashboard(user.id);

        const loadedWorkspaces = cached.workspaces;
        const loadedAccounts = cached.accounts;
        setWorkspaces(loadedWorkspaces.map((item) => ({
          id: item.id,
          name: item.name,
        })));
        setAccounts(loadedAccounts.map((item) => ({
          id: item.id,
          workspace_id: item.workspace_id,
          name: item.name,
          currency: item.currency,
        })));
        setTransactions(cached.transactions as Transaction[]);
        setWorkspaceId((previous) =>
          loadedWorkspaces.some((item) => item.id === previous)
            ? previous
            : loadedWorkspaces[0]?.id || ""
        );
        setFormAccountId((previous) =>
          loadedAccounts.some((item) => item.id === previous)
            ? previous
            : loadedAccounts[0]?.id || ""
        );
        setConnectionMessage("");
        void syncPendingTransactions(user.id).catch(() => undefined);
      } catch {
        await loadFromLocal();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur de chargement des données."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    setFormDate(today());
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!userId) return;

    const handleOnline = () => {
      setConnectionMessage("Connexion rétablie : synchronisation en cours…");
      void syncPendingTransactions(userId)
        .then((result) => {
          setConnectionMessage(
            result.pending
              ? "Connexion rétablie. Des opérations restent en attente."
              : "Connexion rétablie : toutes les opérations sont synchronisées."
          );
          void loadData();
        })
        .catch(() => {
          setConnectionMessage("La synchronisation sera retentée automatiquement.");
        });
    };

    const handleOffline = () => {
      setConnectionMessage("Mode hors connexion : les changements seront synchronisés au retour d’Internet.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [userId, loadData]);

  const currentAccounts = useMemo(
    () => accounts.filter((account) => account.workspace_id === workspaceId),
    [accounts, workspaceId]
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();

    return transactions.filter((item) => {
      const account = accounts.find((a) => a.id === item.account_id);

      const searchableText = [
        item.description || "",
        item.category || "",
        item.payment_method || "",
        String(item.amount),
      ]
        .join(" ")
        .toLowerCase();

      const date = item.transaction_date.slice(0, 10);

      return (
        item.workspace_id === workspaceId &&
        (!query || searchableText.includes(query)) &&
        (type === "all" || item.transaction_type === type) &&
        (currency === "all" || account?.currency === currency) &&
        (accountFilter === "all" || item.account_id === accountFilter) &&
        (!dateFrom || date >= dateFrom) &&
        (!dateTo || date <= dateTo)
      );
    });
  }, [
    transactions,
    accounts,
    workspaceId,
    search,
    type,
    currency,
    accountFilter,
    dateFrom,
    dateTo,
  ]);

  const totals = useMemo(() => {
    const result = {
      USD: { income: 0, expense: 0 },
      CDF: { income: 0, expense: 0 },
    };

    visible.forEach((item) => {
      const account = accounts.find((a) => a.id === item.account_id);
      const curr = account?.currency === "CDF" ? "CDF" : "USD";

      if (item.transaction_type === "income") {
        result[curr].income += Number(item.amount);
      } else {
        result[curr].expense += Number(item.amount);
      }
    });

    return result;
  }, [visible, accounts]);

  function resetForm() {
    setEditingId("");
    setFormType("expense");
    setFormAccountId(currentAccounts[0]?.id || "");
    setFormAmount("");
    setFormCategory("");
    setFormDescription("");
    setFormDate(today());
    setFormPayment("cash");
    setFormError("");
  }

  function openNewForm(transactionType: "income" | "expense") {
    setEditingId("");
    setFormType(transactionType);
    setFormAccountId(currentAccounts[0]?.id || "");
    setFormAmount("");
    setFormCategory("");
    setFormDescription("");
    setFormDate(today());
    setFormPayment("cash");
    setFormError("");
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function openEditForm(item: Transaction) {
    setEditingId(item.id);
    setFormType(item.transaction_type);
    setFormAccountId(item.account_id);
    setFormAmount(String(item.amount));
    setFormCategory(item.category || "");
    setFormDescription(item.description || "");
    setFormDate(item.transaction_date.slice(0, 10));
    setFormPayment(item.payment_method || "cash");
    setFormError("");
    setError("");
    setSuccess("");
    setShowForm(true);

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setFormError("");
    setError("");
    setSuccess("");

    const amount = Number(formAmount);
    const account = currentAccounts.find(
      (item) => item.id === formAccountId
    );

    if (!account) {
      setFormError("Sélectionne un compte financier valide.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Le montant doit être supérieur à zéro.");
      return;
    }

    if (!formCategory.trim()) {
      setFormError("Indique la catégorie de cette opération.");
      return;
    }

    if (!formDate) {
      setFormError("Indique la date de l'opération.");
      return;
    }

    setSaving(true);

    const operation = {
      workspace_id: workspaceId,
      account_id: formAccountId,
      transaction_type: formType,
      amount,
      category: formCategory.trim(),
      description: formDescription.trim() || null,
      transaction_date: formDate,
      payment_method: formPayment,
    };

    try {
      if (!userId) {
        throw new Error("Session locale introuvable. Connecte-toi une première fois avec Internet.");
      }

      if (editingId) {
        await updateLocalTransaction(userId, editingId, operation);
      } else {
        await addLocalTransaction(userId, {
          id: crypto.randomUUID(),
          ...operation,
        });
      }

      const local = await getLocalDashboard(userId);
      setTransactions(local.transactions as Transaction[]);

      let pending = true;
      try {
        const result = await syncPendingTransactions(userId);
        pending = result.pending;
        const refreshed = await getLocalDashboard(userId);
        setTransactions(refreshed.transactions as Transaction[]);
      } catch {
        // La modification est déjà enregistrée localement.
      }

      setSuccess(
        pending
          ? "Opération enregistrée sur cet appareil. Synchronisation en attente."
          : editingId
            ? "Opération modifiée et synchronisée."
            : "Opération enregistrée et synchronisée."
      );
      setShowForm(false);
      resetForm();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer cette opération."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(item: Transaction) {
    const label =
      item.description || item.category || "cette opération";

    const confirmed = window.confirm(
      `Veux-tu vraiment supprimer « ${label} » ? Cette action est définitive.`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setSuccess("");

    try {
      if (!userId) {
        throw new Error("Session locale introuvable. Connecte-toi une première fois avec Internet.");
      }

      await deleteLocalTransaction(userId, item.id);
      const local = await getLocalDashboard(userId);
      setTransactions(local.transactions as Transaction[]);

      let pending = true;
      try {
        const result = await syncPendingTransactions(userId);
        pending = result.pending;
        const refreshed = await getLocalDashboard(userId);
        setTransactions(refreshed.transactions as Transaction[]);
      } catch {
        // La suppression est déjà appliquée localement.
      }

      setSuccess(
        pending
          ? "Opération supprimée de cet appareil. Suppression en attente de synchronisation."
          : "Opération supprimée et synchronisée."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer cette opération."
      );
    } finally {
      setDeletingId("");
    }
  }

  function clearFilters() {
    setSearch("");
    setType("all");
    setCurrency("all");
    setAccountFilter("all");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <MoneyaLayout
      title="Gestion financière"
      subtitle="Suivez, contrôlez et gérez toutes vos opérations."
      active="history"
    >
      <div className="mx-auto max-w-6xl space-y-6">
        {/* ESPACE FINANCIER */}

        {workspaces.length > 0 && (
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <label className="mb-2 block text-sm font-semibold text-[#173D30]">
              Espace financier
            </label>

            <select
              value={workspaceId}
              onChange={(event) => {
                setWorkspaceId(event.target.value);
                setShowForm(false);
                setSuccess("");
                setError("");
              }}
              className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E] sm:max-w-md"
            >
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>
                  {workspace.name}
                </option>
              ))}
            </select>
          </section>
        )}

        {/* MESSAGES */}

        {error && (
          <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-green-100 bg-green-50 p-4 text-sm text-green-800">
            {success}
          </div>
        )}

        {/* ACTIONS */}

        <section className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#173D30]">
              Entrées et dépenses
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Enregistre et contrôle les mouvements de ton activité.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openNewForm("income")}
              disabled={!workspaceId || currentAccounts.length === 0}
              className="rounded-xl bg-[#16835B] px-4 py-3 text-sm font-semibold text-white hover:bg-[#116B49] disabled:opacity-50"
            >
              + Nouvelle entrée
            </button>

            <button
              type="button"
              onClick={() => openNewForm("expense")}
              disabled={!workspaceId || currentAccounts.length === 0}
              className="rounded-xl bg-[#C45B50] px-4 py-3 text-sm font-semibold text-white hover:bg-[#A94840] disabled:opacity-50"
            >
              + Nouvelle dépense
            </button>
          </div>
        </section>

        {/* FORMULAIRE D'AJOUT / MODIFICATION */}

        {showForm && (
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#173D30]">
                  {editingId ? "Modifier l'opération" : "Nouvelle opération"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Tous les champs marqués doivent être renseignés.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
              >
                Fermer
              </button>
            </div>

            <form onSubmit={saveTransaction} className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setFormType("income")}
                  className={`rounded-xl border p-4 text-left transition ${
                    formType === "income"
                      ? "border-green-600 bg-green-50 text-green-800"
                      : "border-gray-200 text-gray-600"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    Entrée d'argent
                  </span>
                  <span className="mt-1 block text-xs opacity-75">
                    Vente, prestation, recette...
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormType("expense")}
                  className={`rounded-xl border p-4 text-left transition ${
                    formType === "expense"
                      ? "border-red-500 bg-red-50 text-red-800"
                      : "border-gray-200 text-gray-600"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    Dépense
                  </span>
                  <span className="mt-1 block text-xs opacity-75">
                    Achat, loyer, transport...
                  </span>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Compte financier *
                  </label>
                  <select
                    required
                    value={formAccountId}
                    onChange={(event) => setFormAccountId(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  >
                    <option value="">Choisir un compte</option>
                    {currentAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.name} — {account.currency}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Montant *
                  </label>
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={formAmount}
                    onChange={(event) => setFormAmount(event.target.value)}
                    placeholder="Ex. : 150"
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Catégorie *
                  </label>
                  <input
                    required
                    value={formCategory}
                    onChange={(event) => setFormCategory(event.target.value)}
                    placeholder={
                      formType === "income"
                        ? "Ex. : Vente de marchandises"
                        : "Ex. : Achat de marchandises"
                    }
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Mode de paiement *
                  </label>
                  <select
                    value={formPayment}
                    onChange={(event) => setFormPayment(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  >
                    <option value="cash">Espèces</option>
                    <option value="mobile">Mobile Money</option>
                    <option value="bank">Banque</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Date de l'opération *
                  </label>
                  <input
                    required
                    type="date"
                    value={formDate}
                    onChange={(event) => setFormDate(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Description
                  </label>
                  <input
                    value={formDescription}
                    onChange={(event) =>
                      setFormDescription(event.target.value)
                    }
                    placeholder="Détails complémentaires..."
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-[#0B3D2E] px-5 py-3 font-semibold text-white hover:bg-[#124C3B] disabled:opacity-50 sm:w-auto"
              >
                {saving
                  ? "Enregistrement..."
                  : editingId
                    ? "Enregistrer les modifications"
                    : "Enregistrer l'opération"}
              </button>
            </form>
          </section>
        )}

        {/* INDICATEURS USD */}

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-[#173D30]">
              Synthèse financière
            </h2>
            <span className="text-xs text-gray-500">
              Selon les filtres actifs
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {(["USD", "CDF"] as const).map((curr) => {
              const income = totals[curr].income;
              const expense = totals[curr].expense;
              const net = income - expense;

              return (
                <div
                  key={curr}
                  className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-bold text-[#173D30]">
                      Trésorerie {curr}
                    </h3>
                    <span className="rounded-lg bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                      {curr}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-xs text-gray-500">Entrées</p>
                      <p className="mt-2 text-sm font-bold text-[#16835B]">
                        {money(income, curr)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Dépenses</p>
                      <p className="mt-2 text-sm font-bold text-[#C45B50]">
                        {money(expense, curr)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Solde net</p>
                      <p
                        className={`mt-2 text-sm font-bold ${
                          net >= 0 ? "text-[#173D30]" : "text-[#C45B50]"
                        }`}
                      >
                        {net < 0 ? "− " : ""}
                        {money(net, curr)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* FILTRES */}

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[#173D30]">
                Recherche et filtres
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Affine les opérations à consulter.
              </p>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-semibold text-[#0B7653] hover:underline"
            >
              Réinitialiser les filtres
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une opération..."
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            />

            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Toutes les opérations</option>
              <option value="income">Entrées uniquement</option>
              <option value="expense">Dépenses uniquement</option>
            </select>

            <select
              value={currency}
              onChange={(event) => setCurrency(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Toutes les devises</option>
              <option value="USD">USD uniquement</option>
              <option value="CDF">CDF uniquement</option>
            </select>

            <select
              value={accountFilter}
              onChange={(event) => setAccountFilter(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Tous les comptes</option>
              {currentAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name}
                </option>
              ))}
            </select>

            <div>
              <label className="mb-1 block text-xs text-gray-500">
                Du
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-gray-500">
                Au
              </label>
              <input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) => setDateTo(event.target.value)}
                className="w-full rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#0B3D2E]"
              />
            </div>
          </div>
        </section>

        {/* LISTE DES OPERATIONS */}

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#173D30]">
                Journal des opérations
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Historique détaillé de ton activité financière.
              </p>
            </div>

            <span className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-600">
              {visible.length} opération(s)
            </span>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">
              Chargement des opérations...
            </p>
          ) : visible.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-gray-100 text-xl text-gray-400">
                ◷
              </div>
              <p className="font-semibold text-gray-700">
                Aucune opération trouvée
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Modifie tes filtres ou enregistre ta première opération.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {visible.map((item) => {
                const account = accounts.find(
                  (a) => a.id === item.account_id
                );
                const income = item.transaction_type === "income";

                return (
                  <article
                    key={item.id}
                    className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${
                          income
                            ? "bg-green-50 text-[#16835B]"
                            : "bg-red-50 text-[#C45B50]"
                        }`}
                      >
                        {income ? "+" : "−"}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-gray-800">
                          {item.description ||
                            item.category ||
                            (income ? "Entrée" : "Dépense")}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatDate(item.transaction_date)}
                          {" · "}
                          {item.category || "Sans catégorie"}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {account?.name || "Compte"}
                          {" · "}
                          {item.payment_method === "cash"
                            ? "Espèces"
                            : item.payment_method === "mobile"
                              ? "Mobile Money"
                              : item.payment_method === "bank"
                                ? "Banque"
                                : item.payment_method || "Non précisé"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <p
                        className={`whitespace-nowrap text-sm font-bold ${
                          income ? "text-[#16835B]" : "text-[#C45B50]"
                        }`}
                      >
                        {income ? "+" : "−"}
                        {money(
                          Number(item.amount),
                          account?.currency || "USD"
                        )}
                      </p>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          title="Modifier"
                          className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:border-[#0B7653] hover:text-[#0B7653]"
                        >
                          Modifier
                        </button>

                        <button
                          type="button"
                          onClick={() => deleteTransaction(item)}
                          disabled={deletingId === item.id}
                          title="Supprimer"
                          className="rounded-lg border border-red-100 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingId === item.id
                            ? "Suppression..."
                            : "Supprimer"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="pb-6 text-center text-xs text-gray-400">
          MONEYA vous aide à suivre votre argent. MONEYA n'est pas une banque.
        </p>
      </div>
    </MoneyaLayout>
  );
}



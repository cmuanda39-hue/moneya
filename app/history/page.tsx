"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MoneyaLayout from "../../components/MoneyaLayout";
import { supabase } from "../../lib/supabase/client";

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
      const { data: auth, error: authError } = await supabase.auth.getUser();

      if (authError) throw authError;

      const user = auth.user;

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data: memberships, error: membershipError } = await supabase
        .from("workspace_members")
        .select("workspace_id")
        .eq("user_id", user.id);

      if (membershipError) throw membershipError;

      const ids = [
        ...new Set((memberships || []).map((item) => item.workspace_id)),
      ];

      if (!ids.length) {
        throw new Error("Aucun espace financier trouvÃ©.");
      }

      const [workspaceResult, accountResult, transactionResult] =
        await Promise.all([
          supabase.from("workspaces").select("id, name").in("id", ids),

          supabase
            .from("financial_accounts")
            .select("id, workspace_id, name, currency")
            .in("workspace_id", ids),

          supabase
            .from("financial_transactions")
            .select(
              "id, workspace_id, account_id, transaction_type, amount, category, description, transaction_date, payment_method"
            )
            .in("workspace_id", ids)
            .order("transaction_date", { ascending: false }),
        ]);

      if (workspaceResult.error) throw workspaceResult.error;
      if (accountResult.error) throw accountResult.error;
      if (transactionResult.error) throw transactionResult.error;

      const loadedWorkspaces = workspaceResult.data || [];
      const loadedAccounts = accountResult.data || [];

      setWorkspaces(loadedWorkspaces);
      setAccounts(loadedAccounts);
      setTransactions(transactionResult.data || []);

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
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Erreur de chargement des donnÃ©es."
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    setFormDate(today());
    loadData();
  }, [loadData]);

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
      setFormError("SÃ©lectionne un compte financier valide.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Le montant doit Ãªtre supÃ©rieur Ã  zÃ©ro.");
      return;
    }

    if (!formCategory.trim()) {
      setFormError("Indique la catÃ©gorie de cette opÃ©ration.");
      return;
    }

    if (!formDate) {
      setFormError("Indique la date de l'opÃ©ration.");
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
      if (editingId) {
        const { error: updateError } = await supabase
          .from("financial_transactions")
          .update(operation)
          .eq("id", editingId)
          .eq("workspace_id", workspaceId);

        if (updateError) throw updateError;

        setSuccess("OpÃ©ration modifiÃ©e avec succÃ¨s.");
      } else {
        const { error: insertError } = await supabase
          .from("financial_transactions")
          .insert(operation);

        if (insertError) throw insertError;

        setSuccess("OpÃ©ration enregistrÃ©e avec succÃ¨s.");
      }

      setShowForm(false);
      resetForm();
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer cette opÃ©ration."
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteTransaction(item: Transaction) {
    const label =
      item.description || item.category || "cette opÃ©ration";

    const confirmed = window.confirm(
      `Veux-tu vraiment supprimer Â« ${label} Â» ? Cette action est dÃ©finitive.`
    );

    if (!confirmed) return;

    setDeletingId(item.id);
    setError("");
    setSuccess("");

    try {
      const { error: deleteError } = await supabase
        .from("financial_transactions")
        .delete()
        .eq("id", item.id)
        .eq("workspace_id", workspaceId);

      if (deleteError) throw deleteError;

      setSuccess("OpÃ©ration supprimÃ©e.");
      setTransactions((previous) =>
        previous.filter((transaction) => transaction.id !== item.id)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de supprimer cette opÃ©ration."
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
      title="Gestion financiÃ¨re"
      subtitle="Suivez, contrÃ´lez et gÃ©rez toutes vos opÃ©rations."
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
              EntrÃ©es et dÃ©penses
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Enregistre et contrÃ´le les mouvements de ton activitÃ©.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => openNewForm("income")}
              disabled={!workspaceId || currentAccounts.length === 0}
              className="rounded-xl bg-[#16835B] px-4 py-3 text-sm font-semibold text-white hover:bg-[#116B49] disabled:opacity-50"
            >
              + Nouvelle entrÃ©e
            </button>

            <button
              type="button"
              onClick={() => openNewForm("expense")}
              disabled={!workspaceId || currentAccounts.length === 0}
              className="rounded-xl bg-[#C45B50] px-4 py-3 text-sm font-semibold text-white hover:bg-[#A94840] disabled:opacity-50"
            >
              + Nouvelle dÃ©pense
            </button>
          </div>
        </section>

        {/* FORMULAIRE D'AJOUT / MODIFICATION */}

        {showForm && (
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#173D30]">
                  {editingId ? "Modifier l'opÃ©ration" : "Nouvelle opÃ©ration"}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Tous les champs marquÃ©s doivent Ãªtre renseignÃ©s.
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
                    EntrÃ©e d'argent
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
                    DÃ©pense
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
                        {account.name} â€” {account.currency}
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
                    CatÃ©gorie *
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
                    <option value="cash">EspÃ¨ces</option>
                    <option value="mobile">Mobile Money</option>
                    <option value="bank">Banque</option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Date de l'opÃ©ration *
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
                    placeholder="DÃ©tails complÃ©mentaires..."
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
                    : "Enregistrer l'opÃ©ration"}
              </button>
            </form>
          </section>
        )}

        {/* INDICATEURS USD */}

        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold text-[#173D30]">
              SynthÃ¨se financiÃ¨re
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
                      TrÃ©sorerie {curr}
                    </h3>
                    <span className="rounded-lg bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
                      {curr}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <p className="text-xs text-gray-500">EntrÃ©es</p>
                      <p className="mt-2 text-sm font-bold text-[#16835B]">
                        {money(income, curr)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">DÃ©penses</p>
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
                        {net < 0 ? "âˆ’ " : ""}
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
                Affine les opÃ©rations Ã  consulter.
              </p>
            </div>

            <button
              type="button"
              onClick={clearFilters}
              className="text-sm font-semibold text-[#0B7653] hover:underline"
            >
              RÃ©initialiser les filtres
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Rechercher une opÃ©ration..."
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            />

            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Toutes les opÃ©rations</option>
              <option value="income">EntrÃ©es uniquement</option>
              <option value="expense">DÃ©penses uniquement</option>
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
                Journal des opÃ©rations
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Historique dÃ©taillÃ© de ton activitÃ© financiÃ¨re.
              </p>
            </div>

            <span className="rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-600">
              {visible.length} opÃ©ration(s)
            </span>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">
              Chargement des opÃ©rations...
            </p>
          ) : visible.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-gray-100 text-xl text-gray-400">
                â—·
              </div>
              <p className="font-semibold text-gray-700">
                Aucune opÃ©ration trouvÃ©e
              </p>
              <p className="mt-2 text-sm text-gray-500">
                Modifie tes filtres ou enregistre ta premiÃ¨re opÃ©ration.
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
                        {income ? "+" : "âˆ’"}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-gray-800">
                          {item.description ||
                            item.category ||
                            (income ? "EntrÃ©e" : "DÃ©pense")}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatDate(item.transaction_date)}
                          {" Â· "}
                          {item.category || "Sans catÃ©gorie"}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {account?.name || "Compte"}
                          {" Â· "}
                          {item.payment_method === "cash"
                            ? "EspÃ¨ces"
                            : item.payment_method === "mobile"
                              ? "Mobile Money"
                              : item.payment_method === "bank"
                                ? "Banque"
                                : item.payment_method || "Non prÃ©cisÃ©"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <p
                        className={`whitespace-nowrap text-sm font-bold ${
                          income ? "text-[#16835B]" : "text-[#C45B50]"
                        }`}
                      >
                        {income ? "+" : "âˆ’"}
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
          MONEYA vous aide Ã  suivre votre argent. MONEYA n'est pas une banque.
        </p>
      </div>
    </MoneyaLayout>
  );
}



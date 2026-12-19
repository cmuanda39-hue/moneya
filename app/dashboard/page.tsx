"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";

type Workspace = {
  id: string;
  name: string;
  kind: "personal" | "company";
};

type Account = {
  id: string;
  workspace_id: string;
  name: string;
  currency: string;
  initial_balance: number;
};

type Transaction = {
  id: string;
  workspace_id: string;
  account_id: string;
  transaction_type: "income" | "expense";
  amount: number;
  category: string | null;
  description: string | null;
  transaction_date: string;
  payment_method?: string | null;
};

function money(value: number, currency: string) {
  const formatted = Math.abs(value).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });
  return currency === "CDF" ? `${formatted} FC` : `${formatted} $`;
}

export default function DashboardPage() {
  const router = useRouter();

  const [name, setName] = useState("Utilisateur");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [monthStart, setMonthStart] = useState<Date | null>(null);
  const [transactionType, setTransactionType] = useState<"income" | "expense">("expense");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [transactionDate, setTransactionDate] = useState("");
  const [description, setDescription] = useState("");
  const [savingTransaction, setSavingTransaction] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError) throw authError;

        if (!authData.user) {
          router.replace("/login");
          return;
        }

        const user = authData.user;

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("prenom, full_name, account_type")
          .eq("user_id", user.id)
          .single();

        if (profileError) throw profileError;

        if (!profile.account_type) {
          router.replace("/account-type");
          return;
        }

        const displayName =
          profile.prenom ||
          profile.full_name ||
          user.email?.split("@")[0] ||
          "Utilisateur";

        const { data: memberships, error: membershipError } =
          await supabase
            .from("workspace_members")
            .select("workspace_id")
            .eq("user_id", user.id);

        if (membershipError) throw membershipError;

        const workspaceIds = [
          ...new Set((memberships || []).map((item) => item.workspace_id)),
        ];

        if (workspaceIds.length === 0) {
          throw new Error(
            "Aucun espace financier n'est associé à votre compte."
          );
        }

        const { data: workspaceData, error: workspaceError } =
          await supabase
            .from("workspaces")
            .select("id, name, kind")
            .in("id", workspaceIds);

        if (workspaceError) throw workspaceError;

        const { data: accountData, error: accountError } =
          await supabase
            .from("financial_accounts")
            .select("id, workspace_id, name, currency, initial_balance")
            .in("workspace_id", workspaceIds);

        if (accountError) throw accountError;

        const { data: transactionData, error: transactionError } =
          await supabase
            .from("financial_transactions")
            .select(
              "id, workspace_id, account_id, transaction_type, amount, category, description, transaction_date, payment_method"
            )
            .in("workspace_id", workspaceIds)
            .order("transaction_date", { ascending: false });

        if (transactionError) throw transactionError;

        if (cancelled) return;

        setName(displayName);
        setWorkspaces(workspaceData || []);
        setAccounts(accountData || []);
        setTransactions(transactionData || []);
        setActiveWorkspace(workspaceData?.[0]?.id || "");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Impossible de charger votre tableau de bord."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [router]);


  useEffect(() => {
    const now = new Date();
    setMonthStart(new Date(now.getFullYear(), now.getMonth(), 1));
    setTransactionDate(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
  }, []);
  const currentWorkspace = workspaces.find(
    (workspace) => workspace.id === activeWorkspace
  );

  const currentAccounts = accounts.filter(
    (account) => account.workspace_id === activeWorkspace
  );

  const currentTransactions = transactions.filter(
    (transaction) => transaction.workspace_id === activeWorkspace
  );

  const stats = useMemo(() => {
    const currencies = ["USD", "CDF"];


    return currencies.map((currency) => {
      const currencyAccounts = currentAccounts.filter(
        (account) => account.currency === currency
      );

      const initial = currencyAccounts.reduce(
        (sum, account) => sum + Number(account.initial_balance || 0),
        0
      );

      const accountIds = new Set(currencyAccounts.map((account) => account.id));

      const allOperations = currentTransactions.filter(
        (transaction) => accountIds.has(transaction.account_id)
      );

      const income = allOperations
        .filter((transaction) => transaction.transaction_type === "income")
        .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

      const expenses = allOperations
        .filter((transaction) => transaction.transaction_type === "expense")
        .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

      const nextMonth = monthStart
        ? new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1)
        : null;

      const monthlyOperations = allOperations.filter(
        (transaction) =>
          monthStart !== null &&
          nextMonth !== null &&
          new Date(transaction.transaction_date) >= monthStart &&
          new Date(transaction.transaction_date) < nextMonth
      );

      const monthlyIncome = monthlyOperations
        .filter((transaction) => transaction.transaction_type === "income")
        .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

      const monthlyExpenses = monthlyOperations
        .filter((transaction) => transaction.transaction_type === "expense")
        .reduce((sum, transaction) => sum + Number(transaction.amount), 0);

      return {
        currency,
        balance: initial + income - expenses,
        income: monthlyIncome,
        expenses: monthlyExpenses,
        remaining: monthlyIncome - monthlyExpenses,
      };
    });
  }, [currentAccounts, currentTransactions, monthStart]);


  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setFormSuccess("");

    const accountId = selectedAccountId || currentAccounts[0]?.id;
    const account = currentAccounts.find((item) => item.id === accountId);
    const numericAmount = Number(amount);

    if (!account) {
      setFormError("Aucun compte disponible dans cet espace.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Entre un montant valide supérieur à zéro.");
      return;
    }
    if (!category.trim()) {
      setFormError("Indique une catégorie pour cette opération.");
      return;
    }
    if (!transactionDate) {
      setFormError("Choisis la date de l'opération.");
      return;
    }

    setSavingTransaction(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        throw new Error("Ta session a expiré. Reconnecte-toi.");
      }

      const { data, error: insertError } = await supabase
        .from("financial_transactions")
        .insert({
          workspace_id: activeWorkspace,
          account_id: account.id,
          transaction_type: transactionType,
          amount: numericAmount,
          category: category.trim(),
          description: description.trim() || null,
          transaction_date: transactionDate,
          payment_method: paymentMethod,
          created_by: authData.user.id
        })
        .select("id, workspace_id, account_id, transaction_type, amount, category, description, transaction_date, payment_method")
        .single();

      if (insertError) throw insertError;

      setTransactions((previous) =>
        [data as Transaction, ...previous.filter((item) => item.id !== data.id)]
          .sort((a, b) =>
            new Date(b.transaction_date).getTime() -
            new Date(a.transaction_date).getTime()
          )
      );

      setAmount("");
      setCategory("");
      setDescription("");
      setFormSuccess("Opération enregistrée avec succès.");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Impossible d'enregistrer cette opération."
      );
    } finally {
      setSavingTransaction(false);
    }
  }
  async function logout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B3D2E] text-white">
        <p className="text-sm">Chargement de votre espace MONEYA...</p>
      </main>
    );
  }

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0B3D2E] px-5">
        <div className="w-full max-w-md rounded-2xl bg-white p-7 text-center">
          <h1 className="text-xl font-semibold text-[#173D30]">
            Espace indisponible
          </h1>
          <p className="mt-3 text-sm text-red-600">{error}</p>
          <button
            onClick={() => router.refresh()}
            className="mt-6 rounded-lg bg-[#0B3D2E] px-5 py-3 text-sm font-semibold text-white"
          >
            Réessayer
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F5F7F5] text-[#24372F]">
      <div className="flex min-h-screen">
        <aside className="hidden w-64 shrink-0 flex-col bg-[#0B3D2E] px-6 py-7 text-white md:flex">
          <Image
            src="/moneya-logo.webp"
            alt="MONEYA"
            width={1536}
            height={1024}
            className="mb-10 h-auto w-36 mix-blend-screen"
            priority
          />

          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-white/50">
            Menu principal
          </p>

          <nav className="space-y-2">
            <div className="rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold">
              <span className="mr-3">▦</span> Tableau de bord
            </div>
            <div className="rounded-xl px-4 py-3 text-sm text-white/65">
              <span className="mr-3">↗</span> Entrées
            </div>
            <div className="rounded-xl px-4 py-3 text-sm text-white/65">
              <span className="mr-3">↙</span> Sorties
            </div>
            <div className="rounded-xl px-4 py-3 text-sm text-white/65">
              <span className="mr-3">◷</span> Historique
            </div>
            <div className="rounded-xl px-4 py-3 text-sm text-white/65">
              <span className="mr-3">◇</span> Épargne
            </div>
            <div className="rounded-xl px-4 py-3 text-sm text-white/65">
              <span className="mr-3">⚙</span> Paramètres
            </div>
          </nav>

          <div className="mt-auto border-t border-white/15 pt-5">
            <p className="text-xs text-white/55">Connecté en tant que</p>
            <p className="mt-1 truncate text-sm font-medium">{name}</p>
            <button
              onClick={logout}
              className="mt-4 text-sm text-[#F5A000] hover:underline"
            >
              Se déconnecter
            </button>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-gray-200 bg-white px-5 py-4 sm:px-8">
            <div>
              <p className="text-xs text-gray-500">Votre espace financier</p>
              <h1 className="mt-1 text-lg font-semibold text-[#173D30]">
                Tableau de bord
              </h1>
            </div>
            <button
              onClick={logout}
              className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-600 md:hidden"
            >
              Déconnexion
            </button>
            <div className="hidden h-10 w-10 items-center justify-center rounded-full bg-[#0B3D2E] text-sm font-semibold text-white md:flex">
              {name.charAt(0).toUpperCase()}
            </div>
          </header>

          <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-9">
            <div className="mb-7">
              <p className="text-sm text-gray-500">Bonjour,</p>
              <h2 className="mt-1 text-2xl font-semibold text-[#173D30]">
                {name} <span className="text-[#F5A000]">!</span>
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Voici un aperçu de votre situation financière.
              </p>
            </div>

            {workspaces.length > 1 && (
              <div className="mb-7 flex flex-wrap gap-2">
                {workspaces.map((workspace) => (
                  <button
                    key={workspace.id}
                    onClick={() => { setActiveWorkspace(workspace.id); setSelectedAccountId(""); }}
                    className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                      activeWorkspace === workspace.id
                        ? "bg-[#0B3D2E] text-white"
                        : "border border-gray-200 bg-white text-gray-600 hover:border-[#0B7653]"
                    }`}
                  >
                    {workspace.kind === "personal" ? "Personnel" : workspace.name}
                  </button>
                ))}
              </div>
            )}

            <div className="mb-5">
              <p className="text-sm font-semibold text-[#173D30]">
                {currentWorkspace?.kind === "personal"
                  ? "Espace personnel"
                  : currentWorkspace?.name || "Votre espace"}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Vos devises sont affichées séparément.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {stats.map((stat) => (
                <article
                  key={stat.currency}
                  className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-gray-500">
                      Solde disponible · {stat.currency}
                    </p>
                    <span className="rounded-lg bg-[#F5A000]/10 px-3 py-1.5 text-xs font-semibold text-[#A66A00]">
                      {stat.currency}
                    </span>
                  </div>
                  <p className="mt-4 text-3xl font-semibold tracking-tight text-[#173D30]">
                    {money(stat.balance, stat.currency)}
                  </p>
                  <div className="mt-6 grid grid-cols-2 gap-4 border-t border-gray-100 pt-5">
                    <div>
                      <p className="text-xs text-gray-500">Entrées du mois</p>
                      <p className="mt-2 text-base font-semibold text-[#16835B]">
                        + {money(stat.income, stat.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Sorties du mois</p>
                      <p className="mt-2 text-base font-semibold text-[#C45B50]">
                        − {money(stat.expenses, stat.currency)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 rounded-xl bg-[#F5F7F5] px-4 py-3">
                    <p className="text-xs text-gray-500">
                      Reste du mois
                    </p>
                    <p className="mt-1 font-semibold text-[#173D30]">
                      {money(stat.remaining, stat.currency)}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <section className="mt-8 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="mb-6">
                <h3 className="font-semibold text-[#173D30]">Nouvelle opération</h3>
                <p className="mt-1 text-xs text-gray-500">
                  Enregistre une entrée ou une dépense dans ton espace.
                </p>
              </div>

              <form onSubmit={saveTransaction} className="space-y-5">
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTransactionType("income")}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      transactionType === "income"
                        ? "border-[#16835B] bg-[#EAF5EF] text-[#16835B]"
                        : "border-gray-200 text-gray-500"
                    }`}
                  >
                    + Entrée
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransactionType("expense")}
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      transactionType === "expense"
                        ? "border-[#C45B50] bg-[#FBF0EF] text-[#C45B50]"
                        : "border-gray-200 text-gray-500"
                    }`}
                  >
                    − Dépense
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Compte</label>
                    <select
                      value={selectedAccountId || currentAccounts[0]?.id || ""}
                      onChange={(event) => setSelectedAccountId(event.target.value)}
                      required
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none focus:border-[#0B3D2E]"
                    >
                      {currentAccounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.name} — {account.currency}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Montant</label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(event) => setAmount(event.target.value)}
                      placeholder="Ex. : 150"
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Catégorie</label>
                    <input
                      type="text"
                      required
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                      placeholder={transactionType === "income" ? "Ex. : Salaire, Vente" : "Ex. : Transport, Nourriture"}
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Mode de paiement</label>
                    <select
                      value={paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                    >
                      <option value="cash">Espèces</option>
                      <option value="mobile">Mobile Money</option>
                      <option value="bank">Banque</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Date</label>
                    <input
                      type="date"
                      required
                      value={transactionDate}
                      onChange={(event) => setTransactionDate(event.target.value)}
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">Description (facultatif)</label>
                    <input
                      type="text"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Ajouter une précision..."
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                    />
                  </div>
                </div>

                {formError && (
                  <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{formError}</p>
                )}
                {formSuccess && (
                  <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">{formSuccess}</p>
                )}

                <button
                  type="submit"
                  disabled={savingTransaction || currentAccounts.length === 0}
                  className="w-full rounded-xl bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#124C3B] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingTransaction ? "Enregistrement..." : "Enregistrer l'opération"}
                </button>
              </form>
            </section>
            <section className="mt-8 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-[#173D30]">
                    Dernières opérations
                  </h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Vos cinq opérations les plus récentes
                  </p>
                </div>
                <span className="text-xs text-gray-400">Historique</span>
              </div>

              {currentTransactions.length === 0 ? (
                <div className="py-12 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F5F7F5] text-xl text-[#0B3D2E]">
                    ◷
                  </div>
                  <p className="mt-4 text-sm font-medium text-[#173D30]">
                    Aucune opération pour le moment
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Vos opérations apparaîtront ici dès leur enregistrement.
                  </p>
                </div>
              ) : (
                <div className="mt-5 divide-y divide-gray-100">
                  {currentTransactions.slice(0, 5).map((transaction) => {
                    const account = currentAccounts.find(
                      (item) => item.id === transaction.account_id
                    );
                    const isIncome = transaction.transaction_type === "income";

                    return (
                      <div
                        key={transaction.id}
                        className="flex items-center justify-between gap-3 py-4"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[#24372F]">
                            {transaction.description ||
                              transaction.category ||
                              (isIncome ? "Entrée d'argent" : "Dépense")}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {new Date(transaction.transaction_date).toLocaleDateString("fr-FR")}
                            {account ? ` · ${account.name}` : ""}
                          </p>
                        </div>
                        <p className={`shrink-0 text-sm font-semibold ${
                          isIncome ? "text-[#16835B]" : "text-[#C45B50]"
                        }`}>
                          {isIncome ? "+" : "−"}{" "}
                          {money(Number(transaction.amount), account?.currency || "USD")}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <p className="mt-8 text-center text-xs text-gray-400">
              MONEYA vous aide à suivre votre argent. MONEYA n'est pas une banque.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
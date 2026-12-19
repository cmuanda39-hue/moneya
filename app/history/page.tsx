"use client";

import { useEffect, useMemo, useState } from "react";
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

function money(value: number, currency: string) {
  const amount = Math.abs(value).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });
  return currency === "CDF" ? `${amount} FC` : `${amount} $`;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadHistory() {
      try {
        const { data: auth } = await supabase.auth.getUser();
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

        const ids = [...new Set((memberships || []).map((m) => m.workspace_id))];

        if (!ids.length) throw new Error("Aucun espace financier trouvé.");

        const [workspaceResult, accountResult, transactionResult] =
          await Promise.all([
            supabase.from("workspaces").select("id, name").in("id", ids),
            supabase
              .from("financial_accounts")
              .select("id, workspace_id, name, currency")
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

        if (cancelled) return;

        setWorkspaces(workspaceResult.data || []);
        setAccounts(accountResult.data || []);
        setTransactions(transactionResult.data || []);
        setWorkspaceId(workspaceResult.data?.[0]?.id || "");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Erreur de chargement.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const visible = useMemo(() => {
    return transactions.filter((item) => {
      const account = accounts.find((a) => a.id === item.account_id);
      const text = `${item.description || ""} ${item.category || ""}`.toLowerCase();

      return (
        item.workspace_id === workspaceId &&
        (!search || text.includes(search.toLowerCase())) &&
        (type === "all" || item.transaction_type === type) &&
        (currency === "all" || account?.currency === currency)
      );
    });
  }, [transactions, accounts, workspaceId, search, type, currency]);

  const totalIncome = visible
    .filter((t) => t.transaction_type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalExpense = visible
    .filter((t) => t.transaction_type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  return (
    <MoneyaLayout
      title="Historique"
      subtitle="Toutes vos opérations financières."
      active="history"
    >
      <div className="mx-auto max-w-5xl">
        {workspaces.length > 1 && (
          <section className="mb-5 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <label className="mb-2 block text-sm font-semibold">Espace financier</label>
            <select
              value={workspaceId}
              onChange={(e) => setWorkspaceId(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              {workspaces.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </section>
        )}

        {error && (
          <p className="mb-5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        <section className="mb-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total des entrées filtrées</p>
            <p className="mt-2 text-2xl font-bold text-[#16835B]">
              {totalIncome.toLocaleString("fr-FR")}
            </p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total des dépenses filtrées</p>
            <p className="mt-2 text-2xl font-bold text-[#C45B50]">
              {totalExpense.toLocaleString("fr-FR")}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
          <div className="grid gap-3 md:grid-cols-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher une opération..."
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Toutes les opérations</option>
              <option value="income">Entrées</option>
              <option value="expense">Dépenses</option>
            </select>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="rounded-xl border border-gray-200 bg-white p-3 text-sm outline-none focus:border-[#0B3D2E]"
            >
              <option value="all">Toutes les devises</option>
              <option value="USD">USD</option>
              <option value="CDF">CDF</option>
            </select>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Opérations enregistrées</h2>
            <span className="text-xs text-gray-500">{visible.length} résultat(s)</span>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-gray-500">Chargement...</p>
          ) : visible.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-500">Aucune opération trouvée.</p>
          ) : (
            <div className="mt-4 divide-y divide-gray-100">
              {visible.map((item) => {
                const account = accounts.find((a) => a.id === item.account_id);
                const income = item.transaction_type === "income";

                return (
                  <article
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {item.description || item.category || (income ? "Entrée" : "Dépense")}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {new Date(item.transaction_date).toLocaleDateString("fr-FR")}
                        {" · "}{item.category || "Sans catégorie"}
                        {" · "}{account?.name || "Compte"}
                        {item.payment_method ? ` · ${item.payment_method}` : ""}
                      </p>
                    </div>
                    <p className={`text-sm font-bold ${income ? "text-[#16835B]" : "text-[#C45B50]"}`}>
                      {income ? "+" : "−"} {money(Number(item.amount), account?.currency || "USD")}
                    </p>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <p className="mt-8 text-center text-xs text-gray-400">
          MONEYA vous aide à suivre votre argent. MONEYA n'est pas une banque.
        </p>
      </div>
    </MoneyaLayout>
  );
}

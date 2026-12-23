
"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabase/client";
import MoneyaLayout from "../../components/MoneyaLayout";
import SmartGreeting from "../../components/SmartGreeting";
import { saveDashboardSnapshot, getLocalDashboard, addLocalTransaction, createLocalWorkspace } from "../../lib/offline/store";
import { syncPendingTransactions } from "../../lib/offline/sync";

type Workspace = {
  id: string;
  name: string;
  kind: "personal" | "company";
  sector: string | null;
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

type SectorCategories = {
  income: string[];
  expense: string[];
};

const companySectors = [
  "Commerce et boutique",
  "Restauration, bar et traiteur",
  "Photographie et vidéo",
  "Graphisme, design et impression",
  "École et formation",
  "Comptabilité, conseil et services",
  "Santé (pharmacie, clinique, cabinet)",
  "Agriculture et élevage",
  "Transport et logistique (taxi, moto, camion)",
  "Construction et bâtiment",
  "Beauté et bien-être (salon, coiffure)",
  "Informatique et technologie (cybercafé, réparation, développement)",
  "Église, association et ONG",
  "Immobilier et location",
  "Événementiel et hôtellerie",
  "Autre",
];

const genericCategories: SectorCategories = {
  income: [
    "Vente de produits",
    "Vente de services",
    "Acompte client",
    "Autre recette",
  ],
  expense: [
    "Achat de stock",
    "Salaires",
    "Transport",
    "Loyer",
    "Électricité et eau",
    "Communication",
    "Taxes et impôts",
    "Entretien et réparations",
    "Autre charge",
  ],
};

const companySectorCategories: Record<string, SectorCategories> = {
  "Commerce et boutique": {
    income: [
      "Vente de produits",
      "Vente de services",
      "Acompte client",
      "Remboursement fournisseur",
      "Autre recette",
    ],
    expense: [
      "Achat de stock",
      "Transport de marchandises",
      "Salaires",
      "Loyer",
      "Électricité et eau",
      "Communication",
      "Taxes et impôts",
      "Entretien et réparations",
      "Autre charge",
    ],
  },

  "Restauration, bar et traiteur": {
    income: [
      "Vente de repas",
      "Vente de boissons",
      "Commande événementielle",
      "Livraison",
      "Acompte client",
      "Autre recette",
    ],
    expense: [
      "Achat de denrées alimentaires",
      "Achat de boissons",
      "Gaz et charbon",
      "Salaires",
      "Loyer",
      "Électricité et eau",
      "Emballages",
      "Livraison",
      "Entretien et réparations",
      "Autre charge",
    ],
  },

  "Photographie et vidéo": {
    income: [
      "Séance photo",
      "Prestation vidéo",
      "Couverture événement",
      "Retouche photo",
      "Location de matériel",
      "Acompte client",
      "Autre recette",
    ],
    expense: [
      "Achat de matériel",
      "Accessoires photo et vidéo",
      "Logiciels",
      "Transport",
      "Maintenance du matériel",
      "Publicité",
      "Salaires",
      "Loyer",
      "Autre charge",
    ],
  },

  "Graphisme, design et impression": {
    income: [
      "Création graphique",
      "Impression",
      "Prestation design",
      "Conception de logo",
      "Acompte client",
      "Autre recette",
    ],
    expense: [
      "Encre et consommables",
      "Papier et supports",
      "Logiciels",
      "Maintenance des machines",
      "Transport",
      "Salaires",
      "Loyer",
      "Communication",
      "Autre charge",
    ],
  },

  "École et formation": {
    income: [
      "Frais scolaires",
      "Frais d'inscription",
      "Formation",
      "Frais d'examen",
      "Autre recette",
    ],
    expense: [
      "Salaires des enseignants",
      "Fournitures scolaires",
      "Matériel pédagogique",
      "Loyer",
      "Électricité et eau",
      "Entretien",
      "Communication",
      "Autre charge",
    ],
  },

  "Comptabilité, conseil et services": {
    income: [
      "Honoraires",
      "Consultation",
      "Prestation de service",
      "Formation",
      "Acompte client",
      "Autre recette",
    ],
    expense: [
      "Déplacements",
      "Logiciels professionnels",
      "Salaires",
      "Loyer",
      "Communication",
      "Fournitures de bureau",
      "Taxes et impôts",
      "Autre charge",
    ],
  },

  "Santé (pharmacie, clinique, cabinet)": {
    income: [
      "Consultation",
      "Soins médicaux",
      "Vente de médicaments",
      "Analyses médicales",
      "Autre recette",
    ],
    expense: [
      "Achat de médicaments",
      "Fournitures médicales",
      "Matériel médical",
      "Salaires",
      "Loyer",
      "Hygiène et désinfection",
      "Électricité et eau",
      "Entretien",
      "Autre charge",
    ],
  },

  "Agriculture et élevage": {
    income: [
      "Vente de récoltes",
      "Vente d'animaux",
      "Vente de produits agricoles",
      "Vente de produits d'élevage",
      "Autre recette",
    ],
    expense: [
      "Semences",
      "Engrais",
      "Aliments pour bétail",
      "Soins vétérinaires",
      "Main-d'œuvre",
      "Transport",
      "Matériel agricole",
      "Entretien",
      "Autre charge",
    ],
  },

  "Transport et logistique (taxi, moto, camion)": {
    income: [
      "Courses",
      "Livraisons",
      "Location de véhicule",
      "Transport de colis",
      "Transport de marchandises",
      "Autre recette",
    ],
    expense: [
      "Carburant",
      "Entretien du véhicule",
      "Réparations",
      "Péages",
      "Assurances",
      "Salaires et chauffeurs",
      "Stationnement",
      "Documents et autorisations",
      "Autre charge",
    ],
  },

  "Construction et bâtiment": {
    income: [
      "Travaux de chantier",
      "Acompte client",
      "Prestation de construction",
      "Rénovation",
      "Autre recette",
    ],
    expense: [
      "Matériaux de construction",
      "Main-d'œuvre",
      "Transport",
      "Location de matériel",
      "Équipements",
      "Sécurité du chantier",
      "Entretien",
      "Autre charge",
    ],
  },

  "Beauté et bien-être (salon, coiffure)": {
    income: [
      "Coiffure",
      "Soins esthétiques",
      "Vente de produits",
      "Prestation beauté",
      "Autre recette",
    ],
    expense: [
      "Produits de beauté",
      "Matériel professionnel",
      "Loyer",
      "Eau et électricité",
      "Salaires",
      "Entretien",
      "Communication",
      "Autre charge",
    ],
  },

  "Informatique et technologie (cybercafé, réparation, développement)": {
    income: [
      "Réparation informatique",
      "Vente de matériel",
      "Abonnement",
      "Prestation informatique",
      "Développement logiciel",
      "Impression et saisie",
      "Autre recette",
    ],
    expense: [
      "Pièces informatiques",
      "Achat d'équipements",
      "Logiciels",
      "Internet",
      "Maintenance",
      "Transport",
      "Salaires",
      "Électricité",
      "Autre charge",
    ],
  },

  "Église, association et ONG": {
    income: [
      "Dons",
      "Cotisations",
      "Dîmes",
      "Collectes",
      "Subventions",
      "Autre recette",
    ],
    expense: [
      "Projets et activités",
      "Aide sociale",
      "Organisation d'événements",
      "Entretien des locaux",
      "Frais de fonctionnement",
      "Transport",
      "Communication",
      "Autre charge",
    ],
  },

  "Immobilier et location": {
    income: [
      "Loyers",
      "Commissions immobilières",
      "Frais de gestion",
      "Dépôt de garantie reçu",
      "Autre recette",
    ],
    expense: [
      "Réparations",
      "Entretien immobilier",
      "Taxes immobilières",
      "Charges communes",
      "Frais de gestion",
      "Commission",
      "Autre charge",
    ],
  },

  "Événementiel et hôtellerie": {
    income: [
      "Réservation de chambres",
      "Location de salle",
      "Restauration",
      "Décoration événementielle",
      "Organisation d'événement",
      "Acompte client",
      "Autre recette",
    ],
    expense: [
      "Linge et blanchisserie",
      "Nettoyage",
      "Achat de denrées",
      "Décoration",
      "Personnel",
      "Maintenance",
      "Électricité et eau",
      "Communication",
      "Autre charge",
    ],
  },

  "Autre": genericCategories,
};

function trend(
  now: number,
  before: number
): { text: string; up: boolean } | null {
  if (before <= 0) return null;
  const pct = Math.round(((now - before) / before) * 100);

  return {
    text: `${pct >= 0 ? "▲ +" : "▼ "}${pct} % vs mois dernier`,
    up: pct >= 0,
  };
}

function money(value: number, currency: string) {
  const formatted = Math.abs(value).toLocaleString("fr-FR", {
    maximumFractionDigits: 2,
  });

  return currency === "CDF" ? `${formatted} FC` : `${formatted} $`;
}

export default function DashboardPage() {
  const router = useRouter();

  const [name, setName] = useState("Utilisateur");
  const [accountType, setAccountType] = useState("");
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [activeWorkspace, setActiveWorkspace] = useState("");
  const [userId, setUserId] = useState("");
  const [connectionMessage, setConnectionMessage] = useState("");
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

  const [savingSector, setSavingSector] = useState(false);
  const [sectorError, setSectorError] = useState("");
  const [sectorMessage, setSectorMessage] = useState("");

  // Gestion des espaces d'entreprise
  const [showCreateWorkspace, setShowCreateWorkspace] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [workspaceMessage, setWorkspaceMessage] = useState("");
  const [analyticsPeriod, setAnalyticsPeriod] = useState<"7" | "30" | "90">("30");

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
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

        if (cancelled) return;
        setUserId(user.id);

        const loadFromLocal = async () => {
          const local = await getLocalDashboard(user.id);
          if (!local.profile || local.workspaces.length === 0) {
            throw new Error(
              "Aucune donnée n'est encore enregistrée sur cet appareil. Connecte-toi à Internet une première fois pour charger ton compte."
            );
          }

          const profile = local.profile;
          setAccountType(profile.account_type || "");
          const displayName =
            [profile.prenom, profile.nom].filter(Boolean).join(" ").trim() ||
            profile.full_name ||
            user.email?.split("@")[0] ||
            "Utilisateur";

          if (!profile.account_type) {
            router.replace("/account-type");
            return;
          }

          if (cancelled) return;
          setName(displayName);
          setWorkspaces(local.workspaces as Workspace[]);
          setAccounts(local.accounts as Account[]);
          setTransactions(local.transactions as Transaction[]);
          setActiveWorkspace((previous) =>
            local.workspaces.some((item) => item.id === previous)
              ? previous
              : local.workspaces[0]?.id || ""
          );
          setConnectionMessage("Mode hors connexion : tes données sont enregistrées sur cet appareil.");
        };

        if (typeof navigator !== "undefined" && !navigator.onLine) {
          await loadFromLocal();
          return;
        }

        try {
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("nom, prenom, full_name, account_type")
            .eq("user_id", user.id)
            .single();
          if (profileError) throw profileError;

          if (!profile.account_type) {
            router.replace("/account-type");
            return;
          }

          setAccountType(profile.account_type);

          const displayName =
            [profile.prenom, profile.nom].filter(Boolean).join(" ").trim() ||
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
            throw new Error("Aucun espace financier n'est associé à votre compte.");
          }

          const { data: workspaceData, error: workspaceError } =
            await supabase
              .from("workspaces")
              .select("id, name, kind, sector")
              .in("id", workspaceIds);
          if (workspaceError) throw workspaceError;

          const { data: accountData, error: accountError } =
            await supabase
              .from("financial_accounts")
              .select("id, workspace_id, name, account_kind, currency, initial_balance, description")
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

          await saveDashboardSnapshot({
            userId: user.id,
            profile: { ...profile, user_id: user.id },
            workspaces: workspaceData || [],
            accounts: accountData || [],
            transactions: transactionData || [],
          });
          const cached = await getLocalDashboard(user.id);

          setName(displayName);
          setWorkspaces(cached.workspaces as Workspace[]);
          setAccounts(cached.accounts as Account[]);
          setTransactions(cached.transactions as Transaction[]);
          setActiveWorkspace((previous) =>
            cached.workspaces.some((item) => item.id === previous)
              ? previous
              : cached.workspaces[0]?.id || ""
          );
          setConnectionMessage("");
          void syncPendingTransactions(user.id).catch(() => undefined);
        } catch {
          await loadFromLocal();
        }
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

    void loadDashboard();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!userId) return;

    const handleOnline = () => {
      setConnectionMessage("Connexion rétablie : synchronisation des données…");
      void syncPendingTransactions(userId)
        .then((result) => {
          setConnectionMessage(
            result.pending
              ? "Connexion rétablie. Certaines opérations restent en attente de synchronisation."
              : "Connexion rétablie : toutes les opérations sont synchronisées."
          );
        })
        .catch(() => {
          setConnectionMessage("Connexion rétablie, mais la synchronisation reste en attente.");
        });
    };

    const handleOffline = () => {
      setConnectionMessage("Mode hors connexion : tes nouvelles opérations seront synchronisées au retour d’Internet.");
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [userId]);

  useEffect(() => {
    const now = new Date();

    setMonthStart(new Date(now.getFullYear(), now.getMonth(), 1));

    setTransactionDate(
      new Date(now.getTime() - now.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10)
    );
  }, []);

  const currentWorkspace = workspaces.find(
    (workspace) => workspace.id === activeWorkspace
  );

  const isCompany = currentWorkspace?.kind === "company";

  const currentAccounts = accounts.filter(
    (account) => account.workspace_id === activeWorkspace
  );

  const currentTransactions = transactions.filter(
    (transaction) => transaction.workspace_id === activeWorkspace
  );

  const sectorCategories = currentWorkspace?.sector
    ? companySectorCategories[currentWorkspace.sector] || genericCategories
    : genericCategories;

  const availableCategories =
    transactionType === "income"
      ? sectorCategories.income
      : sectorCategories.expense;

  async function updateSector(newSector: string) {
    if (!activeWorkspace || !newSector || savingSector) return;

    setSavingSector(true);
    setSectorError("");
    setSectorMessage("");

    try {
      const { data, error: updateError } = await supabase
        .from("workspaces")
        .update({ sector: newSector })
        .eq("id", activeWorkspace)
        .select("id, name, kind, sector")
        .single();

      if (updateError) throw updateError;

      setWorkspaces((previous) =>
        previous.map((workspace) =>
          workspace.id === data.id
            ? (data as Workspace)
            : workspace
        )
      );

      setCategory("");
      setSectorMessage("Secteur d'activité enregistré avec succès.");
    } catch (err) {
      setSectorError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer le secteur."
      );
    } finally {
      setSavingSector(false);
    }
  }

  // Créer un nouvel espace d'entreprise
  async function createCompanyWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = newWorkspaceName.trim();
    if (!cleanName) {
      setWorkspaceError("Indique le nom de ton nouvel espace.");
      return;
    }
    if (cleanName.length > 100) {
      setWorkspaceError("Le nom ne peut pas dépasser 100 caractères.");
      return;
    }
    if (creatingWorkspace) return;
    if (!userId) {
      setWorkspaceError("Compte non initialisé sur cet appareil. Connecte-toi une première fois avec Internet.");
      return;
    }

    setCreatingWorkspace(true);
    setWorkspaceError("");
    setWorkspaceMessage("");
    try {
      const workspaceId = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
        const random = Math.floor(Math.random() * 16);
        return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
      });
      const created = await createLocalWorkspace(userId, {
        id: workspaceId, name: cleanName, kind: "company", sector: null,
      });

      setWorkspaces((previous) => [...previous.filter((item) => item.id !== workspaceId), {
        ...created.workspace,
      }]);
      setAccounts((previous) => [...previous.filter((item) => item.workspace_id !== workspaceId),
        ...created.accounts.map(({ id, workspace_id, name, currency, initial_balance }) => ({
          id, workspace_id, name, currency, initial_balance,
        }))]);
      setActiveWorkspace(workspaceId);
      setSelectedAccountId("");
      setCategory("");
      setAmount("");
      setDescription("");
      setNewWorkspaceName("");
      setShowCreateWorkspace(false);

      if (typeof navigator !== "undefined" && navigator.onLine) {
        try {
          await syncPendingTransactions(userId);
          const refreshed = await getLocalDashboard(userId);
          setWorkspaces(refreshed.workspaces as Workspace[]);
          setAccounts(refreshed.accounts as Account[]);
          setWorkspaceMessage(`L'espace « ${cleanName} » a été créé et synchronisé.`);
        } catch {
          setWorkspaceMessage(`L'espace « ${cleanName} » est enregistré sur cet appareil. Synchronisation en attente.`);
        }
      } else {
        setWorkspaceMessage(`L'espace « ${cleanName} » est enregistré sur cet appareil. Synchronisation au retour d'Internet.`);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : "Impossible de créer cet espace.");
    } finally {
      setCreatingWorkspace(false);
    }
  }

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

  const companyStats = useMemo(() => {
    if (!monthStart) return [];

    const prevStart = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth() - 1,
      1
    );

    const nextStart = new Date(
      monthStart.getFullYear(),
      monthStart.getMonth() + 1,
      1
    );

    return ["USD", "CDF"]
      .map((currency) => {
        const accs = currentAccounts.filter((a) => a.currency === currency);
        const ids = new Set(accs.map((a) => a.id));
        const ops = currentTransactions.filter((t) => ids.has(t.account_id));

        const sum = (list: Transaction[], type: string) =>
          list
            .filter((t) => t.transaction_type === type)
            .reduce((total, t) => total + Number(t.amount), 0);

        const within = (t: Transaction, from: Date, to: Date) => {
          const d = new Date(t.transaction_date);
          return d >= from && d < to;
        };

        const month = ops.filter((t) => within(t, monthStart, nextStart));
        const prev = ops.filter((t) => within(t, prevStart, monthStart));

        const todayOps = ops.filter(
          (t) => String(t.transaction_date).slice(0, 10) === transactionDate
        );

        const cats: Record<string, number> = {};

        for (const t of month) {
          if (t.transaction_type === "expense") {
            const key = t.category || "Sans catégorie";
            cats[key] = (cats[key] || 0) + Number(t.amount);
          }
        }

        const sales = sum(month, "income");
        const charges = sum(month, "expense");

        const initial = accs.reduce(
          (total, a) => total + Number(a.initial_balance || 0),
          0
        );

        return {
          currency,
          hasAccounts: accs.length > 0,
          treasury: initial + sum(ops, "income") - sum(ops, "expense"),
          sales,
          charges,
          profit: sales - charges,
          margin: sales > 0
            ? Math.round(((sales - charges) / sales) * 100)
            : null,
          prevSales: sum(prev, "income"),
          prevCharges: sum(prev, "expense"),
          todaySales: sum(todayOps, "income"),
          todayCharges: sum(todayOps, "expense"),
          topCats: Object.entries(cats)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5),
        };
      })
      .filter((c) => c.hasAccounts);
  }, [currentAccounts, currentTransactions, monthStart, transactionDate]);

  const todayCount = currentTransactions.filter(
    (t) => String(t.transaction_date).slice(0, 10) === transactionDate
  ).length;

  const lastDate = currentTransactions.reduce((max, t) => {
    const d = String(t.transaction_date).slice(0, 10);
    return d > max ? d : max;
  }, "");

  const daysSince =
    lastDate && transactionDate
      ? Math.floor(
          (new Date(transactionDate).getTime() -
            new Date(lastDate).getTime()) /
            86400000
        )
      : null;

  const overspending = companyStats.some(
    (c) => c.charges > 0 && c.charges > c.sales
  );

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
      if (!userId) {
        throw new Error("Session locale introuvable. Connecte-toi une première fois avec Internet.");
      }

      const localTransaction = await addLocalTransaction(userId, {
        id: crypto.randomUUID(),
        workspace_id: activeWorkspace,
        account_id: account.id,
        transaction_type: transactionType,
        amount: numericAmount,
        category: category.trim(),
        description: description.trim() || null,
        transaction_date: transactionDate,
        payment_method: paymentMethod,
      });

      setTransactions((previous) =>
        [localTransaction as Transaction, ...previous.filter((item) => item.id !== localTransaction.id)]
          .sort(
            (a, b) =>
              new Date(b.transaction_date).getTime() -
              new Date(a.transaction_date).getTime()
          )
      );

      let synced = false;
      try {
        const result = await syncPendingTransactions(userId);
        synced = !result.pending;
        const refreshed = await getLocalDashboard(userId);
        setTransactions(refreshed.transactions as Transaction[]);
      } catch {
        // L'opération est déjà sauvegardée localement ; elle sera retentée plus tard.
      }

      setAmount("");
      setCategory("");
      setDescription("");
      setFormSuccess(
        synced
          ? "Opération enregistrée et synchronisée."
          : "Opération enregistrée sur cet appareil. Synchronisation en attente."
      );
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
    <MoneyaLayout
      title="Tableau de bord"
      subtitle={
        isCompany
          ? `Entreprise : ${currentWorkspace?.name || ""}`
          : "Votre espace financier."
      }
      active="dashboard"
    >
      <div className="mx-auto max-w-7xl">
        {connectionMessage && (
          <div className="mb-5 rounded-xl border border-[#DCE8E1] bg-[#F1F7F3] px-4 py-3 text-sm text-[#0B3D2E]">
            {connectionMessage}
          </div>
        )}
        <SmartGreeting name={name} />
        {/* Gestion et création des espaces */}
        {accountType !== "personnel" && (
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-[#173D30]">
                  Mes espaces financiers
                </h3>
                <p className="mt-1 text-xs text-gray-500">
                  Chaque activité possède ses propres comptes et opérations.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowCreateWorkspace((value) => !value);
                  setWorkspaceError("");
                  setWorkspaceMessage("");
                }}
                className="rounded-xl bg-[#0B3D2E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#124C3B]"
              >
                + Ajouter un espace
              </button>
            </div>

            {showCreateWorkspace && (
              <form
                onSubmit={createCompanyWorkspace}
                className="mt-5 border-t border-gray-100 pt-5"
              >
                <label
                  htmlFor="new-workspace-name"
                  className="mb-2 block text-sm font-semibold text-[#173D30]"
                >
                  Nom de la nouvelle activité
                </label>

                <input
                  id="new-workspace-name"
                  type="text"
                  maxLength={100}
                  required
                  value={newWorkspaceName}
                  onChange={(event) =>
                    setNewWorkspaceName(event.target.value)
                  }
                  placeholder="Ex. : Restaurant, Boutique, Transport..."
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                />

                <p className="mt-2 text-xs text-gray-500">
                  Un espace indépendant sera créé avec ses comptes USD et CDF.
                </p>

                {workspaceError && (
                  <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    {workspaceError}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={creatingWorkspace}
                    className="rounded-xl bg-[#0B3D2E] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    {creatingWorkspace
                      ? "Création..."
                      : "Créer l'espace"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowCreateWorkspace(false)}
                    className="rounded-xl border border-gray-200 px-5 py-3 text-sm font-medium text-gray-600"
                  >
                    Annuler
                  </button>
                </div>
              </form>
            )}

            {workspaceMessage && (
              <p className="mt-4 text-sm text-green-700">
                {workspaceMessage}
              </p>
            )}
          </div>
        )}

        {/* Sélection de l'espace actif */}
        {workspaces.length > 0 && (
          <div className="mb-7">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-500">
              Changer d'espace
            </p>

            <div className="flex flex-wrap gap-2">
              {workspaces.map((workspace) => (
                <button
                  key={workspace.id}
                  onClick={() => {
                    setActiveWorkspace(workspace.id);
                    setSelectedAccountId("");
                    setSectorError("");
                    setSectorMessage("");
                    setCategory("");
                    setFormError("");
                    setFormSuccess("");
                    setWorkspaceMessage("");
                  }}
                  className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                    activeWorkspace === workspace.id
                      ? "bg-[#0B3D2E] text-white"
                      : "border border-gray-200 bg-white text-gray-600 hover:border-[#0B7653]"
                  }`}
                >
                  {workspace.kind === "personal"
                    ? "Personnel"
                    : workspace.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {isCompany ? (
          <div className="mb-6 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0B3D2E] text-2xl font-bold text-white">
                {(currentWorkspace?.name || "E").charAt(0).toUpperCase()}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-widest text-[#A66A00]">
                  Espace entreprise
                </p>
                <p className="mt-1 break-words text-2xl font-bold leading-tight text-[#173D30] sm:text-3xl">
                  {currentWorkspace?.name || "Votre entreprise"}
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  Vos devises sont affichées séparément.
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-gray-100 pt-5">
              <label
                htmlFor="company-sector"
                className="mb-2 block text-sm font-semibold text-[#173D30]"
              >
                Secteur d'activité
              </label>

              <select
                id="company-sector"
                value={currentWorkspace?.sector || ""}
                disabled={savingSector}
                onChange={(event) => updateSector(event.target.value)}
                className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-[#0B3D2E] disabled:opacity-60"
              >
                <option value="">Choisir le secteur d'activité</option>
                {companySectors.map((sector) => (
                  <option key={sector} value={sector}>
                    {sector}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs text-gray-500">
                Ce choix adapte les catégories de recettes et de charges de cet espace.
              </p>

              {savingSector && (
                <p className="mt-2 text-xs text-gray-500">
                  Enregistrement du secteur...
                </p>
              )}

              {sectorMessage && (
                <p className="mt-2 text-xs text-green-700">
                  {sectorMessage}
                </p>
              )}

              {sectorError && (
                <p className="mt-2 text-xs text-red-600">
                  {sectorError}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="mb-5">
            <p className="text-sm font-semibold text-[#173D30]">
              Espace personnel
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Vos devises sont affichées séparément.
            </p>
          </div>
        )}

        {isCompany ? (
          <div className="space-y-5">
            {transactionDate && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-sm ${
                  currentTransactions.length === 0 || todayCount === 0
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-green-200 bg-green-50 text-green-900"
                }`}
              >
                <p className="min-w-0 flex-1 leading-relaxed">
                  {currentTransactions.length === 0
                    ? "Aucune opération enregistrée pour le moment. Commencez par enregistrer votre première vente ou charge."
                    : todayCount === 0
                      ? `Rien n'est enregistré aujourd'hui. Dernière opération : il y a ${daysSince ?? 0} jour(s). Notez vos ventes et charges chaque jour pour garder le contrôle.`
                      : `✓ ${todayCount} opération(s) enregistrée(s) aujourd'hui. Continuez ainsi.`}
                </p>

                {(currentTransactions.length === 0 || todayCount === 0) && (
                  <a
                    href="#nouvelle-operation"
                    className="rounded-xl bg-[#0B3D2E] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Enregistrer maintenant
                  </a>
                )}
              </div>
            )}

            {overspending && (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                Attention : ce mois-ci, vos charges dépassent vos ventes dans au moins une devise.
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
              <div>
                <p className="text-sm font-semibold text-[#173D30]">Analyse de l'activité</p>
                <p className="mt-1 text-xs text-gray-500">Évolution calculée à partir de vos opérations enregistrées.</p>
              </div>
              <div className="flex rounded-xl bg-[#F5F7F5] p-1" aria-label="Période d'analyse">
                {[{ value: "7", label: "7 jours" }, { value: "30", label: "30 jours" }, { value: "90", label: "90 jours" }].map((period) => (
                  <button
                    key={period.value}
                    type="button"
                    onClick={() => setAnalyticsPeriod(period.value as "7" | "30" | "90")}
                    aria-pressed={analyticsPeriod === period.value}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${analyticsPeriod === period.value ? "bg-[#0B3D2E] text-white shadow-sm" : "text-gray-600 hover:text-[#0B3D2E]"}`}
                  >
                    {period.label}
                  </button>
                ))}
              </div>
            </div>

            {companyStats.map((c) => {
              const salesTrend = trend(c.sales, c.prevSales);
              const chargesTrend = trend(c.charges, c.prevCharges);
              const currencyAccountIds = new Set(currentAccounts.filter((account) => account.currency === c.currency).map((account) => account.id));
              const today = new Date();
              const periodLength = Number(analyticsPeriod);
              const chartDays = Array.from({ length: periodLength }, (_, index) => {
                const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (periodLength - 1 - index));
                const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                const dayOps = currentTransactions.filter((transaction) => currencyAccountIds.has(transaction.account_id) && String(transaction.transaction_date).slice(0, 10) === key);
                return {
                  key,
                  label: periodLength === 7 ? date.toLocaleDateString("fr-FR", { weekday: "short" }) : date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" }),
                  sales: dayOps.filter((transaction) => transaction.transaction_type === "income").reduce((total, transaction) => total + Number(transaction.amount), 0),
                  charges: dayOps.filter((transaction) => transaction.transaction_type === "expense").reduce((total, transaction) => total + Number(transaction.amount), 0),
                };
              });
              const chartMax = Math.max(1, ...chartDays.flatMap((day) => [day.sales, day.charges]));
              const periodSales = chartDays.reduce((total, day) => total + day.sales, 0);
              const periodCharges = chartDays.reduce((total, day) => total + day.charges, 0);

              return (
                <article
                  key={c.currency}
                  className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0B3D2E] px-6 py-5 text-white">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-white/60">
                        Trésorerie · {c.currency}
                      </p>
                      <p className="mt-1 text-3xl font-bold">
                        {c.treasury < 0 ? "− " : ""}
                        {money(c.treasury, c.currency)}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-white/60">Aujourd'hui</p>
                      <p className="mt-1 text-sm font-semibold">
                        + {money(c.todaySales, c.currency)} · −{" "}
                        {money(c.todayCharges, c.currency)}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 p-6 sm:grid-cols-3">
                    <div className="rounded-xl bg-[#EAF5EF] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#16835B]">
                        Ventes du mois
                      </p>
                      <p className="mt-2 text-xl font-bold text-[#16835B]">
                        {money(c.sales, c.currency)}
                      </p>
                      {salesTrend && (
                        <p
                          className={`mt-1 text-xs ${
                            salesTrend.up
                              ? "text-[#16835B]"
                              : "text-[#C45B50]"
                          }`}
                        >
                          {salesTrend.text}
                        </p>
                      )}
                    </div>

                    <div className="rounded-xl bg-[#FBF0EF] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#C45B50]">
                        Charges du mois
                      </p>
                      <p className="mt-2 text-xl font-bold text-[#C45B50]">
                        {money(c.charges, c.currency)}
                      </p>
                      {chargesTrend && (
                        <p
                          className={`mt-1 text-xs ${
                            chargesTrend.up
                              ? "text-[#C45B50]"
                              : "text-[#16835B]"
                          }`}
                        >
                          {chargesTrend.text}
                        </p>
                      )}
                    </div>

                    <div
                      className={`rounded-xl p-4 ${
                        c.profit >= 0 ? "bg-[#F5F7F5]" : "bg-[#FBF0EF]"
                      }`}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#173D30]">
                        Bénéfice du mois
                      </p>
                      <p
                        className={`mt-2 text-xl font-bold ${
                          c.profit >= 0
                            ? "text-[#173D30]"
                            : "text-[#C45B50]"
                        }`}
                      >
                        {c.profit < 0 ? "− " : ""}
                        {money(c.profit, c.currency)}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {c.margin === null
                          ? "Marge : pas encore de ventes"
                          : `Marge : ${c.margin} %`}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-gray-100 p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#173D30]">Ventes et charges · {c.currency}</p>
                        <p className="mt-1 text-xs text-gray-500">Sur les {analyticsPeriod} derniers jours</p>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-gray-600"><span className="h-2.5 w-2.5 rounded-sm bg-[#16835B]" /> Ventes : {money(periodSales, c.currency)}</span>
                        <span className="inline-flex items-center gap-1.5 text-gray-600"><span className="h-2.5 w-2.5 rounded-sm bg-[#F5A000]" /> Charges : {money(periodCharges, c.currency)}</span>
                      </div>
                    </div>
                    <div className="mt-5 overflow-x-auto pb-2">
                      <div className="flex min-w-[560px] items-end gap-1.5" style={{ height: "172px" }}>
                        {chartDays.map((day) => (
                          <div key={day.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                            <div className="flex h-[138px] w-full items-end justify-center gap-1">
                              <div title={`Ventes ${day.label} : ${money(day.sales, c.currency)}`} className="w-1/2 max-w-4 rounded-t-sm bg-[#16835B] transition-all" style={{ height: `${day.sales > 0 ? Math.max(3, (day.sales / chartMax) * 100) : 0}%` }} />
                              <div title={`Charges ${day.label} : ${money(day.charges, c.currency)}`} className="w-1/2 max-w-4 rounded-t-sm bg-[#F5A000] transition-all" style={{ height: `${day.charges > 0 ? Math.max(3, (day.charges / chartMax) * 100) : 0}%` }} />
                            </div>
                            <span className="whitespace-nowrap text-[10px] text-gray-400">{day.label}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    {periodSales === 0 && periodCharges === 0 && (
                      <p className="mt-2 text-center text-xs text-gray-500">Aucune opération sur cette période. Le graphique se remplira automatiquement après vos enregistrements.</p>
                    )}
                  </div>

                  <div className="border-t border-gray-100 p-6">
                    <p className="text-sm font-semibold text-[#173D30]">
                      Où va l'argent ce mois-ci
                    </p>

                    {c.topCats.length === 0 ? (
                      <p className="mt-3 text-xs text-gray-500">
                        Aucune charge enregistrée ce mois-ci.
                      </p>
                    ) : (
                      <div className="mt-4 space-y-3">
                        {c.topCats.map(([label, value]) => {
                          const share =
                            c.charges > 0
                              ? Math.round((value / c.charges) * 100)
                              : 0;

                          return (
                            <div key={label}>
                              <div className="flex items-center justify-between gap-3 text-xs">
                                <span className="min-w-0 truncate font-medium text-gray-700">
                                  {label}
                                </span>
                                <span className="shrink-0 text-gray-500">
                                  {money(value, c.currency)} · {share} %
                                </span>
                              </div>

                              <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
                                <div
                                  className="h-full rounded-full bg-[#F5A000]"
                                  style={{ width: `${share}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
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
                  <p className="text-xs text-gray-500">Reste du mois</p>
                  <p className="mt-1 font-semibold text-[#173D30]">
                    {money(stat.remaining, stat.currency)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}

        <section
          id="nouvelle-operation"
          className="mt-8 scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm"
        >
          <div className="mb-6">
            <h3 className="font-semibold text-[#173D30]">
              Nouvelle opération
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              {isCompany
                ? "Enregistrez une vente ou une charge de votre entreprise."
                : "Enregistre une entrée ou une dépense dans ton espace."}
            </p>
          </div>

          <form onSubmit={saveTransaction} className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setTransactionType("income");
                  setCategory("");
                }}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  transactionType === "income"
                    ? "border-[#16835B] bg-[#EAF5EF] text-[#16835B]"
                    : "border-gray-200 text-gray-500"
                }`}
              >
                {isCompany ? "+ Vente" : "+ Entrée"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTransactionType("expense");
                  setCategory("");
                }}
                className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  transactionType === "expense"
                    ? "border-[#C45B50] bg-[#FBF0EF] text-[#C45B50]"
                    : "border-gray-200 text-gray-500"
                }`}
              >
                {isCompany ? "− Charge" : "− Dépense"}
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Compte
                </label>
                <select
                  value={selectedAccountId || currentAccounts[0]?.id || ""}
                  onChange={(event) =>
                    setSelectedAccountId(event.target.value)
                  }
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
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Montant
                </label>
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
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Catégorie
                </label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  list={isCompany ? "categories-entreprise" : undefined}
                  placeholder={
                    isCompany
                      ? transactionType === "income"
                        ? "Ex. : Vente de produits"
                        : "Ex. : Achat de stock"
                      : transactionType === "income"
                        ? "Ex. : Salaire, Vente"
                        : "Ex. : Transport, Nourriture"
                  }
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                />

                {isCompany && (
                  <datalist id="categories-entreprise">
                    {availableCategories.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Mode de paiement
                </label>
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
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Date
                </label>
                <input
                  type="date"
                  required
                  value={transactionDate}
                  onChange={(event) => setTransactionDate(event.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0B3D2E]"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">
                  Description (facultatif)
                </label>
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
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {formError}
              </p>
            )}

            {formSuccess && (
              <p className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
                {formSuccess}
              </p>
            )}

            <button
              type="submit"
              disabled={savingTransaction || currentAccounts.length === 0}
              className="w-full rounded-xl bg-[#0B3D2E] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#124C3B] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingTransaction
                ? "Enregistrement..."
                : "Enregistrer l'opération"}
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
                          (isIncome
                            ? isCompany
                              ? "Vente"
                              : "Entrée d'argent"
                            : isCompany
                              ? "Charge"
                              : "Dépense")}
                      </p>

                      <p className="mt-1 text-xs text-gray-400">
                        {new Date(
                          transaction.transaction_date
                        ).toLocaleDateString("fr-FR")}
                        {account ? ` · ${account.name}` : ""}
                      </p>
                    </div>

                    <p
                      className={`shrink-0 text-sm font-semibold ${
                        isIncome ? "text-[#16835B]" : "text-[#C45B50]"
                      }`}
                    >
                      {isIncome ? "+" : "−"}{" "}
                      {money(
                        Number(transaction.amount),
                        account?.currency || "USD"
                      )}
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
    </MoneyaLayout>
  );
}

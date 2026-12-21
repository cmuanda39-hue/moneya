"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import MoneyaLayout from "../../components/MoneyaLayout";
import { supabase } from "../../lib/supabase/client";
import { getLocalDashboard, createLocalWorkspace, renameLocalWorkspace, createLocalAccount } from "../../lib/offline/store";
import { syncPendingTransactions } from "../../lib/offline/sync";

type ChatMessage = { role: "user" | "assistant"; content: string };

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

type Preferences = {
  preferred_currency: "USD" | "CDF";
  language: "fr" | "en";
  weekly_report_enabled: boolean;
  reminders_enabled: boolean;
};

type Workspace = {
  id: string;
  name: string;
  kind: "personal" | "company";
  role: string;
};

type FinancialAccount = {
  id: string;
  workspace_id: string;
  name: string;
  account_kind: "cash" | "bank" | "mobile_wallet" | "other";
  currency: "USD" | "CDF" | "EUR";
  initial_balance: number;
  description: string | null;
};

type Reminder = {
  id: string;
  title: string;
  details: string | null;
  reminder_time: string;
  repeat_days: number[];
  enabled: boolean;
};

const defaultPreferences: Preferences = {
  preferred_currency: "USD",
  language: "fr",
  weekly_report_enabled: true,
  reminders_enabled: true,
};

const days = [
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mer" },
  { value: 4, label: "Jeu" },
  { value: 5, label: "Ven" },
  { value: 6, label: "Sam" },
  { value: 0, label: "Dim" },
];

const assistantSuggestions = [
  "Comment faire un budget mensuel ?",
  "Comment commencer à épargner avec un petit revenu ?",
  "Comment suivre les dépenses de ma boutique ?",
  "Comment sortir d'une dette ?",
];

function errMsg(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === "object" && "message" in err) {
    const m = String((err as { message?: unknown }).message || "");
    if (m) return m;
  }
  return fallback;
}

function localId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
        const random = Math.floor(Math.random() * 16);
        return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
      });
}

const helpQuestions: [string, string][] = [
  ["Comment enregistrer une entrée ou une sortie ?", "Sur le tableau de bord, choisissez Entrée ou Sortie, sélectionnez le compte, indiquez le montant et une courte description, puis enregistrez. L'opération apparaît tout de suite dans l'Historique."],
  ["Comment retrouver une ancienne opération ?", "Ouvrez Historique. Tapez un mot dans la recherche, ou filtrez par type (entrées, dépenses) et par devise."],
  ["Comment créer un objectif d'épargne ?", "Ouvrez Épargne, créez un objectif avec son nom, le montant visé et une date souhaitée. Ensuite, utilisez Ajouter pour déposer de l'argent et Retirer pour en reprendre. Chaque mouvement est gardé dans l'historique de l'objectif."],
  ["À quoi servent les comptes financiers ?", "Un compte représente l'endroit où se trouve votre argent : espèces, banque ou portefeuille mobile. Chaque opération est rattachée à un compte, ce qui permet de savoir combien vous avez dans chacun."],
  ["Comment séparer mes activités ?", "Créez un espace distinct pour chaque activité dans Espaces et activités (par exemple Boutique ou Transport). Les opérations de chaque espace restent séparées."],
  ["Puis-je supprimer un compte financier ?", "Oui, dans Comptes financiers. La suppression est refusée si le compte contient déjà des opérations, pour protéger vos données."],
  ["Comment créer un rappel ?", "Ouvrez Notifications et rappels, donnez un titre, une heure et les jours à répéter. Les rappels sont enregistrés, mais ils ne sont pas encore envoyés automatiquement."],
  ["Comment changer mon mot de passe ?", "Ouvrez Sécurité et confidentialité, saisissez le nouveau mot de passe deux fois (8 caractères minimum), puis validez."],
  ["Mes données sont-elles privées ?", "Oui. Seul votre compte peut lire vos données. Ne partagez jamais votre mot de passe et déconnectez-vous sur un téléphone partagé."],
  ["MONEYA est-elle une banque ?", "Non. MONEYA vous aide à suivre votre argent. Elle ne détient pas votre argent et ne fait aucun transfert."],
];

const fieldClass =
  "mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 outline-none transition focus:border-[#0B3D2E]";
const buttonClass =
  "rounded-xl bg-[#0B3D2E] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#145640] disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass =
  "rounded-xl border border-[#0B3D2E] px-5 py-3 text-sm font-semibold text-[#0B3D2E] transition hover:bg-[#F0F5F1] disabled:opacity-50";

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
  const [preferences, setPreferences] =
    useState<Preferences>(defaultPreferences);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [accounts, setAccounts] = useState<FinancialAccount[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceKind, setWorkspaceKind] = useState<"personal" | "company">(
    "company"
  );
  const [accountWorkspace, setAccountWorkspace] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountKind, setAccountKind] =
    useState<FinancialAccount["account_kind"]>("cash");
  const [accountCurrency, setAccountCurrency] =
    useState<FinancialAccount["currency"]>("USD");
  const [accountBalance, setAccountBalance] = useState("0");
  const [accountDescription, setAccountDescription] = useState("");
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDetails, setReminderDetails] = useState("");
  const [reminderTime, setReminderTime] = useState("08:00");
  const [repeatDays, setRepeatDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [current, setCurrent] = useState<string | null>(null);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.id === accountWorkspace),
    [workspaces, accountWorkspace]
  );

  const settingsCachePrefix = "moneya-settings-cache:";
  const settingsUserKey = "moneya-settings-user";

  function applyCachedSettings(userId: string): boolean {
    try {
      const raw = window.localStorage.getItem(`${settingsCachePrefix}${userId}`);
      if (!raw) return false;
      const cached = JSON.parse(raw) as {
        profile?: Profile;
        email?: string;
        preferences?: Preferences;
        workspaces?: Workspace[];
        accounts?: FinancialAccount[];
        reminders?: Reminder[];
      };
      if (!cached.profile) return false;
      setProfile(cached.profile);
      setEmail(cached.email || "");
      setPreferences(cached.preferences || defaultPreferences);
      setWorkspaces(cached.workspaces || []);
      setAccounts(cached.accounts || []);
      setReminders(cached.reminders || []);
      setAccountWorkspace((current) =>
        current && (cached.workspaces || []).some((item) => item.id === current)
          ? current
          : cached.workspaces?.[0]?.id || ""
      );
      return true;
    } catch {
      return false;
    }
  }

  async function loadSettings() {
    setLoading(true);
    setError("");
    try {
      // Hors connexion : ne pas appeler Supabase. Réutiliser la dernière copie
      // enregistrée après une authentification réussie sur cet appareil.
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const cachedUserId = window.localStorage.getItem(settingsUserKey);
        if (cachedUserId && applyCachedSettings(cachedUserId)) {
          const local = await getLocalDashboard(cachedUserId);
          if (local.workspaces.length) {
            setWorkspaces(local.workspaces.map((item) => ({ ...item, role: "owner" })) as Workspace[]);
            setAccounts(local.accounts.map((item) => ({
              ...item, account_kind: item.account_kind || "cash",
              currency: item.currency as FinancialAccount["currency"],
              description: item.description || null,
            })) as FinancialAccount[]);
            setAccountWorkspace((current) => current && local.workspaces.some((item) => item.id === current)
              ? current : local.workspaces[0]?.id || "");
          }
          setMessage("Mode hors connexion : paramètres consultés depuis cet appareil.");
          return;
        }
        throw new Error("Aucun paramètre enregistré sur cet appareil. Connectez-vous à Internet pour effectuer le premier chargement.");
      }

      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) {
        window.location.href = "/login";
        return;
      }

      const userId = authData.user.id;
      setEmail(authData.user.email || "");
      window.localStorage.setItem(settingsUserKey, userId);

      const [profileResult, preferenceResult, reminderResult, membershipResult] =
        await Promise.all([
          supabase.from("profiles").select(
            "nom, postnom, prenom, sexe, metier, date_naissance, full_name, account_type"
          ).eq("user_id", userId).single(),
          supabase.from("user_preferences").select(
            "preferred_currency, language, weekly_report_enabled, reminders_enabled"
          ).eq("user_id", userId).maybeSingle(),
          supabase.from("user_reminders").select(
            "id, title, details, reminder_time, repeat_days, enabled"
          ).eq("user_id", userId).order("created_at", { ascending: false }),
          supabase.from("workspace_members").select("workspace_id, role").eq("user_id", userId),
        ]);

      if (profileResult.error) throw profileResult.error;
      if (preferenceResult.error) throw preferenceResult.error;
      if (reminderResult.error) throw reminderResult.error;
      if (membershipResult.error) throw membershipResult.error;

      const p = profileResult.data;
      const nextProfile: Profile = {
        nom: p.nom || "", postnom: p.postnom || "", prenom: p.prenom || "",
        sexe: p.sexe || "", metier: p.metier || "", date_naissance: p.date_naissance || "",
        full_name: p.full_name || "", account_type: p.account_type || "",
      };
      const nextPreferences: Preferences = preferenceResult.data
        ? {
            preferred_currency: preferenceResult.data.preferred_currency,
            language: preferenceResult.data.language,
            weekly_report_enabled: preferenceResult.data.weekly_report_enabled,
            reminders_enabled: preferenceResult.data.reminders_enabled,
          }
        : defaultPreferences;
      const nextReminders = (reminderResult.data || []) as Reminder[];
      const memberships = membershipResult.data || [];
      const workspaceIds = memberships.map((item) => item.workspace_id);
      let nextWorkspaces: Workspace[] = [];
      let nextAccounts: FinancialAccount[] = [];

      if (workspaceIds.length) {
        const { data: workspaceData, error: workspaceError } = await supabase
          .from("workspaces").select("id, name, kind").in("id", workspaceIds)
          .order("created_at", { ascending: true });
        if (workspaceError) throw workspaceError;
        nextWorkspaces = (workspaceData || []).map((workspace) => ({
          ...workspace,
          role: memberships.find((item) => item.workspace_id === workspace.id)?.role || "viewer",
        })) as Workspace[];
        const { data: accountData, error: accountError } = await supabase
          .from("financial_accounts").select(
            "id, workspace_id, name, account_kind, currency, initial_balance, description"
          ).in("workspace_id", workspaceIds).order("created_at", { ascending: true });
        if (accountError) throw accountError;
        nextAccounts = (accountData || []) as FinancialAccount[];
      }

      setProfile(nextProfile);
      setPreferences(nextPreferences);
      setReminders(nextReminders);
      setWorkspaces(nextWorkspaces);
      setAccounts(nextAccounts);
      setAccountWorkspace((current) =>
        current && workspaceIds.includes(current) ? current : nextWorkspaces[0]?.id || ""
      );

      // Copie locale utilisée uniquement sur cet appareil lors des coupures réseau.
      window.localStorage.setItem(`${settingsCachePrefix}${userId}`, JSON.stringify({
        profile: nextProfile, email: authData.user.email || "", preferences: nextPreferences,
        workspaces: nextWorkspaces, accounts: nextAccounts, reminders: nextReminders,
      }));
    } catch (err) {
      const cachedUserId = window.localStorage.getItem(settingsUserKey);
      if (cachedUserId && applyCachedSettings(cachedUserId)) {
        try {
          const local = await getLocalDashboard(cachedUserId);
          if (local.workspaces.length) {
            setWorkspaces(local.workspaces.map((item) => ({ ...item, role: "owner" })) as Workspace[]);
            setAccounts(local.accounts.map((item) => ({
              ...item, account_kind: item.account_kind || "cash",
              currency: item.currency as FinancialAccount["currency"],
              description: item.description || null,
            })) as FinancialAccount[]);
          }
        } catch { /* La copie des paramètres reste consultable. */ }
        setMessage("Connexion indisponible : dernière copie des paramètres chargée depuis cet appareil.");
      } else {
        setError(errMsg(err, "Impossible de charger les paramètres."));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const handleOnline = () => {
      setIsOnline(true);
      const cachedUserId = window.localStorage.getItem(settingsUserKey);
      if (cachedUserId) {
        void syncPendingTransactions(cachedUserId)
          .then(() => loadSettings())
          .catch(() => undefined);
      }
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    void loadSettings();
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: "nearest" });
  }, [chat, chatBusy]);

  async function sendChat(preset?: string, mode?: "analyse") {
    const text =
      mode === "analyse"
        ? "Analysez mes 30 derniers jours."
        : (preset ?? chatInput).trim();
    if (text.length < 2 || chatBusy) return;

    const next: ChatMessage[] = [...chat, { role: "user", content: text }];
    setChat(next);
    setChatInput("");
    setChatBusy(true);
    setChatError("");

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Votre session a expiré. Reconnectez-vous.");

      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ messages: next.slice(-10), mode }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "L'assistant est indisponible.");
      setChat([...next, { role: "assistant", content: result.answer }]);
    } catch (err) {
      setChatError(
        errMsg(err, "L'assistant est indisponible pour le moment.")
      );
    } finally {
      setChatBusy(false);
    }
  }

  function openSection(id: string | null) {
    setError("");
    setMessage("");
    setCurrent(id);
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  }

  function showSuccess(text: string) {
    setError("");
    setMessage(text);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();
      if (authError) throw authError;
      if (!authData.user) throw new Error("Session expirée.");

      const fullName =
        `${profile.nom} ${profile.postnom} ${profile.prenom}`.trim();
      const { data: updated, error: updateError } = await supabase
        .from("profiles")
        .update({
          nom: profile.nom,
          postnom: profile.postnom,
          prenom: profile.prenom,
          sexe: profile.sexe || null,
          metier: profile.metier || null,
          date_naissance: profile.date_naissance || null,
          full_name: fullName,
        })
        .eq("user_id", authData.user.id)
        .select("user_id");
      if (updateError) throw updateError;
      if (!updated || updated.length === 0) {
        throw new Error(
          "Aucune ligne de profil n'a été modifiée (autorisation manquante ou profil introuvable)."
        );
      }
      setProfile((current) => ({ ...current, full_name: fullName }));
      showSuccess("Vos informations ont été enregistrées.");
    } catch (err) {
      setError(
        errMsg(err, "Erreur lors de l'enregistrement.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!data.user) throw new Error("Session expirée.");

      const { error: saveError } = await supabase
        .from("user_preferences")
        .upsert(
          { user_id: data.user.id, ...preferences, updated_at: new Date().toISOString() },
          { onConflict: "user_id" }
        );
      if (saveError) throw saveError;
      showSuccess("Vos préférences ont été enregistrées.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible d'enregistrer vos préférences.")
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
      showSuccess("Votre mot de passe a été modifié.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible de changer le mot de passe.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function createWorkspace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = workspaceName.trim();
    if (!cleanName || cleanName.length > 100) {
      setError("Le nom de l'espace doit contenir entre 1 et 100 caractères.");
      return;
    }
    if (workspaceKind === "personal" && workspaces.some((item) => item.kind === "personal")) {
      setError("Un espace personnel existe déjà pour ce compte.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      let ownerId = window.localStorage.getItem(settingsUserKey) || "";
      if (isOnline) {
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Session expirée. Reconnectez-vous.");
        ownerId = data.user.id;
      }
      if (!ownerId) throw new Error("Connectez-vous à Internet une première fois pour initialiser ce compte.");
      const created = await createLocalWorkspace(ownerId, {
        id: localId(), name: cleanName, kind: workspaceKind, sector: null,
      });
      setWorkspaces((previous) => [...previous, { ...created.workspace, role: "owner" }]);
      setAccounts((previous) => [...previous, ...created.accounts.map((item) => ({
        ...item, account_kind: item.account_kind || "cash",
        currency: item.currency as FinancialAccount["currency"],
        description: item.description || null,
      })) as FinancialAccount[]]);
      setAccountWorkspace(created.workspace.id);
      setWorkspaceName("");
      if (isOnline) {
        try {
          await syncPendingTransactions(ownerId);
          await loadSettings();
          showSuccess("L'espace a été créé et synchronisé.");
        } catch {
          showSuccess("Espace enregistré sur cet appareil. Synchronisation en attente.");
        }
      } else {
        showSuccess("Espace enregistré sur cet appareil. Synchronisation au retour d'Internet.");
      }
    } catch (err) {
      setError(errMsg(err, "Impossible de créer cet espace."));
    } finally {
      setSaving(false);
    }
  }

  async function renameWorkspace(workspace: Workspace) {
    const newName = window.prompt("Nouveau nom de l'espace :", workspace.name);
    if (!newName || newName.trim() === workspace.name) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const ownerId = window.localStorage.getItem(settingsUserKey) || "";
      if (!ownerId) throw new Error("Identifiant du compte introuvable sur cet appareil.");
      const updated = await renameLocalWorkspace(ownerId, workspace.id, newName.trim());
      setWorkspaces((previous) => previous.map((item) =>
        item.id === workspace.id ? { ...item, name: updated.name } : item
      ));
      if (isOnline) {
        try {
          await syncPendingTransactions(ownerId);
          await loadSettings();
          showSuccess("Le nom de l'espace a été modifié.");
        } catch {
          showSuccess("Modification enregistrée. Synchronisation en attente.");
        }
      } else {
        showSuccess("Modification enregistrée sur cet appareil.");
      }
    } catch (err) {
      setError(errMsg(err, "Impossible de modifier cet espace."));
    } finally {
      setSaving(false);
    }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accountWorkspace) {
      setError("Créez ou sélectionnez d'abord un espace.");
      return;
    }
    const balance = Number(accountBalance);
    if (!Number.isFinite(balance) || balance < 0) {
      setError("Le solde initial doit être un nombre positif ou nul.");
      return;
    }
    if (!accountName.trim()) {
      setError("Indiquez le nom du compte.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      let ownerId = window.localStorage.getItem(settingsUserKey) || "";
      if (isOnline) {
        const { data, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!data.user) throw new Error("Session expirée. Reconnectez-vous.");
        ownerId = data.user.id;
      }
      if (!ownerId) throw new Error("Connectez-vous à Internet une première fois pour initialiser ce compte.");
      const account = await createLocalAccount(ownerId, {
        id: localId(), workspace_id: accountWorkspace, name: accountName.trim(),
        account_kind: accountKind, currency: accountCurrency,
        initial_balance: balance, description: accountDescription.trim() || null,
      });
      setAccounts((previous) => [...previous, account as FinancialAccount]);
      setAccountName("");
      setAccountBalance("0");
      setAccountDescription("");
      if (isOnline) {
        try {
          await syncPendingTransactions(ownerId);
          await loadSettings();
          showSuccess("Le compte financier a été ajouté et synchronisé.");
        } catch {
          showSuccess("Compte enregistré sur cet appareil. Synchronisation en attente.");
        }
      } else {
        showSuccess("Compte enregistré sur cet appareil. Synchronisation au retour d'Internet.");
      }
    } catch (err) {
      setError(errMsg(err, "Impossible d'ajouter ce compte."));
    } finally {
      setSaving(false);
    }
  }

  async function deleteAccount(account: FinancialAccount) {
    if (
      !window.confirm(
        `Supprimer le compte « ${account.name} » ? Cette action peut être refusée s'il contient déjà des opérations.`
      )
    ) {
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: deleteError } = await supabase
        .from("financial_accounts")
        .delete()
        .eq("id", account.id);
      if (deleteError) throw deleteError;
      await loadSettings();
      showSuccess("Le compte financier a été supprimé.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible de supprimer ce compte.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function createReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!data.user) throw new Error("Session expirée.");

      const { error: insertError } = await supabase.from("user_reminders").insert({
        user_id: data.user.id,
        title: reminderTitle.trim(),
        details: reminderDetails.trim() || null,
        reminder_time: reminderTime,
        repeat_days: repeatDays,
      });
      if (insertError) throw insertError;
      setReminderTitle("");
      setReminderDetails("");
      await loadSettings();
      showSuccess("Le rappel a été enregistré.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible d'enregistrer le rappel.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleReminder(reminder: Reminder) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase
        .from("user_reminders")
        .update({ enabled: !reminder.enabled, updated_at: new Date().toISOString() })
        .eq("id", reminder.id);
      if (updateError) throw updateError;
      await loadSettings();
      showSuccess("Le rappel a été mis à jour.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible de modifier ce rappel.")
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteReminder(reminder: Reminder) {
    if (!window.confirm(`Supprimer le rappel « ${reminder.title} » ?`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: deleteError } = await supabase
        .from("user_reminders")
        .delete()
        .eq("id", reminder.id);
      if (deleteError) throw deleteError;
      await loadSettings();
      showSuccess("Le rappel a été supprimé.");
    } catch (err) {
      setError(
        errMsg(err, "Impossible de supprimer ce rappel.")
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

  function toggleDay(day: number) {
    setRepeatDays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day]
    );
  }

  const accountKindLabel: Record<FinancialAccount["account_kind"], string> = {
    cash: "Espèces",
    bank: "Banque",
    mobile_wallet: "Portefeuille mobile",
    other: "Autre",
  };

  return (
    <MoneyaLayout
      title="Paramètres"
      subtitle="Gérez vos informations personnelles et les réglages de votre compte."
      active="settings"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {!isOnline && (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Mode hors connexion : vos paramètres affichés proviennent de la dernière copie enregistrée sur cet appareil. La consultation est disponible ; les modifications du profil, des comptes, des espaces et des rappels nécessitent actuellement une connexion Internet.
          </div>
        )}
        {loading ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-12 text-center shadow-sm">
            <p className="text-sm text-gray-500">Chargement des paramètres...</p>
          </div>
        ) : (
          <>
            {!current && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                ["#profile", "Mon profil", "Informations personnelles", "◉"],
                ["#security", "Sécurité et confidentialité", "Mot de passe", "◇"],
                ["#accounts", "Comptes financiers", "Gérez vos comptes", "▤"],
                ["#workspaces", "Espaces et activités", "Personnel et entreprise", "▦"],
                ["#reminders", "Notifications et rappels", "Vos rappels personnels", "♧"],
                ["#preferences", "Préférences", "Devise préférée", "⚙"],
                ["#reports", "Rapports et données", "Accès à vos données", "▥"],
                ["#assistant", "Assistant MONEYA", "Conseils et accompagnement", "✧"],
                ["#help", "Aide et assistance", "Questions fréquentes", "?"],
                ["#account", "Gestion du compte", "Informations et déconnexion", "◎"],
              ].map(([href, title, description, icon]) => (
                <button
                  type="button"
                  key={href}
                  onClick={() => openSection(href.slice(1))}
                  className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-[#0B3D2E]/40 text-left"
                >
                  <span className="text-lg text-[#24372F]">{icon}</span>
                  <h2 className="mt-2 font-bold text-[#24372F]">{title}</h2>
                  <p className="mt-1 text-xs text-gray-500">{description}</p>
                </button>
              ))}
            </section>
            )}

            {current && (
              <button
                type="button"
                onClick={() => openSection(null)}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0B3D2E] shadow-sm transition hover:bg-[#F0F5F1]"
              >
                ← Retour aux paramètres
              </button>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                {error}
              </div>
            )}
            {message && (
              <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
                {message}
              </div>
            )}

            {current === "profile" && (
            <section id="profile" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Informations personnelles</h2>
              <p className="mb-6 mt-1 text-sm text-gray-500">Modifiez les informations associées à votre profil.</p>
              <form onSubmit={saveProfile} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="block text-sm font-medium">Nom
                    <input className={fieldClass} value={profile.nom} onChange={(e) => setProfile({ ...profile, nom: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Postnom
                    <input className={fieldClass} value={profile.postnom} onChange={(e) => setProfile({ ...profile, postnom: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Prénom
                    <input className={fieldClass} value={profile.prenom} onChange={(e) => setProfile({ ...profile, prenom: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Sexe
                    <select className={fieldClass} value={profile.sexe} onChange={(e) => setProfile({ ...profile, sexe: e.target.value })}>
                      <option value="">Non renseigné</option>
                      <option value="Masculin">Masculin</option>
                      <option value="Féminin">Féminin</option>
                    </select>
                  </label>
                  <label className="block text-sm font-medium">Profession
                    <input className={fieldClass} value={profile.metier} onChange={(e) => setProfile({ ...profile, metier: e.target.value })} />
                  </label>
                  <label className="block text-sm font-medium">Date de naissance
                    <input type="date" className={fieldClass} value={profile.date_naissance?.slice(0, 10) || ""} onChange={(e) => setProfile({ ...profile, date_naissance: e.target.value })} />
                  </label>
                </div>
                <div className="border-t border-gray-100 pt-5">
                  <p className="text-xs text-gray-500">Adresse e-mail du compte</p>
                  <p className="mt-1 text-sm font-semibold">{email}</p>
                  <p className="mt-1 text-xs text-gray-400">L'adresse e-mail ne peut pas être modifiée ici.</p>
                </div>
                <button type="submit" disabled={saving} className={buttonClass}>{saving ? "Enregistrement..." : "Enregistrer les modifications"}</button>
              </form>
            </section>
            )}

            {current === "security" && (
            <section id="security" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Sécurité du compte</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">Choisissez un nouveau mot de passe pour protéger votre compte.</p>
              <form onSubmit={changePassword} className="space-y-4">
                <label className="block text-sm font-medium">Nouveau mot de passe
                  <input type="password" autoComplete="new-password" required minLength={8} className={fieldClass} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="8 caractères minimum" />
                </label>
                <label className="block text-sm font-medium">Confirmer le mot de passe
                  <input type="password" autoComplete="new-password" required minLength={8} className={fieldClass} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Répétez le mot de passe" />
                </label>
                <button type="submit" disabled={saving || !isOnline} className={secondaryButtonClass}>{saving ? "Modification..." : "Modifier le mot de passe"}</button>
              </form>
            </section>
            )}

            {current === "workspaces" && (
            <section id="workspaces" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Espaces et activités</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">Un espace sépare les opérations d'une activité ou d'une organisation.</p>
              <div className="mb-5 space-y-3">
                {workspaces.length ? workspaces.map((workspace) => (
                  <div key={workspace.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4">
                    <div>
                      <p className="font-semibold text-[#24372F]">{workspace.name}</p>
                      <p className="text-xs text-gray-500">{workspace.kind === "personal" ? "Personnel" : "Entreprise"} · Rôle : {workspace.role}</p>
                    </div>
                    {(workspace.role === "owner" || workspace.role === "admin") && (
                      <button type="button" disabled={saving} onClick={() => void renameWorkspace(workspace)} className={secondaryButtonClass}>Renommer</button>
                    )}
                  </div>
                )) : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">Aucun espace associé à ce compte.</p>}
              </div>
              <form onSubmit={createWorkspace} className="grid gap-4 border-t border-gray-100 pt-5 sm:grid-cols-3">
                <label className="text-sm font-medium sm:col-span-2">Nom du nouvel espace
                  <input required maxLength={100} className={fieldClass} value={workspaceName} onChange={(e) => setWorkspaceName(e.target.value)} placeholder="Ex. École, Boutique, Transport..." />
                </label>
                <label className="text-sm font-medium">Type
                  <select className={fieldClass} value={workspaceKind} onChange={(e) => setWorkspaceKind(e.target.value as "personal" | "company")}>
                    <option value="company">Entreprise / activité</option>
                    <option value="personal">Personnel</option>
                  </select>
                </label>
                <div className="sm:col-span-3"><button type="submit" disabled={saving} className={buttonClass}>{saving ? "Création..." : "Créer l'espace"}</button></div>
              </form>
              <p className="mt-3 text-xs text-gray-400">La gestion des invitations et des accès des membres sera activée avec le module d'invitation sécurisé.</p>
            </section>
            )}

            {current === "accounts" && (
            <section id="accounts" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Comptes financiers</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">Ajoutez des comptes en espèces, bancaires ou mobiles à vos espaces.</p>
              <div className="mb-5 space-y-3">
                {accounts.length ? accounts.map((account) => (
                  <div key={account.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4">
                    <div>
                      <p className="font-semibold text-[#24372F]">{account.name}</p>
                      <p className="text-xs text-gray-500">{accountKindLabel[account.account_kind]} · {account.currency} · Solde initial : {Number(account.initial_balance).toLocaleString("fr-FR")}</p>
                      <p className="text-xs text-gray-400">{workspaces.find((item) => item.id === account.workspace_id)?.name || "Espace"}</p>
                    </div>
                    <button type="button" disabled={saving || !isOnline} onClick={() => void deleteAccount(account)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">Supprimer</button>
                  </div>
                )) : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">Aucun compte financier disponible.</p>}
              </div>
              <form onSubmit={createAccount} className="grid gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2">
                <label className="text-sm font-medium sm:col-span-2">Espace
                  <select required className={fieldClass} value={accountWorkspace} onChange={(e) => setAccountWorkspace(e.target.value)}>
                    {workspaces.map((workspace) => <option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}
                  </select>
                </label>
                <label className="text-sm font-medium">Nom du compte
                  <input required maxLength={80} className={fieldClass} value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Ex. Caisse principale" />
                </label>
                <label className="text-sm font-medium">Type de compte
                  <select className={fieldClass} value={accountKind} onChange={(e) => setAccountKind(e.target.value as FinancialAccount["account_kind"])}>
                    <option value="cash">Espèces</option><option value="bank">Banque</option><option value="mobile_wallet">Portefeuille mobile</option><option value="other">Autre</option>
                  </select>
                </label>
                <label className="text-sm font-medium">Devise
                  <select className={fieldClass} value={accountCurrency} onChange={(e) => setAccountCurrency(e.target.value as FinancialAccount["currency"])}>
                    <option value="USD">USD</option><option value="CDF">CDF</option><option value="EUR">EUR</option>
                  </select>
                </label>
                <label className="text-sm font-medium">Solde initial
                  <input type="number" min="0" step="0.01" required className={fieldClass} value={accountBalance} onChange={(e) => setAccountBalance(e.target.value)} />
                </label>
                <label className="text-sm font-medium sm:col-span-2">Description (facultatif)
                  <input className={fieldClass} value={accountDescription} onChange={(e) => setAccountDescription(e.target.value)} />
                </label>
                <div className="sm:col-span-2"><button type="submit" disabled={saving || !workspaces.length || !selectedWorkspace} className={buttonClass}>Ajouter le compte</button></div>
              </form>
            </section>
            )}

            {current === "reminders" && (
            <section id="reminders" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Notifications et rappels</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">Enregistrez vos rappels pour ne pas oublier de suivre vos finances.</p>
              <div className="mb-5 space-y-3">
                {reminders.length ? reminders.map((reminder) => (
                  <div key={reminder.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4">
                    <div>
                      <p className="font-semibold text-[#24372F]">{reminder.title} · {String(reminder.reminder_time).slice(0, 5)}</p>
                      <p className="text-xs text-gray-500">{reminder.details || "Rappel personnel"} · {reminder.repeat_days.map((day) => days.find((item) => item.value === day)?.label).filter(Boolean).join(", ") || "Une seule fois"}</p>
                      <p className="text-xs text-gray-400">{reminder.enabled ? "Activé" : "Désactivé"}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={saving || !isOnline} onClick={() => void toggleReminder(reminder)} className={secondaryButtonClass}>{reminder.enabled ? "Désactiver" : "Activer"}</button>
                      <button type="button" disabled={saving || !isOnline} onClick={() => void deleteReminder(reminder)} className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">Supprimer</button>
                    </div>
                  </div>
                )) : <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-500">Aucun rappel enregistré.</p>}
              </div>
              <form onSubmit={createReminder} className="space-y-4 border-t border-gray-100 pt-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">Titre du rappel
                    <input required maxLength={100} className={fieldClass} value={reminderTitle} onChange={(e) => setReminderTitle(e.target.value)} placeholder="Ex. Vérifier les dépenses" />
                  </label>
                  <label className="text-sm font-medium">Heure
                    <input type="time" required className={fieldClass} value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
                  </label>
                </div>
                <label className="block text-sm font-medium">Détails (facultatif)
                  <input className={fieldClass} value={reminderDetails} onChange={(e) => setReminderDetails(e.target.value)} />
                </label>
                <div>
                  <p className="mb-2 text-sm font-medium">Répéter les jours</p>
                  <div className="flex flex-wrap gap-2">
                    {days.map((day) => (
                      <label key={day.value} className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-semibold ${repeatDays.includes(day.value) ? "border-[#0B3D2E] bg-[#F0F5F1] text-[#0B3D2E]" : "border-gray-200 text-gray-500"}`}>
                        <input className="sr-only" type="checkbox" checked={repeatDays.includes(day.value)} onChange={() => toggleDay(day.value)} />{day.label}
                      </label>
                    ))}
                  </div>
                </div>
                <button type="submit" disabled={saving} className={buttonClass}>Enregistrer le rappel</button>
              </form>
              <p className="mt-4 text-xs text-gray-400">Les rappels sont enregistrés dans votre compte. Leur envoi automatique par notification ou e-mail sera activé dans une prochaine étape.</p>
            </section>
            )}

            {current === "preferences" && (
            <section id="preferences" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Préférences</h2>
              <p className="mb-5 mt-1 text-sm text-gray-500">Choisissez la devise que vous utilisez le plus souvent.</p>
              <form onSubmit={savePreferences} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium">Devise préférée
                    <select className={fieldClass} value={preferences.preferred_currency} onChange={(e) => setPreferences({ ...preferences, preferred_currency: e.target.value as "USD" | "CDF" })}>
                      <option value="USD">Dollar américain (USD)</option><option value="CDF">Franc congolais (CDF)</option>
                    </select>
                  </label>
                </div>
                <button type="submit" disabled={saving} className={buttonClass}>{saving ? "Enregistrement..." : "Enregistrer les préférences"}</button>
              </form>
            </section>
            )}

            {current === "reports" && (
            <section id="reports" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Rapports et données</h2>
              <p className="mt-2 text-sm text-gray-500">Vos opérations restent enregistrées dans MONEYA. Les rapports hebdomadaires imprimables et l'export PDF seront finalisés dans le module Rapports.</p>
              <a href="/history" className="mt-4 inline-flex rounded-xl border border-[#0B3D2E] px-5 py-3 text-sm font-semibold text-[#0B3D2E] hover:bg-[#F0F5F1]">Consulter l'historique</a>
            </section>
            )}

            {current === "assistant" && (
            <section id="assistant" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Assistant MONEYA</h2>
                  <p className="mt-1 text-sm text-gray-500">Posez vos questions sur votre argent. L'assistant vous répond en français simple.</p>
                </div>
                {chat.length > 0 && (
                  <button type="button" disabled={chatBusy || !isOnline} onClick={() => { setChat([]); setChatError(""); }} className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50">
                    Nouvelle conversation
                  </button>
                )}
              </div>

              <div className="mt-5 max-h-[28rem] min-h-[10rem] space-y-3 overflow-y-auto rounded-xl bg-[#F5F7F5] p-4">
                {chat.length === 0 && !chatBusy && (
                  <p className="text-sm text-gray-500">
                    Bonjour ! Je peux vous aider à faire un budget, épargner, suivre vos dépenses ou utiliser MONEYA. Choisissez une question ci-dessous ou écrivez la vôtre.
                  </p>
                )}
                {chat.map((message, index) => (
                  <div key={index} className={message.role === "user" ? "flex justify-end" : "flex justify-start"}>
                    <div className={`max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed ${message.role === "user" ? "bg-[#0B3D2E] text-white" : "border border-gray-100 bg-white text-[#24372F]"}`}>
                      {message.content}
                    </div>
                  </div>
                ))}
                {chatBusy && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl border border-gray-100 bg-white px-4 py-3 text-sm text-gray-500">L'assistant réfléchit...</div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {chatError && (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{chatError}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={chatBusy || !isOnline} onClick={() => void sendChat(undefined, "analyse")} className="rounded-full bg-[#0B3D2E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#145640] disabled:opacity-50">
                  Analyser mes 30 derniers jours
                </button>
                {chat.length === 0 && assistantSuggestions.map((item) => (
                  <button key={item} type="button" disabled={chatBusy || !isOnline} onClick={() => void sendChat(item)} className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-medium text-[#0B3D2E] transition hover:bg-[#F0F5F1] disabled:opacity-50">
                    {item}
                  </button>
                ))}
              </div>

              <form onSubmit={(e) => { e.preventDefault(); void sendChat(); }} className="mt-4 space-y-3">
                <textarea
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value.slice(0, 500))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendChat();
                    }
                  }}
                  rows={2}
                  placeholder="Écrivez votre question sur votre argent..."
                  className={fieldClass}
                />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-gray-400">{chatInput.length}/500</span>
                  <button type="submit" disabled={chatBusy || !isOnline} className={buttonClass}>Envoyer</button>
                </div>
              </form>

              <p className="mt-4 text-xs leading-relaxed text-gray-400">
                L'assistant répond seulement sur la gestion de l'argent et MONEYA. Pour « Analyser », seuls des totaux par catégorie sont utilisés (jamais vos descriptions ni votre nom). Il donne des repères généraux, ne remplace pas un conseiller et ne fait aucune opération à votre place.
              </p>
            </section>
            )}

            {current === "help" && (
            <section id="help" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Aide et assistance</h2>
              <p className="mt-1 text-sm text-gray-500">Trouvez une réponse rapide aux questions les plus fréquentes.</p>

              <div className="mt-5 space-y-3 text-sm text-gray-600">
                {helpQuestions.map(([q, r]) => (
                  <details key={q} className="rounded-xl border border-gray-100 p-4">
                    <summary className="cursor-pointer font-semibold text-[#24372F]">{q}</summary>
                    <p className="mt-2 leading-relaxed">{r}</p>
                  </details>
                ))}
              </div>

            </section>
            )}

            {current === "account" && (
            <section id="account" className="scroll-mt-6 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold">Votre compte MONEYA</h2>
              <p className="mt-2 text-sm text-gray-500">Type de compte : <span className="font-semibold text-[#24372F]">{profile.account_type || "Non renseigné"}</span></p>
              <p className="mt-1 text-sm text-gray-500">Adresse e-mail : <span className="font-semibold text-[#24372F]">{email}</span></p>
              <div className="mt-6 border-t border-gray-100 pt-5">
                <button type="button" onClick={() => void logout()} disabled={!isOnline} className="rounded-xl border border-red-200 px-6 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-50">Se déconnecter</button>
              </div>
            </section>
            )}

            <p className="pb-4 text-center text-xs text-gray-400">MONEYA — Votre argent, votre sécurité.</p>
          </>
        )}
      </div>
    </MoneyaLayout>
  );
}

import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type OfflineProfile = {
  user_id: string;
  prenom?: string | null;
  nom?: string | null;
  full_name?: string | null;
  account_type?: string | null;
  updated_at: string;
};

export type OfflineWorkspace = {
  id: string;
  user_id: string;
  name: string;
  kind: "personal" | "company";
  sector: string | null;
  updated_at: string;
};

export type OfflineAccount = {
  id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  currency: string;
  initial_balance: number;
  account_kind?: "cash" | "bank" | "mobile_wallet" | "other";
  description?: string | null;
  updated_at: string;
};

export type OfflineTransaction = {
  id: string;
  user_id: string;
  workspace_id: string;
  account_id: string;
  transaction_type: "income" | "expense";
  amount: number;
  category: string | null;
  description: string | null;
  transaction_date: string;
  payment_method?: string | null;
  sync_status: "synced" | "pending";
  updated_at: string;
};

export type OfflineSavingsGoal = {
  id: string;
  user_id: string;
  workspace_id: string;
  name: string;
  target_amount: number;
  saved_amount: number;
  currency: string;
  target_date: string | null;
  created_at: string;
  sync_status: "synced" | "pending";
  updated_at: string;
};

export type OfflineSavingsMovement = {
  id: string;
  user_id: string;
  goal_id: string;
  movement_type: "deposit" | "withdrawal";
  amount: number;
  created_at: string;
  sync_status: "synced" | "pending";
};

export type SyncOperation = {
  id: string;
  user_id: string;
  entity:
    | "transaction"
    | "workspace"
    | "account"
    | "savings_goal"
    | "savings_movement";
  action: "insert" | "update" | "delete";
  payload: Record<string, unknown>;
  status: "pending" | "syncing" | "failed";
  created_at: string;
  error?: string;
};

interface MoneyaOfflineDB extends DBSchema {
  profiles: { key: string; value: OfflineProfile };
  workspaces: {
    key: string;
    value: OfflineWorkspace;
    indexes: { "by-user": string };
  };
  accounts: {
    key: string;
    value: OfflineAccount;
    indexes: { "by-user": string; "by-workspace": string };
  };
  transactions: {
    key: string;
    value: OfflineTransaction;
    indexes: { "by-user": string; "by-workspace": string; "by-account": string };
  };
  savingsGoals: {
    key: string;
    value: OfflineSavingsGoal;
    indexes: { "by-user": string; "by-workspace": string };
  };
  savingsMovements: {
    key: string;
    value: OfflineSavingsMovement;
    indexes: { "by-user": string; "by-goal": string };
  };
  syncQueue: {
    key: string;
    value: SyncOperation;
    indexes: {
      "by-user": string;
      "by-status": string;
      "by-user-status": [string, string];
    };
  };
}

let databasePromise: Promise<IDBPDatabase<MoneyaOfflineDB>> | null = null;

export function getOfflineDB() {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("Le stockage local n'est pas disponible sur cet appareil.")
    );
  }

  if (!databasePromise) {
    databasePromise = openDB<MoneyaOfflineDB>("moneya-offline", 2, {
      upgrade(db, oldVersion) {
        if (!db.objectStoreNames.contains("profiles")) {
          db.createObjectStore("profiles", { keyPath: "user_id" });
        }
        if (!db.objectStoreNames.contains("workspaces")) {
          const store = db.createObjectStore("workspaces", { keyPath: "id" });
          store.createIndex("by-user", "user_id");
        }
        if (!db.objectStoreNames.contains("accounts")) {
          const store = db.createObjectStore("accounts", { keyPath: "id" });
          store.createIndex("by-user", "user_id");
          store.createIndex("by-workspace", "workspace_id");
        }
        if (!db.objectStoreNames.contains("transactions")) {
          const store = db.createObjectStore("transactions", { keyPath: "id" });
          store.createIndex("by-user", "user_id");
          store.createIndex("by-workspace", "workspace_id");
          store.createIndex("by-account", "account_id");
        }
        if (!db.objectStoreNames.contains("syncQueue")) {
          const store = db.createObjectStore("syncQueue", { keyPath: "id" });
          store.createIndex("by-user", "user_id");
          store.createIndex("by-status", "status");
          store.createIndex("by-user-status", ["user_id", "status"]);
        }
        // Ajout des magasins Épargne sans effacer les données de la version 1.
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains("savingsGoals")) {
            const store = db.createObjectStore("savingsGoals", { keyPath: "id" });
            store.createIndex("by-user", "user_id");
            store.createIndex("by-workspace", "workspace_id");
          }
          if (!db.objectStoreNames.contains("savingsMovements")) {
            const store = db.createObjectStore("savingsMovements", { keyPath: "id" });
            store.createIndex("by-user", "user_id");
            store.createIndex("by-goal", "goal_id");
          }
        }
      },
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

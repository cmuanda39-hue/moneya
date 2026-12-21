import {
  getOfflineDB,
  type OfflineProfile,
  type OfflineWorkspace,
  type OfflineAccount,
  type OfflineTransaction,
  type OfflineSavingsGoal,
  type OfflineSavingsMovement,
  type SyncOperation,
} from "./db";

type DashboardSnapshot = {
  userId: string;
  profile: Omit<OfflineProfile, "updated_at">;
  workspaces: Omit<OfflineWorkspace, "user_id" | "updated_at">[];
  accounts: Omit<OfflineAccount, "user_id" | "updated_at">[];
  transactions: Omit<OfflineTransaction, "user_id" | "sync_status" | "updated_at">[];
};

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

// Remplace uniquement le miroir synchronisé. Les données locales en attente
// et leurs opérations de synchronisation ne sont jamais écrasées.
export async function saveDashboardSnapshot(snapshot: DashboardSnapshot) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const tx = db.transaction(
    ["profiles", "workspaces", "accounts", "transactions", "syncQueue"],
    "readwrite"
  );

  const profile: OfflineProfile = {
    ...snapshot.profile,
    user_id: snapshot.userId,
    updated_at: now,
  };
  await tx.objectStore("profiles").put(profile);

  const workspaceStore = tx.objectStore("workspaces");
  const accountStore = tx.objectStore("accounts");
  const transactionStore = tx.objectStore("transactions");
  const queueStore = tx.objectStore("syncQueue");

  const [oldWorkspaces, oldAccounts, oldTransactions, queued] = await Promise.all([
    workspaceStore.index("by-user").getAll(snapshot.userId),
    accountStore.index("by-user").getAll(snapshot.userId),
    transactionStore.index("by-user").getAll(snapshot.userId),
    queueStore.index("by-user").getAll(snapshot.userId),
  ]);

  const pendingWorkspaceIds = new Set(
    queued.filter((op) => op.entity === "workspace").map((op) => String(op.payload.id ?? ""))
  );
  const pendingAccountIds = new Set([
    ...queued.filter((op) => op.entity === "account").map((op) => String(op.payload.id ?? "")),
    ...queued.filter((op) => op.entity === "workspace" && op.action === "insert")
      .flatMap((op) => [
        String(op.payload.usd_account_id ?? ""),
        String(op.payload.cdf_account_id ?? ""),
      ]),
  ]);
  const pendingTransactionIds = new Set(
    queued.filter((op) => op.entity === "transaction").map((op) => String(op.payload.id ?? ""))
  );

  await Promise.all([
    ...oldWorkspaces.map((item) =>
      pendingWorkspaceIds.has(item.id) ? Promise.resolve() : workspaceStore.delete(item.id)
    ),
    ...oldAccounts.map((item) =>
      pendingAccountIds.has(item.id) ? Promise.resolve() : accountStore.delete(item.id)
    ),
    ...oldTransactions.map((item) =>
      item.sync_status === "pending" || pendingTransactionIds.has(item.id)
        ? Promise.resolve()
        : transactionStore.delete(item.id)
    ),
  ]);

  await Promise.all([
    ...snapshot.workspaces.map((item) => {
      if (pendingWorkspaceIds.has(item.id)) return Promise.resolve();
      return workspaceStore.put({ ...item, user_id: snapshot.userId, updated_at: now });
    }),
    ...snapshot.accounts.map((item) => {
      if (pendingAccountIds.has(item.id)) return Promise.resolve();
      return accountStore.put({ ...item, user_id: snapshot.userId, updated_at: now });
    }),
    ...snapshot.transactions.map((item) => {
      if (pendingTransactionIds.has(item.id)) return Promise.resolve();
      return transactionStore.put({
        ...item,
        user_id: snapshot.userId,
        sync_status: "synced",
        updated_at: now,
      });
    }),
  ]);

  await tx.done;
}

export async function getLocalDashboard(userId: string) {
  const db = await getOfflineDB();
  const [profile, workspaces, accounts, transactions] = await Promise.all([
    db.get("profiles", userId),
    db.getAllFromIndex("workspaces", "by-user", userId),
    db.getAllFromIndex("accounts", "by-user", userId),
    db.getAllFromIndex("transactions", "by-user", userId),
  ]);

  return {
    profile,
    workspaces,
    accounts,
    transactions: transactions.sort(
      (a, b) => new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
    ),
  };
}


export async function createLocalWorkspace(
  userId: string,
  workspace: { id: string; name: string; kind: "personal" | "company"; sector?: string | null }
) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const usdId = makeId();
  const cdfId = makeId();
  const localWorkspace: OfflineWorkspace = {
    id: workspace.id, user_id: userId, name: workspace.name.trim(),
    kind: workspace.kind, sector: workspace.sector ?? null, updated_at: now,
  };
  const defaultAccounts: OfflineAccount[] = [
    {
      id: usdId, user_id: userId, workspace_id: workspace.id, name: "Espèces USD",
      currency: "USD", initial_balance: 0, account_kind: "cash",
      description: "Compte de trésorerie initial en dollars", updated_at: now,
    },
    {
      id: cdfId, user_id: userId, workspace_id: workspace.id, name: "Espèces CDF",
      currency: "CDF", initial_balance: 0, account_kind: "cash",
      description: "Compte de trésorerie initial en francs congolais", updated_at: now,
    },
  ];
  const operation: SyncOperation = {
    id: makeId(), user_id: userId, entity: "workspace", action: "insert",
    payload: {
      id: workspace.id, name: workspace.name.trim(), kind: workspace.kind,
      sector: workspace.sector ?? null, usd_account_id: usdId, cdf_account_id: cdfId,
    },
    status: "pending", created_at: now,
  };
  const tx = db.transaction(["workspaces", "accounts", "syncQueue"], "readwrite");
  await Promise.all([
    tx.objectStore("workspaces").put(localWorkspace),
    ...defaultAccounts.map((account) => tx.objectStore("accounts").put(account)),
    tx.objectStore("syncQueue").put(operation),
  ]);
  await tx.done;
  return { workspace: localWorkspace, accounts: defaultAccounts };
}

export async function renameLocalWorkspace(userId: string, id: string, name: string) {
  const db = await getOfflineDB();
  const tx = db.transaction(["workspaces", "syncQueue"], "readwrite");
  const workspaceStore = tx.objectStore("workspaces");
  const queueStore = tx.objectStore("syncQueue");
  const current = await workspaceStore.get(id);
  if (!current || current.user_id !== userId) {
    tx.abort();
    throw new Error("Cet espace n'existe pas dans le stockage local.");
  }
  const updated = { ...current, name: name.trim(), updated_at: new Date().toISOString() };
  const queue = await queueStore.index("by-user").getAll(userId);
  const pendingInsert = queue.find((op) => op.entity === "workspace" && op.action === "insert" && op.payload.id === id);
  if (pendingInsert) {
    await queueStore.put({ ...pendingInsert, payload: { ...pendingInsert.payload, name: updated.name } });
  } else {
    const existing = queue.find((op) => op.entity === "workspace" && op.action === "update" && op.payload.id === id);
    await queueStore.put({
      id: existing?.id ?? makeId(), user_id: userId, entity: "workspace", action: "update",
      payload: { id, name: updated.name }, status: "pending",
      created_at: existing?.created_at ?? new Date().toISOString(),
    });
  }
  await workspaceStore.put(updated);
  await tx.done;
  return updated;
}

export async function createLocalAccount(
  userId: string,
  account: Omit<OfflineAccount, "user_id" | "updated_at">
) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const local: OfflineAccount = { ...account, user_id: userId, updated_at: now };
  const operation: SyncOperation = {
    id: makeId(), user_id: userId, entity: "account", action: "insert",
    payload: { ...local }, status: "pending", created_at: now,
  };
  const tx = db.transaction(["accounts", "syncQueue"], "readwrite");
  await Promise.all([
    tx.objectStore("accounts").put(local),
    tx.objectStore("syncQueue").put(operation),
  ]);
  await tx.done;
  return local;
}

async function saveOperation(operation: SyncOperation) {
  const db = await getOfflineDB();
  await db.put("syncQueue", operation);
}

export async function addLocalTransaction(
  userId: string,
  transaction: Omit<OfflineTransaction, "user_id" | "sync_status" | "updated_at">
) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const localTransaction: OfflineTransaction = {
    ...transaction,
    user_id: userId,
    sync_status: "pending",
    updated_at: now,
  };
  const operation: SyncOperation = {
    id: makeId(), user_id: userId, entity: "transaction", action: "insert",
    payload: { ...localTransaction }, status: "pending", created_at: now,
  };
  const tx = db.transaction(["transactions", "syncQueue"], "readwrite");
  await Promise.all([
    tx.objectStore("transactions").put(localTransaction),
    tx.objectStore("syncQueue").put(operation),
  ]);
  await tx.done;
  return localTransaction;
}

export async function updateLocalTransaction(
  userId: string,
  id: string,
  changes: Partial<Omit<OfflineTransaction, "id" | "user_id" | "sync_status" | "updated_at">>
) {
  const db = await getOfflineDB();
  const tx = db.transaction(["transactions", "syncQueue"], "readwrite");
  const transactionStore = tx.objectStore("transactions");
  const queueStore = tx.objectStore("syncQueue");
  const current = await transactionStore.get(id);
  if (!current || current.user_id !== userId) {
    tx.abort();
    throw new Error("Cette opération n'existe pas dans le stockage local.");
  }
  const updated: OfflineTransaction = { ...current, ...changes, sync_status: "pending", updated_at: new Date().toISOString() };
  const queue = await queueStore.index("by-user").getAll(userId);
  const pendingInsert = queue.find((op) => op.entity === "transaction" && op.action === "insert" && op.payload.id === id);
  if (pendingInsert) {
    await queueStore.put({ ...pendingInsert, payload: { ...updated } });
  } else {
    const existingUpdate = queue.find((op) => op.entity === "transaction" && op.action === "update" && op.payload.id === id);
    await queueStore.put({
      id: existingUpdate?.id ?? makeId(), user_id: userId, entity: "transaction", action: "update",
      payload: { ...updated }, status: "pending", created_at: existingUpdate?.created_at ?? new Date().toISOString(),
    });
  }
  await transactionStore.put(updated);
  await tx.done;
  return updated;
}

export async function deleteLocalTransaction(userId: string, id: string) {
  const db = await getOfflineDB();
  const tx = db.transaction(["transactions", "syncQueue"], "readwrite");
  const transactionStore = tx.objectStore("transactions");
  const queueStore = tx.objectStore("syncQueue");
  const current = await transactionStore.get(id);
  if (!current || current.user_id !== userId) {
    tx.abort();
    throw new Error("Cette opération n'existe pas dans le stockage local.");
  }
  const queue = await queueStore.index("by-user").getAll(userId);
  const related = queue.filter((op) => op.entity === "transaction" && op.payload.id === id);
  const pendingInsert = related.find((op) => op.action === "insert");
  if (pendingInsert) {
    await Promise.all(related.map((op) => queueStore.delete(op.id)));
  } else {
    await Promise.all(related.filter((op) => op.action === "update").map((op) => queueStore.delete(op.id)));
    const pendingDelete = related.find((op) => op.action === "delete");
    await queueStore.put({
      id: pendingDelete?.id ?? makeId(), user_id: userId, entity: "transaction", action: "delete",
      payload: { id }, status: "pending", created_at: pendingDelete?.created_at ?? new Date().toISOString(),
    });
  }
  await transactionStore.delete(id);
  await tx.done;
}

export async function getPendingOperations(userId: string) {
  const db = await getOfflineDB();
  return db.getAllFromIndex("syncQueue", "by-user-status", [userId, "pending"]);
}

export async function getPendingCount(userId: string) {
  return (await getPendingOperations(userId)).length;
}

// -----------------------------
// Stockage local des objectifs d'épargne et de leurs mouvements.
// -----------------------------

export async function saveSavingsSnapshot(
  userId: string,
  goals: Omit<OfflineSavingsGoal, "user_id" | "sync_status" | "updated_at">[],
  movements: Omit<OfflineSavingsMovement, "user_id" | "sync_status">[]
) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const tx = db.transaction(["savingsGoals", "savingsMovements", "syncQueue"], "readwrite");
  const goalStore = tx.objectStore("savingsGoals");
  const movementStore = tx.objectStore("savingsMovements");
  const queueStore = tx.objectStore("syncQueue");
  const [oldGoals, oldMovements, queued] = await Promise.all([
    goalStore.index("by-user").getAll(userId),
    movementStore.index("by-user").getAll(userId),
    queueStore.index("by-user").getAll(userId),
  ]);
  const pendingGoalIds = new Set(
    queued.filter((op) => op.entity === "savings_goal").map((op) => String(op.payload.id ?? ""))
  );
  const pendingMovementIds = new Set(
    queued.filter((op) => op.entity === "savings_movement").map((op) => String(op.payload.id ?? ""))
  );

  await Promise.all([
    ...oldGoals.map((goal) =>
      goal.sync_status === "pending" || pendingGoalIds.has(goal.id)
        ? Promise.resolve()
        : goalStore.delete(goal.id)
    ),
    ...oldMovements.map((movement) =>
      movement.sync_status === "pending" || pendingMovementIds.has(movement.id)
        ? Promise.resolve()
        : movementStore.delete(movement.id)
    ),
  ]);

  await Promise.all([
    ...goals.map((goal) => {
      if (pendingGoalIds.has(goal.id)) return Promise.resolve();
      return goalStore.put({ ...goal, user_id: userId, sync_status: "synced", updated_at: now });
    }),
    ...movements.map((movement) => {
      if (pendingMovementIds.has(movement.id)) return Promise.resolve();
      return movementStore.put({ ...movement, user_id: userId, sync_status: "synced" });
    }),
  ]);
  await tx.done;
}

export async function getLocalSavings(userId: string) {
  const db = await getOfflineDB();
  const [goals, movements, spaces] = await Promise.all([
    db.getAllFromIndex("savingsGoals", "by-user", userId),
    db.getAllFromIndex("savingsMovements", "by-user", userId),
    db.getAllFromIndex("workspaces", "by-user", userId),
  ]);
  return {
    workspaces: spaces.map(({ id, name }) => ({ id, name })),
    goals: goals.sort((a, b) => b.created_at.localeCompare(a.created_at)),
    movements: movements.sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

function makeOfflineId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export async function addLocalSavingsGoal(
  userId: string,
  goal: Omit<OfflineSavingsGoal, "user_id" | "sync_status" | "updated_at">
) {
  const db = await getOfflineDB();
  const now = new Date().toISOString();
  const local: OfflineSavingsGoal = {
    ...goal, user_id: userId, sync_status: "pending", updated_at: now,
  };
  const operation: SyncOperation = {
    id: makeOfflineId(), user_id: userId, entity: "savings_goal", action: "insert",
    payload: { ...local }, status: "pending", created_at: now,
  };
  const tx = db.transaction(["savingsGoals", "syncQueue"], "readwrite");
  await Promise.all([
    tx.objectStore("savingsGoals").put(local),
    tx.objectStore("syncQueue").put(operation),
  ]);
  await tx.done;
  return local;
}

export async function addLocalSavingsMovement(
  userId: string,
  movement: Omit<OfflineSavingsMovement, "user_id" | "sync_status">
) {
  const db = await getOfflineDB();
  const tx = db.transaction(["savingsGoals", "savingsMovements", "syncQueue"], "readwrite");
  const goalStore = tx.objectStore("savingsGoals");
  const goal = await goalStore.get(movement.goal_id);
  if (!goal || goal.user_id !== userId) {
    tx.abort();
    throw new Error("Objectif introuvable sur cet appareil.");
  }
  const amount = Number(movement.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    tx.abort();
    throw new Error("Montant invalide.");
  }
  if (movement.movement_type === "withdrawal" && amount > Number(goal.saved_amount)) {
    tx.abort();
    throw new Error("Le retrait dépasse le montant économisé.");
  }
  const local: OfflineSavingsMovement = { ...movement, user_id: userId, sync_status: "pending" };
  const updatedGoal: OfflineSavingsGoal = {
    ...goal,
    saved_amount: Number(goal.saved_amount) + (movement.movement_type === "deposit" ? amount : -amount),
    sync_status: "pending",
    updated_at: new Date().toISOString(),
  };
  const now = new Date().toISOString();
  const operation: SyncOperation = {
    id: makeOfflineId(), user_id: userId, entity: "savings_movement", action: "insert",
    payload: { ...local }, status: "pending", created_at: now,
  };
  await Promise.all([
    tx.objectStore("savingsMovements").put(local),
    goalStore.put(updatedGoal),
    tx.objectStore("syncQueue").put(operation),
  ]);
  await tx.done;
  return { movement: local, goal: updatedGoal };
}

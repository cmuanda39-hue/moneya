import { supabase } from "../supabase/client";
import { getOfflineDB } from "./db";
import { getPendingOperations } from "./store";

function transactionPayload(payload: Record<string, unknown>, userId: string) {
  return {
    id: String(payload.id ?? ""),
    workspace_id: String(payload.workspace_id ?? ""),
    account_id: String(payload.account_id ?? ""),
    transaction_type: payload.transaction_type,
    amount: Number(payload.amount),
    category: payload.category ?? null,
    description: payload.description ?? null,
    transaction_date: String(payload.transaction_date ?? ""),
    payment_method: String(payload.payment_method ?? "cash"),
    created_by: userId,
  };
}

async function insertSavingsGoal(payload: Record<string, unknown>) {
  const id = String(payload.id ?? "");
  const workspaceId = String(payload.workspace_id ?? "");
  if (!id || !workspaceId || !String(payload.name ?? "").trim() ||
      !Number.isFinite(Number(payload.target_amount)) || Number(payload.target_amount) <= 0) {
    throw new Error("Données de l'objectif d'épargne invalides.");
  }
  const values = {
    id,
    workspace_id: workspaceId,
    name: String(payload.name),
    target_amount: Number(payload.target_amount),
    currency: String(payload.currency ?? "USD"),
    target_date: payload.target_date ? String(payload.target_date) : null,
  };
  const { error } = await supabase.from("savings_goals").insert(values);
  if (error) {
    const { data: existing, error: lookupError } = await supabase
      .from("savings_goals").select("id, workspace_id").eq("id", id).maybeSingle();
    if (lookupError || !existing || existing.workspace_id !== workspaceId) throw error;
  }
}

async function insertSavingsMovement(payload: Record<string, unknown>) {
  const id = String(payload.id ?? "");
  const goalId = String(payload.goal_id ?? "");
  const amount = Number(payload.amount);
  const movementType = String(payload.movement_type);
  if (!id || !goalId || !Number.isFinite(amount) || amount <= 0 ||
      !["deposit", "withdrawal"].includes(movementType)) {
    throw new Error("Données du mouvement d'épargne invalides.");
  }
  // Vérifier que l'objectif existe côté serveur avant d'envoyer le mouvement.
  const { data: goal, error: goalError } = await supabase
    .from("savings_goals").select("id").eq("id", goalId).maybeSingle();
  if (goalError) throw goalError;
  if (!goal) throw new Error("L'objectif doit être synchronisé avant son mouvement.");

  const { error } = await supabase.from("savings_movements").insert({
    id,
    goal_id: goalId,
    movement_type: movementType,
    amount,
    created_at: String(payload.created_at ?? new Date().toISOString()),
  });
  if (error) {
    const { data: existing, error: lookupError } = await supabase
      .from("savings_movements").select("id, goal_id").eq("id", id).maybeSingle();
    if (lookupError || !existing || existing.goal_id !== goalId) throw error;
  }
}

export async function syncPendingTransactions(userId: string) {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { synced: 0, pending: true };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || authData.user?.id !== userId) {
    throw new Error("Session invalide. Synchronisation suspendue.");
  }

  const db = await getOfflineDB();
  // Tri stable : créer les objectifs avant d'envoyer leurs mouvements.
  const priority: Record<string, number> = {
    workspace: 0, account: 1, transaction: 2, savings_goal: 3, savings_movement: 4,
  };
  const operations = (await getPendingOperations(userId)).sort((a, b) => {
    const rank = (priority[a.entity] ?? 99) - (priority[b.entity] ?? 99);
    return rank || a.created_at.localeCompare(b.created_at);
  });
  let synced = 0;

  for (const operation of operations) {
    try {
      const id = String(operation.payload.id ?? "");
      if (!id) throw new Error("Identifiant manquant.");

      if (operation.entity === "workspace") {
        if (operation.action === "insert") {
          const workspaceId = String(operation.payload.id ?? "");
          const usdId = String(operation.payload.usd_account_id ?? "");
          const cdfId = String(operation.payload.cdf_account_id ?? "");
          const name = String(operation.payload.name ?? "").trim();
          const kind = String(operation.payload.kind ?? "");
          if (!workspaceId || !usdId || !cdfId || !name || !["personal", "company"].includes(kind)) {
            throw new Error("Données de création de l'espace invalides.");
          }
          const { error } = await supabase.rpc("create_moneya_workspace", {
            p_name: name, p_kind: kind, p_workspace_id: workspaceId,
            p_usd_account_id: usdId, p_cdf_account_id: cdfId,
          });
          if (error) throw error;
        } else if (operation.action === "update") {
          const { data, error } = await supabase.from("workspaces")
            .update({ name: String(operation.payload.name ?? "").trim() })
            .eq("id", id).select("id").maybeSingle();
          if (error) throw error;
          if (!data) throw new Error("Modification de l'espace non confirmée par le serveur.");
        }
      } else if (operation.entity === "account") {
        if (operation.action === "insert") {
          const account = {
            id,
            workspace_id: String(operation.payload.workspace_id ?? ""),
            name: String(operation.payload.name ?? "").trim(),
            account_kind: String(operation.payload.account_kind ?? "cash") as "cash" | "bank" | "mobile_wallet" | "other",
            currency: String(operation.payload.currency ?? "USD") as "USD" | "CDF" | "EUR",
            initial_balance: Number(operation.payload.initial_balance ?? 0),
            description: operation.payload.description == null ? null : String(operation.payload.description),
          };
          if (!account.workspace_id || !account.name ||
              !(["cash", "bank", "mobile_wallet", "other"] as string[]).includes(account.account_kind) ||
              !(["USD", "CDF", "EUR"] as string[]).includes(account.currency) ||
              !Number.isFinite(account.initial_balance) || account.initial_balance < 0) {
            throw new Error("Données du compte financier invalides.");
          }
          const { error } = await supabase.from("financial_accounts").insert(account);
          if (error) {
            const { data: existing, error: lookupError } = await supabase
              .from("financial_accounts").select("id, workspace_id").eq("id", id).maybeSingle();
            if (lookupError || !existing || existing.workspace_id !== account.workspace_id) throw error;
          }
        } else if (operation.action === "delete") {
          const { error } = await supabase.from("financial_accounts").delete().eq("id", id);
          if (error) throw error;
        }
      } else if (operation.entity === "transaction") {
        if (operation.action === "insert") {
          const payload = transactionPayload(operation.payload, userId);
          if (!payload.workspace_id || !payload.account_id ||
              !["income", "expense"].includes(String(payload.transaction_type)) ||
              !Number.isFinite(payload.amount) || payload.amount <= 0 || !payload.transaction_date) {
            throw new Error("Données de transaction invalides.");
          }
          const { error } = await supabase.from("financial_transactions").insert(payload);
          if (error) {
            const { data: existing, error: lookupError } = await supabase
              .from("financial_transactions").select("id, created_by").eq("id", id).maybeSingle();
            if (lookupError || !existing || existing.created_by !== userId) throw error;
          }
        } else if (operation.action === "update") {
          const payload = transactionPayload(operation.payload, userId);
          const { data: updatedRow, error } = await supabase.from("financial_transactions")
            .update({
              workspace_id: payload.workspace_id, account_id: payload.account_id,
              transaction_type: payload.transaction_type, amount: payload.amount,
              category: payload.category, description: payload.description,
              transaction_date: payload.transaction_date, payment_method: payload.payment_method,
            })
            .eq("id", id).eq("created_by", userId).select("id").maybeSingle();
          if (error) throw error;
          if (!updatedRow) throw new Error("Modification non confirmée par le serveur.");
        } else if (operation.action === "delete") {
          const { error } = await supabase.from("financial_transactions")
            .delete().eq("id", id).eq("created_by", userId);
          if (error) throw error;
        }
      } else if (operation.entity === "savings_goal" && operation.action === "insert") {
        await insertSavingsGoal(operation.payload);
      } else if (operation.entity === "savings_movement" && operation.action === "insert") {
        await insertSavingsMovement(operation.payload);
      } else {
        // Les autres entités ne sont pas encore gérées par ce synchroniseur.
        continue;
      }

      const stores = ["syncQueue", "transactions", "savingsGoals", "savingsMovements", "workspaces", "accounts"] as const;
      const tx = db.transaction([...stores], "readwrite");
      if (operation.entity === "account" && operation.action === "delete") {
        const local = await tx.objectStore("accounts").get(id);
        if (local?.user_id === userId) await tx.objectStore("accounts").delete(id);
      } else if (operation.entity === "transaction") {
        const local = await tx.objectStore("transactions").get(id);
        if (operation.action !== "delete" && local?.user_id === userId) {
          local.sync_status = "synced";
          local.updated_at = new Date().toISOString();
          await tx.objectStore("transactions").put(local);
        }
        if (operation.action === "delete") await tx.objectStore("transactions").delete(id);
      } else if (operation.entity === "savings_goal") {
        const local = await tx.objectStore("savingsGoals").get(id);
        if (local?.user_id === userId) {
          local.sync_status = "synced";
          local.updated_at = new Date().toISOString();
          await tx.objectStore("savingsGoals").put(local);
        }
      } else if (operation.entity === "savings_movement") {
        const local = await tx.objectStore("savingsMovements").get(id);
        if (local?.user_id === userId) {
          local.sync_status = "synced";
          await tx.objectStore("savingsMovements").put(local);
        }
        const goalId = String(operation.payload.goal_id ?? "");
        const remaining = await tx.objectStore("syncQueue").index("by-user").getAll(userId);
        const goalStillPending = remaining.some((item) =>
          item.id !== operation.id &&
          ((item.entity === "savings_goal" && item.payload.id === goalId) ||
           (item.entity === "savings_movement" && item.payload.goal_id === goalId))
        );
        if (!goalStillPending && goalId) {
          const goal = await tx.objectStore("savingsGoals").get(goalId);
          if (goal?.user_id === userId) {
            goal.sync_status = "synced";
            goal.updated_at = new Date().toISOString();
            await tx.objectStore("savingsGoals").put(goal);
          }
        }
      }
      await tx.objectStore("syncQueue").delete(operation.id);
      await tx.done;
      synced++;
    } catch (error) {
      const current = await db.get("syncQueue", operation.id);
      if (current?.user_id === userId) {
        await db.put("syncQueue", {
          ...current,
          status: "pending",
          error: error instanceof Error ? error.message : "Échec de synchronisation",
        });
      }
    }
  }

  return { synced, pending: (await getPendingOperations(userId)).length > 0 };
}

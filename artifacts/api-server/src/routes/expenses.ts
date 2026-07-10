import { Router } from "express";
import { db } from "@workspace/db";
import { expensesTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

// GET /expenses/by-category — before /:id
router.get("/by-category", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const expenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));
    const total = expenses.reduce((a, e) => a + e.amount, 0);
    const byCategory: Record<string, { total: number; count: number }> = {};
    for (const e of expenses) {
      if (!byCategory[e.category]) byCategory[e.category] = { total: 0, count: 0 };
      byCategory[e.category].total += e.amount;
      byCategory[e.category].count++;
    }
    res.json(Object.entries(byCategory).map(([category, { total: catTotal, count }]) => ({
      category, total: catTotal, count, percentage: total > 0 ? (catTotal / total) * 100 : 0,
    })).sort((a, b) => b.total - a.total));
  } catch (err) {
    req.log.error({ err }, "ExpensesByCategory error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    let expenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));
    if (req.query.category) expenses = expenses.filter(e => e.category === req.query.category);
    if (req.query.from) expenses = expenses.filter(e => e.date >= (req.query.from as string));
    if (req.query.to) expenses = expenses.filter(e => e.date <= (req.query.to as string));
    res.json(expenses.sort((a, b) => b.date.localeCompare(a.date)));
  } catch (err) {
    req.log.error({ err }, "ListExpenses error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { amount, category, description, date, notes, receiptUrl } = req.body;
    if (!amount || !category || !description) { res.status(400).json({ error: "amount, category, description required" }); return; }
    const [e] = await db.insert(expensesTable).values({
      businessId: bizId, amount, category, description,
      date: date ?? new Date().toISOString().slice(0, 10),
      notes: notes ?? null, receiptUrl: receiptUrl ?? null,
    }).returning();
    res.status(201).json(e);
  } catch (err) {
    req.log.error({ err }, "CreateExpense error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [e] = await db.select().from(expensesTable).where(and(eq(expensesTable.id, +req.params.id), eq(expensesTable.businessId, bizId))).limit(1);
    if (!e) { res.status(404).json({ error: "Expense not found" }); return; }
    res.json(e);
  } catch (err) {
    req.log.error({ err }, "GetExpense error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    for (const f of ["amount","category","description","date","notes","receiptUrl"] as const) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [e] = await db.update(expensesTable).set(updates).where(and(eq(expensesTable.id, +req.params.id), eq(expensesTable.businessId, bizId))).returning();
    res.json(e);
  } catch (err) {
    req.log.error({ err }, "UpdateExpense error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(expensesTable).where(and(eq(expensesTable.id, +req.params.id), eq(expensesTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteExpense error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

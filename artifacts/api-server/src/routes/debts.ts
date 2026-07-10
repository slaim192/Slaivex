import { Router } from "express";
import { db } from "@workspace/db";
import { debtsTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

function enrichDebt(d: typeof debtsTable.$inferSelect) {
  const remaining = d.amount - d.paidAmount;
  let status = d.status;
  if (remaining <= 0) status = "paid";
  else if (d.paidAmount > 0) status = "partial";
  else if (d.dueDate && new Date(d.dueDate) < new Date()) status = "overdue";
  return { ...d, remainingAmount: Math.max(0, remaining), status };
}

// GET /debts/summary — before /:id
router.get("/summary", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const debts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));
    const now = new Date();
    const soon = new Date(now); soon.setDate(soon.getDate() + 7);
    const totalOwedToMe = debts.filter(d => d.type === "owed_to_me" && d.status !== "paid").reduce((a, d) => a + (d.amount - d.paidAmount), 0);
    const totalIOwe = debts.filter(d => d.type === "i_owe" && d.status !== "paid").reduce((a, d) => a + (d.amount - d.paidAmount), 0);
    const overdueCount = debts.filter(d => d.dueDate && new Date(d.dueDate) < now && d.status !== "paid").length;
    const upcomingCount = debts.filter(d => d.dueDate && new Date(d.dueDate) >= now && new Date(d.dueDate) <= soon && d.status !== "paid").length;
    res.json({ totalOwedToMe, totalIOwe, overdueCount, upcomingCount });
  } catch (err) {
    req.log.error({ err }, "DebtSummary error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    let debts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));
    if (req.query.type) debts = debts.filter(d => d.type === req.query.type);
    res.json(debts.map(enrichDebt).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  } catch (err) {
    req.log.error({ err }, "ListDebts error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { personName, phone, amount, type, reason, dueDate, notes, customerId, supplierId } = req.body;
    if (!personName || !amount || !type) { res.status(400).json({ error: "personName, amount, type required" }); return; }
    const [d] = await db.insert(debtsTable).values({
      businessId: bizId, personName, phone: phone ?? null, amount, type, reason: reason ?? null,
      dueDate: dueDate ?? null, notes: notes ?? null, customerId: customerId ?? null, supplierId: supplierId ?? null,
    }).returning();
    res.status(201).json(enrichDebt(d));
  } catch (err) {
    req.log.error({ err }, "CreateDebt error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [d] = await db.select().from(debtsTable).where(and(eq(debtsTable.id, +req.params.id), eq(debtsTable.businessId, bizId))).limit(1);
    if (!d) { res.status(404).json({ error: "Debt not found" }); return; }
    res.json(enrichDebt(d));
  } catch (err) {
    req.log.error({ err }, "GetDebt error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    for (const f of ["personName","phone","amount","paidAmount","dueDate","notes","status"] as const) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [d] = await db.update(debtsTable).set(updates).where(and(eq(debtsTable.id, +req.params.id), eq(debtsTable.businessId, bizId))).returning();
    res.json(enrichDebt(d));
  } catch (err) {
    req.log.error({ err }, "UpdateDebt error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(debtsTable).where(and(eq(debtsTable.id, +req.params.id), eq(debtsTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteDebt error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

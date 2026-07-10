import { Router } from "express";
import { db } from "@workspace/db";
import { goalsTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

function enrichGoal(g: typeof goalsTable.$inferSelect) {
  return {
    ...g,
    progressPercent: g.targetAmount > 0 ? Math.min(100, (g.currentAmount / g.targetAmount) * 100) : 0,
  };
}

router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const goals = await db.select().from(goalsTable).where(eq(goalsTable.businessId, bizId));
    res.json(goals.map(enrichGoal));
  } catch (err) {
    req.log.error({ err }, "ListGoals error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { title, targetAmount, period, category, dueDate } = req.body;
    if (!title || !targetAmount || !period) { res.status(400).json({ error: "title, targetAmount, period required" }); return; }
    const [g] = await db.insert(goalsTable).values({
      businessId: bizId, title, targetAmount, period, category: category ?? null, dueDate: dueDate ?? null,
    }).returning();
    res.status(201).json(enrichGoal(g));
  } catch (err) {
    req.log.error({ err }, "CreateGoal error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    for (const f of ["title","targetAmount","currentAmount","status"] as const) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [g] = await db.update(goalsTable).set(updates).where(and(eq(goalsTable.id, +req.params.id), eq(goalsTable.businessId, bizId))).returning();
    res.json(enrichGoal(g));
  } catch (err) {
    req.log.error({ err }, "UpdateGoal error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(goalsTable).where(and(eq(goalsTable.id, +req.params.id), eq(goalsTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteGoal error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

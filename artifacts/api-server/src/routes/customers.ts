import { Router } from "express";
import { db } from "@workspace/db";
import { customersTable, businessesTable, salesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

async function enrichCustomer(c: typeof customersTable.$inferSelect, bizId: number) {
  const sales = await db.select().from(salesTable).where(and(eq(salesTable.businessId, bizId), eq(salesTable.customerId, c.id)));
  return {
    ...c,
    totalPurchases: sales.reduce((a, s) => a + s.total, 0),
    outstandingBalance: 0,
    purchaseCount: sales.length,
  };
}

// GET /customers/top — before /:id
router.get("/top", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const customers = await db.select().from(customersTable).where(eq(customersTable.businessId, bizId));
    const enriched = await Promise.all(customers.map(c => enrichCustomer(c, bizId)));
    res.json(enriched.sort((a, b) => b.totalPurchases - a.totalPurchases).slice(0, 10));
  } catch (err) {
    req.log.error({ err }, "TopCustomers error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /customers
router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    let customers = await db.select().from(customersTable).where(eq(customersTable.businessId, bizId));
    if (req.query.search) {
      const q = (req.query.search as string).toLowerCase();
      customers = customers.filter(c => c.name.toLowerCase().includes(q) || c.phone?.includes(q) || c.email?.toLowerCase().includes(q));
    }
    const enriched = await Promise.all(customers.map(c => enrichCustomer(c, bizId)));
    res.json(enriched);
  } catch (err) {
    req.log.error({ err }, "ListCustomers error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /customers
router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { name, phone, email, address, notes } = req.body;
    if (!name) { res.status(400).json({ error: "name required" }); return; }
    const [c] = await db.insert(customersTable).values({ businessId: bizId, name, phone: phone ?? null, email: email ?? null, address: address ?? null, notes: notes ?? null }).returning();
    res.status(201).json({ ...c, totalPurchases: 0, outstandingBalance: 0, purchaseCount: 0 });
  } catch (err) {
    req.log.error({ err }, "CreateCustomer error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /customers/:id
router.get("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [c] = await db.select().from(customersTable).where(and(eq(customersTable.id, +req.params.id), eq(customersTable.businessId, bizId))).limit(1);
    if (!c) { res.status(404).json({ error: "Customer not found" }); return; }
    res.json(await enrichCustomer(c, bizId));
  } catch (err) {
    req.log.error({ err }, "GetCustomer error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /customers/:id
router.patch("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    for (const f of ["name","phone","email","address","notes"] as const) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [c] = await db.update(customersTable).set(updates).where(and(eq(customersTable.id, +req.params.id), eq(customersTable.businessId, bizId))).returning();
    res.json(await enrichCustomer(c, bizId));
  } catch (err) {
    req.log.error({ err }, "UpdateCustomer error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /customers/:id
router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(customersTable).where(and(eq(customersTable.id, +req.params.id), eq(customersTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteCustomer error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

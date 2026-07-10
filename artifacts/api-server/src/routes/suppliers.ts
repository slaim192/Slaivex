import { Router } from "express";
import { db } from "@workspace/db";
import { suppliersTable, businessesTable, productsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

async function enrichSupplier(s: typeof suppliersTable.$inferSelect, bizId: number) {
  const products = await db.select().from(productsTable).where(and(eq(productsTable.businessId, bizId), eq(productsTable.supplierId, s.id)));
  return { ...s, productCount: products.length };
}

router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const suppliers = await db.select().from(suppliersTable).where(eq(suppliersTable.businessId, bizId));
    res.json(await Promise.all(suppliers.map(s => enrichSupplier(s, bizId))));
  } catch (err) {
    req.log.error({ err }, "ListSuppliers error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { name, company, phone, email, address, notes } = req.body;
    if (!name) { res.status(400).json({ error: "name required" }); return; }
    const [s] = await db.insert(suppliersTable).values({ businessId: bizId, name, company: company ?? null, phone: phone ?? null, email: email ?? null, address: address ?? null, notes: notes ?? null }).returning();
    res.status(201).json({ ...s, productCount: 0 });
  } catch (err) {
    req.log.error({ err }, "CreateSupplier error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [s] = await db.select().from(suppliersTable).where(and(eq(suppliersTable.id, +req.params.id), eq(suppliersTable.businessId, bizId))).limit(1);
    if (!s) { res.status(404).json({ error: "Supplier not found" }); return; }
    res.json(await enrichSupplier(s, bizId));
  } catch (err) {
    req.log.error({ err }, "GetSupplier error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    for (const f of ["name","company","phone","email","address","notes"] as const) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [s] = await db.update(suppliersTable).set(updates).where(and(eq(suppliersTable.id, +req.params.id), eq(suppliersTable.businessId, bizId))).returning();
    res.json(await enrichSupplier(s, bizId));
  } catch (err) {
    req.log.error({ err }, "UpdateSupplier error");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(suppliersTable).where(and(eq(suppliersTable.id, +req.params.id), eq(suppliersTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteSupplier error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

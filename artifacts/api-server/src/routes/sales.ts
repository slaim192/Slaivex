import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, businessesTable, productsTable, customersTable } from "@workspace/db";
import { eq, and, gte, lte } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

// GET /sales/summary — must be before /:id
router.get("/summary", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const period = (req.query.period as string) ?? "today";
    const now = new Date();
    let start: Date;
    if (period === "today") { start = new Date(now); start.setHours(0,0,0,0); }
    else if (period === "week") { start = new Date(now); start.setDate(start.getDate() - start.getDay()); start.setHours(0,0,0,0); }
    else if (period === "month") { start = new Date(now.getFullYear(), now.getMonth(), 1); }
    else { start = new Date(now.getFullYear(), 0, 1); }

    const sales = await db.select().from(salesTable).where(and(eq(salesTable.businessId, bizId), gte(salesTable.createdAt, start)));
    const totalRevenue = sales.reduce((a, s) => a + s.total, 0);
    const totalProfit = sales.reduce((a, s) => a + (s.profit ?? 0), 0);
    const byPaymentMethod: Record<string, number> = {};
    for (const s of sales) {
      byPaymentMethod[s.paymentMethod] = (byPaymentMethod[s.paymentMethod] ?? 0) + s.total;
    }
    res.json({ totalSales: sales.length, totalRevenue, totalProfit, count: sales.length, byPaymentMethod });
  } catch (err) {
    req.log.error({ err }, "SalesSummary error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /sales
router.get("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    let sales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    if (req.query.payment_method) sales = sales.filter(s => s.paymentMethod === req.query.payment_method);
    if (req.query.from) sales = sales.filter(s => new Date(s.createdAt) >= new Date(req.query.from as string));
    if (req.query.to) sales = sales.filter(s => new Date(s.createdAt) <= new Date(req.query.to as string));

    // Enrich with customer names
    const customers = await db.select().from(customersTable).where(eq(customersTable.businessId, bizId));
    const result = sales.map(s => ({
      ...s,
      customerName: s.customerId ? (customers.find(c => c.id === s.customerId)?.name ?? null) : null,
    }));
    res.json(result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
  } catch (err) {
    req.log.error({ err }, "ListSales error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /sales
router.post("/", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { customerId, items, paymentMethod, discount = 0, vatEnabled = false, notes } = req.body;
    if (!items?.length || !paymentMethod) {
      res.status(400).json({ error: "items and paymentMethod are required" }); return;
    }

    // Get products to calculate profit
    const products = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));

    const subtotal = items.reduce((a: number, i: { unitPrice: number; quantity: number; discount?: number }) =>
      a + i.unitPrice * i.quantity * (1 - (i.discount ?? 0) / 100), 0);
    const discountAmount = subtotal * (discount / 100);
    const afterDiscount = subtotal - discountAmount;
    const vat = vatEnabled ? afterDiscount * 0.18 : 0;
    const total = afterDiscount + vat;
    const profit = items.reduce((a: number, i: { productId?: number; unitPrice: number; quantity: number; discount?: number }) => {
      const p = products.find(p => p.id === i.productId);
      if (!p) return a + i.unitPrice * i.quantity * 0.2;
      return a + (i.unitPrice - p.buyingPrice) * i.quantity;
    }, 0);

    const [sale] = await db.insert(salesTable).values({
      businessId: bizId,
      customerId: customerId ?? null,
      items,
      subtotal,
      discount: discountAmount,
      vat,
      total,
      profit,
      paymentMethod,
      vatEnabled,
      notes: notes ?? null,
    }).returning();

    // Reduce stock
    for (const item of items) {
      if (item.productId) {
        const p = products.find(p => p.id === item.productId);
        if (p) {
          await db.update(productsTable).set({ stock: Math.max(0, p.stock - item.quantity) }).where(eq(productsTable.id, p.id));
        }
      }
    }

    res.status(201).json({ ...sale, customerName: null });
  } catch (err) {
    req.log.error({ err }, "CreateSale error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /sales/:id
router.get("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [sale] = await db.select().from(salesTable).where(and(eq(salesTable.id, +req.params.id), eq(salesTable.businessId, bizId))).limit(1);
    if (!sale) { res.status(404).json({ error: "Sale not found" }); return; }
    const customers = await db.select({ id: customersTable.id, name: customersTable.name }).from(customersTable);
    res.json({ ...sale, customerName: sale.customerId ? (customers.find(c => c.id === sale.customerId)?.name ?? null) : null });
  } catch (err) {
    req.log.error({ err }, "GetSale error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /sales/:id
router.delete("/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(salesTable).where(and(eq(salesTable.id, +req.params.id), eq(salesTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteSale error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

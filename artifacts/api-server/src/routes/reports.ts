import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, expensesTable, productsTable, businessesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

// GET /reports/profit-loss
router.get("/profit-loss", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const period = (req.query.period as string) ?? "monthly";
    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));

    const now = new Date();
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

    let data: { label: string; revenue: number; expenses: number; profit: number }[] = [];
    if (period === "monthly") {
      data = months.slice(0, now.getMonth() + 1).map((m, i) => {
        const rev = allSales.filter(s => new Date(s.createdAt).getMonth() === i).reduce((a, s) => a + s.total, 0);
        const exp = allExpenses.filter(e => new Date(e.date).getMonth() === i).reduce((a, e) => a + e.amount, 0);
        return { label: m, revenue: rev, expenses: exp, profit: rev - exp };
      });
    } else if (period === "yearly") {
      const years = Array.from(new Set([...allSales.map(s => new Date(s.createdAt).getFullYear()), ...allExpenses.map(e => new Date(e.date).getFullYear())])).sort();
      data = years.map(y => {
        const rev = allSales.filter(s => new Date(s.createdAt).getFullYear() === y).reduce((a, s) => a + s.total, 0);
        const exp = allExpenses.filter(e => new Date(e.date).getFullYear() === y).reduce((a, e) => a + e.amount, 0);
        return { label: String(y), revenue: rev, expenses: exp, profit: rev - exp };
      });
    }

    const totalRevenue = allSales.reduce((a, s) => a + s.total, 0);
    const totalExpenses = allExpenses.reduce((a, e) => a + e.amount, 0);
    const grossProfit = allSales.reduce((a, s) => a + (s.profit ?? 0), 0);
    const netProfit = totalRevenue - totalExpenses;

    res.json({
      period, from: null, to: null,
      totalRevenue, totalExpenses, grossProfit, netProfit,
      profitMargin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0,
      data,
    });
  } catch (err) {
    req.log.error({ err }, "ProfitLoss error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /reports/inventory
router.get("/inventory", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const products = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const totalValue = products.reduce((a, p) => a + p.sellingPrice * p.stock, 0);
    const totalCostValue = products.reduce((a, p) => a + p.buyingPrice * p.stock, 0);

    const byCategory: Record<string, { count: number; value: number }> = {};
    for (const p of products) {
      const cat = p.categoryId ? String(p.categoryId) : "Uncategorized";
      if (!byCategory[cat]) byCategory[cat] = { count: 0, value: 0 };
      byCategory[cat].count++;
      byCategory[cat].value += p.sellingPrice * p.stock;
    }

    res.json({
      totalProducts: products.length,
      totalValue,
      totalCostValue,
      potentialProfit: totalValue - totalCostValue,
      lowStockCount: products.filter(p => p.stock <= p.minStock && p.stock > 0).length,
      outOfStockCount: products.filter(p => p.stock === 0).length,
      categories: Object.entries(byCategory).map(([category, { count, value }]) => ({ category, count, value })),
    });
  } catch (err) {
    req.log.error({ err }, "InventoryReport error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /reports/top-products
router.get("/top-products", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const limit = parseInt(req.query.limit as string) || 10;
    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));

    const stats: Record<string, { productId: number; productName: string; quantitySold: number; revenue: number; profit: number }> = {};
    for (const sale of allSales) {
      const items = sale.items as Array<{ productId: number | null; productName: string; quantity: number; unitPrice: number; discount: number }>;
      for (const item of items) {
        const key = item.productName;
        if (!stats[key]) stats[key] = { productId: item.productId ?? 0, productName: item.productName, quantitySold: 0, revenue: 0, profit: 0 };
        stats[key].quantitySold += item.quantity;
        stats[key].revenue += item.quantity * item.unitPrice;
      }
    }

    const sorted = Object.values(stats).sort((a, b) => b.revenue - a.revenue).slice(0, limit);
    res.json(sorted.map((s, i) => ({ ...s, rank: i + 1 })));
  } catch (err) {
    req.log.error({ err }, "TopProducts error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

import { Router } from "express";
import { db } from "@workspace/db";
import {
  businessesTable, salesTable, expensesTable, productsTable, debtsTable, customersTable
} from "@workspace/db";
import { eq, gte, and, sql } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBusinessId(userId: number): Promise<number | null> {
  const [biz] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return biz?.id ?? null;
}

function startOfDay() {
  const d = new Date(); d.setHours(0, 0, 0, 0); return d;
}
function startOfWeek() {
  const d = new Date(); d.setDate(d.getDate() - d.getDay()); d.setHours(0, 0, 0, 0); return d;
}
function startOfMonth() {
  const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d;
}
function startOfYear() {
  const d = new Date(); d.setMonth(0, 1); d.setHours(0, 0, 0, 0); return d;
}

// GET /dashboard/summary
router.get("/summary", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBusinessId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }

    const todayStart = startOfDay();
    const weekStart = startOfWeek();
    const monthStart = startOfMonth();
    const yearStart = startOfYear();

    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));
    const allProducts = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const allDebts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));

    const todaySales = allSales.filter(s => new Date(s.createdAt) >= todayStart);
    const weekSales = allSales.filter(s => new Date(s.createdAt) >= weekStart);
    const monthSales = allSales.filter(s => new Date(s.createdAt) >= monthStart);
    const yearSales = allSales.filter(s => new Date(s.createdAt) >= yearStart);

    const todayExpenses = allExpenses.filter(e => new Date(e.createdAt) >= todayStart);
    const monthExpenses = allExpenses.filter(e => new Date(e.createdAt) >= monthStart);
    const yearExpenses = allExpenses.filter(e => new Date(e.createdAt) >= yearStart);

    const sum = (arr: { total: number }[]) => arr.reduce((a, s) => a + s.total, 0);
    const sumProfit = (arr: { profit: number }[]) => arr.reduce((a, s) => a + (s.profit ?? 0), 0);
    const sumExp = (arr: { amount: number }[]) => arr.reduce((a, e) => a + e.amount, 0);

    const todaySalesTotal = sum(todaySales);
    const todayExpTotal = sumExp(todayExpenses);
    const inventoryValue = allProducts.reduce((a, p) => a + p.sellingPrice * p.stock, 0);
    const lowStockCount = allProducts.filter(p => p.stock <= p.minStock).length;

    const debtsOwedToMe = allDebts.filter(d => d.type === "owed_to_me" && d.status !== "paid");
    const debtsIOwe = allDebts.filter(d => d.type === "i_owe" && d.status !== "paid");
    const totalOwedToMe = debtsOwedToMe.reduce((a, d) => a + (d.amount - d.paidAmount), 0);
    const totalIOwe = debtsIOwe.reduce((a, d) => a + (d.amount - d.paidAmount), 0);

    // Health score components (0-100 each)
    const profitMargin = todaySalesTotal > 0 ? (sum(todaySales) - sumExp(todayExpenses)) / sum(todaySales) * 100 : 50;
    const stockScore = Math.max(0, 100 - (lowStockCount / Math.max(allProducts.length, 1)) * 100);
    const debtRecovery = debtsOwedToMe.length === 0 ? 100 : Math.max(0, 100 - totalOwedToMe / 1000);
    const healthScore = Math.round((Math.min(100, Math.max(0, profitMargin)) * 0.3 + stockScore * 0.3 + debtRecovery * 0.2 + 60 * 0.2));

    res.json({
      todaySales: todaySalesTotal,
      todayExpenses: todayExpTotal,
      todayProfit: todaySalesTotal - todayExpTotal,
      weeklyProfit: sum(weekSales) - sumExp(allExpenses.filter(e => new Date(e.createdAt) >= weekStart)),
      monthlyProfit: sum(monthSales) - sumExp(monthExpenses),
      annualProfit: sum(yearSales) - sumExp(yearExpenses),
      inventoryValue,
      cashBalance: sum(allSales.filter(s => s.paymentMethod === "cash")),
      mobileMoneyBalance: sum(allSales.filter(s => ["mtn_momo", "airtel_money"].includes(s.paymentMethod))),
      bankBalance: sum(allSales.filter(s => s.paymentMethod === "bank")),
      totalOwedToMe,
      totalIOwe,
      lowStockCount,
      businessHealthScore: healthScore,
    });
  } catch (err) {
    req.log.error({ err }, "DashboardSummary error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /dashboard/charts
router.get("/charts", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBusinessId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const period = (req.query.period as string) ?? "monthly";

    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const now = new Date();

    let labels: string[] = [];
    let salesData: number[] = [];
    let expenseData: number[] = [];
    let profitData: number[] = [];

    if (period === "daily") {
      labels = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(now); d.setDate(d.getDate() - (6 - i)); return days[d.getDay()];
      });
      salesData = labels.map((_, i) => {
        const d = new Date(now); d.setDate(d.getDate() - (6 - i)); d.setHours(0, 0, 0, 0);
        const end = new Date(d); end.setHours(23, 59, 59, 999);
        return allSales.filter(s => new Date(s.createdAt) >= d && new Date(s.createdAt) <= end).reduce((a, s) => a + s.total, 0);
      });
      expenseData = labels.map((_, i) => {
        const d = new Date(now); d.setDate(d.getDate() - (6 - i));
        const ds = d.toISOString().slice(0, 10);
        return allExpenses.filter(e => e.date === ds).reduce((a, e) => a + e.amount, 0);
      });
    } else if (period === "weekly") {
      labels = Array.from({ length: 8 }, (_, i) => `W${i + 1}`);
      salesData = labels.map((_, i) => {
        const weekStart = new Date(now); weekStart.setDate(weekStart.getDate() - (7 - i) * 7); weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate() + 7);
        return allSales.filter(s => new Date(s.createdAt) >= weekStart && new Date(s.createdAt) < weekEnd).reduce((a, s) => a + s.total, 0);
      });
      expenseData = labels.map(() => 0);
    } else if (period === "monthly") {
      labels = months.slice(0, now.getMonth() + 1);
      salesData = labels.map((_, i) => {
        return allSales.filter(s => new Date(s.createdAt).getMonth() === i && new Date(s.createdAt).getFullYear() === now.getFullYear()).reduce((a, s) => a + s.total, 0);
      });
      expenseData = labels.map((_, i) => {
        return allExpenses.filter(e => {
          const d = new Date(e.date); return d.getMonth() === i && d.getFullYear() === now.getFullYear();
        }).reduce((a, e) => a + e.amount, 0);
      });
    } else {
      labels = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - 4 + i));
      salesData = labels.map((y) => allSales.filter(s => new Date(s.createdAt).getFullYear() === +y).reduce((a, s) => a + s.total, 0));
      expenseData = labels.map((y) => allExpenses.filter(e => new Date(e.date).getFullYear() === +y).reduce((a, e) => a + e.amount, 0));
    }

    profitData = salesData.map((s, i) => s - (expenseData[i] ?? 0));
    res.json({ labels, sales: salesData, profit: profitData, expenses: expenseData });
  } catch (err) {
    req.log.error({ err }, "DashboardCharts error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /dashboard/health-score
router.get("/health-score", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBusinessId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }

    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));
    const allProducts = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const allDebts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));

    const totalRev = allSales.reduce((a, s) => a + s.total, 0);
    const totalExp = allExpenses.reduce((a, e) => a + e.amount, 0);
    const lowStock = allProducts.filter(p => p.stock <= p.minStock).length;
    const overdue = allDebts.filter(d => d.status === "overdue").length;

    const salesScore = Math.min(100, (totalRev / 1000) * 10);
    const profitScore = totalRev > 0 ? Math.min(100, ((totalRev - totalExp) / totalRev) * 100) : 50;
    const expenseScore = Math.max(0, 100 - (totalExp / Math.max(totalRev, 1)) * 100);
    const inventoryScore = Math.max(0, 100 - (lowStock / Math.max(allProducts.length, 1)) * 100);
    const debtRecovery = Math.max(0, 100 - overdue * 10);
    const cashFlow = totalRev > totalExp ? 80 : 40;

    const score = Math.round(salesScore * 0.2 + profitScore * 0.25 + expenseScore * 0.15 + inventoryScore * 0.2 + debtRecovery * 0.1 + cashFlow * 0.1);
    const grade = score >= 80 ? "A" : score >= 60 ? "B" : score >= 40 ? "C" : "D";
    const recommendations: string[] = [];
    if (lowStock > 0) recommendations.push(`Restock ${lowStock} low-stock products to avoid lost sales.`);
    if (overdue > 0) recommendations.push(`Follow up on ${overdue} overdue debts to improve cash flow.`);
    if (profitScore < 50) recommendations.push("Review pricing to improve profit margins.");
    if (totalExp > totalRev * 0.7) recommendations.push("Consider reducing operational expenses.");
    if (recommendations.length === 0) recommendations.push("Great work! Keep growing your business.");

    res.json({ score, grade, components: { sales: salesScore, profit: profitScore, expenses: expenseScore, inventory: inventoryScore, debtRecovery, cashFlow }, recommendations });
  } catch (err) {
    req.log.error({ err }, "HealthScore error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /dashboard/recent-transactions
router.get("/recent-transactions", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBusinessId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }

    const sales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId)).limit(10);
    const expenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId)).limit(10);

    const transactions = [
      ...sales.map(s => ({ id: s.id, type: "sale", amount: s.total, description: `Sale - ${s.paymentMethod}`, paymentMethod: s.paymentMethod, createdAt: s.createdAt })),
      ...expenses.map(e => ({ id: e.id + 100000, type: "expense", amount: e.amount, description: e.description, paymentMethod: null, createdAt: e.createdAt })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 15);

    res.json(transactions);
  } catch (err) {
    req.log.error({ err }, "RecentTransactions error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

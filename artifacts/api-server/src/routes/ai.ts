import { Router } from "express";
import { db } from "@workspace/db";
import { salesTable, expensesTable, productsTable, debtsTable, businessesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

// POST /ai/ask
router.post("/ask", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { question } = req.body;
    if (!question) { res.status(400).json({ error: "question required" }); return; }

    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));
    const allProducts = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const allDebts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));

    const totalRevenue = allSales.reduce((a, s) => a + s.total, 0);
    const totalExpenses = allExpenses.reduce((a, e) => a + e.amount, 0);
    const totalProfit = totalRevenue - totalExpenses;
    const lowStock = allProducts.filter(p => p.stock <= p.minStock);
    const overdueDebts = allDebts.filter(d => d.status === "overdue" || (d.dueDate && new Date(d.dueDate) < new Date() && d.status !== "paid"));

    const q = question.toLowerCase();
    let answer = "";
    let suggestions: string[] = [];

    if (q.includes("profit")) {
      answer = `Your total profit is ${totalProfit.toFixed(2)}. Revenue is ${totalRevenue.toFixed(2)} and expenses are ${totalExpenses.toFixed(2)}.`;
      suggestions = ["How can I increase profit?", "What are my top expenses?"];
    } else if (q.includes("revenue") || q.includes("sales")) {
      answer = `Your total revenue is ${totalRevenue.toFixed(2)} from ${allSales.length} sales.`;
      suggestions = ["What are my best selling products?", "Show my sales by payment method"];
    } else if (q.includes("expense")) {
      const byCategory: Record<string, number> = {};
      for (const e of allExpenses) byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
      const topCat = Object.entries(byCategory).sort((a, b) => b[1] - a[1])[0];
      answer = `Your total expenses are ${totalExpenses.toFixed(2)}. Highest category: ${topCat ? `${topCat[0]} (${topCat[1].toFixed(2)})` : "No data yet"}.`;
      suggestions = ["How can I reduce expenses?", "Show expense breakdown"];
    } else if (q.includes("stock") || q.includes("inventory")) {
      answer = `You have ${allProducts.length} products. ${lowStock.length} are low on stock.${lowStock.length > 0 ? ` Restock: ${lowStock.slice(0, 3).map(p => p.name).join(", ")}.` : ""}`;
      suggestions = ["Which products sell the most?", "What should I reorder?"];
    } else if (q.includes("debt") || q.includes("owe")) {
      const owedToMe = allDebts.filter(d => d.type === "owed_to_me").reduce((a, d) => a + (d.amount - d.paidAmount), 0);
      const iOwe = allDebts.filter(d => d.type === "i_owe").reduce((a, d) => a + (d.amount - d.paidAmount), 0);
      answer = `People owe you ${owedToMe.toFixed(2)}. You owe ${iOwe.toFixed(2)}. ${overdueDebts.length} debts are overdue.`;
      suggestions = ["Who owes me the most?", "How do I collect debts faster?"];
    } else if (q.includes("best") || q.includes("top product")) {
      const productSales: Record<string, number> = {};
      for (const s of allSales) {
        const items = s.items as Array<{ productName: string; quantity: number }>;
        for (const i of items) productSales[i.productName] = (productSales[i.productName] ?? 0) + i.quantity;
      }
      const top = Object.entries(productSales).sort((a, b) => b[1] - a[1]).slice(0, 3);
      answer = top.length > 0 ? `Your best selling products: ${top.map(([n, q]) => `${n} (${q} units)`).join(", ")}.` : "No sales data yet. Start recording sales to get insights!";
      suggestions = ["How can I stock up on best sellers?", "Show full sales report"];
    } else if (q.includes("advice") || q.includes("grow") || q.includes("improve")) {
      const tips = [
        totalProfit < 0 ? "Your expenses exceed revenue — review and cut unnecessary costs immediately." : "Your business is profitable! Focus on scaling what's working.",
        lowStock.length > 0 ? `Restock ${lowStock.length} low-stock items to avoid missed sales.` : "Your inventory levels are healthy.",
        overdueDebts.length > 0 ? `Chase ${overdueDebts.length} overdue debts — this is cash you're owed.` : "Your debt recovery is on track.",
        "Track daily sales consistently for better insights.",
        "Consider loyalty programs to retain your best customers.",
      ];
      answer = tips.join(" ");
      suggestions = ["What are my strengths?", "How can I improve cash flow?"];
    } else {
      answer = `Based on your data: Revenue ${totalRevenue.toFixed(2)}, Expenses ${totalExpenses.toFixed(2)}, Net Profit ${totalProfit.toFixed(2)}. You have ${allProducts.length} products, ${allSales.length} sales recorded, and ${allDebts.filter(d => d.status !== "paid").length} active debts.`;
      suggestions = ["How much profit am I making?", "What are my best selling products?", "What expenses should I reduce?"];
    }

    res.json({ answer, confidence: 0.85, relatedData: null, suggestions });
  } catch (err) {
    req.log.error({ err }, "AskAI error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /ai/insights
router.get("/insights", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }

    const allSales = await db.select().from(salesTable).where(eq(salesTable.businessId, bizId));
    const allProducts = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const allDebts = await db.select().from(debtsTable).where(eq(debtsTable.businessId, bizId));
    const allExpenses = await db.select().from(expensesTable).where(eq(expensesTable.businessId, bizId));

    const now = new Date();
    const todayStart = new Date(now); todayStart.setHours(0, 0, 0, 0);
    const todaySales = allSales.filter(s => new Date(s.createdAt) >= todayStart);
    const lowStock = allProducts.filter(p => p.stock <= p.minStock);
    const overdueDebts = allDebts.filter(d => d.dueDate && new Date(d.dueDate) < now && d.status !== "paid");
    const totalRevenue = allSales.reduce((a, s) => a + s.total, 0);
    const totalExpenses = allExpenses.reduce((a, e) => a + e.amount, 0);

    const insights = [
      {
        id: 1,
        title: "Daily Sales Update",
        message: todaySales.length > 0
          ? `You've made ${todaySales.length} sale(s) today worth ${todaySales.reduce((a, s) => a + s.total, 0).toFixed(2)}.`
          : "No sales recorded today yet. Time to get selling!",
        type: todaySales.length > 0 ? "success" : "info",
        metric: "today_sales",
        value: todaySales.reduce((a, s) => a + s.total, 0),
        createdAt: now,
      },
      ...(lowStock.length > 0 ? [{
        id: 2,
        title: "Low Stock Alert",
        message: `${lowStock.length} product(s) are running low on stock. Restock soon to avoid missed sales.`,
        type: "warning",
        metric: "low_stock_count",
        value: lowStock.length,
        createdAt: now,
      }] : []),
      ...(overdueDebts.length > 0 ? [{
        id: 3,
        title: "Overdue Debts",
        message: `You have ${overdueDebts.length} overdue debt(s). Follow up to improve your cash flow.`,
        type: "warning",
        metric: "overdue_debts",
        value: overdueDebts.length,
        createdAt: now,
      }] : []),
      {
        id: 4,
        title: "Business Tip",
        message: totalRevenue > totalExpenses
          ? "Great job! Your business is profitable. Keep tracking every sale and expense for better insights."
          : "Your expenses are higher than revenue. Review costs and find ways to increase sales.",
        type: totalRevenue > totalExpenses ? "tip" : "warning",
        metric: "profit",
        value: totalRevenue - totalExpenses,
        createdAt: now,
      },
    ];

    res.json(insights);
  } catch (err) {
    req.log.error({ err }, "AIInsights error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

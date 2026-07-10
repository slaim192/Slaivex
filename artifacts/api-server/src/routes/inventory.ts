import { Router } from "express";
import { db } from "@workspace/db";
import { productsTable, categoriesTable, businessesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizId(userId: number) {
  const [b] = await db.select({ id: businessesTable.id }).from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
  return b?.id ?? null;
}

function enrichProduct(p: typeof productsTable.$inferSelect, categories: typeof categoriesTable.$inferSelect[]) {
  const cat = categories.find(c => c.id === p.categoryId);
  return {
    ...p,
    categoryName: cat?.name ?? null,
    supplierName: null,
    isLowStock: p.stock <= p.minStock,
    profitMargin: p.buyingPrice > 0 ? ((p.sellingPrice - p.buyingPrice) / p.sellingPrice) * 100 : 0,
  };
}

// GET /products/low-stock — before /:id
router.get("/products/low-stock", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const products = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    const low = products.filter(p => p.stock <= p.minStock);
    res.json(low.map(p => enrichProduct(p, categories)));
  } catch (err) {
    req.log.error({ err }, "LowStock error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /products
router.get("/products", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    let products = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    if (req.query.category) products = products.filter(p => p.categoryId === +req.query.category!);
    if (req.query.low_stock === "true") products = products.filter(p => p.stock <= p.minStock);
    res.json(products.map(p => enrichProduct(p, categories)));
  } catch (err) {
    req.log.error({ err }, "ListProducts error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /products
router.post("/products", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { name, categoryId, supplierId, buyingPrice, sellingPrice, stock, minStock, unit, barcode, expiryDate, imageUrl, description } = req.body;
    if (!name || buyingPrice === undefined || sellingPrice === undefined) {
      res.status(400).json({ error: "name, buyingPrice, sellingPrice are required" }); return;
    }
    const [product] = await db.insert(productsTable).values({
      businessId: bizId,
      name, categoryId: categoryId ?? null, supplierId: supplierId ?? null,
      buyingPrice, sellingPrice,
      stock: stock ?? 0, minStock: minStock ?? 5,
      unit: unit ?? null, barcode: barcode ?? null,
      expiryDate: expiryDate ?? null, imageUrl: imageUrl ?? null, description: description ?? null,
    }).returning();
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    res.status(201).json(enrichProduct(product, categories));
  } catch (err) {
    req.log.error({ err }, "CreateProduct error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /products/:id
router.get("/products/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const [p] = await db.select().from(productsTable).where(and(eq(productsTable.id, +req.params.id), eq(productsTable.businessId, bizId))).limit(1);
    if (!p) { res.status(404).json({ error: "Product not found" }); return; }
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    res.json(enrichProduct(p, categories));
  } catch (err) {
    req.log.error({ err }, "GetProduct error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /products/:id
router.patch("/products/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const updates: Record<string, unknown> = {};
    const fields = ["name","categoryId","supplierId","buyingPrice","sellingPrice","stock","minStock","unit","barcode","expiryDate","imageUrl","description"] as const;
    for (const f of fields) { if (req.body[f] !== undefined) updates[f] = req.body[f]; }
    const [p] = await db.update(productsTable).set(updates).where(and(eq(productsTable.id, +req.params.id), eq(productsTable.businessId, bizId))).returning();
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    res.json(enrichProduct(p, categories));
  } catch (err) {
    req.log.error({ err }, "UpdateProduct error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /products/:id
router.delete("/products/:id", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    await db.delete(productsTable).where(and(eq(productsTable.id, +req.params.id), eq(productsTable.businessId, bizId)));
    res.status(204).send();
  } catch (err) {
    req.log.error({ err }, "DeleteProduct error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /categories
router.get("/categories", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.businessId, bizId));
    const products = await db.select().from(productsTable).where(eq(productsTable.businessId, bizId));
    res.json(categories.map(c => ({ ...c, productCount: products.filter(p => p.categoryId === c.id).length })));
  } catch (err) {
    req.log.error({ err }, "ListCategories error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /categories
router.post("/categories", async (req: AuthRequest, res) => {
  try {
    const bizId = await getBizId(req.userId!);
    if (!bizId) { res.status(404).json({ error: "No business" }); return; }
    const { name, color } = req.body;
    if (!name) { res.status(400).json({ error: "name required" }); return; }
    const [cat] = await db.insert(categoriesTable).values({ businessId: bizId, name, color: color ?? null }).returning();
    res.status(201).json({ ...cat, productCount: 0 });
  } catch (err) {
    req.log.error({ err }, "CreateCategory error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

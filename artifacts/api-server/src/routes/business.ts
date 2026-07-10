import { Router } from "express";
import { db } from "@workspace/db";
import { businessesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthRequest } from "../lib/auth";

const router = Router();
router.use(requireAuth);

async function getBizForUser(userId: number) {
  return db.select().from(businessesTable).where(eq(businessesTable.userId, userId)).limit(1);
}

// GET /business
router.get("/", async (req: AuthRequest, res) => {
  try {
    const [biz] = await getBizForUser(req.userId!);
    if (!biz) { res.status(404).json({ error: "No business found" }); return; }
    res.json(biz);
  } catch (err) {
    req.log.error({ err }, "GetBusiness error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /business
router.post("/", async (req: AuthRequest, res) => {
  try {
    const { name, type, logo, phone, address, currency, country, taxRate, taxEnabled } = req.body;
    if (!name || !type || !currency || !country) {
      res.status(400).json({ error: "name, type, currency, country are required" });
      return;
    }
    const [existing] = await getBizForUser(req.userId!);
    if (existing) { res.status(400).json({ error: "Business already exists" }); return; }
    const [biz] = await db.insert(businessesTable).values({
      userId: req.userId!,
      name, type, logo, phone, address,
      currency: currency ?? "UGX",
      country,
      taxRate: taxRate ?? null,
      taxEnabled: taxEnabled ?? false,
    }).returning();
    res.status(201).json(biz);
  } catch (err) {
    req.log.error({ err }, "CreateBusiness error");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /business
router.patch("/", async (req: AuthRequest, res) => {
  try {
    const [biz] = await getBizForUser(req.userId!);
    if (!biz) { res.status(404).json({ error: "No business found" }); return; }
    const updates: Record<string, unknown> = {};
    const fields = ["name", "type", "logo", "phone", "address", "currency", "country", "taxRate", "taxEnabled"] as const;
    for (const f of fields) {
      if (req.body[f] !== undefined) updates[f] = req.body[f];
    }
    const [updated] = await db.update(businessesTable).set(updates).where(eq(businessesTable.id, biz.id)).returning();
    res.json(updated);
  } catch (err) {
    req.log.error({ err }, "UpdateBusiness error");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;

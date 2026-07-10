import { pgTable, serial, text, timestamp, integer, real, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { businessesTable } from "./businesses";
import { customersTable } from "./customers";

export const salesTable = pgTable("sales", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull().references(() => businessesTable.id),
  customerId: integer("customer_id").references(() => customersTable.id),
  items: jsonb("items").notNull().$type<Array<{
    productId: number | null;
    productName: string;
    quantity: number;
    unitPrice: number;
    discount: number;
  }>>(),
  subtotal: real("subtotal").notNull(),
  discount: real("discount").notNull().default(0),
  vat: real("vat").notNull().default(0),
  total: real("total").notNull(),
  profit: real("profit").notNull().default(0),
  paymentMethod: text("payment_method").notNull(),
  vatEnabled: boolean("vat_enabled").notNull().default(false),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertSaleSchema = createInsertSchema(salesTable).omit({ id: true, createdAt: true });
export type InsertSale = z.infer<typeof insertSaleSchema>;
export type Sale = typeof salesTable.$inferSelect;

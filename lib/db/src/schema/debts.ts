import { pgTable, serial, text, timestamp, integer, real, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { businessesTable } from "./businesses";

export const debtsTable = pgTable("debts", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id").notNull().references(() => businessesTable.id),
  personName: text("person_name").notNull(),
  phone: text("phone"),
  amount: real("amount").notNull(),
  paidAmount: real("paid_amount").notNull().default(0),
  type: text("type").notNull(), // 'owed_to_me' | 'i_owe'
  reason: text("reason"),
  dueDate: date("due_date"),
  notes: text("notes"),
  status: text("status").notNull().default("pending"), // pending | partial | paid | overdue
  customerId: integer("customer_id"),
  supplierId: integer("supplier_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertDebtSchema = createInsertSchema(debtsTable).omit({ id: true, createdAt: true });
export type InsertDebt = z.infer<typeof insertDebtSchema>;
export type Debt = typeof debtsTable.$inferSelect;

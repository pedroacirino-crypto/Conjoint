import { pgTable, serial, text, real, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const choicesTable = pgTable("choices", {
  id: serial("id").primaryKey(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  sessionId: text("session_id").notNull().default(""),
  priceRateA: real("price_rate_a").notNull(),
  settlementA: text("settlement_a").notNull(),
  posA: text("pos_a").notNull(),
  monthlyFeeA: real("monthly_fee_a").notNull(),
  priceRateB: real("price_rate_b").notNull(),
  settlementB: text("settlement_b").notNull(),
  posB: text("pos_b").notNull(),
  monthlyFeeB: real("monthly_fee_b").notNull(),
  choice: text("choice").notNull(),
});

export const insertChoiceSchema = createInsertSchema(choicesTable).omit({ id: true, timestamp: true });
export type InsertChoice = z.infer<typeof insertChoiceSchema>;
export type Choice = typeof choicesTable.$inferSelect;

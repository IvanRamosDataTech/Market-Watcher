import { pgTable, text, serial, integer, boolean, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const stocks = pgTable("stocks", {
  id: serial("id").primaryKey(),
  symbol: text("symbol").notNull().unique(),
  name: text("name").notNull(),
  currentPrice: real("current_price"),
  lastUpdated: timestamp("last_updated"),
});

export const alerts = pgTable("alerts", {
  id: serial("id").primaryKey(),
  stockId: integer("stock_id").notNull(),
  symbol: text("symbol").notNull(),
  targetPrice: real("target_price").notNull(),
  direction: text("direction").notNull(), // 'ABOVE' | 'BELOW'
  isTriggered: boolean("is_triggered").default(false),
  telegramChatId: text("telegram_chat_id").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertStockSchema = createInsertSchema(stocks).omit({ id: true, lastUpdated: true });
export const insertAlertSchema = createInsertSchema(alerts).omit({ id: true, createdAt: true, isTriggered: true });

export type Stock = typeof stocks.$inferSelect;
export type InsertStock = z.infer<typeof insertStockSchema>;
export type Alert = typeof alerts.$inferSelect;
export type InsertAlert = z.infer<typeof insertAlertSchema>;

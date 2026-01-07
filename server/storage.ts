import { db } from "./db";
import {
  stocks,
  alerts,
  type Stock,
  type InsertStock,
  type Alert,
  type InsertAlert
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getStocks(): Promise<Stock[]>;
  getStock(id: number): Promise<Stock | undefined>;
  getStockBySymbol(symbol: string): Promise<Stock | undefined>;
  createStock(stock: InsertStock): Promise<Stock>;
  updateStockPrice(id: number, price: number): Promise<Stock>;
  deleteStock(id: number): Promise<void>;

  getAlerts(): Promise<Alert[]>;
  createAlert(alert: InsertAlert): Promise<Alert>;
  deleteAlert(id: number): Promise<void>;
  updateAlertTriggered(id: number, isTriggered: boolean): Promise<Alert>;
}

export class DatabaseStorage implements IStorage {
  async getStocks(): Promise<Stock[]> {
    return await db.select().from(stocks);
  }

  async getStock(id: number): Promise<Stock | undefined> {
    const [stock] = await db.select().from(stocks).where(eq(stocks.id, id));
    return stock;
  }

  async getStockBySymbol(symbol: string): Promise<Stock | undefined> {
    const [stock] = await db.select().from(stocks).where(eq(stocks.symbol, symbol));
    return stock;
  }

  async createStock(insertStock: InsertStock): Promise<Stock> {
    const [stock] = await db.insert(stocks).values(insertStock).returning();
    return stock;
  }

  async updateStockPrice(id: number, price: number): Promise<Stock> {
    const [stock] = await db
      .update(stocks)
      .set({ currentPrice: price, lastUpdated: new Date() })
      .where(eq(stocks.id, id))
      .returning();
    return stock;
  }

  async deleteStock(id: number): Promise<void> {
    await db.delete(stocks).where(eq(stocks.id, id));
  }

  async getAlerts(): Promise<Alert[]> {
    return await db.select().from(alerts);
  }

  async createAlert(insertAlert: InsertAlert): Promise<Alert> {
    const [alert] = await db.insert(alerts).values(insertAlert).returning();
    return alert;
  }

  async deleteAlert(id: number): Promise<void> {
    await db.delete(alerts).where(eq(alerts.id, id));
  }

  async updateAlertTriggered(id: number, isTriggered: boolean): Promise<Alert> {
    const [alert] = await db
      .update(alerts)
      .set({ isTriggered })
      .where(eq(alerts.id, id))
      .returning();
    return alert;
  }
}

export const storage = new DatabaseStorage();

import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import cron from "node-cron";
import TelegramBot from "node-telegram-bot-api";
import axios from "axios";

const FMP_API_KEY = process.env.FMP_API_KEY;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;

// Initialize Telegram Bot if token is present
let bot: TelegramBot | null = null;
if (TELEGRAM_BOT_TOKEN) {
  bot = new TelegramBot(TELEGRAM_BOT_TOKEN, { polling: true });
  console.log("Telegram bot started");
  
  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot?.sendMessage(chatId, `Welcome! Your Chat ID is: ${chatId}. Use this ID to set up alerts in the dashboard.`);
  });
}

// FMP Service
async function fetchStockPrice(symbol: string): Promise<number | null> {
  if (!FMP_API_KEY) {
    console.warn("FMP_API_KEY not set, returning mock data");
    return Math.floor(Math.random() * 500) + 50; // Mock price
  }
  try {
    const response = await axios.get(`https://financialmodelingprep.com/api/v3/quote/${symbol}?apikey=${FMP_API_KEY}`);
    if (response.data && response.data.length > 0) {
      return response.data[0].price;
    }
    return null;
  } catch (error) {
    console.error(`Error fetching price for ${symbol}:`, error);
    return null;
  }
}

async function fetchStockHistory(symbol: string): Promise<{ date: string, price: number }[]> {
  if (!FMP_API_KEY) {
     // Mock history
     const history = [];
     const now = new Date();
     for (let i = 30; i >= 0; i--) {
       const d = new Date(now);
       d.setDate(d.getDate() - i);
       history.push({ date: d.toISOString().split('T')[0], price: Math.floor(Math.random() * 500) + 50 });
     }
     return history;
  }
  try {
    const response = await axios.get(`https://financialmodelingprep.com/api/v3/historical-price-full/${symbol}?timeseries=30&apikey=${FMP_API_KEY}`);
     if (response.data && response.data.historical) {
      return response.data.historical.reverse().map((h: any) => ({ date: h.date, price: h.close }));
    }
    return [];
  } catch (error) {
     console.error(`Error fetching history for ${symbol}:`, error);
     return [];
  }
}

// Scheduler
function startScheduler() {
  cron.schedule('*/1 * * * *', async () => {
    console.log('Running stock price check...');
    const stocks = await storage.getStocks();
    const alerts = await storage.getAlerts();

    for (const stock of stocks) {
      const currentPrice = await fetchStockPrice(stock.symbol);
      if (currentPrice !== null) {
        await storage.updateStockPrice(stock.id, currentPrice);

        // Check alerts
        const stockAlerts = alerts.filter(a => a.stockId === stock.id && !a.isTriggered);
        for (const alert of stockAlerts) {
          let triggered = false;
          if (alert.direction === 'ABOVE' && currentPrice >= alert.targetPrice) triggered = true;
          if (alert.direction === 'BELOW' && currentPrice <= alert.targetPrice) triggered = true;

          if (triggered) {
            await storage.updateAlertTriggered(alert.id, true);
            if (bot) {
              bot.sendMessage(alert.telegramChatId, `🚨 ALERT: ${stock.symbol} is now ${currentPrice} (Target: ${alert.targetPrice} ${alert.direction})`);
            } else {
               console.log(`[Mock Telegram] 🚨 ALERT: ${stock.symbol} is now ${currentPrice} (Target: ${alert.targetPrice} ${alert.direction}) -> ChatID: ${alert.telegramChatId}`);
            }
          }
        }
      }
    }
  });
}

async function seedData() {
  const stocks = await storage.getStocks();
  if (stocks.length === 0) {
    console.log("Seeding data...");
    await storage.createStock({ symbol: "AAPL", name: "Apple Inc.", currentPrice: 150.00 });
    await storage.createStock({ symbol: "TSLA", name: "Tesla Inc.", currentPrice: 200.00 });
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  await seedData();

  // Stocks API
  app.get(api.stocks.list.path, async (req, res) => {
    const stocks = await storage.getStocks();
    res.json(stocks);
  });

  app.post(api.stocks.create.path, async (req, res) => {
    try {
      const input = api.stocks.create.input.parse(req.body);
      // Check if stock exists or fetch name/price
      let price = await fetchStockPrice(input.symbol);
      // For POC, we just use input name or symbol
      const stock = await storage.createStock({ ...input, currentPrice: price || 0, lastUpdated: new Date() });
      res.status(201).json(stock);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.delete(api.stocks.delete.path, async (req, res) => {
    await storage.deleteStock(Number(req.params.id));
    res.status(204).send();
  });

  app.get(api.stocks.history.path, async (req, res) => {
     const history = await fetchStockHistory(req.params.symbol);
     res.json(history);
  });

  // Alerts API
  app.get(api.alerts.list.path, async (req, res) => {
    const alerts = await storage.getAlerts();
    res.json(alerts);
  });

  app.post(api.alerts.create.path, async (req, res) => {
     try {
       const input = api.alerts.create.input.parse(req.body);
       const alert = await storage.createAlert(input);
       res.status(201).json(alert);
     } catch (err) {
       if (err instanceof z.ZodError) {
         return res.status(400).json({ message: err.errors[0].message });
       }
       throw err;
     }
  });

  app.delete(api.alerts.delete.path, async (req, res) => {
    await storage.deleteAlert(Number(req.params.id));
    res.status(204).send();
  });

  startScheduler();

  return httpServer;
}

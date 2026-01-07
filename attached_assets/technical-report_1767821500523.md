# Stock Price Alert POC: Technical Decision Report

**Project:** Personal Stock Price Alert System (Proof of Concept)  
**Date:** January 2026  
**Target User:** Long-term investors (DCA/periodic buyers, not traders)  
**Duration:** POC phase; path to MVP within 2-3 months if viable

---

## Executive Summary

This report documents the technology stack chosen for a minimal stock price alerting system. The stack prioritizes **developer velocity, operational simplicity, and low cost** over production-grade infrastructure, reflecting the POC and side-project nature of the work.

Selected stack:
- **Backend:** Node.js + Express  
- **Scheduler:** node-cron  
- **Frontend:** Vue.js + Chart.js  
- **Alerts:** Telegram Bot  
- **Database:** SQLite  
- **Stock API:** Financial Modeling Prep (FMP)  
- **Hosting:** Railway

---

## 1. Backend: Node.js + Express

### Why Node.js + Express

**Lightweight I/O Model**  
Stock price alerting is fundamentally I/O-bound: poll FMP API, compare values, send Telegram messages, and read/write SQLite. Node.js's event-driven, non-blocking architecture handles these operations with minimal overhead and no thread management complexity.

**Fast Iteration & Minimal Setup**  
Express provides just enough structure (routing, middleware) without boilerplate. A working REST API skeleton takes minutes, not hours. This aligns with the "fast, imperfect" POC mandate.

**JavaScript Full-Stack**  
Using the same language for backend and frontend (Vue.js) reduces context switching and allows reuse of libraries (date parsing, utilities).

**Memory & Deployment Footprint**  
A minimal Express app runs in ~40–80 MB of RAM. Contrast with Spring Boot (~200+ MB with JVM overhead). For Railway's pay-per-minute model, this translates to lower cost.

### Tradeoffs

- **Type Safety:** Node.js lacks native static typing. Mitigate with TypeScript (optional for POC) or runtime validation.  
- **Architectural Discipline:** Without frameworks like Spring, code organization is your responsibility. Use layered structure (routes → services → data layer) from day one to prevent spaghetti.  
- **Single-Threaded:** For CPU-bound work, Node.js would struggle. Stock price polling is I/O + simple comparisons, so this is not a concern.

### Recommended Structure

```
src/
├── index.js              (app entry, Express setup)
├── routes/
│   ├── watchlist.js      (GET/POST /api/watchlist)
│   ├── alerts.js         (GET/POST /api/alerts)
│   └── prices.js         (GET /api/prices/:symbol)
├── services/
│   ├── stockService.js   (call FMP API)
│   ├── alertService.js   (price comparison logic)
│   └── telegramService.js (send messages)
├── scheduler/
│   └── priceMonitor.js   (node-cron job)
├── db/
│   └── db.js             (SQLite initialization)
└── config/
    └── env.js            (config from environment)
```

---

## 2. Scheduler: node-cron

### Why node-cron

**Native Integration**  
node-cron runs inside the Express process itself—no separate job queue infrastructure (e.g., Kafka, Airflow, RabbitMQ) to manage. For a POC, this simplicity is a feature.

**Cron Syntax Familiar**  
If you've used Unix cron, the syntax is identical: `'*/1 * * * *'` to run every minute. Low learning curve.

**Lightweight Dependencies**  
node-cron is a tiny, mature library with no external dependencies. Runs reliably in a single-dyno/container setup on Railway.

### Tradeoffs

- **Single Point of Failure:** If the Express process crashes, the scheduler stops. Mitigate with Railway's automatic restarts and health checks.  
- **No Persistence:** If the job fails partway through, there's no automatic retry or replay mechanism. For polling stock prices, occasional misses are acceptable; add retry logic in the poll function if needed.  
- **No Distributed Scheduling:** If you later need to run the same scheduler on multiple instances, node-cron won't coordinate them. At that point, migrate to a proper queue (e.g., Bull/BullMQ with Redis).

### Recommended Pattern

```javascript
// In scheduler/priceMonitor.js

const cron = require('node-cron');

// Run every 60 seconds
cron.schedule('*/1 * * * *', async () => {
  try {
    console.log('[SCHEDULER] Starting price check...');
    const watchlist = await db.getWatchlist();
    
    for (const item of watchlist) {
      const currentPrice = await stockService.fetchPrice(item.symbol);
      const shouldAlert = alertService.checkThreshold(currentPrice, item);
      
      if (shouldAlert) {
        await telegramService.sendAlert(item, currentPrice);
      }
    }
  } catch (err) {
    console.error('[SCHEDULER] Error:', err);
  }
});
```

---

## 3. Frontend: Vue.js + Chart.js

### Why Vue.js

**Component-Driven UI**  
As the UI grows (watchlist table, alert editor, price chart, filters), Vue's component model keeps code modular and testable. Each piece is self-contained.

**Reactive Data Binding**  
When the backend sends new price data or an alert, Vue reactively updates the DOM. No manual DOM manipulation; data flows naturally from API → component state → template.

**Vue-ChartJS Integration**  
Chart.js is a lightweight charting library, and vue-chartjs wraps it ergonomically. Building a price chart is straightforward: bind API data to a chart component and Vue handles re-rendering.

**Ecosystem & Build Tools**  
Vite (the modern bundler) makes Vue development fast. Hot module replacement speeds iteration.

### Why Not Vanilla JS

Vanilla JS + Chart.js is viable if the UI stays minimal (one chart, one form). But as you add features—multiple watchlists, historical price views, alert history—vanilla JS becomes verbose. State management becomes manual and error-prone. Vue is a worthwhile investment.

### Tradeoffs

- **Build Step Required:** Vue projects need Vite or Webpack to bundle. Not as zero-setup as vanilla HTML, but the ergonomics pay off.  
- **Framework Overhead:** Vue adds ~33 KB gzipped. Negligible for modern bandwidth but not zero.

### Recommended Structure

```
frontend/
├── src/
│   ├── App.vue           (main app shell)
│   ├── components/
│   │   ├── Watchlist.vue (table of tracked stocks)
│   │   ├── PriceChart.vue (price history chart)
│   │   ├── AlertConfig.vue (form to set thresholds)
│   │   └── AlertHistory.vue (list of fired alerts)
│   ├── services/
│   │   └── api.js        (axios client to Express backend)
│   ├── store/
│   │   └── index.js      (state management with Pinia or Vuex)
│   └── main.js           (app entry)
└── vite.config.js        (build config)
```

---

## 4. Alerts: Telegram Bot

### Why Telegram

**Zero App Store Friction**  
Users don't install an app; they message a bot. Notifications are native Telegram messages—no APNs certificates, Android signing, or permission dialogs.

**User-Initiated Enrollment**  
User searches for your bot, starts a chat, and gets alerts. No backend push certificate management. Telegram handles reliability; uptime is Telegram's problem, not yours.

**Free & Scalable**  
Telegram Bot API is free and works at any scale. You pay only for outgoing requests (negligible).

**Rich Message Format**  
Send formatted alerts with buttons (e.g., "Buy Now" links or stock links), inline keyboards, and markup. More polished than plain email.

### Tradeoffs

- **User Must Start Chat First:** Telegram won't push to a user who hasn't interacted with your bot. Mitigate by having the web dashboard guide users to start the bot.  
- **No Persistent Store in Telegram:** You manage user subscriptions in your database; Telegram is just the transport.

### Recommended Pattern

```javascript
// In services/telegramService.js

const TelegramBot = require('node-telegram-bot-api');

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN);

async function sendAlert(watchlistItem, currentPrice) {
  const message = `
🚨 **Price Alert: ${watchlistItem.symbol}**
Current Price: $${currentPrice}
Target: $${watchlistItem.priceTarget}

Your DCA opportunity is here!
  `;
  
  await bot.sendMessage(watchlistItem.telegramChatId, message, {
    parse_mode: 'Markdown'
  });
}

module.exports = { sendAlert };
```

---

## 5. Database: SQLite

### Why SQLite

**Zero Infrastructure**  
SQLite is a single file (e.g., `stocks.db`). No separate server, no Docker container, no connection pools. Perfect for a solo user POC.

**Sufficient for Single-User Workloads**  
With one user polling ~5–10 stocks every 60 seconds, SQLite has plenty of headroom. No concurrency bottleneck.

**Portable & Backupable**  
Just copy the file. No export/import ceremony.

### Why Not MongoDB or Firebase

- **MongoDB:** Overkill for structured data; adds deployment overhead.  
- **Firebase:** Good but introduces Google lock-in and requires authentication (which you're deferring).

### Migration Path to PostgreSQL

If the POC succeeds and you onboard multiple users, migrate to PostgreSQL:
1. Use an ORM from day one (Prisma or Sequelize).
2. Write your schema in ORM syntax (not raw SQL).
3. When scaling, switch the ORM connection string to PostgreSQL; run migrations once.

### Recommended Schema

```sql
-- watchlist table
CREATE TABLE watchlist (
  id INTEGER PRIMARY KEY,
  symbol TEXT NOT NULL,
  description TEXT,
  priceTarget REAL NOT NULL,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- alerts table (history)
CREATE TABLE alerts (
  id INTEGER PRIMARY KEY,
  watchlistId INTEGER NOT NULL,
  priceAtAlert REAL NOT NULL,
  triggeredAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (watchlistId) REFERENCES watchlist(id)
);

-- price_cache table (optional, for quick chart lookups)
CREATE TABLE price_cache (
  id INTEGER PRIMARY KEY,
  symbol TEXT NOT NULL,
  price REAL NOT NULL,
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

---

## 6. Stock API: Financial Modeling Prep (FMP)

### Why FMP Over Alpha Vantage

**Rate Limit Orientation**  
FMP's free tier offers ~250 requests/day historically, but more importantly, their API design is "per-query" friendly. You can poll a batch of stocks in fewer requests.

Alpha Vantage is conservative: 5 requests/min on the free tier. With 10 stocks polled every 60 seconds, you'd hit the limit fast.

**Developer-Centric Schema**  
FMP endpoints return data in JSON structures optimized for app developers (e.g., `/quote/AAPL` returns quote, `/historical-chart/1min/AAPL` returns OHLC). Less transformation needed on your side.

**Scalability Path**  
FMP's pricing models support MVPs. Upgrade tiers scale rate limits generously as your user base grows.

### Tradeoffs

- **Delayed vs Real-Time:** Free tier has ~15-minute delay. But for long-term investors (DCA buyers), 15-minute latency is immaterial. You're not trading on microsecond swings.  
- **Coverage:** FMP covers major US stocks, ETFs, and many international symbols. If you need obscure micro-cap stocks, verify coverage first.

### Recommended Usage Pattern

```javascript
// In services/stockService.js

const axios = require('axios');

async function fetchPrice(symbol) {
  const url = `https://financialmodelingprep.com/api/v3/quote/${symbol}`;
  const response = await axios.get(url, {
    params: {
      apikey: process.env.FMP_API_KEY
    }
  });
  
  if (response.data && response.data.length > 0) {
    return response.data[0].price;
  }
  throw new Error(`No price data for ${symbol}`);
}

async function fetchHistoricalPrices(symbol, days = 30) {
  // For chart: fetch last N days of daily close prices
  const url = `https://financialmodelingprep.com/api/v3/historical-price-full/${symbol}`;
  const response = await axios.get(url, {
    params: {
      apikey: process.env.FMP_API_KEY,
      timeseries: days
    }
  });
  
  return response.data.historical.reverse(); // Chronological order
}

module.exports = { fetchPrice, fetchHistoricalPrices };
```

---

## 7. Hosting: Railway

### Why Railway

**PaaS Simplicity**  
Connect GitHub, push code, get a running app with HTTPS, logs, and environment variables managed automatically. No Docker tinkering, no service discovery, no load balancer config.

**Cost Predictability**  
Railway charges per minute: `$0.80/vCPU-hour + $0.25/GB RAM-hour`. For a small always-on service (0.5 vCPU, 512 MB), expect ~$3–5/month.

**Built-in Integrations**  
Railway can provision PostgreSQL, Redis, etc., directly in the dashboard and inject connection strings as env vars. When you scale past SQLite, this is convenient.

### Tradeoffs

- **Vendor Lock-In:** Exporting to another platform requires Docker-ifying your app. Mitigate by keeping your app stateless and storing persistent data in SQLite/PostgreSQL, not Railway-specific services.  
- **Cold Starts:** Unlike AWS Lambda, Railway doesn't scale to zero. Processes stay warm. This is good for your use case (you want the cron scheduler always running).

### Deployment Checklist

1. Create Railway project  
2. Connect GitHub repo  
3. Set environment variables:  
   ```
   NODE_ENV=production
   FMP_API_KEY=...
   TELEGRAM_BOT_TOKEN=...
   ```  
4. Deploy; Railway auto-builds and runs with `npm start`

---

## 8. Overall Design Principles

### Stateless Backend
Express routes should be stateless; all state lives in SQLite. This makes it easy to scale horizontally later (multiple Express instances behind a load balancer) or migrate to serverless.

### Layered Architecture  
- **Routes:** Handle HTTP, validate input, call services.  
- **Services:** Business logic (price comparison, alert triggers).  
- **Data:** SQLite access via a simple wrapper or ORM.

### Error Handling & Observability
- Log all API calls, scheduler runs, and alerts to stdout (Railway captures these).  
- Include timestamps and severity levels (ERROR, WARN, INFO).  
- For critical alerts, log failures to Telegram as well.

### Security (Minimal for POC)
- No authentication needed yet (single-user app).  
- Store secrets (FMP key, Telegram token) in environment variables, never in code.  
- Validate watchlist symbols against a whitelist to prevent injection attacks on FMP API.

---

## 9. Path to MVP

If the POC gains traction:

1. **Add Authentication:** Use JWT or OAuth2 to support multiple users; move to PostgreSQL.  
2. **Enhance Monitoring:** Add health checks, alerting on scheduler failure.  
3. **Expand Notifications:** Add email, SMS, or browser push notifications alongside Telegram.  
4. **Improve Charts:** Add technical indicators, moving averages, backtesting against DCA strategy.  
5. **Optimize API Calls:** Cache prices locally; batch FMP requests to reduce quota burn.  
6. **Instrument Analytics:** Track which stocks trigger the most alerts, user DCA patterns.

The current stack supports all of these additions without major refactoring.

---

## Conclusion

This stack is optimized for **rapid, low-friction development** of a stock alerting system aimed at long-term investors. It trades some production-grade features (high availability, multi-tenancy, advanced analytics) for simplicity, minimal cost, and developer velocity.

For a POC, this is the right tradeoff. The architecture is sound enough that MVP scaling requires evolution, not redesign.


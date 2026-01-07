import { z } from 'zod';
import { insertStockSchema, insertAlertSchema, stocks, alerts } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  stocks: {
    list: {
      method: 'GET' as const,
      path: '/api/stocks',
      responses: { 200: z.array(z.custom<typeof stocks.$inferSelect>()) },
    },
    create: {
      method: 'POST' as const,
      path: '/api/stocks',
      input: insertStockSchema,
      responses: { 201: z.custom<typeof stocks.$inferSelect>(), 400: errorSchemas.validation },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/stocks/:id',
      responses: { 204: z.void(), 404: errorSchemas.notFound },
    },
    history: {
      method: 'GET' as const,
      path: '/api/stocks/:symbol/history',
      responses: { 200: z.array(z.object({ date: z.string(), price: z.number() })) },
    }
  },
  alerts: {
    list: {
      method: 'GET' as const,
      path: '/api/alerts',
      responses: { 200: z.array(z.custom<typeof alerts.$inferSelect>()) },
    },
    create: {
      method: 'POST' as const,
      path: '/api/alerts',
      input: insertAlertSchema,
      responses: { 201: z.custom<typeof alerts.$inferSelect>(), 400: errorSchemas.validation },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/alerts/:id',
      responses: { 204: z.void(), 404: errorSchemas.notFound },
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type StockResponse = z.infer<typeof api.stocks.create.responses[201]>;
export type AlertResponse = z.infer<typeof api.alerts.create.responses[201]>;

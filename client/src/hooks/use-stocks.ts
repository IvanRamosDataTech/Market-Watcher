import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertStock } from "@shared/routes";
import { z } from "zod";

// Fetch list of stocks in watchlist
export function useStocks() {
  return useQuery({
    queryKey: [api.stocks.list.path],
    queryFn: async () => {
      const res = await fetch(api.stocks.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stocks");
      return api.stocks.list.responses[200].parse(await res.json());
    },
    refetchInterval: 30000, // Refresh every 30s for price updates
  });
}

// Add a stock to watchlist
export function useAddStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertStock) => {
      const validated = api.stocks.create.input.parse(data);
      const res = await fetch(api.stocks.create.path, {
        method: api.stocks.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = api.stocks.create.responses[400].parse(await res.json());
          throw new Error(error.message || "Invalid stock data");
        }
        throw new Error("Failed to add stock");
      }
      return api.stocks.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.stocks.list.path] });
    },
  });
}

// Delete stock from watchlist
export function useDeleteStock() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.stocks.delete.path, { id });
      const res = await fetch(url, { 
        method: api.stocks.delete.method,
        credentials: "include" 
      });
      if (res.status === 404) throw new Error("Stock not found");
      if (!res.ok) throw new Error("Failed to delete stock");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.stocks.list.path] });
    },
  });
}

// Fetch historical data for chart
export function useStockHistory(symbol: string | null) {
  return useQuery({
    queryKey: [api.stocks.history.path, symbol],
    queryFn: async () => {
      if (!symbol) return [];
      const url = buildUrl(api.stocks.history.path, { symbol });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch history");
      return api.stocks.history.responses[200].parse(await res.json());
    },
    enabled: !!symbol,
  });
}

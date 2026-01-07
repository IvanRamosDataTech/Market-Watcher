import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { format } from 'date-fns';
import { useStockHistory } from '@/hooks/use-stocks';
import { Skeleton } from '@/components/ui/skeleton';
import { Card } from '@/components/ui/card';

interface StockChartProps {
  symbol: string | null;
}

export function StockChart({ symbol }: StockChartProps) {
  const { data: history, isLoading } = useStockHistory(symbol);

  if (!symbol) {
    return (
      <div className="h-[400px] w-full flex items-center justify-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
        <div className="text-center text-slate-400">
          <p className="text-lg font-medium mb-1">Select a stock to view history</p>
          <p className="text-sm">Click on any stock in your watchlist</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return <Skeleton className="h-[400px] w-full rounded-2xl" />;
  }

  if (!history || history.length === 0) {
    return (
      <div className="h-[400px] w-full flex items-center justify-center bg-slate-50 rounded-2xl">
        <p className="text-slate-500">No historical data available for {symbol}</p>
      </div>
    );
  }

  return (
    <Card className="p-6 h-[400px] w-full glass-card border-0 shadow-lg shadow-blue-900/5">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-slate-900">{symbol} Price History</h3>
          <p className="text-sm text-slate-500">Historical performance trends</p>
        </div>
      </div>
      
      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={history}>
            <defs>
              <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(221, 83%, 53%)" stopOpacity={0.2}/>
                <stop offset="95%" stopColor="hsl(221, 83%, 53%)" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
            <XAxis 
              dataKey="date" 
              tickFormatter={(str) => format(new Date(str), 'MMM d')}
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              dy={10}
            />
            <YAxis 
              stroke="#94A3B8"
              fontSize={12}
              tickLine={false}
              axisLine={false}
              tickFormatter={(val) => `$${val}`}
              dx={-10}
              domain={['auto', 'auto']}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: '#fff', 
                borderRadius: '8px', 
                border: '1px solid #e2e8f0',
                boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' 
              }}
              formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
              labelFormatter={(label) => format(new Date(label), 'MMM d, yyyy')}
            />
            <Area 
              type="monotone" 
              dataKey="price" 
              stroke="hsl(221, 83%, 53%)" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorPrice)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}

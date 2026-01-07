import { useState } from "react";
import { useStocks, useAddStock, useDeleteStock } from "@/hooks/use-stocks";
import { useAlerts, useCreateAlert, useDeleteAlert } from "@/hooks/use-alerts";
import { MetricCard } from "@/components/MetricCard";
import { StockChart } from "@/components/StockChart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { 
  TrendingUp, 
  Bell, 
  Search, 
  Plus, 
  Trash2, 
  ArrowUpRight, 
  ArrowDownRight, 
  Activity,
  DollarSign
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { motion } from "framer-motion";

export default function Dashboard() {
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [newStockSymbol, setNewStockSymbol] = useState("");
  const [isAddStockOpen, setIsAddStockOpen] = useState(false);
  const [isAddAlertOpen, setIsAddAlertOpen] = useState(false);
  
  // Alert form state
  const [alertSymbol, setAlertSymbol] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [direction, setDirection] = useState("ABOVE");
  const [telegramId, setTelegramId] = useState("");

  const { toast } = useToast();

  const { data: stocks, isLoading: stocksLoading } = useStocks();
  const { data: alerts, isLoading: alertsLoading } = useAlerts();
  
  const addStockMutation = useAddStock();
  const deleteStockMutation = useDeleteStock();
  const createAlertMutation = useCreateAlert();
  const deleteAlertMutation = useDeleteAlert();

  const handleAddStock = () => {
    if (!newStockSymbol) return;
    addStockMutation.mutate(
      { symbol: newStockSymbol.toUpperCase(), name: newStockSymbol.toUpperCase(), currentPrice: 0 },
      {
        onSuccess: () => {
          setNewStockSymbol("");
          setIsAddStockOpen(false);
          toast({ title: "Success", description: "Stock added to watchlist" });
        },
        onError: (error) => {
          toast({ title: "Error", description: error.message, variant: "destructive" });
        }
      }
    );
  };

  const handleCreateAlert = () => {
    if (!alertSymbol || !targetPrice || !telegramId) return;
    
    // Find stock ID from symbol
    const stock = stocks?.find(s => s.symbol === alertSymbol);
    if (!stock) {
      toast({ title: "Error", description: "Please select a valid stock from your watchlist", variant: "destructive" });
      return;
    }

    createAlertMutation.mutate(
      {
        stockId: stock.id,
        symbol: alertSymbol,
        targetPrice: parseFloat(targetPrice),
        direction: direction,
        telegramChatId: telegramId
      },
      {
        onSuccess: () => {
          setIsAddAlertOpen(false);
          setTargetPrice("");
          setTelegramId("");
          toast({ title: "Success", description: "Alert created successfully" });
        },
        onError: (error) => {
          toast({ title: "Error", description: error.message, variant: "destructive" });
        }
      }
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 backdrop-blur-md bg-white/80">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-primary/10 p-2 rounded-lg">
              <Activity className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-xl font-display font-bold text-slate-900">StockAlarm</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="text-sm text-slate-500 hidden sm:block">
              Market Status: <span className="text-green-600 font-medium">Open</span>
            </div>
            <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
              <span className="font-bold text-xs text-slate-600">JD</span>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Intro */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-3xl font-display font-bold text-slate-900">Dashboard</h2>
            <p className="text-slate-500 mt-1">Monitor your portfolio and manage price alerts.</p>
          </div>
          
          <div className="flex gap-3">
            <Dialog open={isAddStockOpen} onOpenChange={setIsAddStockOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2 border-slate-200 hover:bg-slate-50 text-slate-700">
                  <Search className="h-4 w-4" />
                  Add Stock
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add Stock to Watchlist</DialogTitle>
                  <DialogDescription>
                    Enter the stock symbol (e.g., AAPL, TSLA) to track its price.
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Label htmlFor="symbol">Stock Symbol</Label>
                  <Input 
                    id="symbol" 
                    value={newStockSymbol} 
                    onChange={(e) => setNewStockSymbol(e.target.value.toUpperCase())}
                    placeholder="AAPL" 
                    className="mt-2"
                  />
                </div>
                <DialogFooter>
                  <Button onClick={handleAddStock} disabled={addStockMutation.isPending}>
                    {addStockMutation.isPending ? "Adding..." : "Add to Watchlist"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={isAddAlertOpen} onOpenChange={setIsAddAlertOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2 shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all">
                  <Bell className="h-4 w-4" />
                  New Alert
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Price Alert</DialogTitle>
                  <DialogDescription>
                    Get notified via Telegram when a price target is hit.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="stock">Stock</Label>
                      <Select value={alertSymbol} onValueChange={setAlertSymbol}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select stock" />
                        </SelectTrigger>
                        <SelectContent>
                          {stocks?.map(stock => (
                            <SelectItem key={stock.id} value={stock.symbol}>
                              {stock.symbol}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="condition">Condition</Label>
                      <Select value={direction} onValueChange={setDirection}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ABOVE">Above</SelectItem>
                          <SelectItem value="BELOW">Below</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="price">Target Price ($)</Label>
                    <Input 
                      id="price" 
                      type="number" 
                      placeholder="150.00" 
                      value={targetPrice}
                      onChange={(e) => setTargetPrice(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="telegram">Telegram Chat ID</Label>
                    <Input 
                      id="telegram" 
                      placeholder="123456789" 
                      value={telegramId}
                      onChange={(e) => setTelegramId(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Start a chat with @YourBotName to get your ID.
                    </p>
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={handleCreateAlert} disabled={createAlertMutation.isPending}>
                    {createAlertMutation.isPending ? "Creating..." : "Set Alert"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard 
            title="Active Alerts" 
            value={alerts?.length.toString() || "0"} 
            icon={<Bell className="h-8 w-8" />}
            delay={0}
          />
          <MetricCard 
            title="Watchlist Size" 
            value={stocks?.length.toString() || "0"} 
            icon={<TrendingUp className="h-8 w-8" />}
            delay={1}
          />
          <MetricCard 
            title="Avg. Daily Move" 
            value="+1.2%" 
            change="Volatile"
            changeType="positive"
            icon={<Activity className="h-8 w-8" />}
            delay={2}
          />
          <MetricCard 
            title="Market Sentiment" 
            value="Bullish" 
            change="Strong Buy"
            changeType="positive"
            icon={<DollarSign className="h-8 w-8" />}
            delay={3}
          />
        </div>

        {/* Main Content Area */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Watchlist & Alerts Column */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <Tabs defaultValue="watchlist">
                <div className="p-4 border-b border-slate-100">
                  <TabsList className="w-full grid grid-cols-2">
                    <TabsTrigger value="watchlist">Watchlist</TabsTrigger>
                    <TabsTrigger value="alerts">Active Alerts</TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="watchlist" className="p-0 m-0">
                  <div className="max-h-[600px] overflow-y-auto">
                    {stocksLoading ? (
                      <div className="p-8 text-center text-slate-500">Loading stocks...</div>
                    ) : stocks?.length === 0 ? (
                      <div className="p-8 text-center">
                        <div className="bg-slate-50 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
                          <Search className="h-5 w-5 text-slate-400" />
                        </div>
                        <p className="text-slate-900 font-medium">No stocks yet</p>
                        <p className="text-sm text-slate-500 mt-1">Add symbols to track prices</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {stocks?.map((stock) => (
                          <div 
                            key={stock.id}
                            onClick={() => setSelectedSymbol(stock.symbol)}
                            className={`p-4 hover:bg-slate-50 cursor-pointer transition-colors flex items-center justify-between group ${selectedSymbol === stock.symbol ? 'bg-blue-50/50' : ''}`}
                          >
                            <div>
                              <div className="font-bold text-slate-900">{stock.symbol}</div>
                              <div className="text-xs text-slate-500">{stock.name}</div>
                            </div>
                            <div className="flex items-center gap-4">
                              <div className="text-right">
                                <div className="font-mono font-medium text-slate-900">
                                  ${stock.currentPrice?.toFixed(2) || "---"}
                                </div>
                                <div className="text-xs text-green-600 flex items-center justify-end gap-0.5">
                                  <ArrowUpRight className="h-3 w-3" />
                                  0.00%
                                </div>
                              </div>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="opacity-0 group-hover:opacity-100 h-8 w-8 text-slate-400 hover:text-red-500 transition-all"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteStockMutation.mutate(stock.id);
                                }}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>

                <TabsContent value="alerts" className="p-0 m-0">
                  <div className="max-h-[600px] overflow-y-auto">
                    {alertsLoading ? (
                      <div className="p-8 text-center text-slate-500">Loading alerts...</div>
                    ) : alerts?.length === 0 ? (
                      <div className="p-8 text-center">
                        <div className="bg-slate-50 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
                          <Bell className="h-5 w-5 text-slate-400" />
                        </div>
                        <p className="text-slate-900 font-medium">No active alerts</p>
                        <p className="text-sm text-slate-500 mt-1">Create alerts to get notified</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {alerts?.map((alert) => (
                          <div key={alert.id} className="p-4 flex items-center justify-between group hover:bg-slate-50">
                            <div className="flex items-center gap-3">
                              <div className={`w-2 h-2 rounded-full ${alert.isTriggered ? 'bg-red-500' : 'bg-green-500'}`} />
                              <div>
                                <div className="font-bold text-slate-900 flex items-center gap-2">
                                  {alert.symbol}
                                  <span className="text-xs font-normal text-slate-500 px-2 py-0.5 bg-slate-100 rounded-full">
                                    {alert.direction} ${alert.targetPrice}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-400 mt-0.5">
                                  Created {formatDistanceToNow(new Date(alert.createdAt || new Date()), { addSuffix: true })}
                                </div>
                              </div>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-slate-400 hover:text-red-500"
                              onClick={() => deleteAlertMutation.mutate(alert.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </TabsContent>
              </Tabs>
            </div>
            
            {/* Telegram Info Card */}
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl p-6 text-white shadow-lg shadow-blue-500/20">
              <h3 className="font-bold text-lg mb-2 flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Get Notifications
              </h3>
              <p className="text-blue-100 text-sm mb-4 leading-relaxed">
                Connect our Telegram bot to receive instant price alerts directly to your phone.
              </p>
              <div className="bg-white/10 rounded-lg p-3 backdrop-blur-sm border border-white/20">
                <p className="text-xs font-mono text-blue-50 mb-1">Your Chat ID:</p>
                <div className="font-mono text-lg font-bold tracking-wider">Start bot</div>
              </div>
            </div>
          </div>

          {/* Chart Column */}
          <div className="lg:col-span-2 space-y-6">
            <StockChart symbol={selectedSymbol} />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
               <motion.div 
                 initial={{ opacity: 0, y: 20 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ delay: 0.2 }}
                 className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
               >
                 <h3 className="font-bold text-slate-900 mb-4">Market Overview</h3>
                 <div className="space-y-4">
                   <div className="flex justify-between items-center">
                     <span className="text-slate-500">S&P 500</span>
                     <span className="font-medium text-green-600">+1.24%</span>
                   </div>
                   <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                     <div className="bg-green-500 h-full w-[65%]" />
                   </div>
                   
                   <div className="flex justify-between items-center mt-4">
                     <span className="text-slate-500">NASDAQ</span>
                     <span className="font-medium text-green-600">+0.98%</span>
                   </div>
                   <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                     <div className="bg-green-500 h-full w-[58%]" />
                   </div>
                 </div>
               </motion.div>

               <motion.div 
                 initial={{ opacity: 0, y: 20 }}
                 animate={{ opacity: 1, y: 0 }}
                 transition={{ delay: 0.3 }}
                 className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm"
               >
                 <h3 className="font-bold text-slate-900 mb-4">Recent Activity</h3>
                 <div className="space-y-4">
                   {[1, 2, 3].map((_, i) => (
                     <div key={i} className="flex gap-3 items-start">
                       <div className="w-2 h-2 mt-2 rounded-full bg-blue-500" />
                       <div>
                         <p className="text-sm text-slate-900 font-medium">Alert triggered for AAPL</p>
                         <p className="text-xs text-slate-500">2 hours ago</p>
                       </div>
                     </div>
                   ))}
                 </div>
               </motion.div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

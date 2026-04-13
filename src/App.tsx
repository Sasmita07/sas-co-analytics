/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, ReactNode } from 'react';
import { 
  LayoutDashboard, 
  TrendingUp, 
  Users, 
  ShoppingBag, 
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  RefreshCw,
  Plus,
  Filter,
  Download,
  Upload,
  RotateCcw
} from 'lucide-react';
import Papa from 'papaparse';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts';
import { format, parseISO, subDays, isAfter, isValid } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup
} from '@/components/ui/dropdown-menu';
import { RAW_DATA, parseOrders, Order } from './data/orders';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d'];

export default function App() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLive, setIsLive] = useState(false);
  const [timeRange, setTimeRange] = useState('30');
  const [selectedProduct, setSelectedProduct] = useState('all');
  const [visibleWidgets, setVisibleWidgets] = useState({
    growth: true,
    payments: true,
    products: true,
    transactions: true
  });

  useEffect(() => {
    setOrders(parseOrders(RAW_DATA));
  }, []);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedData = results.data as any[];
        
        // Attempt to map columns if they don't match exactly
        const mappedOrders: Order[] = parsedData.map((row, index) => {
          const findKey = (possibleKeys: string[]) => {
            const keys = Object.keys(row);
            return keys.find(k => possibleKeys.some(pk => k.toLowerCase().includes(pk.toLowerCase())));
          };

          const orderNumKey = findKey(['order', 'id', 'number']) || 'orderNumber';
          const productKey = findKey(['product', 'item', 'name']) || 'product';
          const priceKey = findKey(['price', 'amount', 'value', 'cost']) || 'price';
          const dateKey = findKey(['date', 'time', 'created']) || 'date';
          const methodKey = findKey(['payment', 'method', 'type']) || 'paymentMethod';

          let price = parseFloat(String(row[priceKey]).replace(/[$,]/g, ''));
          if (isNaN(price)) price = 0;

          let date = row[dateKey];
          // Basic date validation/formatting
          if (!date || !isValid(parseISO(date))) {
            date = format(new Date(), 'yyyy-MM-dd');
          }

          return {
            orderNumber: row[orderNumKey] || `UPLOAD-${index}`,
            product: row[productKey] || 'Unknown Product',
            price: price,
            date: date,
            paymentMethod: row[methodKey] || 'Other'
          };
        });

        if (mappedOrders.length > 0) {
          setOrders(mappedOrders);
          setIsLive(false); // Disable live simulation for uploaded data
          setSelectedProduct('all');
        }
      },
      error: (error) => {
        console.error('CSV Parsing Error:', error);
      }
    });
  };

  const resetData = () => {
    setOrders(parseOrders(RAW_DATA));
    setSelectedProduct('all');
    setIsLive(false);
  };

  const handleDownload = () => {
    // Create a lookup map for product stats
    const productStatsMap = productData.reduce((acc, curr) => {
      acc[curr.name] = curr;
      return acc;
    }, {} as Record<string, { orders: number; revenue: number }>);

    const analyticData = filteredOrders.map(order => {
      const date = parseISO(order.date);
      const dayOfWeek = format(date, 'EEEE');
      const month = format(date, 'MMMM');
      const year = format(date, 'yyyy');
      const isWeekend = [0, 6].includes(date.getDay()) ? 'Yes' : 'No';
      
      let revenueCategory = 'Medium';
      if (order.price < 50) revenueCategory = 'Low';
      else if (order.price > 150) revenueCategory = 'High';

      const pStats = productStatsMap[order.product] || { orders: 0, revenue: 0 };

      return {
        ...order,
        'Day of Week': dayOfWeek,
        'Month': month,
        'Year': year,
        'Is Weekend': isWeekend,
        'Revenue Category': revenueCategory,
        'Product Total Orders': pStats.orders,
        'Product Total Revenue': pStats.revenue
      };
    });

    const csv = Papa.unparse(analyticData);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `analytics_export_${format(new Date(), 'yyyy-MM-dd')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Real-time simulation
  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      const products = [
        'Slim-Fit Denim Jeans', 
        'Technical Performance Joggers', 
        'Classic Fit Chinos', 
        'Multi-Pocket Cargo Shorts',
        'Premium Tailored Trousers'
      ];
      const payments = ['Credit Card', 'eWallet', 'Cash', 'Debit Card'];
      
      const newOrder: Order = {
        orderNumber: `TT-${1100 + orders.length}`,
        product: products[Math.floor(Math.random() * products.length)],
        price: Math.floor(Math.random() * 100) + 50,
        date: format(new Date(), 'yyyy-MM-dd'),
        paymentMethod: payments[Math.floor(Math.random() * payments.length)]
      };

      setOrders(prev => [newOrder, ...prev]);
    }, 5000);

    return () => clearInterval(interval);
  }, [isLive, orders.length]);

  const allProducts = useMemo(() => {
    return Array.from(new Set(orders.map(o => o.product))).sort();
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const cutoff = subDays(new Date(), parseInt(timeRange));
    return orders.filter(o => {
      const dateMatch = isAfter(parseISO(o.date), cutoff);
      const productMatch = selectedProduct === 'all' || o.product === selectedProduct;
      return dateMatch && productMatch;
    });
  }, [orders, timeRange, selectedProduct]);

  const stats = useMemo(() => {
    const totalRevenue = filteredOrders.reduce((sum, o) => sum + o.price, 0);
    const avgOrderValue = totalRevenue / (filteredOrders.length || 1);
    const uniqueProducts = new Set(filteredOrders.map(o => o.product)).size;
    
    return {
      totalRevenue,
      avgOrderValue,
      totalOrders: filteredOrders.length,
      uniqueProducts
    };
  }, [filteredOrders]);

  const salesData = useMemo(() => {
    const data: Record<string, number> = {};
    filteredOrders.forEach(o => {
      data[o.date] = (data[o.date] || 0) + o.price;
    });
    return Object.entries(data)
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredOrders]);

  const productData = useMemo(() => {
    const data: Record<string, { orders: number; revenue: number }> = {};
    filteredOrders.forEach(o => {
      if (!data[o.product]) {
        data[o.product] = { orders: 0, revenue: 0 };
      }
      data[o.product].orders += 1;
      data[o.product].revenue += o.price;
    });
    return Object.entries(data)
      .map(([name, { orders, revenue }]) => ({ name, orders, revenue }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  const paymentData = useMemo(() => {
    const data: Record<string, number> = {};
    filteredOrders.forEach(o => {
      data[o.paymentMethod] = (data[o.paymentMethod] || 0) + 1;
    });
    return Object.entries(data).map(([name, value]) => ({ name, value }));
  }, [filteredOrders]);

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-slate-950 p-4 md:p-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Analytics Dashboard
            </h1>
            <p className="text-slate-500 dark:text-slate-400">
              Real-time performance tracking for Sas & Co.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 mr-2 border-r border-slate-200 dark:border-slate-800 pr-4">
              <input
                type="file"
                accept=".csv"
                onChange={handleFileUpload}
                className="hidden"
                id="csv-upload"
              />
              <label htmlFor="csv-upload" className="cursor-pointer">
                <span className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload CSV
                </span>
              </label>
              <Button variant="ghost" size="sm" onClick={resetData} title="Reset to default data">
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>

            <Button 
              variant={isLive ? "default" : "outline"} 
              size="sm"
              onClick={() => setIsLive(!isLive)}
              className={isLive ? "bg-emerald-600 hover:bg-emerald-700" : ""}
            >
              <RefreshCw className={`mr-2 h-4 w-4 ${isLive ? 'animate-spin' : ''}`} />
              {isLive ? 'Live Updates On' : 'Go Live'}
            </Button>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-[140px]">
                <Filter className="mr-2 h-4 w-4 opacity-50" />
                <SelectValue placeholder="Time Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedProduct} onValueChange={setSelectedProduct}>
              <SelectTrigger className="w-[180px]">
                <ShoppingBag className="mr-2 h-4 w-4 opacity-50" />
                <SelectValue placeholder="All Products" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                {allProducts.map(product => (
                  <SelectItem key={product} value={product}>
                    {product}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DropdownMenu>
              <DropdownMenuTrigger 
                nativeButton={true}
                render={
                  <Button variant="outline" size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    Widgets
                  </Button>
                } 
              />
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Toggle Widgets</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem 
                    checked={visibleWidgets.growth}
                    onCheckedChange={(v) => setVisibleWidgets(p => ({...p, growth: v}))}
                  >
                    Revenue Growth
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem 
                    checked={visibleWidgets.payments}
                    onCheckedChange={(v) => setVisibleWidgets(p => ({...p, payments: v}))}
                  >
                    Payment Methods
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem 
                    checked={visibleWidgets.products}
                    onCheckedChange={(v) => setVisibleWidgets(p => ({...p, products: v}))}
                  >
                    Top Products
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem 
                    checked={visibleWidgets.transactions}
                    onCheckedChange={(v) => setVisibleWidgets(p => ({...p, transactions: v}))}
                  >
                    Recent Transactions
                  </DropdownMenuCheckboxItem>
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button variant="outline" size="icon" onClick={handleDownload} title="Download CSV">
              <Download className="h-4 w-4" />
            </Button>
          </div>
        </header>


        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Revenue" 
            value={`$${stats.totalRevenue.toLocaleString()}`} 
            icon={<DollarSign className="h-4 w-4" />}
            trend="+12.5%"
            isPositive={true}
          />
          <StatCard 
            title="Total Orders" 
            value={stats.totalOrders.toString()} 
            icon={<ShoppingBag className="h-4 w-4" />}
            trend="+8.2%"
            isPositive={true}
          />
          <StatCard 
            title="Avg. Order Value" 
            value={`$${stats.avgOrderValue.toFixed(2)}`} 
            icon={<TrendingUp className="h-4 w-4" />}
            trend="-2.4%"
            isPositive={false}
          />
          <StatCard 
            title="Active Products" 
            value={stats.uniqueProducts.toString()} 
            icon={<Users className="h-4 w-4" />}
            trend="+4"
            isPositive={true}
          />
        </div>

        {/* Main Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {visibleWidgets.growth && (
            <Card className="lg:col-span-2 shadow-sm border-slate-800 bg-slate-950 text-white">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Revenue Growth</CardTitle>
                <CardDescription className="text-slate-400">Daily revenue trends for the selected period</CardDescription>
              </CardHeader>
              <CardContent className="h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesData}>
                    <defs>
                      <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1e293b" />
                    <XAxis 
                      dataKey="date" 
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#94a3b8' }}
                      tickFormatter={(str) => format(parseISO(str), 'MMM d')}
                    />
                    <YAxis 
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 12, fill: '#94a3b8' }}
                      tickFormatter={(val) => `$${val}`}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#020617',
                        borderRadius: '8px', 
                        border: '1px solid #1e293b', 
                        boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' 
                      }}
                      itemStyle={{ color: '#fff' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="amount" 
                      stroke="#3b82f6" 
                      strokeWidth={2}
                      fillOpacity={1} 
                      fill="url(#colorAmount)" 
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {visibleWidgets.payments && (
            <Card className={`${!visibleWidgets.growth ? 'lg:col-span-3' : ''} shadow-sm border-slate-800 bg-slate-950 text-white`}>
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Payment Methods</CardTitle>
                <CardDescription className="text-slate-400">Distribution of transaction types</CardDescription>
              </CardHeader>
              <CardContent className="h-[350px] flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={paymentData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {paymentData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#020617',
                        borderRadius: '8px', 
                        border: '1px solid #1e293b'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-white">{stats.totalOrders}</span>
                  <span className="text-xs text-slate-400 uppercase tracking-wider font-medium">Orders</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Bottom Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {visibleWidgets.products && (
            <Card className="shadow-sm border-slate-800 bg-slate-950 text-white">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Product Performance</CardTitle>
                <CardDescription className="text-slate-400">Revenue and volume by product</CardDescription>
              </CardHeader>
              <CardContent className="h-[400px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-slate-800 hover:bg-slate-900/50">
                      <TableHead className="text-slate-400">Product</TableHead>
                      <TableHead className="text-right text-slate-400">Orders</TableHead>
                      <TableHead className="text-right text-slate-400">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {productData.map((product) => (
                      <TableRow key={product.name} className="border-slate-800 hover:bg-slate-900/50">
                        <TableCell className="font-medium text-slate-200 text-xs py-3">
                          {product.name}
                        </TableCell>
                        <TableCell className="text-right text-slate-300 text-xs">
                          {product.orders}
                        </TableCell>
                        <TableCell className="text-right text-emerald-400 font-medium text-xs">
                          ${product.revenue.toLocaleString()}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}

          {visibleWidgets.transactions && (
            <Card className={`${!visibleWidgets.products ? 'lg:col-span-3' : 'lg:col-span-2'} shadow-sm border-slate-800 bg-slate-950 text-white`}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg font-semibold">Recent Transactions</CardTitle>
                  <CardDescription className="text-slate-400">Latest orders processed in the system</CardDescription>
                </div>
                <Button variant="ghost" size="sm" className="text-blue-400 hover:text-blue-300 hover:bg-slate-900">View All</Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="border-slate-800 hover:bg-transparent">
                        <TableHead className="text-slate-400">Order</TableHead>
                        <TableHead className="text-slate-400">Product</TableHead>
                        <TableHead className="text-slate-400">Date</TableHead>
                        <TableHead className="text-slate-400">Amount</TableHead>
                        <TableHead className="text-slate-400">Method</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      <AnimatePresence initial={false}>
                        {orders.slice(0, 7).map((order, i) => (
                          <motion.tr 
                            key={order.orderNumber + i}
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.2, delay: i * 0.05 }}
                            className="group border-slate-800 hover:bg-slate-900/50 transition-colors"
                          >
                            <TableCell className="font-medium text-white">{order.orderNumber}</TableCell>
                            <TableCell className="text-slate-300">{order.product}</TableCell>
                            <TableCell className="text-slate-400">{format(parseISO(order.date), 'MMM d, yyyy')}</TableCell>
                            <TableCell className="font-semibold text-white">${order.price.toFixed(2)}</TableCell>
                            <TableCell>
                              <Badge variant="secondary" className="font-normal bg-slate-900 text-slate-300 border-slate-800">
                                {order.paymentMethod}
                              </Badge>
                            </TableCell>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, icon, trend, isPositive }: { 
  title: string, 
  value: string, 
  icon: ReactNode,
  trend: string,
  isPositive: boolean
}) {
  return (
    <Card className="shadow-sm border-slate-800 bg-slate-950 text-white hover:shadow-md transition-shadow">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-slate-400">
          {title}
        </CardTitle>
        <div className="p-2 bg-slate-900 rounded-lg text-slate-300">
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold text-white">{value}</div>
        <div className="flex items-center mt-1">
          {isPositive ? (
            <ArrowUpRight className="h-3 w-3 text-emerald-400 mr-1" />
          ) : (
            <ArrowDownRight className="h-3 w-3 text-rose-400 mr-1" />
          )}
          <span className={`text-xs font-medium ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
            {trend}
          </span>
          <span className="text-xs text-slate-500 ml-1">vs last month</span>
        </div>
      </CardContent>
    </Card>
  );
}

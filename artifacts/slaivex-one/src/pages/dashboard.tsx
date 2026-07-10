import React, { useState } from 'react';
import { 
  useGetDashboardSummary, getGetDashboardSummaryQueryKey,
  useGetDashboardCharts, getGetDashboardChartsQueryKey,
  useGetHealthScore, getGetHealthScoreQueryKey,
  useGetRecentTransactions, getGetRecentTransactionsQueryKey,
  useGetAIInsights, getGetAIInsightsQueryKey,
  useGetBusiness, getGetBusinessQueryKey
} from '@workspace/api-client-react';
import { 
  Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter 
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  TrendingUp, TrendingDown, DollarSign, Package, CreditCard, 
  Wallet, AlertCircle, ArrowUpRight, ArrowDownRight, Bot, Target, ShoppingCart, Receipt
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend
} from 'recharts';
import { format } from 'date-fns';

function formatCurrency(amount: number, currency: string = 'UGX') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function Dashboard() {
  const [chartPeriod, setChartPeriod] = useState<'daily'|'weekly'|'monthly'|'yearly'>('weekly');
  
  const { data: business } = useGetBusiness({ query: { queryKey: getGetBusinessQueryKey() }});
  const currency = business?.currency || 'UGX';

  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });

  const { data: charts, isLoading: isLoadingCharts } = useGetDashboardCharts(
    { period: chartPeriod },
    { query: { queryKey: getGetDashboardChartsQueryKey({ period: chartPeriod }) } }
  );

  const { data: healthScore, isLoading: isLoadingHealth } = useGetHealthScore({
    query: { queryKey: getGetHealthScoreQueryKey() }
  });

  const { data: transactions, isLoading: isLoadingTransactions } = useGetRecentTransactions({
    query: { queryKey: getGetRecentTransactionsQueryKey() }
  });

  const { data: insights, isLoading: isLoadingInsights } = useGetAIInsights({
    query: { queryKey: getGetAIInsightsQueryKey() }
  });

  // Prepare chart data for recharts
  const chartData = charts ? charts.labels.map((label, index) => ({
    name: label,
    Sales: charts.sales[index],
    Profit: charts.profit[index],
    Expenses: charts.expenses[index],
  })) : [];

  return (
    <div className="space-y-6 pb-12">
      {/* Top AI Insights Strip */}
      {!isLoadingInsights && insights && insights.length > 0 && (
        <Card className="bg-primary/5 border-primary/20 shadow-none">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="h-10 w-10 bg-primary/20 rounded-full flex items-center justify-center shrink-0">
              <Bot className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <h4 className="font-semibold text-sm text-primary">{insights[0].title}</h4>
              <p className="text-sm text-muted-foreground">{insights[0].message}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Today's Sales"
          value={summary?.todaySales}
          currency={currency}
          icon={<ShoppingCart className="h-4 w-4" />}
          loading={isLoadingSummary}
          trend={+12.5}
        />
        <MetricCard
          title="Today's Profit"
          value={summary?.todayProfit}
          currency={currency}
          icon={<TrendingUp className="h-4 w-4" />}
          loading={isLoadingSummary}
          trend={+8.2}
          highlight
        />
        <MetricCard
          title="Today's Expenses"
          value={summary?.todayExpenses}
          currency={currency}
          icon={<Receipt className="h-4 w-4" />}
          loading={isLoadingSummary}
          trend={-2.4}
        />
        <MetricCard
          title="Cash Balance"
          value={summary?.cashBalance}
          currency={currency}
          icon={<Wallet className="h-4 w-4" />}
          loading={isLoadingSummary}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart Area */}
        <Card className="lg:col-span-2 shadow-sm border-border">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="space-y-1">
              <CardTitle>Financial Overview</CardTitle>
              <CardDescription>Sales, Profit, and Expenses over time</CardDescription>
            </div>
            <Tabs value={chartPeriod} onValueChange={(v) => setChartPeriod(v as any)} className="w-auto">
              <TabsList className="grid w-full grid-cols-4 h-9">
                <TabsTrigger value="daily">Day</TabsTrigger>
                <TabsTrigger value="weekly">Week</TabsTrigger>
                <TabsTrigger value="monthly">Month</TabsTrigger>
                <TabsTrigger value="yearly">Year</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent>
            {isLoadingCharts ? (
              <Skeleton className="w-full h-[300px]" />
            ) : (
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorProfit" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="name" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      dy={10}
                    />
                    <YAxis 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      tickFormatter={(value) => `${value >= 1000 ? (value/1000).toFixed(1) + 'k' : value}`}
                      dx={-10}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                      itemStyle={{ color: 'hsl(var(--foreground))' }}
                      formatter={(value: number) => formatCurrency(value, currency)}
                    />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: '12px', paddingTop: '10px' }} />
                    <Area type="monotone" dataKey="Sales" stroke="hsl(var(--primary))" strokeWidth={2} fillOpacity={1} fill="url(#colorSales)" />
                    <Area type="monotone" dataKey="Profit" stroke="hsl(var(--accent))" strokeWidth={2} fillOpacity={1} fill="url(#colorProfit)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Sidebar - Health & Inventory */}
        <div className="space-y-6">
          <Card className="shadow-sm border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-primary" />
                Business Health
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingHealth ? (
                <div className="space-y-4">
                  <Skeleton className="h-24 w-full rounded-full" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ) : healthScore ? (
                <div className="flex flex-col items-center justify-center py-4">
                  <div className="relative h-32 w-32 mb-4">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="45" fill="none" stroke="hsl(var(--muted))" strokeWidth="10" />
                      <circle 
                        cx="50" cy="50" r="45" fill="none" 
                        stroke={`hsl(var(--${healthScore.score > 70 ? 'primary' : healthScore.score > 40 ? 'accent' : 'destructive'}))`} 
                        strokeWidth="10" 
                        strokeDasharray={`${2 * Math.PI * 45}`} 
                        strokeDashoffset={`${2 * Math.PI * 45 * (1 - healthScore.score / 100)}`} 
                        className="transition-all duration-1000 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-display font-bold">{healthScore.score}</span>
                      <span className="text-xs font-semibold text-muted-foreground">{healthScore.grade}</span>
                    </div>
                  </div>
                  <div className="text-center space-y-1">
                    <p className="text-sm text-muted-foreground px-2">
                      {healthScore.recommendations?.[0] || "Looking good. Keep up the momentum."}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-8 text-center text-muted-foreground text-sm">No health data available</div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Inventory Value</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingSummary ? (
                <Skeleton className="h-8 w-1/2" />
              ) : (
                <div>
                  <div className="text-2xl font-bold font-display">
                    {formatCurrency(summary?.inventoryValue || 0, currency)}
                  </div>
                  {summary?.lowStockCount ? (
                    <div className="mt-2 flex items-center gap-2 text-sm text-destructive font-medium">
                      <AlertCircle className="h-4 w-4" />
                      {summary.lowStockCount} items low on stock
                    </div>
                  ) : (
                    <div className="mt-2 text-sm text-muted-foreground">Stock levels are healthy</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Row - Transactions & Debts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle>Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingTransactions ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : transactions && transactions.length > 0 ? (
              <div className="space-y-4">
                {transactions.slice(0, 5).map(t => (
                  <div key={t.id} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`h-9 w-9 rounded-full flex items-center justify-center ${
                        t.type === 'sale' || t.type === 'debt_received' ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive'
                      }`}>
                        {t.type === 'sale' || t.type === 'debt_received' ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium">{t.description}</p>
                        <p className="text-xs text-muted-foreground">{format(new Date(t.createdAt), 'MMM dd, HH:mm')}</p>
                      </div>
                    </div>
                    <div className={`font-semibold text-sm ${
                      t.type === 'sale' || t.type === 'debt_received' ? 'text-primary' : 'text-destructive'
                    }`}>
                      {t.type === 'sale' || t.type === 'debt_received' ? '+' : '-'}{formatCurrency(t.amount, currency)}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-muted-foreground text-sm border border-dashed rounded-lg">
                No recent transactions
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle>Debt Overview</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <div className="space-y-4">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-4 border rounded-lg flex items-center justify-between bg-primary/5 border-primary/20">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-primary/20 rounded-full flex items-center justify-center text-primary">
                      <ArrowDownRight className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">People owe you</p>
                      <p className="text-xs text-muted-foreground">Total outstanding</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold font-display text-primary">
                    {formatCurrency(summary?.totalOwedToMe || 0, currency)}
                  </div>
                </div>

                <div className="p-4 border rounded-lg flex items-center justify-between bg-destructive/5 border-destructive/20">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-destructive/20 rounded-full flex items-center justify-center text-destructive">
                      <ArrowUpRight className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">You owe others</p>
                      <p className="text-xs text-muted-foreground">Total payables</p>
                    </div>
                  </div>
                  <div className="text-xl font-bold font-display text-destructive">
                    {formatCurrency(summary?.totalIOwe || 0, currency)}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({ title, value, currency, icon, trend, loading, highlight = false }: any) {
  return (
    <Card className={`shadow-sm border-border ${highlight ? 'bg-primary text-primary-foreground border-primary' : 'bg-card'}`}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className={`text-sm font-medium ${highlight ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
            {title}
          </p>
          <div className={`h-8 w-8 rounded-md flex items-center justify-center ${highlight ? 'bg-white/20' : 'bg-muted text-muted-foreground'}`}>
            {icon}
          </div>
        </div>
        <div>
          {loading ? (
            <Skeleton className={`h-8 w-24 ${highlight ? 'bg-primary-foreground/20' : ''}`} />
          ) : (
            <div className="text-2xl font-bold font-display">
              {formatCurrency(value || 0, currency)}
            </div>
          )}
          
          {trend !== undefined && !loading && (
            <p className={`text-xs mt-1 font-medium ${
              highlight ? 'text-primary-foreground/90' : (trend > 0 ? 'text-emerald-600' : 'text-destructive')
            }`}>
              {trend > 0 ? '+' : ''}{trend}% from yesterday
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

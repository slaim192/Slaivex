import React, { useState } from 'react';
import { 
  useGetProfitLossReport, getGetProfitLossReportQueryKey,
  useGetInventoryReport, getGetInventoryReportQueryKey,
  useGetTopProducts, getGetTopProductsQueryKey,
  GetProfitLossReportPeriod
} from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer
} from 'recharts';
import { FileText, TrendingUp, AlertCircle, Package } from 'lucide-react';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'UGX' }).format(amount);

export default function Reports() {
  const [plPeriod, setPlPeriod] = useState<GetProfitLossReportPeriod>('monthly');

  const { data: plReport, isLoading: isLoadingPl } = useGetProfitLossReport(
    { period: plPeriod },
    { query: { queryKey: getGetProfitLossReportQueryKey({ period: plPeriod }) } }
  );

  const { data: invReport, isLoading: isLoadingInv } = useGetInventoryReport({
    query: { queryKey: getGetInventoryReportQueryKey() }
  });

  const { data: topProducts, isLoading: isLoadingTop } = useGetTopProducts(
    { limit: 5 },
    { query: { queryKey: getGetTopProductsQueryKey({ limit: 5 }) } }
  );

  return (
    <div className="space-y-6 pb-10">
      <div>
        <h2 className="text-2xl font-bold font-display tracking-tight">Reports & Analytics</h2>
        <p className="text-muted-foreground">Deep dive into your business performance.</p>
      </div>

      <Tabs defaultValue="pl" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="pl" className="gap-2"><TrendingUp className="h-4 w-4" /> Profit & Loss</TabsTrigger>
          <TabsTrigger value="inventory" className="gap-2"><Package className="h-4 w-4" /> Inventory Valuation</TabsTrigger>
          <TabsTrigger value="products" className="gap-2"><FileText className="h-4 w-4" /> Top Products</TabsTrigger>
        </TabsList>

        <TabsContent value="pl" className="space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Profit & Loss Statement</CardTitle>
                <CardDescription>Revenue minus expenses.</CardDescription>
              </div>
              <SelectPeriod value={plPeriod} onChange={setPlPeriod} />
            </CardHeader>
            <CardContent>
              {isLoadingPl ? <Skeleton className="h-32 w-full" /> : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  <div className="p-4 border rounded-xl bg-card">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Total Revenue</p>
                    <p className="text-2xl font-display font-bold">{formatCurrency(plReport?.totalRevenue || 0)}</p>
                  </div>
                  <div className="p-4 border rounded-xl bg-card">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Total Expenses</p>
                    <p className="text-2xl font-display font-bold text-destructive">{formatCurrency(plReport?.totalExpenses || 0)}</p>
                  </div>
                  <div className="p-4 border rounded-xl bg-primary/5 border-primary/20">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Net Profit</p>
                    <p className="text-2xl font-display font-bold text-primary">{formatCurrency(plReport?.netProfit || 0)}</p>
                    <p className="text-xs text-primary/80 mt-1 font-medium">{plReport?.profitMargin}% Margin</p>
                  </div>
                </div>
              )}

              <div className="h-[400px] w-full mt-4">
                {isLoadingPl ? <Skeleton className="h-full w-full" /> : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={plReport?.data || []} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} dy={10} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(val) => val >= 1000 ? `${val/1000}k` : val} dx={-10} />
                      <RechartsTooltip cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }} contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '8px' }} />
                      <Legend />
                      <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Inventory Report</CardTitle>
              <CardDescription>Value of current stock on hand.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingInv ? <Skeleton className="h-64 w-full" /> : (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 bg-muted/30 rounded-xl">
                      <p className="text-sm font-medium text-muted-foreground">Total Products</p>
                      <p className="text-2xl font-bold">{invReport?.totalProducts}</p>
                    </div>
                    <div className="p-4 bg-muted/30 rounded-xl">
                      <p className="text-sm font-medium text-muted-foreground">Cost Value</p>
                      <p className="text-2xl font-bold">{formatCurrency(invReport?.totalCostValue || 0)}</p>
                    </div>
                    <div className="p-4 bg-primary/5 border border-primary/10 rounded-xl">
                      <p className="text-sm font-medium text-muted-foreground">Retail Value</p>
                      <p className="text-2xl font-bold text-primary">{formatCurrency(invReport?.totalValue || 0)}</p>
                    </div>
                    <div className="p-4 bg-destructive/5 border border-destructive/10 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">Low Stock Items</p>
                        <p className="text-2xl font-bold text-destructive">{invReport?.lowStockCount}</p>
                      </div>
                      <AlertCircle className="h-8 w-8 text-destructive opacity-50" />
                    </div>
                  </div>

                  {invReport?.categories && invReport.categories.length > 0 && (
                    <div className="mt-8">
                      <h4 className="font-semibold mb-4">Value by Category</h4>
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Category</TableHead>
                            <TableHead className="text-right">Items</TableHead>
                            <TableHead className="text-right">Value</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {invReport.categories.map((c, i) => (
                            <TableRow key={i}>
                              <TableCell className="font-medium">{c.category || 'Uncategorized'}</TableCell>
                              <TableCell className="text-right">{c.count}</TableCell>
                              <TableCell className="text-right">{formatCurrency(c.value || 0)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="products">
          <Card>
            <CardHeader>
              <CardTitle>Top Selling Products</CardTitle>
              <CardDescription>Best performers by revenue.</CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingTop ? <Skeleton className="h-64 w-full" /> : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">Rank</TableHead>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-right">Qty Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {topProducts?.map((product, index) => (
                      <TableRow key={product.productId}>
                        <TableCell className="font-medium text-muted-foreground">#{index + 1}</TableCell>
                        <TableCell className="font-medium">{product.productName}</TableCell>
                        <TableCell className="text-right">{product.quantitySold}</TableCell>
                        <TableCell className="text-right">{formatCurrency(product.revenue)}</TableCell>
                        <TableCell className="text-right text-emerald-600 font-medium">{formatCurrency(product.profit)}</TableCell>
                      </TableRow>
                    ))}
                    {!topProducts?.length && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No sales data available yet.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function SelectPeriod({ value, onChange }: { value: string, onChange: (v: any) => void }) {
  return (
    <div className="flex bg-muted p-1 rounded-md">
      {(['daily', 'weekly', 'monthly', 'yearly'] as const).map(p => (
        <button
          key={p}
          className={`px-3 py-1.5 text-xs font-medium rounded-sm capitalize transition-colors ${value === p ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
          onClick={() => onChange(p)}
        >
          {p}
        </button>
      ))}
    </div>
  );
}

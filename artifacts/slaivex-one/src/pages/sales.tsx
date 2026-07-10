import React, { useState } from 'react';
import { 
  useListSales, getListSalesQueryKey, 
  useCreateSale, 
  useListProducts, getListProductsQueryKey,
  useListCustomers, getListCustomersQueryKey,
  SaleInputPaymentMethod,
  SaleItem
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, Search, Receipt, CreditCard, Banknote, Landmark, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useForm, useFieldArray } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';

// Helper for currency formatting
const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'UGX' }).format(amount);

const saleSchema = z.object({
  customerId: z.coerce.number().optional().nullable(),
  paymentMethod: z.nativeEnum(SaleInputPaymentMethod),
  discount: z.coerce.number().min(0).optional(),
  vatEnabled: z.boolean().default(false),
  notes: z.string().optional(),
  items: z.array(z.object({
    productId: z.coerce.number().min(1, "Product required"),
    productName: z.string(),
    quantity: z.coerce.number().min(1, "Quantity must be at least 1"),
    unitPrice: z.coerce.number().min(0, "Price must be positive"),
    discount: z.coerce.number().min(0).optional()
  })).min(1, "Add at least one item")
});

type SaleFormValues = z.infer<typeof saleSchema>;

export default function Sales() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  
  const { data: sales, isLoading } = useListSales();

  const filteredSales = sales?.filter(sale => 
    sale.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    sale.id.toString().includes(searchTerm)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display tracking-tight">Sales</h2>
          <p className="text-muted-foreground">Manage your transactions and receipts.</p>
        </div>
        <CreateSaleModal open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen} />
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer or ID..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <Card className="shadow-sm">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Receipt ID</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-12" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : filteredSales?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                    No sales found. Create your first sale to get started.
                  </TableCell>
                </TableRow>
              ) : (
                filteredSales?.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono text-xs">#{sale.id.toString().padStart(5, '0')}</TableCell>
                    <TableCell>{format(new Date(sale.createdAt), 'MMM dd, yyyy HH:mm')}</TableCell>
                    <TableCell className="font-medium">{sale.customerName || 'Walk-in Customer'}</TableCell>
                    <TableCell>
                      <PaymentMethodBadge method={sale.paymentMethod} />
                    </TableCell>
                    <TableCell className="text-right font-semibold">{formatCurrency(sale.total)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" title="View Receipt">
                        <Receipt className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function PaymentMethodBadge({ method }: { method: string }) {
  const config: Record<string, { icon: React.ReactNode, label: string, color: string }> = {
    cash: { icon: <Banknote className="h-3 w-3 mr-1" />, label: 'Cash', color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400' },
    card: { icon: <CreditCard className="h-3 w-3 mr-1" />, label: 'Card', color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' },
    mtn_momo: { icon: <Smartphone className="h-3 w-3 mr-1" />, label: 'MTN MoMo', color: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400' },
    airtel_money: { icon: <Smartphone className="h-3 w-3 mr-1" />, label: 'Airtel Money', color: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' },
    bank: { icon: <Landmark className="h-3 w-3 mr-1" />, label: 'Bank Transfer', color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400' },
    credit: { icon: <Receipt className="h-3 w-3 mr-1" />, label: 'Credit (Unpaid)', color: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-300' },
  };

  const current = config[method] || { icon: null, label: method, color: 'bg-muted text-muted-foreground' };

  return (
    <Badge variant="outline" className={`font-normal border-none ${current.color}`}>
      {current.icon}
      {current.label}
    </Badge>
  );
}

function CreateSaleModal({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createSale = useCreateSale();
  
  const { data: products } = useListProducts();
  const { data: customers } = useListCustomers();

  const form = useForm<SaleFormValues>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      customerId: null,
      paymentMethod: 'cash',
      discount: 0,
      vatEnabled: false,
      notes: '',
      items: [{ productId: 0, productName: '', quantity: 1, unitPrice: 0, discount: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items"
  });

  // Calculate totals
  const watchItems = form.watch("items");
  const watchDiscount = form.watch("discount") || 0;
  const watchVat = form.watch("vatEnabled");

  const subtotal = watchItems.reduce((sum, item) => sum + (item.quantity * item.unitPrice) - (item.discount || 0), 0);
  const totalAfterDiscount = Math.max(0, subtotal - watchDiscount);
  const vatAmount = watchVat ? totalAfterDiscount * 0.18 : 0; // Assuming 18% VAT
  const finalTotal = totalAfterDiscount + vatAmount;

  const onSubmit = async (data: SaleFormValues) => {
    try {
      // clean up empty items
      const validItems = data.items.filter(item => item.productId > 0);
      if (validItems.length === 0) {
        toast({ title: "Error", description: "Please add at least one product.", variant: "destructive" });
        return;
      }

      await createSale.mutateAsync({
        data: {
          ...data,
          items: validItems.map(i => ({
            productId: i.productId,
            productName: i.productName,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            discount: i.discount
          }))
        }
      });
      
      toast({ title: "Sale created successfully" });
      queryClient.invalidateQueries({ queryKey: getListSalesQueryKey() });
      form.reset();
      onOpenChange(false);
    } catch (error) {
      toast({ title: "Failed to create sale", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="h-4 w-4" />
          New Sale
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record New Sale</DialogTitle>
          <DialogDescription>Create a new transaction and generate a receipt.</DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="customerId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer (Optional)</FormLabel>
                    <Select onValueChange={(val) => field.onChange(val === 'walkin' ? null : Number(val))} value={field.value ? String(field.value) : 'walkin'}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Walk-in Customer" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="walkin">Walk-in Customer</SelectItem>
                        {customers?.map(c => (
                          <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="paymentMethod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Method</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select method" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="cash">Cash</SelectItem>
                        <SelectItem value="mtn_momo">MTN MoMo</SelectItem>
                        <SelectItem value="airtel_money">Airtel Money</SelectItem>
                        <SelectItem value="card">Card</SelectItem>
                        <SelectItem value="bank">Bank Transfer</SelectItem>
                        <SelectItem value="credit">Credit (Unpaid)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="border rounded-md p-4 bg-muted/20 space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-semibold">Items</h4>
                <Button type="button" variant="outline" size="sm" onClick={() => append({ productId: 0, productName: '', quantity: 1, unitPrice: 0, discount: 0 })}>
                  <Plus className="h-4 w-4 mr-1" /> Add Item
                </Button>
              </div>

              {fields.map((field, index) => (
                <div key={field.id} className="flex gap-2 items-end">
                  <FormField
                    control={form.control}
                    name={`items.${index}.productId`}
                    render={({ field: pField }) => (
                      <FormItem className="flex-1">
                        <FormLabel className={index > 0 ? "sr-only" : ""}>Product</FormLabel>
                        <Select 
                          onValueChange={(val) => {
                            const pId = Number(val);
                            pField.onChange(pId);
                            const prod = products?.find(p => p.id === pId);
                            if (prod) {
                              form.setValue(`items.${index}.productName`, prod.name);
                              form.setValue(`items.${index}.unitPrice`, prod.sellingPrice);
                            }
                          }}
                          value={pField.value ? String(pField.value) : undefined}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select product" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {products?.map(p => (
                              <SelectItem key={p.id} value={String(p.id)}>{p.name} - {formatCurrency(p.sellingPrice)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`items.${index}.quantity`}
                    render={({ field: qField }) => (
                      <FormItem className="w-24">
                        <FormLabel className={index > 0 ? "sr-only" : ""}>Qty</FormLabel>
                        <FormControl>
                          <Input type="number" min="1" {...qField} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name={`items.${index}.unitPrice`}
                    render={({ field: uField }) => (
                      <FormItem className="w-32">
                        <FormLabel className={index > 0 ? "sr-only" : ""}>Price</FormLabel>
                        <FormControl>
                          <Input type="number" min="0" {...uField} />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <Button type="button" variant="ghost" size="icon" className="text-destructive mb-0.5" onClick={() => remove(index)} disabled={fields.length === 1}>
                    &times;
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex gap-6">
              <div className="flex-1 space-y-4">
                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Notes / Memo</FormLabel>
                      <FormControl>
                        <Input placeholder="Optional notes for this sale..." {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <div className="w-64 space-y-3 bg-muted/30 p-4 rounded-lg">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                
                <FormField
                  control={form.control}
                  name="discount"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between space-y-0 gap-2">
                      <FormLabel className="text-sm font-normal">Discount</FormLabel>
                      <FormControl>
                        <Input type="number" className="h-8 w-24 text-right" placeholder="0" {...field} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="vatEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between space-y-0 py-2 border-y">
                      <FormLabel className="text-sm font-normal">Apply VAT (18%)</FormLabel>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {watchVat && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>VAT</span>
                    <span>{formatCurrency(vatAmount)}</span>
                  </div>
                )}

                <div className="flex justify-between font-bold text-lg pt-2">
                  <span>Total</span>
                  <span className="text-primary">{formatCurrency(finalTotal)}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={createSale.isPending}>
                {createSale.isPending ? "Saving..." : "Complete Sale"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

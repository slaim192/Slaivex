import React, { useState } from 'react';
import { 
  useListDebts, getListDebtsQueryKey,
  useCreateDebt, useUpdateDebt,
  useGetDebtSummary,
  DebtType, DebtStatus
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Plus, ArrowDownRight, ArrowUpRight, CheckCircle2, Circle, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/hooks/use-toast';

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'UGX' }).format(amount);

const debtSchema = z.object({
  personName: z.string().min(2, "Name required"),
  phone: z.string().optional().nullable(),
  amount: z.coerce.number().min(1, "Amount must be positive"),
  type: z.nativeEnum(DebtType),
  reason: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
});

type DebtFormValues = z.infer<typeof debtSchema>;

export default function Debts() {
  const [activeTab, setActiveTab] = useState<DebtType>('owed_to_me');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [paymentModalDebt, setPaymentModalDebt] = useState<any>(null);

  const { data: summary, isLoading: isLoadingSummary } = useGetDebtSummary();
  const { data: debts, isLoading: isLoadingDebts } = useListDebts({ type: activeTab });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display tracking-tight">Debt Manager</h2>
          <p className="text-muted-foreground">Keep track of who owes you, and who you owe.</p>
        </div>
        <DebtModal open={isModalOpen} onOpenChange={setIsModalOpen} defaultType={activeTab} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">Owed to Me (Receivables)</p>
              {isLoadingSummary ? <Skeleton className="h-8 w-32" /> : (
                <div className="text-3xl font-bold font-display text-primary">{formatCurrency(summary?.totalOwedToMe || 0)}</div>
              )}
            </div>
            <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center text-primary">
              <ArrowDownRight className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
        
        <Card className="bg-destructive/5 border-destructive/20">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground mb-1">I Owe (Payables)</p>
              {isLoadingSummary ? <Skeleton className="h-8 w-32" /> : (
                <div className="text-3xl font-bold font-display text-destructive">{formatCurrency(summary?.totalIOwe || 0)}</div>
              )}
            </div>
            <div className="h-12 w-12 rounded-full bg-destructive/20 flex items-center justify-center text-destructive">
              <ArrowUpRight className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as DebtType)} className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="owed_to_me">Owed to Me</TabsTrigger>
          <TabsTrigger value="i_owe">I Owe</TabsTrigger>
        </TabsList>
        
        <TabsContent value={activeTab} className="mt-6 space-y-4">
          {isLoadingDebts ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
          ) : debts?.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl bg-card">
              No debts found in this category.
            </div>
          ) : (
            debts?.map(debt => (
              <Card key={debt.id} className="overflow-hidden">
                <div className={`h-1 w-full ${debt.status === 'paid' ? 'bg-emerald-500' : debt.status === 'overdue' ? 'bg-destructive' : 'bg-primary'}`} />
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-lg">{debt.personName}</h3>
                        <StatusBadge status={debt.status} />
                      </div>
                      <p className="text-sm text-muted-foreground">{debt.reason || 'No reason provided'}</p>
                      <div className="flex gap-4 mt-2 text-sm text-muted-foreground">
                        {debt.dueDate && <span>Due: {format(new Date(debt.dueDate), 'MMM dd, yyyy')}</span>}
                        {debt.phone && <span>Phone: {debt.phone}</span>}
                      </div>
                    </div>
                    
                    <div className="flex flex-col items-end justify-center min-w-[150px] bg-muted/30 p-3 rounded-lg border">
                      <span className="text-xs text-muted-foreground mb-1">Remaining Balance</span>
                      <span className="text-xl font-bold font-display">{formatCurrency(debt.remainingAmount)}</span>
                      {debt.paidAmount > 0 && (
                        <span className="text-xs text-muted-foreground mt-1">Paid: {formatCurrency(debt.paidAmount)} of {formatCurrency(debt.amount)}</span>
                      )}
                    </div>

                    <div className="flex md:flex-col justify-end gap-2 shrink-0">
                      {debt.status !== 'paid' && (
                        <Button variant="outline" size="sm" onClick={() => setPaymentModalDebt(debt)}>
                          Record Payment
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      <PaymentModal 
        debt={paymentModalDebt} 
        open={!!paymentModalDebt} 
        onOpenChange={(o: boolean) => !o && setPaymentModalDebt(null)} 
      />
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'paid') return <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-none"><CheckCircle2 className="h-3 w-3 mr-1" /> Paid</Badge>;
  if (status === 'overdue') return <Badge variant="outline" className="bg-red-100 text-red-800 border-none"><AlertCircle className="h-3 w-3 mr-1" /> Overdue</Badge>;
  if (status === 'partial') return <Badge variant="outline" className="bg-blue-100 text-blue-800 border-none"><Circle className="h-3 w-3 mr-1" /> Partial</Badge>;
  return <Badge variant="outline" className="bg-amber-100 text-amber-800 border-none"><Circle className="h-3 w-3 mr-1" /> Pending</Badge>;
}

function DebtModal({ open, onOpenChange, defaultType }: { open: boolean, onOpenChange: (o: boolean) => void, defaultType: DebtType }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createDebt = useCreateDebt();
  
  const form = useForm<DebtFormValues>({
    resolver: zodResolver(debtSchema),
    defaultValues: { personName: '', amount: 0, type: defaultType, reason: '', dueDate: '' }
  });

  React.useEffect(() => {
    if (open) form.setValue('type', defaultType);
  }, [open, defaultType, form]);

  const onSubmit = async (data: DebtFormValues) => {
    try {
      await createDebt.mutateAsync({ data });
      toast({ title: "Debt record created" });
      queryClient.invalidateQueries({ queryKey: getListDebtsQueryKey() });
      queryClient.invalidateQueries({ queryKey: ['/api/debts/summary'] }); // Since summary lacks an exact queryKey generator
      form.reset();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Failed to create record", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2"><Plus className="h-4 w-4" /> Add Record</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Debt Record</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="type" render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>
                    <SelectItem value="owed_to_me">Someone owes me</SelectItem>
                    <SelectItem value="i_owe">I owe someone</SelectItem>
                  </SelectContent>
                </Select>
              </FormItem>
            )} />
            <FormField control={form.control} name="personName" render={({ field }) => (
              <FormItem><FormLabel>Person / Company Name</FormLabel><FormControl><Input {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="amount" render={({ field }) => (
              <FormItem><FormLabel>Amount</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="reason" render={({ field }) => (
              <FormItem><FormLabel>Reason (Optional)</FormLabel><FormControl><Input placeholder="E.g. Borrowed for stock" {...field} value={field.value || ''} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="dueDate" render={({ field }) => (
              <FormItem><FormLabel>Due Date (Optional)</FormLabel><FormControl><Input type="date" {...field} value={field.value || ''} /></FormControl></FormItem>
            )} />
            <DialogFooter className="pt-4">
              <Button type="submit" disabled={createDebt.isPending}>Save Record</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function PaymentModal({ debt, open, onOpenChange }: any) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const updateDebt = useUpdateDebt();
  const [paymentAmount, setPaymentAmount] = useState<number>(0);

  React.useEffect(() => {
    if (debt && open) {
      setPaymentAmount(debt.remainingAmount);
    }
  }, [debt, open]);

  const handlePayment = async () => {
    if (!debt || paymentAmount <= 0) return;
    
    const newPaid = debt.paidAmount + paymentAmount;
    let newStatus = 'partial';
    if (newPaid >= debt.amount) newStatus = 'paid';

    try {
      await updateDebt.mutateAsync({ 
        id: debt.id, 
        data: { paidAmount: newPaid, status: newStatus as DebtStatus } 
      });
      toast({ title: "Payment recorded successfully" });
      queryClient.invalidateQueries({ queryKey: getListDebtsQueryKey() });
      queryClient.invalidateQueries({ queryKey: ['/api/debts/summary'] });
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Failed to record payment", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            {debt?.type === 'owed_to_me' ? `Record money received from ${debt?.personName}` : `Record money paid to ${debt?.personName}`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex justify-between text-sm bg-muted p-3 rounded-md">
            <span>Remaining Balance:</span>
            <span className="font-bold">{formatCurrency(debt?.remainingAmount || 0)}</span>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">Payment Amount</label>
            <Input 
              type="number" 
              value={paymentAmount} 
              onChange={(e) => setPaymentAmount(Number(e.target.value))} 
              max={debt?.remainingAmount}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handlePayment} disabled={updateDebt.isPending || paymentAmount <= 0 || paymentAmount > (debt?.remainingAmount || 0)}>
            Confirm Payment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

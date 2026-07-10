import React, { useState } from 'react';
import { 
  useListGoals, getListGoalsQueryKey,
  useCreateGoal,
  GoalInputCategory, GoalInputPeriod
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Target, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'UGX' }).format(amount);

const goalSchema = z.object({
  title: z.string().min(2, "Title required"),
  targetAmount: z.coerce.number().min(1, "Target must be positive"),
  period: z.nativeEnum(GoalInputPeriod),
  category: z.nativeEnum(GoalInputCategory),
  dueDate: z.string().optional().nullable(),
});

type GoalFormValues = z.infer<typeof goalSchema>;

export default function Goals() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { data: goals, isLoading } = useListGoals();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display tracking-tight">Business Goals</h2>
          <p className="text-muted-foreground">Set targets and track your progress.</p>
        </div>
        <GoalModal open={isModalOpen} onOpenChange={setIsModalOpen} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-48 w-full rounded-xl" />)
        ) : goals?.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted-foreground border border-dashed rounded-xl bg-card">
            <Target className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No active goals. Set a target to stay motivated!</p>
            <Button variant="outline" className="mt-4" onClick={() => setIsModalOpen(true)}>Create First Goal</Button>
          </div>
        ) : (
          goals?.map(goal => (
            <Card key={goal.id} className="relative overflow-hidden group">
              {goal.status === 'completed' && (
                <div className="absolute top-0 right-0 bg-emerald-500 text-white px-3 py-1 text-xs font-bold rounded-bl-lg flex items-center z-10">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> COMPLETED
                </div>
              )}
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <Badge variant="outline" className="mb-2 capitalize bg-muted/50 border-none font-normal">
                      {goal.period} • {goal.category?.replace('_', ' ')}
                    </Badge>
                    <h3 className="font-semibold text-lg leading-tight group-hover:text-primary transition-colors">{goal.title}</h3>
                  </div>
                </div>

                <div className="space-y-2 mt-6">
                  <div className="flex justify-between text-sm items-end">
                    <span className="font-bold text-2xl font-display">{formatCurrency(goal.currentAmount)}</span>
                    <span className="text-muted-foreground">of {formatCurrency(goal.targetAmount)}</span>
                  </div>
                  <Progress 
                    value={goal.progressPercent} 
                    className="h-3 bg-muted" 
                    indicatorColor={goal.status === 'completed' ? 'bg-emerald-500' : 'bg-primary'}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground pt-1">
                    <span>{goal.progressPercent}% achieved</span>
                    {goal.dueDate && <span className="flex items-center"><Clock className="h-3 w-3 mr-1" /> Due {format(new Date(goal.dueDate), 'MMM dd')}</span>}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function GoalModal({ open, onOpenChange }: { open: boolean, onOpenChange: (o: boolean) => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createGoal = useCreateGoal();
  
  const form = useForm<GoalFormValues>({
    resolver: zodResolver(goalSchema),
    defaultValues: { title: '', targetAmount: 0, period: 'monthly', category: 'sales', dueDate: '' }
  });

  const onSubmit = async (data: GoalFormValues) => {
    try {
      await createGoal.mutateAsync({ data });
      toast({ title: "Goal created successfully" });
      queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
      form.reset();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Failed to create goal", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button className="gap-2"><Plus className="h-4 w-4" /> New Goal</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set New Target</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="title" render={({ field }) => (
              <FormItem><FormLabel>Goal Title</FormLabel><FormControl><Input placeholder="E.g. Reach 10M in Sales" {...field} /></FormControl></FormItem>
            )} />
            <FormField control={form.control} name="targetAmount" render={({ field }) => (
              <FormItem><FormLabel>Target Amount</FormLabel><FormControl><Input type="number" {...field} /></FormControl></FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="category" render={({ field }) => (
                <FormItem>
                  <FormLabel>Metric</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="sales">Sales</SelectItem>
                      <SelectItem value="profit">Profit</SelectItem>
                      <SelectItem value="customers">Customers</SelectItem>
                      <SelectItem value="expense_reduction">Reduce Expenses</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField control={form.control} name="period" render={({ field }) => (
                <FormItem>
                  <FormLabel>Timeframe</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="daily">Daily</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                      <SelectItem value="monthly">Monthly</SelectItem>
                      <SelectItem value="yearly">Yearly</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            </div>
            <FormField control={form.control} name="dueDate" render={({ field }) => (
              <FormItem><FormLabel>Specific Due Date (Optional)</FormLabel><FormControl><Input type="date" {...field} value={field.value || ''} /></FormControl></FormItem>
            )} />
            <DialogFooter className="pt-4">
              <Button type="submit" disabled={createGoal.isPending}>Set Goal</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

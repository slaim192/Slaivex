import React, { useState } from 'react';
import { 
  useListSuppliers, getListSuppliersQueryKey,
  useCreateSupplier, useUpdateSupplier, useDeleteSupplier
} from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Edit, Trash2, Building, Phone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'UGX' }).format(amount);

const supplierSchema = z.object({
  name: z.string().min(2, "Name required"),
  company: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().or(z.literal('')).nullable(),
  address: z.string().optional().nullable(),
});

type SupplierFormValues = z.infer<typeof supplierSchema>;

export default function Suppliers() {
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<any>(null);
  
  const { data: suppliers, isLoading } = useListSuppliers();

  const filteredSuppliers = suppliers?.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.company?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const openEdit = (supplier: any) => {
    setEditingSupplier(supplier);
    setIsModalOpen(true);
  };

  const closeDialog = () => {
    setIsModalOpen(false);
    setTimeout(() => setEditingSupplier(null), 200);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold font-display tracking-tight">Suppliers</h2>
          <p className="text-muted-foreground">Manage your vendors and supply chain.</p>
        </div>
        <SupplierModal 
          open={isModalOpen} 
          onOpenChange={setIsModalOpen} 
          supplier={editingSupplier} 
          onClose={closeDialog} 
        />
      </div>

      <div className="flex items-center gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name or company..."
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
                <TableHead>Supplier / Company</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead className="text-right">Products Supplied</TableHead>
                <TableHead className="text-right">Amount Owed</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-10 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-12 ml-auto" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : filteredSuppliers?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                    No suppliers found. Add your first vendor.
                  </TableCell>
                </TableRow>
              ) : (
                filteredSuppliers?.map((supplier) => (
                  <TableRow key={supplier.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarFallback className="bg-secondary/10 text-secondary text-xs">
                            {supplier.company ? supplier.company.substring(0, 2).toUpperCase() : supplier.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <div className="font-medium">{supplier.name}</div>
                          {supplier.company && <div className="text-xs text-muted-foreground">{supplier.company}</div>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm space-y-1">
                        {supplier.phone && <div className="flex items-center text-muted-foreground"><Phone className="h-3 w-3 mr-1" /> {supplier.phone}</div>}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{supplier.productCount || 0}</TableCell>
                    <TableCell className="text-right">
                      <span className={(supplier.amountOwed || 0) > 0 ? "text-destructive font-medium" : "text-muted-foreground"}>
                        {formatCurrency(supplier.amountOwed || 0)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(supplier)}>
                        <Edit className="h-4 w-4" />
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

function SupplierModal({ open, onOpenChange, supplier, onClose }: any) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();
  const deleteSupplier = useDeleteSupplier();
  
  const form = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierSchema),
    defaultValues: { name: '', company: '', phone: '', email: '', address: '' }
  });

  React.useEffect(() => {
    if (supplier) {
      form.reset({
        name: supplier.name,
        company: supplier.company || '',
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || ''
      });
    } else {
      form.reset({ name: '', company: '', phone: '', email: '', address: '' });
    }
  }, [supplier, form, open]);

  const onSubmit = async (data: SupplierFormValues) => {
    try {
      if (supplier) {
        await updateSupplier.mutateAsync({ id: supplier.id, data });
        toast({ title: "Supplier updated" });
      } else {
        await createSupplier.mutateAsync({ data });
        toast({ title: "Supplier added" });
      }
      queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
      onClose();
    } catch (e) {
      toast({ title: "Failed to save supplier", variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!supplier) return;
    if (confirm("Delete this supplier?")) {
      try {
        await deleteSupplier.mutateAsync({ id: supplier.id });
        toast({ title: "Supplier deleted" });
        queryClient.invalidateQueries({ queryKey: getListSuppliersQueryKey() });
        onClose();
      } catch (e) {
        toast({ title: "Delete failed", variant: "destructive" });
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={(val) => { if (!val) onClose(); else onOpenChange(true); }}>
      <DialogTrigger asChild>
        {!supplier && (
          <Button className="gap-2">
            <Plus className="h-4 w-4" />
            Add Supplier
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{supplier ? 'Edit Supplier' : 'Add New Supplier'}</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem><FormLabel>Contact Person Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="company" render={({ field }) => (
              <FormItem><FormLabel>Company Name</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="phone" render={({ field }) => (
                <FormItem><FormLabel>Phone</FormLabel><FormControl><Input {...field} value={field.value || ''} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem><FormLabel>Email</FormLabel><FormControl><Input type="email" {...field} value={field.value || ''}/></FormControl><FormMessage /></FormItem>
              )} />
            </div>
            <FormField control={form.control} name="address" render={({ field }) => (
              <FormItem><FormLabel>Address</FormLabel><FormControl><Input {...field} value={field.value || ''}/></FormControl><FormMessage /></FormItem>
            )} />

            <DialogFooter className="pt-4 flex justify-between sm:justify-between items-center">
              {supplier ? (
                <Button type="button" variant="destructive" onClick={handleDelete} className="mr-auto">
                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                </Button>
              ) : <div></div>}
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={createSupplier.isPending || updateSupplier.isPending}>Save</Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

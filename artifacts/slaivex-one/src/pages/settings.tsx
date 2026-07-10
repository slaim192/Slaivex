import React from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useToast } from '@/hooks/use-toast';
import { useGetBusiness, getGetBusinessQueryKey, useUpdateBusiness } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { Loader2, Save } from 'lucide-react';

const businessSchema = z.object({
  name: z.string().min(2, 'Business name is required'),
  type: z.string().min(2, 'Business type is required'),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  currency: z.string().min(1, 'Currency is required'),
  country: z.string().min(2, 'Country is required'),
  taxEnabled: z.boolean().default(false),
  taxRate: z.coerce.number().min(0).max(100).optional().nullable().or(z.literal('')),
});

type BusinessFormValues = z.infer<typeof businessSchema>;

const BUSINESS_TYPES = ["Retail Shop", "Pharmacy", "Restaurant / Cafe", "Salon / Spa", "Wholesale", "Agrovet", "Hardware Store", "Freelancer / Services", "Other"];
const CURRENCIES = ["UGX", "KES", "TZS", "RWF", "NGN", "GHS", "ZAR", "USD", "EUR", "GBP"];
const COUNTRIES = ["Uganda", "Kenya", "Tanzania", "Rwanda", "Nigeria", "Ghana", "South Africa", "United States", "United Kingdom"];

export default function Settings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: business, isLoading } = useGetBusiness({ query: { queryKey: getGetBusinessQueryKey() } });
  const updateBusiness = useUpdateBusiness();

  const form = useForm<BusinessFormValues>({
    resolver: zodResolver(businessSchema),
    defaultValues: {
      name: '',
      type: '',
      phone: '',
      address: '',
      currency: 'UGX',
      country: 'Uganda',
      taxEnabled: false,
      taxRate: 0,
    },
  });

  const taxEnabled = form.watch('taxEnabled');

  React.useEffect(() => {
    if (business) {
      form.reset({
        name: business.name,
        type: business.type,
        phone: business.phone || '',
        address: business.address || '',
        currency: business.currency,
        country: business.country,
        taxEnabled: business.taxEnabled || false,
        taxRate: business.taxRate || 0,
      });
    }
  }, [business, form]);

  const onSubmit = async (data: BusinessFormValues) => {
    try {
      await updateBusiness.mutateAsync({
        data: {
          name: data.name,
          type: data.type,
          phone: data.phone || null,
          address: data.address || null,
          currency: data.currency,
          country: data.country,
          taxEnabled: data.taxEnabled,
          taxRate: data.taxEnabled ? Number(data.taxRate) : null,
        }
      });
      
      queryClient.setQueryData(getGetBusinessQueryKey(), (old: any) => ({
        ...old,
        ...data,
        taxRate: data.taxEnabled ? Number(data.taxRate) : null,
      }));

      toast({
        title: "Settings updated",
        description: "Your business profile has been saved.",
      });
    } catch (error) {
      toast({
        title: "Update failed",
        description: "Could not save your settings. Please try again.",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold font-display tracking-tight">Business Settings</h2>
        <p className="text-muted-foreground">Manage your business profile and preferences.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Business Profile</CardTitle>
          <CardDescription>Update your primary business details.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Acme Corp" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {BUSINESS_TYPES.map(type => (
                            <SelectItem key={type} value={type}>{type}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {COUNTRIES.map(c => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="currency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Currency</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select currency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CURRENCIES.map(c => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+256 700 000000" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Address</FormLabel>
                      <FormControl>
                        <Input placeholder="123 Main St, City" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="rounded-lg border p-4 bg-muted/30">
                <FormField
                  control={form.control}
                  name="taxEnabled"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-4">
                      <div className="space-y-0.5">
                        <FormLabel className="text-base font-semibold">Tax Tracking</FormLabel>
                        <FormDescription>
                          Enable VAT/Tax calculation for sales and expenses.
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {taxEnabled && (
                  <div className="mt-4 pt-4 border-t">
                    <FormField
                      control={form.control}
                      name="taxRate"
                      render={({ field }) => (
                        <FormItem className="max-w-xs">
                          <FormLabel>Default Tax Rate (%)</FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="18" {...field} value={field.value || ''} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-4">
                <Button type="submit" disabled={updateBusiness.isPending}>
                  {updateBusiness.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}

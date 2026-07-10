import React, { useEffect } from 'react';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/components/theme-provider';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { AppLayout } from '@/components/layout/AppLayout';
import NotFound from '@/pages/not-found';

import Splash from '@/pages/splash';
import Login from '@/pages/login';
import Register from '@/pages/register';
import Onboarding from '@/pages/onboarding';
import Dashboard from '@/pages/dashboard';
import Sales from '@/pages/sales';
import Inventory from '@/pages/inventory';
import Customers from '@/pages/customers';
import Suppliers from '@/pages/suppliers';
import Debts from '@/pages/debts';
import Expenses from '@/pages/expenses';
import Reports from '@/pages/reports';
import Goals from '@/pages/goals';
import AIAssistant from '@/pages/ai-assistant';
import Settings from '@/pages/settings';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={Splash} />
      <Route path="/login" component={Login} />
      <Route path="/register" component={Register} />
      
      <Route path="/onboarding">
        {() => <ProtectedRoute path="/onboarding" component={Onboarding} />}
      </Route>

      <Route path="/:rest*">
        <AppLayout>
          <Switch>
            <ProtectedRoute path="/dashboard" component={Dashboard} />
            <ProtectedRoute path="/sales" component={Sales} />
            <ProtectedRoute path="/inventory" component={Inventory} />
            <ProtectedRoute path="/customers" component={Customers} />
            <ProtectedRoute path="/suppliers" component={Suppliers} />
            <ProtectedRoute path="/debts" component={Debts} />
            <ProtectedRoute path="/expenses" component={Expenses} />
            <ProtectedRoute path="/reports" component={Reports} />
            <ProtectedRoute path="/goals" component={Goals} />
            <ProtectedRoute path="/ai-assistant" component={AIAssistant} />
            <ProtectedRoute path="/settings" component={Settings} />
            <Route component={NotFound} />
          </Switch>
        </AppLayout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="slaivex-theme">
        <TooltipProvider>
          <AuthProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
              <Router />
            </WouterRouter>
            <Toaster />
          </AuthProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;

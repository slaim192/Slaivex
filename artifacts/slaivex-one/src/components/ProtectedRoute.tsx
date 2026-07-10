import React from 'react';
import { Route, Redirect } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { useGetBusiness, getGetBusinessQueryKey } from '@workspace/api-client-react';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

export function ProtectedRoute({ path, component: Component }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <Route path={path}>
      {(params) => {
        if (isLoading) {
          return (
            <div className="flex h-screen w-full items-center justify-center bg-background">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          );
        }

        if (!isAuthenticated) {
          return <Redirect to="/login" />;
        }

        return (
          <BusinessCheck>
            <Component params={params} />
          </BusinessCheck>
        );
      }}
    </Route>
  );
}

function BusinessCheck({ children }: { children: React.ReactNode }) {
  const { data: business, isLoading, isError, error } = useGetBusiness({
    query: {
      queryKey: getGetBusinessQueryKey(),
      retry: false,
    }
  });

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // If we get an error, and it's likely a 404 (no business), redirect to onboarding
  if (isError || !business) {
    // Make sure we're not already on onboarding to prevent infinite redirect
    if (window.location.pathname !== '/onboarding') {
      return <Redirect to="/onboarding" />;
    }
  }

  return <>{children}</>;
}

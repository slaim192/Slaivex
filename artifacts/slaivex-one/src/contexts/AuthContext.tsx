import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, getMe, login as loginApi, register as registerApi, LoginInput, RegisterInput, AuthResponse } from '@workspace/api-client-react';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (data: LoginInput) => Promise<AuthResponse>;
  register: (data: RegisterInput) => Promise<AuthResponse>;
  logout: () => void;
  setUser: (user: User) => void;
  setTokenAndUser: (token: string, user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(() => localStorage.getItem('slaivex_token'));
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadUser() {
      if (token) {
        try {
          // Typically we would use an interceptor to attach the token, 
          // but assuming customFetch uses credentials or token if setup
          const userData = await getMe({ headers: { Authorization: `Bearer ${token}` } });
          setUserState(userData);
        } catch (error) {
          console.error("Failed to load user", error);
          localStorage.removeItem('slaivex_token');
          setTokenState(null);
        }
      }
      setIsLoading(false);
    }
    loadUser();
  }, [token]);

  const setTokenAndUser = (newToken: string, newUser: User) => {
    localStorage.setItem('slaivex_token', newToken);
    setTokenState(newToken);
    setUserState(newUser);
  };

  const login = async (data: LoginInput) => {
    const response = await loginApi(data);
    setTokenAndUser(response.token, response.user);
    return response;
  };

  const register = async (data: RegisterInput) => {
    const response = await registerApi(data);
    setTokenAndUser(response.token, response.user);
    return response;
  };

  const logout = () => {
    localStorage.removeItem('slaivex_token');
    setTokenState(null);
    setUserState(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        setUser: setUserState,
        setTokenAndUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

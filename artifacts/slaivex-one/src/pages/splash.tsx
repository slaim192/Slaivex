import React, { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { ArrowRight, BarChart3, Bot, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Splash() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation('/dashboard');
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading || isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-0 right-0 -mr-40 -mt-40 w-96 h-96 bg-primary/20 rounded-full blur-3xl opacity-50 mix-blend-multiply pointer-events-none" />
      <div className="absolute bottom-0 left-0 -ml-40 -mb-40 w-96 h-96 bg-accent/20 rounded-full blur-3xl opacity-50 mix-blend-multiply pointer-events-none" />
      
      <header className="p-6 md:p-10 flex justify-between items-center z-10">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-primary rounded-xl flex items-center justify-center font-display font-bold text-primary-foreground shadow-lg">
            S1
          </div>
          <span className="font-display font-bold tracking-tight text-2xl text-foreground">Slaivex One</span>
        </div>
        <div className="flex gap-4">
          <Link href="/login" className="hidden md:inline-flex">
            <Button variant="ghost" className="font-medium">Sign In</Button>
          </Link>
          <Link href="/register">
            <Button className="font-semibold shadow-md">Get Started</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center z-10 mt-[-5vh]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-4xl mx-auto space-y-8"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted border border-border text-sm font-medium text-muted-foreground mb-4">
            <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse"></span>
            The New Standard for Business Ops
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold tracking-tight text-foreground leading-[1.1]">
            Own Every Number.<br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-emerald-400 to-teal-600">Grow Every Dream.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            The world-class business management platform built for African SMEs.
            Turn your daily chaos into clear, actionable, and profitable insights.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8">
            <Link href="/register">
              <Button size="lg" className="h-14 px-8 text-base font-semibold shadow-xl hover:-translate-y-1 transition-transform w-full sm:w-auto group">
                Start Your Journey
                <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="h-14 px-8 text-base font-semibold w-full sm:w-auto">
                Sign In to Dashboard
              </Button>
            </Link>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mt-24"
        >
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col items-center text-center gap-4 hover-elevate">
            <div className="h-12 w-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-2">
              <BarChart3 className="h-6 w-6" />
            </div>
            <h3 className="font-display font-semibold text-lg">Financial Command</h3>
            <p className="text-muted-foreground text-sm">Real-time profit tracking, expense monitoring, and instant reports. Never guess your bottom line again.</p>
          </div>
          
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col items-center text-center gap-4 hover-elevate">
            <div className="h-12 w-12 rounded-full bg-accent/10 text-accent-foreground flex items-center justify-center mb-2">
              <Bot className="h-6 w-6 text-accent" />
            </div>
            <h3 className="font-display font-semibold text-lg">AI Business Assistant</h3>
            <p className="text-muted-foreground text-sm">Your personal advisor. Ask questions about your data and receive smart insights to grow faster.</p>
          </div>
          
          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm flex flex-col items-center text-center gap-4 hover-elevate">
            <div className="h-12 w-12 rounded-full bg-secondary/10 text-secondary-foreground flex items-center justify-center mb-2">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="font-display font-semibold text-lg">Enterprise Grade</h3>
            <p className="text-muted-foreground text-sm">Bank-level security combined with consumer-grade simplicity. Built tough for daily operations.</p>
          </div>
        </motion.div>
      </main>
    </div>
  );
}

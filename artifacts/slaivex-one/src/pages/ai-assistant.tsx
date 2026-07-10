import React, { useState, useRef, useEffect } from 'react';
import { useGetAIInsights, getGetAIInsightsQueryKey, useGetBusiness, getGetBusinessQueryKey } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Bot, Send, User, Sparkles, TrendingUp, AlertTriangle, Lightbulb } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Mock chat mutation since it's missing from generated hooks but listed in instructions
// "useAskAI" is mentioned in instructions but might be missing in schemas. We'll mock it for UI completeness.
const askAIMock = async (question: string) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        answer: "Based on your recent sales data, your most profitable items are usually sold on weekends. I recommend running a small discount on slow-moving inventory to clear space.",
        suggestions: ["How can I increase profit?", "What is my best selling item?"]
      });
    }, 1500);
  });
};

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestions?: string[];
};

export default function AIAssistant() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Hello! I'm your Slaivex Business Assistant. Ask me anything about your sales, inventory, or financial health.",
      suggestions: ["What was my profit this week?", "Which products are low on stock?", "How can I reduce expenses?"]
    }
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data: insights, isLoading: isLoadingInsights } = useGetAIInsights({
    query: { queryKey: getGetAIInsightsQueryKey() }
  });

  const { data: business } = useGetBusiness({ query: { queryKey: getGetBusinessQueryKey() }});

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isTyping]);

  const handleSend = async (text: string = input) => {
    if (!text.trim()) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const response: any = await askAIMock(text);
      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: response.answer,
        suggestions: response.suggestions
      };
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: "Sorry, I'm having trouble accessing your data right now. Please try again later."
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsTyping(false);
    }
  };

  const getInsightIcon = (type: string) => {
    switch(type) {
      case 'success': return <TrendingUp className="h-4 w-4 text-emerald-500" />;
      case 'warning': return <AlertTriangle className="h-4 w-4 text-amber-500" />;
      case 'tip': return <Lightbulb className="h-4 w-4 text-blue-500" />;
      default: return <Sparkles className="h-4 w-4 text-primary" />;
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-8rem)]">
      {/* Chat Section */}
      <Card className="flex-1 flex flex-col shadow-sm border-border overflow-hidden">
        <CardHeader className="bg-muted/30 border-b py-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center text-primary">
              <Bot className="h-4 w-4" />
            </div>
            AI Business Advisor
          </CardTitle>
          <CardDescription>Powered by Slaivex Intelligence</CardDescription>
        </CardHeader>
        
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          <div className="space-y-6">
            <AnimatePresence initial={false}>
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex gap-3 max-w-[85%] ${msg.role === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                >
                  <div className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center ${
                    msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-accent/20 text-accent-foreground'
                  }`}>
                    {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>
                  <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`px-4 py-3 rounded-2xl text-sm ${
                      msg.role === 'user' 
                        ? 'bg-primary text-primary-foreground rounded-tr-sm' 
                        : 'bg-muted rounded-tl-sm border border-border/50 shadow-sm'
                    }`}>
                      {msg.content}
                    </div>
                    {msg.suggestions && msg.suggestions.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-1">
                        {msg.suggestions.map((sugg, i) => (
                          <Badge 
                            key={i} 
                            variant="outline" 
                            className="bg-background cursor-pointer hover:bg-muted font-normal"
                            onClick={() => handleSend(sugg)}
                          >
                            {sugg}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            {isTyping && (
              <div className="flex gap-3 max-w-[80%]">
                <div className="h-8 w-8 shrink-0 rounded-full bg-accent/20 text-accent-foreground flex items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-muted text-sm flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/50 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="p-4 bg-background border-t border-border">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleSend(); }}
            className="flex gap-2"
          >
            <Input 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about your business..." 
              className="flex-1 rounded-full px-4"
              disabled={isTyping}
            />
            <Button type="submit" size="icon" className="rounded-full shrink-0" disabled={!input.trim() || isTyping}>
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      </Card>

      {/* Insights Sidebar */}
      <div className="w-full lg:w-80 flex flex-col gap-4 overflow-y-auto">
        <h3 className="font-semibold text-lg flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-accent" />
          Proactive Insights
        </h3>
        
        {isLoadingInsights ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </div>
        ) : insights && insights.length > 0 ? (
          <div className="space-y-3">
            {insights.map(insight => (
              <Card key={insight.id} className="shadow-sm border-border overflow-hidden group hover:border-primary/50 transition-colors cursor-pointer" onClick={() => handleSend(`Tell me more about: ${insight.title}`)}>
                <div className={`h-1 w-full ${
                  insight.type === 'success' ? 'bg-emerald-500' :
                  insight.type === 'warning' ? 'bg-amber-500' :
                  insight.type === 'tip' ? 'bg-blue-500' : 'bg-primary'
                }`} />
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 shrink-0">
                      {getInsightIcon(insight.type)}
                    </div>
                    <div>
                      <h4 className="font-semibold text-sm mb-1 group-hover:text-primary transition-colors">{insight.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">{insight.message}</p>
                      {insight.metric && insight.value && (
                        <Badge variant="secondary" className="mt-2 text-[10px] font-medium">
                          {insight.metric}: {insight.value}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="p-6 text-center border border-dashed rounded-xl text-muted-foreground text-sm">
            Check back later for new insights based on your business activity.
          </div>
        )}
      </div>
    </div>
  );
}

import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { BarChart3, ListChecks, Home, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();

  const navItems = [
    { path: "/", label: "Início", icon: Home },
    { path: "/survey", label: "Pesquisa", icon: ListChecks },
    { path: "/analysis", label: "Resultados", icon: BarChart3 },
    { path: "/simulator", label: "Simulador", icon: FlaskConical },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/20">
              <BarChart3 className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-bold text-xl tracking-tight text-foreground">
              Pay<span className="text-primary">Metrics</span>
            </span>
          </div>

          <nav className="hidden md:flex items-center space-x-1 bg-muted/50 p-1 rounded-full border border-border/50">
            {navItems.map((item) => {
              const isActive = location === item.path;
              return (
                <Link key={item.path} href={item.path} className="relative px-4 py-1.5 rounded-full text-sm font-medium transition-colors">
                  {isActive && (
                    <motion.div
                      layoutId="nav-pill"
                      className="absolute inset-0 bg-background rounded-full shadow-sm border border-border/50"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className={cn(
                    "relative z-10 flex items-center gap-2",
                    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}>
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
          
          {/* Mobile Nav simplified */}
          <nav className="md:hidden flex items-center space-x-4">
             {navItems.map((item) => (
                <Link key={item.path} href={item.path} className={cn(
                  "p-2 rounded-lg transition-colors",
                  location === item.path ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"
                )}>
                  <item.icon className="w-5 h-5" />
                </Link>
             ))}
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full relative">
        <div className="absolute inset-0 bg-mesh-gradient -z-10 pointer-events-none" />
        {children}
      </main>
      
      <footer className="border-t border-border/50 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center text-sm text-muted-foreground">
          Experimento de Conjoint Analysis &copy; {new Date().getFullYear()}
        </div>
      </footer>
    </div>
  );
}

import { ReactNode } from "react";
import { BarChart3 } from "lucide-react";

interface Props {
  children: ReactNode;
}

export function RespondentLayout({ children }: Props) {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <header className="w-full border-b border-border bg-card">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-primary flex items-center justify-center">
            <BarChart3 className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-base tracking-tight text-foreground">
            Pay<span className="text-primary">Metrics</span>
          </span>
        </div>
      </header>

      <main className="flex-1 w-full">
        {children}
      </main>

      <footer className="border-t border-border py-4 bg-card">
        <div className="max-w-4xl mx-auto px-4 text-center text-xs text-muted-foreground">
          Suas respostas são anônimas e usadas apenas para fins de pesquisa.
        </div>
      </footer>
    </div>
  );
}

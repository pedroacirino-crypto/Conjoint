import { useState } from "react";
import { Link } from "wouter";
import {
  Link2,
  Check,
  Copy,
  BarChart3,
  FlaskConical,
  Users,
  ExternalLink,
  CircleDot,
} from "lucide-react";
import { motion } from "framer-motion";
import { useConjointAnalysis } from "@/hooks/use-conjoint";

function useSurveyLink() {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${window.location.origin}${base}/responder`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* fallback */
    }
  };

  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-primary" />
          Copiado!
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5" />
          Copiar link
        </>
      )}
    </button>
  );
}

function SurveyCard() {
  const surveyLink = useSurveyLink();
  const { data: analysis, isLoading } = useConjointAnalysis();

  const totalResponses = analysis?.totalChoices ?? 0;
  const hasData = totalResponses > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="bg-card border border-border rounded-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Users className="w-4.5 h-4.5 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground text-sm leading-tight">
              Pesquisa 1 — Maquininhas de Pagamento
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Conjoint Analysis · 4 atributos · 10 tarefas por respondente
            </p>
          </div>
        </div>

        <span className="shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
          <CircleDot className="w-3 h-3 animate-pulse" />
          Ativa
        </span>
      </div>

      {/* Stats */}
      <div className="px-6 py-4 grid grid-cols-3 divide-x divide-border border-b border-border">
        <Stat
          label="Respostas"
          value={isLoading ? "—" : String(totalResponses)}
          sub="tarefas registradas"
        />
        <Stat
          label="Atributos"
          value="4"
          sub="taxa, recebimento, POS, mensalidade"
        />
        <Stat
          label="Modelo"
          value="Logit"
          sub="regressão logística binária"
        />
      </div>

      {/* Link row */}
      <div className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2 min-w-0">
          <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground font-mono truncate">
            {surveyLink}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <CopyButton text={surveyLink} />
          <a
            href={surveyLink}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir
          </a>
        </div>
      </div>

      {/* Actions */}
      {hasData && (
        <div className="px-6 pb-4 flex flex-wrap gap-2">
          <Link
            href="/analysis"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Ver Resultados
          </Link>
          <Link
            href="/simulator"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Abrir Simulador
          </Link>
        </div>
      )}
    </motion.div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="px-4 first:pl-0 last:pr-0 flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-xl font-bold text-foreground tabular-nums">{value}</span>
      <span className="text-xs text-muted-foreground leading-tight">{sub}</span>
    </div>
  );
}

export function Home() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-foreground mb-1">Painel de Pesquisas</h1>
        <p className="text-sm text-muted-foreground">
          Gerencie suas pesquisas e compartilhe os links com os respondentes.
        </p>
      </div>

      {/* Survey list */}
      <div className="space-y-4">
        <SurveyCard />
      </div>

      {/* Add new — placeholder */}
      <div className="mt-6">
        <button
          disabled
          className="w-full py-3 border-2 border-dashed border-border rounded-xl text-sm text-muted-foreground/60 font-medium cursor-not-allowed hover:border-primary/20 transition-colors"
        >
          + Nova pesquisa (em breve)
        </button>
      </div>
    </div>
  );
}

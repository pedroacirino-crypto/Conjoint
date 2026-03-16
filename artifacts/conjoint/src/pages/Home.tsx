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
  Loader2,
  Settings,
  Download,
} from "lucide-react";
import { motion } from "framer-motion";
import { useListSurveys } from "@/hooks/use-conjoint";
import type { SurveySummary } from "@workspace/api-client-react";

function useSurveyLink(surveyId: number) {
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  return `${window.location.origin}${base}/responder?s=${surveyId}`;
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

function SurveyCard({ survey, index }: { survey: SurveySummary; index: number }) {
  const surveyLink = useSurveyLink(survey.id);
  const hasData = survey.totalChoices > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      className="bg-card border border-border rounded-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground text-sm leading-tight">
              {survey.name}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Conjoint Analysis · {survey.dimensionCount} atributos · {survey.tasksPerRespondent} tarefas por respondente
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${
            survey.status === "published" || survey.status === "active"
              ? "bg-primary/10 text-primary border-primary/20"
              : survey.status === "testing"
                ? "bg-amber-50 text-amber-700 border-amber-200"
                : "bg-muted text-muted-foreground border-border"
          }`}
        >
          {survey.status === "published" || survey.status === "active" ? (
            <>
              <CircleDot className="w-3 h-3 animate-pulse" />
              Publicada
            </>
          ) : survey.status === "testing" ? (
            <>
              <CircleDot className="w-3 h-3" />
              Em teste
            </>
          ) : (
            <>
              <CircleDot className="w-3 h-3" />
              Rascunho
            </>
          )}
        </span>
      </div>

      {/* Stats */}
      <div className="px-6 py-4 grid grid-cols-3 divide-x divide-border border-b border-border">
        <Stat
          label="Respostas"
          value={String(survey.totalChoices)}
          sub="tarefas registradas"
        />
        <Stat
          label="Atributos"
          value={String(survey.dimensionCount)}
          sub={`${survey.cardCount} cartões gerados`}
        />
        <Stat label="Modelo" value="Logit" sub="regressão logística binária" />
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
      <div className="px-6 pb-4 flex flex-wrap gap-2">
        <Link
          href={`/surveys/${survey.id}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
        >
          <Settings className="w-3.5 h-3.5" />
          Configurações
        </Link>
        {hasData && (
          <>
            <Link
              href={`/surveys/${survey.id}/analysis`}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Ver Resultados
            </Link>
            <Link
              href={`/surveys/${survey.id}/simulator`}
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Abrir Simulador
            </Link>
            <a
              href={`/api/surveys/${survey.id}/export`}
              download
              className="inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
            >
              <Download className="w-3.5 h-3.5" />
              Baixar dados (.xlsx)
            </a>
          </>
        )}
      </div>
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
  const { data, isLoading } = useListSurveys();
  const surveys = data?.surveys ?? [];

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
      {isLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Carregando pesquisas...</span>
        </div>
      ) : (
        <div className="space-y-4">
          {surveys.map((s, i) => (
            <SurveyCard key={s.id} survey={s} index={i} />
          ))}
        </div>
      )}

      {/* Add new */}
      <div className="mt-6">
        <Link
          href="/surveys/new"
          className="w-full py-3 border-2 border-dashed border-primary/30 rounded-xl text-sm text-primary font-medium hover:border-primary/60 hover:bg-primary/5 transition-colors flex items-center justify-center gap-2"
        >
          + Nova pesquisa
        </Link>
      </div>
    </div>
  );
}

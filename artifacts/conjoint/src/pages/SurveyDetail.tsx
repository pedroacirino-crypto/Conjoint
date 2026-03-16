import { useState } from "react";
import { useParams, Link } from "wouter";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  CircleDot,
  LayoutGrid,
  Layers,
  Link2,
  Copy,
  Check,
  ExternalLink,
  BarChart3,
  FlaskConical,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertCircle,
  Hash,
  Type,
} from "lucide-react";
import { useGetSurvey, useListSurveyCards } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import type { Dimension, SurveyCard } from "@workspace/api-client-react";

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
    } catch {}
  };
  return (
    <button
      onClick={copy}
      className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
    >
      {copied ? (
        <><Check className="w-3.5 h-3.5 text-primary" />Copiado!</>
      ) : (
        <><Copy className="w-3.5 h-3.5" />Copiar link</>
      )}
    </button>
  );
}

// ─── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const isActive = status === "active";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border",
        isActive
          ? "bg-primary/10 text-primary border-primary/20"
          : "bg-muted text-muted-foreground border-border",
      )}
    >
      <CircleDot className={cn("w-3 h-3", isActive && "animate-pulse")} />
      {status === "active" ? "Ativa" : status === "draft" ? "Rascunho" : "Encerrada"}
    </span>
  );
}

// ─── Dimensions Section ────────────────────────────────────────────────────────

function DimensionsSection({ dimensions }: { dimensions: Dimension[] }) {
  if (dimensions.length === 0) {
    return (
      <div className="py-8 text-center text-muted-foreground text-sm">
        Nenhuma dimensão configurada ainda.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {dimensions.map((dim, i) => {
        const levels = dim.levels as Array<{ value: string | number; label: string }>;
        return (
          <motion.div
            key={dim.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="bg-card border border-border rounded-xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/20">
              <span className="w-6 h-6 bg-primary/10 text-primary rounded-md flex items-center justify-center text-xs font-bold shrink-0">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm text-foreground truncate">
                  {dim.displayName}
                </div>
                <div className="text-xs text-muted-foreground font-mono">{dim.key}</div>
              </div>
              <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full border border-border">
                {dim.isNumeric ? (
                  <><Hash className="w-3 h-3" />Numérico</>
                ) : (
                  <><Type className="w-3 h-3" />Texto</>
                )}
              </span>
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-2">
                {levels.map((level, li) => (
                  <div
                    key={li}
                    className="flex items-center gap-2 bg-muted/40 border border-border rounded-lg px-3 py-1.5"
                  >
                    <span className="text-xs font-mono text-muted-foreground">{String(level.value)}</span>
                    <span className="text-xs text-border">·</span>
                    <span className="text-xs font-medium text-foreground">{level.label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                {levels.length} nível{levels.length !== 1 ? "eis" : ""}
              </div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

// ─── Cards Section ─────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

function CardsSection({
  surveyId,
  dimensions,
}: {
  surveyId: number;
  dimensions: Dimension[];
}) {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useListSurveyCards(surveyId);
  const cards = (data?.cards ?? []) as SurveyCard[];
  const total = data?.count ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const pageCards = cards.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground gap-2">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Carregando cartões...</span>
      </div>
    );
  }

  if (total === 0) {
    return (
      <div className="py-10 text-center">
        <LayoutGrid className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-sm text-muted-foreground">
          Nenhum cartão gerado. Use o Wizard para gerar os cartões desta pesquisa.
        </p>
        <Link
          href="/surveys/new"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-full bg-primary text-white hover:bg-primary/90 transition-colors"
        >
          Nova pesquisa com cartões
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{total}</span> cartões gerados (produto cartesiano)
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs text-muted-foreground tabular-nums">
              {page + 1} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="w-7 h-7 flex items-center justify-center rounded-lg border border-border bg-white text-muted-foreground hover:border-primary/40 hover:text-primary transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/40">
            <tr>
              <th className="px-3 py-2.5 font-semibold text-muted-foreground">#</th>
              {dimensions.map((d) => (
                <th key={d.key} className="px-3 py-2.5 font-semibold text-muted-foreground whitespace-nowrap">
                  {d.displayName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pageCards.map((card, i) => {
              const levels_map = Object.fromEntries(
                dimensions.map((d) => {
                  const lvls = d.levels as Array<{ value: string | number; label: string }>;
                  const rawVal = card.attributes[d.key];
                  const match = lvls.find((l) => String(l.value) === String(rawVal));
                  return [d.key, match ? match.label : String(rawVal ?? "—")];
                }),
              );
              return (
                <tr
                  key={card.id}
                  className={cn("hover:bg-muted/20", i % 2 === 0 && "bg-white")}
                >
                  <td className="px-3 py-2 text-muted-foreground font-mono">
                    {page * PAGE_SIZE + i + 1}
                  </td>
                  {dimensions.map((d) => (
                    <td key={d.key} className="px-3 py-2 font-medium text-foreground">
                      {levels_map[d.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Stat Box ──────────────────────────────────────────────────────────────────

function StatBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-muted/30 border border-border rounded-xl p-4">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="text-xl font-bold text-foreground tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

// ─── Tabs ──────────────────────────────────────────────────────────────────────

const TABS = [
  { id: "dimensions", label: "Dimensões", icon: Layers },
  { id: "cards", label: "Cartões", icon: LayoutGrid },
];

// ─── Main Page ─────────────────────────────────────────────────────────────────

export function SurveyDetail() {
  const params = useParams<{ id: string }>();
  const surveyId = parseInt(params.id || "0", 10);
  const [tab, setTab] = useState<"dimensions" | "cards">("dimensions");

  const { data: survey, isLoading, isError } = useGetSurvey(surveyId);
  const dimensions = (survey?.dimensions ?? []) as Dimension[];
  const surveyLink = useSurveyLink(surveyId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] gap-2 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span className="text-sm">Carregando pesquisa...</span>
      </div>
    );
  }

  if (isError || !survey) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <AlertCircle className="w-12 h-12 text-destructive/50 mx-auto mb-4" />
        <h2 className="text-xl font-bold mb-2">Pesquisa não encontrada</h2>
        <p className="text-muted-foreground text-sm mb-6">
          Não foi possível carregar os dados desta pesquisa.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-border bg-white text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Painel
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back */}
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Voltar ao Painel
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{survey.name}</h1>
          {survey.description && (
            <p className="text-sm text-muted-foreground mt-1">{survey.description}</p>
          )}
        </div>
        <StatusBadge status={survey.status} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatBox
          label="Respostas"
          value={String(survey.totalChoices ?? 0)}
          sub="comparações registradas"
        />
        <StatBox
          label="Dimensões"
          value={String(dimensions.length)}
          sub="atributos configurados"
        />
        <StatBox
          label="Cartões"
          value={String(survey.cardCount ?? 0)}
          sub="produto cartesiano"
        />
        <StatBox
          label="Tarefas/respondente"
          value={String(survey.tasksPerRespondent)}
          sub="comparações por sessão"
        />
      </div>

      {/* Link */}
      <div className="bg-card border border-border rounded-xl p-4 mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex-1 flex items-center gap-2 bg-muted/50 border border-border rounded-lg px-3 py-2 min-w-0">
          <Link2 className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground font-mono truncate">{surveyLink}</span>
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
            Abrir pesquisa
          </a>
        </div>
      </div>

      {/* Actions */}
      {(survey.totalChoices ?? 0) > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          <Link
            href="/analysis"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Ver Resultados
          </Link>
          <Link
            href="/simulator"
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Abrir Simulador
          </Link>
        </div>
      )}

      {/* Tabs */}
      <div className="border-b border-border mb-6">
        <div className="flex gap-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as "dimensions" | "cards")}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors",
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab content */}
      {tab === "dimensions" && <DimensionsSection dimensions={dimensions} />}
      {tab === "cards" && (
        <CardsSection surveyId={surveyId} dimensions={dimensions} />
      )}
    </div>
  );
}

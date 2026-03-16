import { useState } from "react";
import { useSurveyAnalysis, useGetSurvey } from "@/hooks/use-conjoint";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import {
  AlertCircle, FileBarChart, Trophy, ArrowLeft, BarChart3, Download,
  Database, ChevronLeft, ChevronRight, ChevronDown, Layers, List,
  CheckCircle2, AlertTriangle, XCircle, ShieldCheck,
} from "lucide-react";
import { Link, useParams } from "wouter";

// ─── Types ────────────────────────────────────────────────────────────────────

type ConfidenceLevel = "90%" | "95%" | "99%";
const CONF_ALPHA: Record<ConfidenceLevel, number> = { "90%": 0.10, "95%": 0.05, "99%": 0.01 };
const CONF_KEY: Record<ConfidenceLevel, "at90" | "at95" | "at99"> = {
  "90%": "at90", "95%": "at95", "99%": "at99",
};

function sigBadge(pValue: number, alpha: number) {
  if (pValue < alpha) return { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200", label: "Significativo" };
  if (pValue < alpha * 2) return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50 border-amber-200", label: "Marginal" };
  return { icon: XCircle, color: "text-muted-foreground", bg: "bg-muted border-border", label: "Inconclusivo" };
}

function progressColor(pct: number) {
  if (pct >= 1) return "bg-primary";
  if (pct >= 0.8) return "bg-emerald-400";
  if (pct >= 0.5) return "bg-amber-400";
  return "bg-rose-400";
}

// ─── Responses hook ───────────────────────────────────────────────────────────

interface ResponsesData { headers: string[]; rows: (string | number)[][]; total: number; }
function useSurveyResponses(id: number) {
  return useQuery<ResponsesData>({
    queryKey: ["survey-responses", id],
    queryFn: async () => { const r = await fetch(`/api/surveys/${id}/responses`); return r.json(); },
    enabled: id > 0,
  });
}

// ─── Sample Coverage Card ─────────────────────────────────────────────────────

function SampleCoverage({
  req, conf,
}: {
  req: NonNullable<ReturnType<typeof useSurveyAnalysis>["data"]>["sampleRequirements"];
  conf: ConfidenceLevel;
}) {
  const key = CONF_KEY[conf];
  const overall = req.minChoices[key];
  const current = req.currentChoices;
  const overallPct = Math.min(1, current / overall);

  return (
    <div className="bg-card border border-border shadow-sm rounded-xl p-5 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div>
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            Cobertura da Amostra
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Mínimo calculado por Orme (2010) + regra k×multiplicador — {req.totalParams} parâmetros,{" "}
            {req.lMax} níveis máximos.
          </p>
        </div>
        <div className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{current}</span> / {overall} comparações
          necessárias com {conf} de confiança
          {overallPct >= 1 && (
            <span className="ml-2 inline-flex items-center gap-1 text-emerald-600 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" /> Atingido!
            </span>
          )}
        </div>
      </div>

      {/* Overall bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs mb-1.5">
          <span className="font-medium text-foreground">Total geral</span>
          <span className="font-semibold">{Math.round(overallPct * 100)}%</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${progressColor(overallPct)}`}
            style={{ width: `${Math.min(100, overallPct * 100)}%` }}
          />
        </div>
      </div>

      {/* Per-dimension bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {req.perDimension.map((dim) => {
          const dimMin = dim.minChoices[key];
          const dimPct = Math.min(1, current / dimMin);
          return (
            <div key={dim.key} className="bg-muted/30 rounded-lg px-3 py-2.5">
              <div className="flex justify-between text-xs mb-1.5">
                <span className="font-medium text-foreground truncate">{dim.displayName}</span>
                <span className={`font-semibold shrink-0 ml-2 ${dimPct >= 1 ? "text-primary" : dimPct >= 0.5 ? "text-amber-600" : "text-rose-600"}`}>
                  {Math.round(dimPct * 100)}%{dimPct >= 1 && " ✓"}
                </span>
              </div>
              <div className="h-2 bg-muted rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${progressColor(dimPct)}`}
                  style={{ width: `${Math.min(100, dimPct * 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">
                min. {dimMin} comparações
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Dimension Grouped Chart ──────────────────────────────────────────────────

type DimImportance = NonNullable<ReturnType<typeof useSurveyAnalysis>["data"]>["dimensionImportance"][0];

function DimensionGroupedChart({ dims, alpha }: { dims: DimImportance[]; alpha: number }) {
  const [expanded, setExpanded] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={dims.map((d) => ({ name: d.displayName, importancia: d.importance }))}
            layout="vertical" margin={{ top: 4, right: 56, left: 16, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="hsl(var(--border))" />
            <XAxis type="number" hide />
            <YAxis dataKey="name" type="category" axisLine={false} tickLine={false}
              tick={{ fill: "hsl(var(--foreground))", fontSize: 12, fontWeight: 500 }} width={120} />
            <Tooltip cursor={{ fill: "hsl(var(--muted))" }}
              contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "13px" }}
              formatter={(v: number) => [`${v.toFixed(1)}%`, "Importância"]} />
            <Bar dataKey="importancia" radius={[0, 5, 5, 0]} barSize={28}>
              {dims.map((_, i) => (
                <Cell key={i} fill={i === 0 ? "hsl(var(--primary))" : "hsl(157 100% 33% / 0.45)"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="border border-border rounded-lg overflow-hidden divide-y divide-border">
        {dims.map((dim) => {
          const isOpen = expanded === dim.key;
          const maxAbs = Math.max(...dim.levels.map((l) => Math.abs(l.coefficient)), 0.001);

          return (
            <div key={dim.key}>
              <button
                onClick={() => setExpanded(isOpen ? null : dim.key)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm hover:bg-muted/30 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-foreground">{dim.displayName}</span>
                  <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                    {dim.importance.toFixed(1)}%
                  </span>
                </div>
                <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen && (
                <div className="px-4 pb-4 pt-1 bg-muted/10">
                  <p className="text-[11px] text-muted-foreground mb-3">
                    Part-worths por nível:
                  </p>
                  <div className="space-y-2">
                    {dim.levels.slice().sort((a, b) => b.coefficient - a.coefficient).map((lvl) => {
                      const pct = (Math.abs(lvl.coefficient) / maxAbs) * 100;
                      const isPos = lvl.coefficient > 0;
                      const isNeg = lvl.coefficient < 0;
                      return (
                        <div key={lvl.key} className="flex items-center gap-3">
                          <span className={`text-xs font-medium w-28 shrink-0 truncate ${lvl.isBaseline ? "text-muted-foreground italic" : "text-foreground"}`}>
                            {lvl.label}
                          </span>
                          <div className="flex-1 h-4 bg-muted rounded overflow-hidden relative">
                            {!lvl.isBaseline && (
                              <div
                                className={`absolute inset-y-0 left-0 rounded ${isPos ? "bg-primary/60" : isNeg ? "bg-destructive/50" : "bg-muted-foreground/30"}`}
                                style={{ width: `${pct}%` }}
                              />
                            )}
                          </div>
                          <span className={`font-mono text-[11px] w-16 text-right shrink-0 font-semibold ${isPos ? "text-primary" : isNeg ? "text-destructive" : "text-muted-foreground"}`}>
                            {lvl.coefficient > 0 ? "+" : ""}{lvl.coefficient.toFixed(4)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Responses Table ──────────────────────────────────────────────────────────

const PAGE_SIZE = 20;
function ResponsesTable({ surveyId }: { surveyId: number }) {
  const [page, setPage] = useState(0);
  const { data, isLoading } = useSurveyResponses(surveyId);

  if (isLoading) {
    return <div className="flex items-center justify-center py-12 text-muted-foreground gap-2 text-sm">
      <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      Carregando respostas...
    </div>;
  }
  if (!data || data.total === 0) return <div className="py-10 text-center text-sm text-muted-foreground">Nenhuma resposta registrada ainda.</div>;

  const totalPages = Math.ceil(data.total / PAGE_SIZE);
  const pageRows = data.rows.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const choiceCol = data.headers.length - 1;
  const midpoint = Math.floor((data.headers.length - 3) / 2) + 3;

  return (
    <div>
      <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-primary" />
          <h3 className="font-semibold text-sm">Base de Respostas</h3>
          <span className="text-xs text-muted-foreground bg-muted border border-border rounded-full px-2 py-0.5">{data.total} registros</span>
        </div>
        <a href={`/api/surveys/${surveyId}/export`} download
          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors">
          <Download className="w-3.5 h-3.5" /> Exportar .xlsx
        </a>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-muted/30 text-muted-foreground border-b border-border">
              {data.headers.map((h, i) => (
                <th key={i} className={`px-4 py-2.5 font-semibold whitespace-nowrap ${i >= 3 && i < midpoint ? "bg-primary/5 text-primary/80" : i >= midpoint && i < choiceCol ? "bg-amber-50 text-amber-700" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pageRows.map((row, ri) => (
              <tr key={ri} className="hover:bg-muted/20 transition-colors">
                {row.map((cell, ci) => (
                  <td key={ci} className={`px-4 py-2.5 whitespace-nowrap ${ci >= 3 && ci < midpoint ? "bg-primary/[0.03]" : ci >= midpoint && ci < choiceCol ? "bg-amber-50/50" : ""}`}>
                    {ci === 0 ? <span className="font-mono text-muted-foreground text-[11px]">{String(cell).slice(0, 8)}…</span>
                      : ci === 1 ? <span className="inline-flex items-center justify-center w-5 h-5 bg-muted border border-border rounded text-[11px] font-bold">{cell}</span>
                        : ci === 2 ? <span className="text-muted-foreground font-mono text-[11px]">{String(cell).replace("T", " ").slice(0, 19)}</span>
                          : ci === choiceCol ? <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${cell === "A" ? "bg-primary/15 text-primary" : "bg-amber-100 text-amber-700"}`}>{cell}</span>
                            : <span className="text-foreground font-medium">{cell}</span>}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-muted/20 text-xs text-muted-foreground">
          <span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, data.total)} de {data.total}</span>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
            <span className="px-2">{page + 1} / {totalPages}</span>
            <button onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page === totalPages - 1} className="p-1.5 rounded-md hover:bg-muted disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

type ChartView = "nivel" | "atributo";

const CONF_LABELS: Record<ConfidenceLevel, string> = {
  "90%": "Triagem rápida",
  "95%": "Padrão (recomendado)",
  "99%": "Alta precisão",
};

export function Analysis() {
  const params = useParams<{ id: string }>();
  const surveyId = parseInt(params.id || "0", 10);
  const [chartView, setChartView] = useState<ChartView>("nivel");
  const [conf, setConf] = useState<ConfidenceLevel>("95%");

  const { data: survey } = useGetSurvey(surveyId);
  const { data: analysis, isLoading, isError } = useSurveyAnalysis(surveyId);

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 flex flex-col items-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground text-sm">Processando modelo de regressão logística...</p>
      </div>
    );
  }

  if (isError || !analysis || analysis.totalChoices === 0 || analysis.coefficients.length === 0) {
    const empty = !analysis || analysis.totalChoices === 0;
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className={`inline-flex w-14 h-14 rounded-full items-center justify-center mb-4 ${isError ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
          {isError ? <AlertCircle className="w-7 h-7" /> : <FileBarChart className="w-7 h-7" />}
        </div>
        <h2 className="text-2xl font-bold mb-2">
          {isError ? "Ainda não há dados suficientes" : empty ? "Nenhum dado coletado" : "Dados insuficientes"}
        </h2>
        <p className="text-muted-foreground mb-8">
          {isError ? "O modelo precisa de mais respostas para calcular a importância dos atributos." : empty ? "Compartilhe o link da pesquisa para começar a coletar respostas." : analysis?.message}
        </p>
        <Link href={`/surveys/${surveyId}`} className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-white text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors">
          <ArrowLeft className="w-4 h-4" /> Voltar à pesquisa
        </Link>
      </div>
    );
  }

  const alpha = CONF_ALPHA[conf];
  const confKey = CONF_KEY[conf];

  const chartData = [...analysis.coefficients]
    .sort((a, b) => b.relativeImportance - a.relativeImportance)
    .map((c) => ({ name: c.displayName, rawName: c.attribute, importancia: c.relativeImportance, coeficiente: c.coefficient, pValue: c.pValue, se: c.standardError, zScore: c.zScore }));

  const mostImportant = analysis.dimensionImportance?.[0] ?? { displayName: chartData[0]?.name, importance: chartData[0]?.importancia };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link href={`/surveys/${surveyId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar à pesquisa
      </Link>

      {/* Title + confidence selector */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground mb-1">Resultados da Análise</h1>
          {survey && <p className="text-sm text-muted-foreground font-medium">{survey.name}</p>}
          <p className="text-muted-foreground flex items-center gap-1.5 text-sm mt-1">
            Baseado em{" "}
            <span className="font-semibold text-foreground bg-muted px-2 py-0.5 rounded-md border border-border">{analysis.totalChoices}</span>{" "}
            comparações realizadas.
          </p>
        </div>

        {/* Confidence selector */}
        <div className="flex flex-col items-end gap-1">
          <p className="text-[10px] text-muted-foreground uppercase tracking-wide font-semibold">Nível de confiança</p>
          <div className="flex items-center bg-muted rounded-lg p-1 gap-0.5">
            {(["90%", "95%", "99%"] as ConfidenceLevel[]).map((c) => (
              <button key={c} onClick={() => setConf(c)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${conf === c ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              >
                {c}
              </button>
            ))}
          </div>
          <p className="text-[10px] text-muted-foreground">{CONF_LABELS[conf]}</p>
        </div>
      </div>

      {/* Sample coverage */}
      {analysis.sampleRequirements && (
        <SampleCoverage req={analysis.sampleRequirements} conf={conf} />
      )}

      {/* Analytics grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Chart card */}
          <div className="bg-card border border-border shadow-sm rounded-xl p-6">
            <div className="flex items-start justify-between mb-4 gap-4">
              <div>
                <h2 className="text-base font-semibold flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  Importância Relativa dos Atributos
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {chartView === "nivel" ? "Por nível — impacto individual de cada valor." : "Por atributo — peso total de cada dimensão."}
                </p>
              </div>
              <div className="flex items-center bg-muted rounded-lg p-1 gap-0.5 shrink-0">
                <button onClick={() => setChartView("nivel")} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${chartView === "nivel" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <List className="w-3.5 h-3.5" /> Por Nível
                </button>
                <button onClick={() => setChartView("atributo")} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${chartView === "atributo" ? "bg-white text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <Layers className="w-3.5 h-3.5" /> Por Atributo
                </button>
              </div>
            </div>

            {chartView === "nivel" && (
              <div className="h-[320px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 40, left: 16, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false}
                      tick={{ fill: "hsl(var(--foreground))", fontSize: 12, fontWeight: 500 }} width={185} />
                    <Tooltip cursor={{ fill: "hsl(var(--muted))" }}
                      contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", boxShadow: "0 4px 12px rgba(0,0,0,0.08)", fontSize: "13px" }}
                      formatter={(value: number) => [`${value.toFixed(1)}%`, "Importância"]} />
                    <Bar dataKey="importancia" radius={[0, 5, 5, 0]} barSize={32}>
                      {chartData.map((_, index) => (
                        <Cell key={index} fill={index === 0 ? "hsl(var(--primary))" : "hsl(157 100% 33% / 0.45)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {chartView === "atributo" && analysis.dimensionImportance && (
              <DimensionGroupedChart dims={analysis.dimensionImportance} alpha={alpha} />
            )}
          </div>

          {/* Coefficients table with significance */}
          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between">
              <h3 className="font-semibold text-sm">Coeficientes do Modelo</h3>
              <p className="text-xs text-muted-foreground">
                Significância @ {conf} (α = {alpha})
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-muted/30 text-muted-foreground text-xs">
                    <th className="px-5 py-3 font-semibold">Atributo / Nível</th>
                    <th className="px-5 py-3 font-semibold text-right">Coef. ± EP</th>
                    <th className="px-5 py-3 font-semibold text-right">Importância</th>
                    <th className="px-5 py-3 font-semibold text-right">Confiança</th>
                    <th className="px-5 py-3 font-semibold text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {chartData.map((row) => {
                    const badge = sigBadge(row.pValue ?? 1, alpha);
                    const BadgeIcon = badge.icon;
                    const currentConf = row.pValue != null ? Math.round((1 - row.pValue) * 1000) / 10 : null;
                    return (
                      <tr key={row.rawName} className="hover:bg-muted/20 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-foreground">{row.name}</td>
                        <td className="px-5 py-3.5 text-right font-mono text-xs">
                          <span className={row.coeficiente > 0 ? "text-primary font-semibold" : row.coeficiente < 0 ? "text-destructive font-semibold" : "text-muted-foreground"}>
                            {row.coeficiente > 0 ? "+" : ""}{row.coeficiente.toFixed(4)}
                          </span>
                          {row.se != null && (
                            <span className="block text-muted-foreground text-[10px]">± {row.se.toFixed(4)}</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right font-semibold">{row.importancia.toFixed(1)}%</td>
                        <td className="px-5 py-3.5 text-right text-xs font-mono">
                          {currentConf != null ? (
                            <span className={currentConf >= (1 - alpha) * 100 ? "text-emerald-600 font-semibold" : "text-muted-foreground"}>
                              {currentConf.toFixed(1)}%
                            </span>
                          ) : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${badge.bg} ${badge.color}`}>
                            <BadgeIcon className="w-3 h-3" />
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <div className="bg-primary text-white rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center mb-5">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-base font-bold mb-2">Fator Decisivo</h3>
            <p className="text-white/75 mb-4 text-xs leading-relaxed">
              O atributo que mais impacta a decisão do cliente é:
            </p>
            <div className="bg-white/15 rounded-lg p-4 border border-white/20">
              <div className="font-bold text-xl mb-1">{mostImportant.displayName}</div>
              <div className="text-xs text-white/85">
                Representa {mostImportant.importance.toFixed(1)}% do peso da decisão.
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-sm mb-3">Como interpretar</h3>
            <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
              <p>
                <strong className="text-foreground">Coef. ± EP</strong> — coeficiente de utilidade
                e seu erro padrão (via matriz de informação de Fisher). Quanto menor o EP relativo
                ao coeficiente, mais precisa a estimativa.
              </p>
              <p>
                <strong className="text-foreground">Confiança</strong> — probabilidade (1 − p-valor)
                de que o efeito seja real. Acima de {Math.round((1 - alpha) * 100)}% é{" "}
                <span className="text-emerald-600 font-semibold">significativo</span> com {conf}.
              </p>
              <p>
                <strong className="text-foreground">Cobertura da amostra</strong> — percentual do
                mínimo necessário, calculado pela fórmula de Orme (2010) e pela regra dos k
                parâmetros × multiplicador de confiança.
              </p>
            </div>
          </div>

          <Link href={`/surveys/${surveyId}/simulator`}
            className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-border bg-card hover:border-primary/40 hover:text-primary transition-colors text-sm font-medium text-muted-foreground">
            <span>Abrir Simulador de Mercado</span>
            <ArrowLeft className="w-4 h-4 rotate-180" />
          </Link>
        </div>
      </div>

      {/* Responses table */}
      <div className="mt-10 bg-card border border-border shadow-sm rounded-xl overflow-hidden">
        <ResponsesTable surveyId={surveyId} />
      </div>
    </div>
  );
}

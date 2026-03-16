import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetSurvey } from "@/hooks/use-conjoint";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Cell,
} from "recharts";
import {
  ArrowLeft, Play, CheckCircle2, AlertTriangle, XCircle,
  Shuffle, BarChart2, Layers, RefreshCw,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface RandomnessResult {
  sessions: number;
  tasksPerSession: number;
  totalTrials: number;
  totalCards: number;
  totalPossiblePairs: number;
  cardStats: {
    mean: number;
    stdDev: number;
    cv: number;
    min: number;
    max: number;
    items: { id: number; count: number; pct: number; attributes: Record<string, string | number> }[];
  };
  pairCoverage: {
    covered: number;
    total: number;
    pct: number;
    meanFreq: number;
    maxFreq: number;
    minFreq: number;
  };
  attributeBalance: {
    key: string;
    displayName: string;
    chiSquare: number;
    degreesOfFreedom: number;
    levels: { value: string; count: number; pct: number }[];
  }[];
}

// ─── Score helpers ─────────────────────────────────────────────────────────────

function cvScore(cv: number) {
  if (cv <= 10) return { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200", label: "Excelente", description: "Distribuição muito uniforme" };
  if (cv <= 25) return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50 border-amber-200", label: "Aceitável", description: "Leve desequilíbrio, esperado em simulações curtas" };
  return { icon: XCircle, color: "text-rose-600", bg: "bg-rose-50 border-rose-200", label: "Atenção", description: "Alta variação entre cards — pode indicar viés" };
}

function coverageScore(pct: number) {
  if (pct >= 80) return { icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200", label: "Boa cobertura" };
  if (pct >= 40) return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50 border-amber-200", label: "Cobertura parcial" };
  return { icon: XCircle, color: "text-rose-600", bg: "bg-rose-50 border-rose-200", label: "Cobertura baixa" };
}

// Chi-square p-value lookup (approximate, for df 1-10, alpha 0.05 and 0.10)
const CHI_CRITICAL_05: Record<number, number> = { 1: 3.84, 2: 5.99, 3: 7.81, 4: 9.49, 5: 11.07, 6: 12.59, 7: 14.07, 8: 15.51, 9: 16.92, 10: 18.31 };
function chiSignif(chi: number, df: number) {
  const crit = CHI_CRITICAL_05[Math.min(df, 10)] ?? 18.31;
  if (chi < crit * 0.5) return { icon: CheckCircle2, color: "text-emerald-600", label: "Equilibrado" };
  if (chi < crit) return { icon: AlertTriangle, color: "text-amber-500", label: "Marginalmente uniforme" };
  return { icon: XCircle, color: "text-rose-600", label: "Desequilíbrio detectado" };
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const SESSION_OPTIONS = [50, 100, 200, 500, 1000];
const TASK_OPTIONS = [5, 8, 12, 20];

export function Diagnostics() {
  const params = useParams<{ id: string }>();
  const surveyId = parseInt(params.id || "0", 10);
  const { data: survey } = useGetSurvey(surveyId);

  const [sessions, setSessions] = useState(200);
  const [tasks, setTasks] = useState(8);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RandomnessResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runSimulation() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/surveys/${surveyId}/randomness-check?sessions=${sessions}&tasks=${tasks}`);
      if (!res.ok) throw new Error(await res.text());
      setResult(await res.json());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  const cv = result?.cardStats.cv ?? 0;
  const cvS = cvScore(cv);
  const covS = result ? coverageScore(result.pairCoverage.pct) : null;
  const CvIcon = cvS.icon;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link href={`/surveys/${surveyId}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ArrowLeft className="w-3.5 h-3.5" /> Voltar à pesquisa
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1 flex items-center gap-3">
          <Shuffle className="w-7 h-7 text-primary" />
          Diagnóstico de Aleatoriedade
        </h1>
        {survey && <p className="text-sm text-muted-foreground font-medium">{survey.name}</p>}
        <p className="text-sm text-muted-foreground mt-1">
          Simula N sessões virtuais usando o algoritmo real de seleção de pares e mede a uniformidade da distribuição.
          Nenhum dado é gravado no banco.
        </p>
      </div>

      {/* Config card */}
      <div className="bg-card border border-border shadow-sm rounded-xl p-6 mb-6">
        <h2 className="font-semibold text-sm mb-4">Configurar Simulação</h2>
        <div className="flex flex-col sm:flex-row gap-6 items-end">
          <div className="flex-1">
            <label className="text-xs font-medium text-muted-foreground block mb-2">Sessões simuladas</label>
            <div className="flex gap-2 flex-wrap">
              {SESSION_OPTIONS.map((n) => (
                <button key={n} onClick={() => setSessions(n)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${sessions === n ? "bg-primary text-white border-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground"}`}>
                  {n.toLocaleString("pt-BR")}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1">
            <label className="text-xs font-medium text-muted-foreground block mb-2">Tarefas por sessão</label>
            <div className="flex gap-2 flex-wrap">
              {TASK_OPTIONS.map((n) => (
                <button key={n} onClick={() => setTasks(n)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${tasks === n ? "bg-primary text-white border-primary" : "bg-muted border-border text-muted-foreground hover:text-foreground"}`}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <button onClick={runSimulation} disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 disabled:opacity-60 transition-colors shrink-0">
            {loading
              ? <><RefreshCw className="w-4 h-4 animate-spin" /> Simulando…</>
              : <><Play className="w-4 h-4" /> Simular {(sessions * tasks).toLocaleString("pt-BR")} sorteios</>}
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">
          O algoritmo real usa K=40 candidatos com peso inverso à frequência. Mais sessões = resultados mais estáveis.
        </p>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive border border-destructive/20 rounded-xl p-4 mb-6 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center py-16 text-muted-foreground gap-3">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-sm">Rodando {(sessions * tasks).toLocaleString("pt-BR")} sorteios em memória…</p>
        </div>
      )}

      {result && !loading && (
        <div className="space-y-6">
          {/* Summary bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Sorteios simulados", value: result.totalTrials.toLocaleString("pt-BR") },
              { label: "Cards únicos", value: result.totalCards },
              { label: "Pares possíveis", value: result.totalPossiblePairs.toLocaleString("pt-BR") },
              { label: "Pares cobertos", value: `${result.pairCoverage.covered.toLocaleString("pt-BR")} (${result.pairCoverage.pct}%)` },
            ].map((s) => (
              <div key={s.label} className="bg-card border border-border rounded-xl p-4 text-center">
                <div className="text-xl font-bold text-foreground">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Card distribution */}
          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-sm">Distribuição de Frequência dos Cards</h3>
              </div>
              <div className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${cvS.bg} ${cvS.color}`}>
                <CvIcon className="w-3 h-3" />
                CV = {cv.toFixed(1)}% — {cvS.label}
              </div>
            </div>

            <div className="p-5">
              <p className="text-xs text-muted-foreground mb-4">
                Frequência relativa de cada card (barra = aparições / média esperada × 100%). Linha em 100% = distribuição perfeita.
                CV (Coef. de Variação) mede o espalhamento: abaixo de 10% é excelente.
              </p>
              <div style={{ height: Math.max(200, result.cardStats.items.length * 16) + "px" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.cardStats.items.map((c) => ({
                    name: `#${c.id}`,
                    pct: c.pct,
                    count: c.count,
                  }))} layout="vertical" margin={{ top: 4, right: 60, left: 28, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" horizontal vertical={false} stroke="hsl(var(--border))" />
                    <XAxis type="number" domain={[0, Math.max(200, Math.max(...result.cardStats.items.map((c) => c.pct)))]}
                      tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} width={28}
                      tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                    <Tooltip formatter={(v: number, _n, props) => [`${v.toFixed(1)}% (${props.payload?.count}×)`, "Freq. relativa"]}
                      contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }} />
                    <ReferenceLine x={100} stroke="hsl(var(--primary))" strokeDasharray="4 4" strokeWidth={1.5} />
                    <Bar dataKey="pct" radius={[0, 4, 4, 0]} barSize={10}>
                      {result.cardStats.items.map((c, i) => (
                        <Cell key={i} fill={Math.abs(c.pct - 100) <= 15 ? "hsl(157 100% 33% / 0.7)" : Math.abs(c.pct - 100) <= 35 ? "hsl(38 92% 50% / 0.7)" : "hsl(0 84% 60% / 0.7)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="flex gap-4 mt-3 text-xs text-muted-foreground">
                <span>Mínimo: <strong className="text-foreground">{result.cardStats.min}×</strong></span>
                <span>Máximo: <strong className="text-foreground">{result.cardStats.max}×</strong></span>
                <span>Média: <strong className="text-foreground">{result.cardStats.mean.toFixed(1)}×</strong></span>
                <span>Desvio: <strong className="text-foreground">±{result.cardStats.stdDev.toFixed(1)}</strong></span>
              </div>
            </div>
          </div>

          {/* Pair coverage */}
          <div className="bg-card border border-border shadow-sm rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Shuffle className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-sm">Cobertura de Pares</h3>
              </div>
              {covS && (
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border ${covS.bg} ${covS.color}`}>
                  <covS.icon className="w-3 h-3" />
                  {covS.label}
                </span>
              )}
            </div>
            <div className="h-3 bg-muted rounded-full overflow-hidden mb-3">
              <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${Math.min(100, result.pairCoverage.pct)}%` }} />
            </div>
            <div className="flex gap-6 text-xs text-muted-foreground flex-wrap">
              <span>Cobertos: <strong className="text-foreground">{result.pairCoverage.covered.toLocaleString("pt-BR")}</strong> de {result.pairCoverage.total.toLocaleString("pt-BR")} ({result.pairCoverage.pct}%)</span>
              <span>Freq. média: <strong className="text-foreground">{result.pairCoverage.meanFreq.toFixed(1)}×</strong></span>
              <span>Mínimo: <strong className="text-foreground">{result.pairCoverage.minFreq}×</strong></span>
              <span>Máximo: <strong className="text-foreground">{result.pairCoverage.maxFreq}×</strong></span>
            </div>
            <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
              Com {result.totalCards} cards há {result.totalPossiblePairs.toLocaleString("pt-BR")} pares possíveis.
              Para cobrir todos com alta probabilidade, são necessárias muitas sessões — isso é esperado e normal.
              O que importa é que os pares sejam amostrados uniformemente ao longo do tempo.
            </p>
          </div>

          {/* Attribute balance */}
          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-sm">Balanço de Atributos</h3>
              <span className="text-xs text-muted-foreground ml-1">— chi-quadrado para uniformidade</span>
            </div>
            <div className="divide-y divide-border">
              {result.attributeBalance.map((dim) => {
                const sig = chiSignif(dim.chiSquare, dim.degreesOfFreedom);
                const SigIcon = sig.icon;
                return (
                  <div key={dim.key} className="p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold text-sm">{dim.displayName}</h4>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${sig.color}`}>
                        <SigIcon className="w-3 h-3" />
                        χ² = {dim.chiSquare.toFixed(2)} (df={dim.degreesOfFreedom}) — {sig.label}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {dim.levels.map((lvl) => {
                        const expected = 100 / dim.levels.length;
                        const deviation = Math.abs(lvl.pct - expected);
                        return (
                          <div key={lvl.value} className="flex items-center gap-3">
                            <span className="text-xs text-foreground font-medium w-28 shrink-0 truncate">{lvl.value}</span>
                            <div className="flex-1 h-4 bg-muted rounded overflow-hidden relative">
                              <div
                                className={`absolute inset-y-0 left-0 rounded transition-all ${deviation <= 5 ? "bg-primary/60" : deviation <= 15 ? "bg-amber-400/60" : "bg-rose-400/60"}`}
                                style={{ width: `${lvl.pct}%` }}
                              />
                              <div className="absolute inset-y-0 border-l-2 border-dashed border-foreground/20"
                                style={{ left: `${expected}%` }} />
                            </div>
                            <span className="text-xs font-mono w-10 text-right shrink-0 text-muted-foreground">
                              {lvl.pct.toFixed(1)}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground mt-2">
                      Linha tracejada = frequência esperada ({(100 / dim.levels.length).toFixed(1)}% para distribuição uniforme). Valores menores de χ² indicam maior equilíbrio.
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {!result && !loading && (
        <div className="flex flex-col items-center py-20 text-muted-foreground gap-3">
          <Shuffle className="w-12 h-12 opacity-20" />
          <p className="text-sm">Configure os parâmetros acima e clique em Simular para ver os resultados.</p>
        </div>
      )}
    </div>
  );
}

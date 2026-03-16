import { useSurveyAnalysis } from "@/hooks/use-conjoint";
import { useGetSurvey } from "@/hooks/use-conjoint";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { AlertCircle, FileBarChart, Trophy, ArrowLeft, BarChart3 } from "lucide-react";
import { Link, useParams } from "wouter";

export function Analysis() {
  const params = useParams<{ id: string }>();
  const surveyId = parseInt(params.id || "0", 10);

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

  if (isError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex w-14 h-14 bg-destructive/10 text-destructive rounded-full items-center justify-center mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Ainda não há dados suficientes</h2>
        <p className="text-muted-foreground mb-8">
          O modelo precisa de mais respostas para calcular a importância dos atributos.
        </p>
        <Link
          href={`/surveys/${surveyId}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-white text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar à pesquisa
        </Link>
      </div>
    );
  }

  if (!analysis || analysis.totalChoices === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex w-14 h-14 bg-muted text-muted-foreground rounded-full items-center justify-center mb-4">
          <FileBarChart className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Nenhum dado coletado</h2>
        <p className="text-muted-foreground mb-8">
          Compartilhe o link da pesquisa para começar a coletar respostas.
        </p>
        <Link
          href={`/surveys/${surveyId}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-white text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar à pesquisa
        </Link>
      </div>
    );
  }

  if (analysis.coefficients.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex w-14 h-14 bg-muted text-muted-foreground rounded-full items-center justify-center mb-4">
          <FileBarChart className="w-7 h-7" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Dados insuficientes</h2>
        <p className="text-muted-foreground mb-4">{analysis.message}</p>
        <Link
          href={`/surveys/${surveyId}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-border bg-white text-sm font-medium hover:border-primary/40 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar à pesquisa
        </Link>
      </div>
    );
  }

  const chartData = [...analysis.coefficients]
    .sort((a, b) => b.relativeImportance - a.relativeImportance)
    .map((c) => ({
      name: c.displayName,
      rawName: c.attribute,
      importancia: c.relativeImportance,
      coeficiente: c.coefficient,
    }));

  const mostImportant = chartData[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Back */}
      <Link
        href={`/surveys/${surveyId}`}
        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mb-6 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Voltar à pesquisa
      </Link>

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground mb-1">Resultados da Análise</h1>
        {survey && (
          <p className="text-sm text-muted-foreground mb-1 font-medium">{survey.name}</p>
        )}
        <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
          Baseado em{" "}
          <span className="font-semibold text-foreground bg-muted px-2 py-0.5 rounded-md border border-border">
            {analysis.totalChoices}
          </span>{" "}
          comparações realizadas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Chart Section */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-card border border-border shadow-sm rounded-xl p-6">
            <h2 className="text-base font-semibold mb-1 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              Importância Relativa dos Atributos
            </h2>
            <p className="text-xs text-muted-foreground mb-6">
              O peso que cada característica tem na decisão de escolha do cliente.
            </p>

            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{ top: 4, right: 40, left: 16, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    horizontal={true}
                    vertical={false}
                    stroke="hsl(var(--border))"
                  />
                  <XAxis type="number" hide />
                  <YAxis
                    dataKey="name"
                    type="category"
                    axisLine={false}
                    tickLine={false}
                    tick={{
                      fill: "hsl(var(--foreground))",
                      fontSize: 12,
                      fontWeight: 500,
                    }}
                    width={185}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted))" }}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                      fontSize: "13px",
                    }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`, "Importância"]}
                  />
                  <Bar dataKey="importancia" radius={[0, 5, 5, 0]} barSize={32}>
                    {chartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          index === 0
                            ? "hsl(var(--primary))"
                            : "hsl(157 100% 33% / 0.45)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card border border-border shadow-sm rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border bg-muted/40">
              <h3 className="font-semibold text-sm">Coeficientes do Modelo</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-muted/30 text-muted-foreground text-xs">
                    <th className="px-5 py-3 font-semibold">Atributo</th>
                    <th className="px-5 py-3 font-semibold text-right">
                      Coeficiente (Utilidade)
                    </th>
                    <th className="px-5 py-3 font-semibold text-right">Importância</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {chartData.map((row) => (
                    <tr key={row.rawName} className="hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3.5 font-medium text-foreground">
                        {row.name}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono text-xs">
                        <span
                          className={
                            row.coeficiente > 0
                              ? "text-primary font-semibold"
                              : row.coeficiente < 0
                                ? "text-destructive font-semibold"
                                : "text-muted-foreground"
                          }
                        >
                          {row.coeficiente > 0 ? "+" : ""}
                          {row.coeficiente.toFixed(4)}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold">
                        {row.importancia.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Insights Sidebar */}
        <div className="space-y-5">
          <div className="bg-primary text-white rounded-xl p-6 shadow-sm">
            <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center mb-5">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <h3 className="text-base font-bold mb-2">Fator Decisivo</h3>
            <p className="text-white/75 mb-4 text-xs leading-relaxed">
              O atributo que mais impacta a escolha do cliente neste momento é:
            </p>
            <div className="bg-white/15 rounded-lg p-4 border border-white/20">
              <div className="font-bold text-xl mb-1">{mostImportant.name}</div>
              <div className="text-xs text-white/85">
                Representa {mostImportant.importancia.toFixed(1)}% do peso da decisão.
              </div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-sm mb-3">Como interpretar</h3>
            <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
              <p>
                A <strong className="text-foreground">Importância Relativa</strong> indica o
                peso de um atributo na decisão final. A soma de todas as importâncias é 100%.
              </p>
              <p>
                Os <strong className="text-foreground">Coeficientes</strong> representam a
                utilidade marginal. Valores positivos favorecem a escolha; negativos indicam
                rejeição (comum em preços e taxas).
              </p>
            </div>
          </div>

          <Link
            href={`/surveys/${surveyId}/simulator`}
            className="flex items-center justify-between px-4 py-3.5 rounded-xl border border-border bg-card hover:border-primary/40 hover:text-primary transition-colors text-sm font-medium text-muted-foreground"
          >
            <span>Abrir Simulador de Mercado</span>
            <ArrowLeft className="w-4 h-4 rotate-180" />
          </Link>
        </div>
      </div>
    </div>
  );
}

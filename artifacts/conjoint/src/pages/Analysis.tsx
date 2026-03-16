import { useConjointAnalysis } from "@/hooks/use-conjoint";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { AlertCircle, FileBarChart, Trophy, ArrowRight, BarChart3 } from "lucide-react";
import { formatPercentage } from "@/lib/utils";
import { Link } from "wouter";

export function Analysis() {
  const { data: analysis, isLoading, isError } = useConjointAnalysis();

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 flex flex-col items-center">
        <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
        <p className="text-muted-foreground animate-pulse">Processando modelo de regressão logística...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex w-16 h-16 bg-destructive/10 text-destructive rounded-full items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Ainda não há dados suficientes</h2>
        <p className="text-muted-foreground mb-8">
          O modelo precisa de mais respostas para calcular a importância dos atributos de forma estatisticamente significante.
        </p>
        <Link href="/survey" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors">
          Coletar mais dados
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  if (!analysis || analysis.totalChoices === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <div className="inline-flex w-16 h-16 bg-muted text-muted-foreground rounded-full items-center justify-center mb-4">
          <FileBarChart className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Nenhum dado coletado</h2>
        <p className="text-muted-foreground mb-8">
          Comece a pesquisa para gerar dados para a análise.
        </p>
        <Link href="/survey" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors">
          Iniciar Pesquisa
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  // Sort coefficients by relative importance descending
  const sortedCoefficients = [...analysis.coefficients].sort((a, b) => b.relativeImportance - a.relativeImportance);

  // Map backend attribute names to readable labels
  const attributeLabels: Record<string, string> = {
    priceRate: "Taxa de Processamento",
    settlementSpeed: "Prazo de Recebimento",
    posDevice: "Inclusão da Maquininha",
    monthlyFee: "Valor da Mensalidade"
  };

  const chartData = sortedCoefficients.map(c => ({
    name: attributeLabels[c.attribute] || c.attribute,
    rawName: c.attribute,
    importancia: c.relativeImportance,
    coeficiente: c.coefficient
  }));

  const mostImportant = chartData[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">
          Resultados da Análise
        </h1>
        <p className="text-muted-foreground text-lg flex items-center gap-2">
          Baseado em <strong className="text-foreground bg-muted px-2 py-0.5 rounded">{analysis.totalChoices}</strong> comparações realizadas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Main Chart Section */}
        <div className="lg:col-span-2 space-y-8">
          <div className="bg-card border border-border shadow-sm rounded-2xl p-6 md:p-8">
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Importância Relativa dos Atributos
            </h2>
            <p className="text-sm text-muted-foreground mb-8">
              O gráfico abaixo mostra o peso que cada característica tem na decisão de escolha do lojista. Valores maiores indicam atributos mais decisivos.
            </p>
            
            <div className="h-[400px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="name" 
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: 'hsl(var(--foreground))', fontSize: 13, fontWeight: 500 }}
                    width={180}
                  />
                  <Tooltip 
                    cursor={{fill: 'hsl(var(--muted)/0.5)'}}
                    contentStyle={{ borderRadius: '12px', border: '1px solid hsl(var(--border))', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                    formatter={(value: number) => [`${value.toFixed(1)}%`, 'Importância']}
                  />
                  <Bar dataKey="importancia" radius={[0, 6, 6, 0]} barSize={40}>
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? 'hsl(var(--primary))' : 'hsl(var(--primary)/0.6)'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-card border border-border shadow-sm rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-border bg-muted/30">
              <h3 className="font-bold text-lg">Detalhes Estatísticos (Coeficientes)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="px-6 py-4 font-semibold">Atributo</th>
                    <th className="px-6 py-4 font-semibold text-right">Coeficiente (Utilidade)</th>
                    <th className="px-6 py-4 font-semibold text-right">Importância</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {chartData.map((row) => (
                    <tr key={row.rawName} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 font-medium">{row.name}</td>
                      <td className="px-6 py-4 text-right font-mono">
                        <span className={row.coeficiente > 0 ? "text-accent" : row.coeficiente < 0 ? "text-destructive" : ""}>
                          {row.coeficiente > 0 ? "+" : ""}{row.coeficiente.toFixed(4)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-bold">{row.importancia.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Insights Sidebar */}
        <div className="space-y-6">
          <div className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground rounded-2xl p-6 shadow-lg shadow-primary/20">
            <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center mb-6 backdrop-blur-sm">
              <Trophy className="w-6 h-6 text-white" />
            </div>
            <h3 className="text-xl font-bold mb-2">Fator Decisivo</h3>
            <p className="text-primary-foreground/80 mb-4 text-sm leading-relaxed">
              O atributo que mais impacta a escolha do cliente neste momento é:
            </p>
            <div className="bg-background/10 rounded-xl p-4 border border-white/20 backdrop-blur-md">
              <div className="font-display font-bold text-2xl mb-1">{mostImportant.name}</div>
              <div className="text-sm opacity-90">Representa {mostImportant.importancia.toFixed(1)}% do peso da decisão.</div>
            </div>
          </div>

          <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
            <h3 className="font-bold text-lg mb-4">Interpretação</h3>
            <div className="space-y-4 text-sm text-muted-foreground leading-relaxed">
              <p>
                A <strong>Importância Relativa</strong> indica o peso de um atributo na decisão final. A soma de todas as importâncias é 100%.
              </p>
              <p>
                Os <strong>Coeficientes</strong> representam a utilidade marginal. Valores positivos indicam que o aumento/presença do atributo favorece a escolha, enquanto valores negativos indicam rejeição (comum em preços e taxas).
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

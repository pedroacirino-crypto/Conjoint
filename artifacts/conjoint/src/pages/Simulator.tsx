import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Trash2,
  Play,
  FlaskConical,
  Info,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { useSimulateMarket } from "@/hooks/use-conjoint";
import { cn, formatCurrency, formatPercentage } from "@/lib/utils";
import type { SimulateProductResult } from "@workspace/api-client-react";

const PRICE_RATES = [1.5, 1.9, 2.3, 2.7];
const MONTHLY_FEES = [0, 10, 20];

const PALETTE = [
  "hsl(var(--primary))",
  "hsl(220 70% 55%)",
  "hsl(150 55% 45%)",
  "hsl(30 85% 55%)",
  "hsl(280 60% 55%)",
];

interface ProductConfig {
  id: string;
  name: string;
  priceRate: number;
  settlementSpeed: "D0" | "D1";
  posDevice: "included" | "not_included";
  monthlyFee: number;
}

function makeProduct(index: number): ProductConfig {
  return {
    id: crypto.randomUUID(),
    name: `Produto ${String.fromCharCode(65 + index)}`,
    priceRate: 1.9,
    settlementSpeed: "D0",
    posDevice: "included",
    monthlyFee: 0,
  };
}

function AttributeSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </label>
      <div className="flex gap-1.5 flex-wrap">
        {options.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onChange(opt.value)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-sm font-medium border transition-all duration-150",
              value === opt.value
                ? "bg-primary text-primary-foreground border-primary shadow-sm"
                : "bg-muted/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductCard({
  product,
  index,
  onUpdate,
  onRemove,
  canRemove,
}: {
  product: ProductConfig;
  index: number;
  onUpdate: (p: ProductConfig) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  const set = <K extends keyof ProductConfig>(key: K, value: ProductConfig[K]) =>
    onUpdate({ ...product, [key]: value });

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.2 }}
      className="bg-card border border-border rounded-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-muted/30">
        <div className="flex items-center gap-2">
          <span
            className="w-7 h-7 rounded-full text-white text-xs font-bold flex items-center justify-center shadow-sm"
            style={{ backgroundColor: PALETTE[index % PALETTE.length] }}
          >
            {String.fromCharCode(65 + index)}
          </span>
          <input
            value={product.name}
            onChange={(e) => set("name", e.target.value)}
            className="bg-transparent font-semibold text-foreground text-sm focus:outline-none focus:ring-0 w-32"
            maxLength={20}
          />
        </div>
        {canRemove && (
          <button
            onClick={onRemove}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Attributes */}
      <div className="p-5 space-y-4">
        {/* Taxa de Processamento */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Taxa de Processamento
          </label>
          <div className="flex gap-1.5 flex-wrap">
            {PRICE_RATES.map((r) => (
              <button
                key={r}
                onClick={() => set("priceRate", r)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all duration-150",
                  product.priceRate === r
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-muted/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                )}
              >
                {formatPercentage(r)}
              </button>
            ))}
          </div>
        </div>

        <AttributeSelect
          label="Recebimento"
          value={product.settlementSpeed}
          onChange={(v) => set("settlementSpeed", v)}
          options={[
            { value: "D0", label: "D0 – Mesmo dia" },
            { value: "D1", label: "D1 – Próximo dia" },
          ]}
        />

        <AttributeSelect
          label="Maquininha (POS)"
          value={product.posDevice}
          onChange={(v) => set("posDevice", v)}
          options={[
            { value: "included", label: "Inclusa" },
            { value: "not_included", label: "Não Inclusa" },
          ]}
        />

        {/* Mensalidade */}
        <div className="flex flex-col gap-1">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Mensalidade
          </label>
          <div className="flex gap-1.5 flex-wrap">
            {MONTHLY_FEES.map((f) => (
              <button
                key={f}
                onClick={() => set("monthlyFee", f)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all duration-150",
                  product.monthlyFee === f
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-muted/50 text-muted-foreground border-border hover:border-primary/40 hover:text-foreground"
                )}
              >
                {f === 0 ? "Grátis" : formatCurrency(f)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ResultBar({
  result,
  index,
  maxProb,
}: {
  result: SimulateProductResult;
  index: number;
  maxProb: number;
}) {
  const isWinner = index === 0;
  const color = PALETTE[index % PALETTE.length];

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, delay: index * 0.07 }}
      className={cn(
        "rounded-xl p-4 border",
        isWinner
          ? "border-primary/30 bg-primary/5"
          : "border-border bg-muted/20"
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span
            className="w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center"
            style={{ backgroundColor: color }}
          >
            {String.fromCharCode(65 + index)}
          </span>
          <span className="font-semibold text-foreground text-sm">{result.name}</span>
          {isWinner && (
            <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
              <TrendingUp className="w-3 h-3" />
              Favorito
            </span>
          )}
        </div>
        <span className="text-2xl font-bold tabular-nums" style={{ color }}>
          {result.probability.toFixed(1)}%
        </span>
      </div>

      {/* Bar */}
      <div className="w-full h-3 bg-muted rounded-full overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ backgroundColor: color }}
          initial={{ width: 0 }}
          animate={{ width: `${(result.probability / maxProb) * 100}%` }}
          transition={{ duration: 0.5, delay: index * 0.07 + 0.1, ease: "easeOut" }}
        />
      </div>

      <div className="mt-2 text-xs text-muted-foreground">
        Utilidade estimada: <span className="font-mono font-medium">{result.utility > 0 ? "+" : ""}{result.utility.toFixed(3)}</span>
      </div>
    </motion.div>
  );
}

export function Simulator() {
  const [products, setProducts] = useState<ProductConfig[]>([makeProduct(0), makeProduct(1)]);
  const { mutate: simulate, isPending, data: result, reset } = useSimulateMarket();

  const addProduct = () => {
    if (products.length >= 5) return;
    setProducts((prev) => [...prev, makeProduct(prev.length)]);
    reset();
  };

  const removeProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    reset();
  };

  const updateProduct = (updated: ProductConfig) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    reset();
  };

  const handleSimulate = () => {
    simulate({
      data: {
        products: products.map((p) => ({
          name: p.name,
          priceRate: p.priceRate,
          settlementSpeed: p.settlementSpeed,
          posDevice: p.posDevice,
          monthlyFee: p.monthlyFee,
        })),
      },
    });
  };

  const maxProb = result ? Math.max(...result.results.map((r) => r.probability)) : 100;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 text-primary text-sm font-medium mb-2">
          <FlaskConical className="w-4 h-4" />
          Simulador de Mercado
        </div>
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
          Qual produto os clientes prefeririam?
        </h1>
        <p className="text-muted-foreground max-w-2xl">
          Configure os atributos de cada produto e o simulador usará as utilidades estimadas da pesquisa para calcular a probabilidade de escolha de cada opção.
        </p>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-muted/50 border border-border rounded-xl px-4 py-3 mb-8 text-sm text-muted-foreground">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
        <p>
          O simulador usa o <strong className="text-foreground">modelo logit multinomial</strong>: calcula a utilidade de cada produto com base nos coeficientes estimados na pesquisa e aplica a função softmax para gerar probabilidades de escolha.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        {/* Left: product configurators */}
        <div className="lg:col-span-3 space-y-4">
          <div className="flex items-center justify-between mb-1">
            <h2 className="font-semibold text-foreground">Configurar Produtos</h2>
            <button
              onClick={addProduct}
              disabled={products.length >= 5}
              className={cn(
                "flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg border transition-colors",
                products.length >= 5
                  ? "opacity-40 cursor-not-allowed border-border text-muted-foreground"
                  : "border-primary/30 text-primary hover:bg-primary/5"
              )}
            >
              <Plus className="w-3.5 h-3.5" />
              Adicionar produto
            </button>
          </div>

          <AnimatePresence mode="popLayout">
            {products.map((p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                index={i}
                onUpdate={updateProduct}
                onRemove={() => removeProduct(p.id)}
                canRemove={products.length > 2}
              />
            ))}
          </AnimatePresence>

          <button
            onClick={handleSimulate}
            disabled={isPending}
            className={cn(
              "w-full py-4 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-all",
              "bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.99] shadow-md shadow-primary/20",
              isPending && "opacity-70 cursor-not-allowed"
            )}
          >
            {isPending ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Calculando...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Simular Preferência
              </>
            )}
          </button>
        </div>

        {/* Right: results */}
        <div className="lg:col-span-2">
          <h2 className="font-semibold text-foreground mb-4">Resultados da Simulação</h2>

          {!result && !isPending && (
            <div className="flex flex-col items-center justify-center text-center py-16 px-6 bg-muted/30 border border-dashed border-border rounded-2xl">
              <FlaskConical className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="text-muted-foreground text-sm">
                Configure os produtos e clique em <strong>Simular Preferência</strong> para ver as probabilidades estimadas.
              </p>
            </div>
          )}

          {isPending && (
            <div className="flex flex-col items-center justify-center text-center py-16 px-6 bg-muted/30 border border-border rounded-2xl">
              <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-muted-foreground text-sm animate-pulse">Calculando probabilidades...</p>
            </div>
          )}

          {result && !isPending && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-3"
            >
              {result.totalChoices < 5 && (
                <div className="flex items-start gap-2 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-xl px-4 py-3 text-sm text-yellow-800 dark:text-yellow-200 mb-4">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <p>{result.message}</p>
                </div>
              )}

              {result.results.map((r, i) => (
                <ResultBar key={r.name} result={r} index={i} maxProb={maxProb} />
              ))}

              <p className="text-xs text-muted-foreground text-center pt-2">{result.message}</p>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

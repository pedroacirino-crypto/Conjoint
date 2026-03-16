import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Plus,
  Trash2,
  ChevronRight,
  ChevronLeft,
  Hash,
  Type,
  Link2,
  Copy,
  ExternalLink,
  Layers,
  LayoutGrid,
  AlertCircle,
  RefreshCw,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "wouter";
import {
  useCreateSurvey,
  useUpdateSurvey,
  useSetSurveyDimensions,
  useGenerateSurveyCards,
} from "@workspace/api-client-react";
import type { SurveyCard } from "@workspace/api-client-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface LevelDraft {
  _id: string;
  value: string;
  label: string;
}

interface DimensionDraft {
  _id: string;
  key: string;
  displayName: string;
  isNumeric: boolean;
  levels: LevelDraft[];
}

interface BasicsDraft {
  name: string;
  description: string;
  tasksPerRespondent: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function slugify(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
}

function calcCardCount(dims: DimensionDraft[]): number {
  if (dims.length === 0) return 0;
  return dims.reduce((acc, d) => acc * Math.max(d.levels.length, 1), 1);
}

function makeDimension(): DimensionDraft {
  return {
    _id: uid(),
    key: "",
    displayName: "",
    isNumeric: false,
    levels: [
      { _id: uid(), value: "", label: "" },
      { _id: uid(), value: "", label: "" },
    ],
  };
}

// ─── Step Indicator ──────────────────────────────────────────────────────────

const STEPS = [
  { label: "Dados básicos" },
  { label: "Dimensões" },
  { label: "Cartões" },
  { label: "Concluído" },
];

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0 mb-10">
      {STEPS.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={i} className="flex items-center gap-0 flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all",
                  done
                    ? "bg-primary text-white"
                    : active
                      ? "bg-primary text-white ring-4 ring-primary/20"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {done ? <Check className="w-4 h-4" /> : i + 1}
              </div>
              <span
                className={cn(
                  "text-xs font-medium whitespace-nowrap",
                  active ? "text-primary" : done ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {s.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "flex-1 h-px mx-2 mb-5 transition-all",
                  done ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Step 1 — Dados Básicos ───────────────────────────────────────────────────

function Step1Basics({
  draft,
  onChange,
}: {
  draft: BasicsDraft;
  onChange: (d: BasicsDraft) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">
          Nome da pesquisa <span className="text-destructive">*</span>
        </label>
        <input
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          placeholder="Ex: Preferências de Terminal de Pagamento"
          maxLength={120}
          className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-white text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1.5">
          Descrição <span className="text-muted-foreground font-normal">(opcional)</span>
        </label>
        <textarea
          value={draft.description}
          onChange={(e) => onChange({ ...draft, description: e.target.value })}
          placeholder="Descreva o objetivo desta pesquisa..."
          rows={3}
          maxLength={500}
          className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-white text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Tarefas por respondente
        </label>
        <p className="text-xs text-muted-foreground mb-3">
          Número de comparações que cada participante fará.
        </p>
        <div className="flex items-center gap-4">
          <input
            type="range"
            min={4}
            max={20}
            step={1}
            value={draft.tasksPerRespondent}
            onChange={(e) => onChange({ ...draft, tasksPerRespondent: Number(e.target.value) })}
            className="flex-1 accent-primary"
          />
          <span className="w-14 text-center font-bold text-lg text-foreground tabular-nums">
            {draft.tasksPerRespondent}
          </span>
        </div>
        <div className="flex justify-between text-xs text-muted-foreground mt-1">
          <span>4 (rápido)</span>
          <span>20 (detalhado)</span>
        </div>
      </div>
    </div>
  );
}

// ─── Step 2 — Dimensões ───────────────────────────────────────────────────────

function LevelRow({
  level,
  isNumeric,
  onChange,
  onRemove,
  canRemove,
}: {
  level: LevelDraft;
  isNumeric: boolean;
  onChange: (l: LevelDraft) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <input
        value={level.value}
        onChange={(e) => {
          const v = e.target.value;
          onChange({ ...level, value: v, label: level.label || v });
        }}
        placeholder={isNumeric ? "1.99" : "valor"}
        className="flex-1 px-2.5 py-1.5 rounded-md border border-border bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
      />
      <input
        value={level.label}
        onChange={(e) => onChange({ ...level, label: e.target.value })}
        placeholder="rótulo exibido"
        className="flex-1 px-2.5 py-1.5 rounded-md border border-border bg-white text-xs focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
      />
      {canRemove ? (
        <button
          onClick={onRemove}
          className="w-6 h-6 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      ) : (
        <div className="w-6" />
      )}
    </div>
  );
}

function DimensionCard({
  dim,
  index,
  totalDims,
  onChange,
  onRemove,
}: {
  dim: DimensionDraft;
  index: number;
  totalDims: number;
  onChange: (d: DimensionDraft) => void;
  onRemove: () => void;
}) {
  const updateLevel = (i: number, updated: LevelDraft) => {
    const levels = [...dim.levels];
    levels[i] = updated;
    onChange({ ...dim, levels });
  };

  const removeLevel = (i: number) => {
    onChange({ ...dim, levels: dim.levels.filter((_, idx) => idx !== i) });
  };

  const addLevel = () => {
    onChange({ ...dim, levels: [...dim.levels, { _id: uid(), value: "", label: "" }] });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.18 }}
      className="bg-card border border-border rounded-xl overflow-hidden shadow-sm"
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-border bg-muted/20">
        <span className="w-6 h-6 bg-primary/10 text-primary rounded-md flex items-center justify-center text-xs font-bold shrink-0">
          {index + 1}
        </span>

        <input
          value={dim.displayName}
          onChange={(e) => {
            const name = e.target.value;
            const newKey = dim.key === "" || dim.key === slugify(dim.displayName)
              ? slugify(name)
              : dim.key;
            onChange({ ...dim, displayName: name, key: newKey });
          }}
          placeholder="Nome da dimensão (ex: Taxa de Processamento)"
          className="flex-1 bg-transparent font-semibold text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
        />

        {/* Tipo: texto / número */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => onChange({ ...dim, isNumeric: false })}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
              !dim.isNumeric
                ? "bg-white shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Type className="w-3 h-3" />
            Texto
          </button>
          <button
            onClick={() => onChange({ ...dim, isNumeric: true })}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
              dim.isNumeric
                ? "bg-white shadow-sm text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Hash className="w-3 h-3" />
            Número
          </button>
        </div>

        {totalDims > 1 && (
          <button
            onClick={onRemove}
            className="w-6 h-6 flex items-center justify-center rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Key field */}
      <div className="px-4 pt-2 pb-1 flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Chave:</span>
        <input
          value={dim.key}
          onChange={(e) => onChange({ ...dim, key: slugify(e.target.value) })}
          placeholder="chave_unica"
          className="text-xs font-mono text-muted-foreground bg-transparent focus:outline-none focus:text-foreground border-b border-transparent focus:border-border transition"
        />
      </div>

      {/* Levels */}
      <div className="p-4 pt-2 space-y-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Níveis ({dim.levels.length})
          </span>
          <div className="flex gap-1 text-xs text-muted-foreground">
            <span className="w-[calc(50%-16px)]">Valor</span>
            <span className="w-[calc(50%-16px)]">Rótulo exibido</span>
          </div>
        </div>

        <AnimatePresence mode="popLayout">
          {dim.levels.map((level, li) => (
            <motion.div
              key={level._id}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.15 }}
            >
              <LevelRow
                level={level}
                isNumeric={dim.isNumeric}
                onChange={(updated) => updateLevel(li, updated)}
                onRemove={() => removeLevel(li)}
                canRemove={dim.levels.length > 2}
              />
            </motion.div>
          ))}
        </AnimatePresence>

        <button
          onClick={addLevel}
          className="mt-1 flex items-center gap-1.5 text-xs text-primary font-medium hover:underline"
        >
          <Plus className="w-3 h-3" />
          Adicionar nível
        </button>
      </div>
    </motion.div>
  );
}

function Step2Dimensions({
  dimensions,
  onChange,
}: {
  dimensions: DimensionDraft[];
  onChange: (dims: DimensionDraft[]) => void;
}) {
  const addDimension = () => onChange([...dimensions, makeDimension()]);
  const removeDimension = (id: string) => onChange(dimensions.filter((d) => d._id !== id));
  const updateDimension = (id: string, updated: DimensionDraft) =>
    onChange(dimensions.map((d) => (d._id === id ? updated : d)));

  const totalCards = calcCardCount(dimensions);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Configure cada atributo e seus níveis possíveis.
          </p>
        </div>
        <div className="text-right shrink-0 ml-4">
          <div className="text-xs text-muted-foreground">Cartões a gerar</div>
          <div className="text-2xl font-bold text-primary tabular-nums">{totalCards}</div>
          <div className="text-xs text-muted-foreground">
            {dimensions.map((d) => Math.max(d.levels.length, 1)).join(" × ")}
          </div>
        </div>
      </div>

      <AnimatePresence mode="popLayout">
        {dimensions.map((dim, i) => (
          <DimensionCard
            key={dim._id}
            dim={dim}
            index={i}
            totalDims={dimensions.length}
            onChange={(updated) => updateDimension(dim._id, updated)}
            onRemove={() => removeDimension(dim._id)}
          />
        ))}
      </AnimatePresence>

      <button
        onClick={addDimension}
        className="w-full py-3 border-2 border-dashed border-primary/30 rounded-xl text-sm text-primary font-medium hover:border-primary/60 hover:bg-primary/5 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Adicionar dimensão
      </button>
    </div>
  );
}

// ─── Step 3 — Gerar Cartões ───────────────────────────────────────────────────

function CardPreviewTable({
  cards,
  dimensions,
}: {
  cards: SurveyCard[];
  dimensions: DimensionDraft[];
}) {
  const preview = cards.slice(0, 30);
  return (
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
          {preview.map((card, i) => (
            <tr key={card.id} className={cn("hover:bg-muted/20", i % 2 === 0 && "bg-white")}>
              <td className="px-3 py-2 text-muted-foreground font-mono">{i + 1}</td>
              {dimensions.map((d) => {
                const rawVal = card.attributes[d.key];
                const level = d.levels.find((l) => String(l.value) === String(rawVal));
                return (
                  <td key={d.key} className="px-3 py-2 font-medium text-foreground">
                    {level ? level.label || level.value : String(rawVal ?? "—")}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {cards.length > 30 && (
        <div className="px-4 py-2.5 text-xs text-muted-foreground border-t border-border bg-muted/20 text-center">
          Mostrando os primeiros 30 de {cards.length} cartões gerados.
        </div>
      )}
    </div>
  );
}

function Step3Generate({
  dimensions,
  surveyId,
  onGenerated,
}: {
  dimensions: DimensionDraft[];
  surveyId: number;
  onGenerated: (cards: SurveyCard[]) => void;
}) {
  const totalCards = calcCardCount(dimensions);
  const { mutate: generate, isPending, data, isError, error } = useGenerateSurveyCards();

  const doGenerate = () => {
    generate(
      { surveyId },
      { onSuccess: (result) => onGenerated(result.cards) },
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-3 gap-3">
        <StatBox
          icon={<Layers className="w-4 h-4" />}
          label="Dimensões"
          value={String(dimensions.length)}
        />
        <StatBox
          icon={<LayoutGrid className="w-4 h-4" />}
          label="Cartões"
          value={String(totalCards)}
          sub="produto cartesiano"
        />
        <StatBox
          label="Combinação"
          value={dimensions.map((d) => Math.max(d.levels.length, 1)).join(" × ")}
          sub="níveis por dimensão"
        />
      </div>

      {/* Warning for large sets */}
      {totalCards > 200 && (
        <div className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-xs text-yellow-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p>
            <strong>{totalCards} cartões</strong> é um conjunto grande. Isso pode deixar o sorteio de pares mais lento. Considere reduzir o número de níveis.
          </p>
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-xs text-destructive">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <p>{String(error)}</p>
        </div>
      )}

      {/* Generate button */}
      <button
        onClick={doGenerate}
        disabled={isPending}
        className={cn(
          "w-full py-3.5 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-all",
          "bg-primary text-white hover:bg-primary/90 active:scale-[0.99] shadow-sm",
          isPending && "opacity-70 cursor-not-allowed",
        )}
      >
        {isPending ? (
          <>
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Gerando {totalCards} cartões...
          </>
        ) : data ? (
          <>
            <RefreshCw className="w-4 h-4" />
            Regenerar Cartões
          </>
        ) : (
          <>
            <LayoutGrid className="w-4 h-4" />
            Gerar {totalCards} Cartões
          </>
        )}
      </button>

      {/* Preview */}
      {data && (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm">
              {data.count} cartões gerados — prévia
            </h3>
            <span className="text-xs text-primary font-medium bg-primary/10 px-2 py-0.5 rounded-full">
              ✓ Pronto
            </span>
          </div>
          <CardPreviewTable cards={data.cards} dimensions={dimensions} />
        </motion.div>
      )}
    </div>
  );
}

function StatBox({
  icon,
  label,
  value,
  sub,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-muted/30 border border-border rounded-xl p-4 flex flex-col gap-1">
      {icon && <div className="text-primary mb-1">{icon}</div>}
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-bold text-foreground tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted-foreground leading-tight">{sub}</div>}
    </div>
  );
}

// ─── Step 4 — Concluído ───────────────────────────────────────────────────────

function Step4Done({ surveyId }: { surveyId: number }) {
  const [copied, setCopied] = useState(false);
  const base = import.meta.env.BASE_URL?.replace(/\/$/, "") ?? "";
  const link = `${window.location.origin}${base}/responder?s=${surveyId}`;

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="text-center space-y-6">
      <div className="w-16 h-16 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto">
        <Check className="w-8 h-8" />
      </div>
      <div>
        <h2 className="text-2xl font-bold text-foreground mb-2">Pesquisa criada!</h2>
        <p className="text-muted-foreground text-sm max-w-md mx-auto">
          Compartilhe o link abaixo com os seus respondentes para começar a coletar dados.
        </p>
      </div>

      <div className="flex items-center gap-2 bg-muted/50 border border-border rounded-xl px-4 py-3 text-left max-w-lg mx-auto">
        <Link2 className="w-4 h-4 text-muted-foreground shrink-0" />
        <span className="text-xs font-mono text-muted-foreground flex-1 truncate">{link}</span>
        <button
          onClick={copy}
          className="shrink-0 flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-primary" />
              Copiado!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copiar
            </>
          )}
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-primary text-white font-semibold hover:bg-primary/90 transition-colors text-sm"
        >
          <ExternalLink className="w-4 h-4" />
          Abrir Pesquisa
        </a>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white border border-border text-foreground font-semibold hover:border-primary/40 hover:text-primary transition-colors text-sm"
        >
          Ir ao Painel
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

// ─── Validation ───────────────────────────────────────────────────────────────

function validateBasics(draft: BasicsDraft): string | null {
  if (!draft.name.trim()) return "Nome da pesquisa é obrigatório.";
  if (draft.name.trim().length < 3) return "Nome deve ter ao menos 3 caracteres.";
  return null;
}

function validateDimensions(dims: DimensionDraft[]): string | null {
  if (dims.length < 2) return "Adicione ao menos 2 dimensões.";
  for (const d of dims) {
    if (!d.displayName.trim()) return "Todas as dimensões precisam de um nome.";
    if (!d.key.trim()) return "Todas as dimensões precisam de uma chave.";
    if (d.levels.length < 2) return `A dimensão "${d.displayName}" precisa de ao menos 2 níveis.`;
    for (const l of d.levels) {
      if (!l.value.toString().trim()) return `Preencha todos os valores da dimensão "${d.displayName}".`;
      if (!l.label.trim()) return `Preencha todos os rótulos da dimensão "${d.displayName}".`;
    }
  }
  const keys = dims.map((d) => d.key);
  const unique = new Set(keys);
  if (unique.size !== keys.length) return "Cada dimensão deve ter uma chave única.";
  return null;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function SurveyBuilder() {
  const [, navigate] = useLocation();
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [surveyId, setSurveyId] = useState<number | null>(null);
  const [generatedCards, setGeneratedCards] = useState<SurveyCard[]>([]);
  const [cardsGenerated, setCardsGenerated] = useState(false);

  const [basics, setBasics] = useState<BasicsDraft>({
    name: "",
    description: "",
    tasksPerRespondent: 10,
  });

  const [dimensions, setDimensions] = useState<DimensionDraft[]>([
    makeDimension(),
    makeDimension(),
  ]);

  const { mutate: createSurvey, isPending: isCreating } = useCreateSurvey();
  const { mutate: updateSurvey, isPending: isUpdating } = useUpdateSurvey();
  const { mutate: setDimensions_, isPending: isSavingDims } = useSetSurveyDimensions();

  const isLoading = isCreating || isUpdating || isSavingDims;

  const handleNext = useCallback(async () => {
    setError(null);

    if (step === 0) {
      const err = validateBasics(basics);
      if (err) { setError(err); return; }

      if (surveyId) {
        updateSurvey(
          {
            surveyId,
            data: {
              name: basics.name.trim(),
              description: basics.description.trim() || undefined,
              tasksPerRespondent: basics.tasksPerRespondent,
            },
          },
          {
            onSuccess: () => setStep(1),
            onError: (e) => setError(String(e)),
          },
        );
      } else {
        createSurvey(
          {
            data: {
              name: basics.name.trim(),
              description: basics.description.trim() || undefined,
              tasksPerRespondent: basics.tasksPerRespondent,
            },
          },
          {
            onSuccess: (survey) => {
              setSurveyId(survey.id);
              setStep(1);
            },
            onError: (e) => setError(String(e)),
          },
        );
      }
    } else if (step === 1) {
      const err = validateDimensions(dimensions);
      if (err) { setError(err); return; }

      if (!surveyId) { setError("Erro interno: ID da pesquisa não encontrado."); return; }

      setDimensions_(
        {
          surveyId,
          data: {
            dimensions: dimensions.map((d) => ({
              key: d.key,
              displayName: d.displayName,
              isNumeric: d.isNumeric,
              levels: d.levels.map((l) => ({
                value: d.isNumeric ? Number(l.value) : l.value,
                label: l.label,
              })),
            })),
          },
        },
        {
          onSuccess: () => setStep(2),
          onError: (e) => setError(String(e)),
        },
      );
    } else if (step === 2) {
      if (!cardsGenerated) { setError("Gere os cartões antes de continuar."); return; }
      setStep(3);
    }
  }, [step, basics, dimensions, surveyId, cardsGenerated, createSurvey, updateSurvey, setDimensions_]);

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
      {/* Page header */}
      <div className="mb-8">
        <Link href="/" className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 mb-4">
          <ChevronLeft className="w-3.5 h-3.5" />
          Voltar ao Painel
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Nova Pesquisa</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure as dimensões, gere os cartões e compartilhe o link.
        </p>
      </div>

      <StepIndicator current={step} />

      {/* Step Content */}
      <div className="bg-card border border-border rounded-xl shadow-sm p-6 mb-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.2 }}
          >
            {step === 0 && (
              <Step1Basics draft={basics} onChange={setBasics} />
            )}
            {step === 1 && (
              <Step2Dimensions dimensions={dimensions} onChange={setDimensions} />
            )}
            {step === 2 && surveyId && (
              <Step3Generate
                dimensions={dimensions}
                surveyId={surveyId}
                onGenerated={(cards) => {
                  setGeneratedCards(cards);
                  setCardsGenerated(true);
                }}
              />
            )}
            {step === 3 && surveyId && (
              <Step4Done surveyId={surveyId} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Error */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl px-4 py-3 mb-4 text-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </motion.div>
      )}

      {/* Navigation */}
      {step < 3 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => { setError(null); setStep((s) => Math.max(0, s - 1)); }}
            disabled={step === 0}
            className={cn(
              "flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-medium border border-border transition-colors",
              step === 0
                ? "opacity-0 pointer-events-none"
                : "bg-white text-foreground hover:border-primary/40 hover:text-primary",
            )}
          >
            <ChevronLeft className="w-4 h-4" />
            Voltar
          </button>

          <button
            onClick={handleNext}
            disabled={isLoading}
            className={cn(
              "flex items-center gap-1.5 px-6 py-2.5 rounded-full text-sm font-semibold transition-all",
              "bg-primary text-white hover:bg-primary/90 active:scale-[0.99] shadow-sm",
              isLoading && "opacity-70 cursor-not-allowed",
            )}
          >
            {isLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Salvando...
              </>
            ) : step === 2 ? (
              <>
                Concluir
                <ChevronRight className="w-4 h-4" />
              </>
            ) : (
              <>
                Próximo
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}

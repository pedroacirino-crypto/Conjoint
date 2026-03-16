import { useState, useCallback } from "react";
import { useParams, Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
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
  Pencil,
  X,
  Plus,
  Trash2,
  RefreshCw,
  TriangleAlert,
  Send,
  Lock,
  FlaskRound,
  ToggleLeft,
  ToggleRight,
  RotateCcw,
  Download,
  Shuffle,
} from "lucide-react";
import {
  useGetSurvey,
  useListSurveyCards,
  useSetSurveyDimensions,
  useGenerateSurveyCards,
  useUpdateSurvey,
  useResetSurvey,
  useDeleteSurvey,
  getGetSurveyQueryKey,
  getListSurveyCardsQueryKey,
  getListSurveysQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import type { Dimension, SurveyCard } from "@workspace/api-client-react";

// ─── Draft types for editable dimensions ──────────────────────────────────────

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
  noRepeatInPairs: boolean;
  levels: LevelDraft[];
}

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
    noRepeatInPairs: false,
    levels: [
      { _id: uid(), value: "", label: "" },
      { _id: uid(), value: "", label: "" },
    ],
  };
}

function dimensionsToDraft(dimensions: Dimension[]): DimensionDraft[] {
  return dimensions.map((d) => ({
    _id: uid(),
    key: d.key,
    displayName: d.displayName,
    isNumeric: !!d.isNumeric,
    noRepeatInPairs: !!d.noRepeatInPairs,
    levels: (d.levels as Array<{ value: string | number; label: string }>).map((l) => ({
      _id: uid(),
      value: String(l.value),
      label: l.label,
    })),
  }));
}

function validateDimensions(dims: DimensionDraft[]): string | null {
  if (dims.length === 0) return "Adicione ao menos uma dimensão.";
  for (const d of dims) {
    if (!d.displayName.trim()) return "Todas as dimensões precisam de um nome.";
    if (!d.key.trim()) return "Todas as dimensões precisam de uma chave.";
    if (d.levels.length < 2)
      return `A dimensão "${d.displayName}" precisa de ao menos 2 níveis.`;
    for (const l of d.levels) {
      if (!String(l.value).trim())
        return `Preencha todos os valores da dimensão "${d.displayName}".`;
      if (!l.label.trim())
        return `Preencha todos os rótulos da dimensão "${d.displayName}".`;
    }
  }
  const keys = dims.map((d) => d.key);
  if (new Set(keys).size !== keys.length) return "Cada dimensão deve ter uma chave única.";
  return null;
}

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

type SurveyStatus = "draft" | "testing" | "published" | "active";

function statusMeta(status: string): { label: string; className: string; icon: React.ReactNode } {
  switch (status) {
    case "published":
    case "active":
      return {
        label: "Publicada",
        className: "bg-primary/10 text-primary border-primary/20",
        icon: <CircleDot className="w-3 h-3 animate-pulse" />,
      };
    case "testing":
      return {
        label: "Em teste",
        className: "bg-amber-50 text-amber-700 border-amber-200",
        icon: <FlaskRound className="w-3 h-3" />,
      };
    default:
      return {
        label: "Rascunho",
        className: "bg-muted text-muted-foreground border-border",
        icon: <CircleDot className="w-3 h-3" />,
      };
  }
}

function isEditable(status: string): boolean {
  return status !== "published" && status !== "active";
}

function StatusBadge({ status }: { status: string }) {
  const { label, className, icon } = statusMeta(status);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border", className)}>
      {icon}
      {label}
    </span>
  );
}

function StatBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-muted/30 border border-border rounded-xl p-4">
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className="text-xl font-bold text-foreground tabular-nums">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

// ─── Read-only Dimensions View ─────────────────────────────────────────────────

function DimensionsView({ dimensions }: { dimensions: Dimension[] }) {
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
                <div className="font-semibold text-sm text-foreground truncate">{dim.displayName}</div>
                <div className="text-xs text-muted-foreground font-mono">{dim.key}</div>
              </div>
              <div className="flex items-center gap-1.5">
                {!!dim.noRepeatInPairs && (
                  <span className="flex items-center gap-1 text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                    <ToggleRight className="w-3 h-3" />
                    Sem repetição em pares
                  </span>
                )}
                <span className="flex items-center gap-1 text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full border border-border">
                  {dim.isNumeric ? <><Hash className="w-3 h-3" />Numérico</> : <><Type className="w-3 h-3" />Texto</>}
                </span>
              </div>
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-2">
                {levels.map((level, li) => (
                  <div key={li} className="flex items-center gap-2 bg-muted/40 border border-border rounded-lg px-3 py-1.5">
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

// ─── Editable Dimension Card ───────────────────────────────────────────────────

function EditLevelRow({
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

function EditDimensionCard({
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
  const removeLevel = (i: number) =>
    onChange({ ...dim, levels: dim.levels.filter((_, idx) => idx !== i) });
  const addLevel = () =>
    onChange({ ...dim, levels: [...dim.levels, { _id: uid(), value: "", label: "" }] });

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
            const newKey =
              dim.key === "" || dim.key === slugify(dim.displayName)
                ? slugify(name)
                : dim.key;
            onChange({ ...dim, displayName: name, key: newKey });
          }}
          placeholder="Nome da dimensão (ex: Taxa de Processamento)"
          className="flex-1 bg-transparent font-semibold text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none"
        />
        {/* Tipo */}
        <div className="flex items-center gap-1 bg-muted rounded-lg p-0.5 shrink-0">
          <button
            onClick={() => onChange({ ...dim, isNumeric: false })}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
              !dim.isNumeric ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Type className="w-3 h-3" />Texto
          </button>
          <button
            onClick={() => onChange({ ...dim, isNumeric: true })}
            className={cn(
              "flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-all",
              dim.isNumeric ? "bg-white shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Hash className="w-3 h-3" />Número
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
      {/* Key + noRepeatInPairs */}
      <div className="px-4 pt-2 pb-2 flex items-center justify-between gap-2 border-b border-border/50">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Chave:</span>
          <input
            value={dim.key}
            onChange={(e) => onChange({ ...dim, key: slugify(e.target.value) })}
            placeholder="chave_unica"
            className="text-xs font-mono text-muted-foreground bg-transparent focus:outline-none focus:text-foreground border-b border-transparent focus:border-border transition"
          />
        </div>
        <button
          onClick={() => onChange({ ...dim, noRepeatInPairs: !dim.noRepeatInPairs })}
          title="Se ativado, as duas ofertas exibidas lado a lado nunca terão o mesmo valor nesta dimensão"
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border transition-all",
            dim.noRepeatInPairs
              ? "bg-primary/10 text-primary border-primary/30"
              : "bg-transparent text-muted-foreground border-border hover:border-primary/30 hover:text-foreground",
          )}
        >
          {dim.noRepeatInPairs ? (
            <ToggleRight className="w-3.5 h-3.5" />
          ) : (
            <ToggleLeft className="w-3.5 h-3.5" />
          )}
          Não repetir em pares
        </button>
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
              <EditLevelRow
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

// ─── Edit Dimensions Panel ─────────────────────────────────────────────────────

function EditDimensionsPanel({
  surveyId,
  initial,
  hasResponses,
  onCancel,
  onSaved,
}: {
  surveyId: number;
  initial: DimensionDraft[];
  hasResponses: boolean;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [dims, setDims] = useState<DimensionDraft[]>(initial);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"edit" | "generating">("edit");
  const [genCount, setGenCount] = useState<number | null>(null);

  const { mutate: saveDims, isPending: isSaving } = useSetSurveyDimensions();
  const { mutate: generateCards, isPending: isGenerating } = useGenerateSurveyCards();
  const queryClient = useQueryClient();

  const totalCards = calcCardCount(dims);

  const addDimension = () => setDims((d) => [...d, makeDimension()]);
  const removeDimension = (id: string) => setDims((d) => d.filter((x) => x._id !== id));
  const updateDimension = (id: string, updated: DimensionDraft) =>
    setDims((d) => d.map((x) => (x._id === id ? updated : x)));

  const handleSaveAndGenerate = useCallback(() => {
    setError(null);
    const err = validateDimensions(dims);
    if (err) { setError(err); return; }

    saveDims(
      {
        surveyId,
        data: {
          dimensions: dims.map((d) => ({
            key: d.key,
            displayName: d.displayName,
            isNumeric: d.isNumeric,
            noRepeatInPairs: d.noRepeatInPairs,
            levels: d.levels.map((l) => ({
              value: d.isNumeric ? Number(l.value) : l.value,
              label: l.label,
            })),
          })),
        },
      },
      {
        onSuccess: () => {
          setPhase("generating");
          generateCards(
            { surveyId },
            {
              onSuccess: (result) => {
                setGenCount(result.count);
                queryClient.invalidateQueries({ queryKey: getGetSurveyQueryKey(surveyId) });
                queryClient.invalidateQueries({ queryKey: getListSurveyCardsQueryKey(surveyId) });
                onSaved();
              },
              onError: (e) => {
                setPhase("edit");
                setError(`Erro ao gerar cartões: ${String(e)}`);
              },
            },
          );
        },
        onError: (e) => setError(`Erro ao salvar dimensões: ${String(e)}`),
      },
    );
  }, [dims, surveyId, saveDims, generateCards, queryClient, onSaved]);

  const isLoading = isSaving || isGenerating;

  return (
    <div className="space-y-4">
      {/* Warning when has responses */}
      {hasResponses && (
        <div className="flex items-start gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 text-sm text-yellow-800">
          <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-yellow-600" />
          <p>
            Esta pesquisa já tem respostas coletadas. Alterar as dimensões e regenerar os cartões
            irá <strong>invalidar as análises anteriores</strong>.
          </p>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">Configure cada atributo e seus níveis.</p>
        </div>
        <div className="text-right shrink-0 ml-4">
          <div className="text-xs text-muted-foreground">Cartões a gerar</div>
          <div className="text-2xl font-bold text-primary tabular-nums">{totalCards}</div>
          <div className="text-xs text-muted-foreground">
            {dims.map((d) => Math.max(d.levels.length, 1)).join(" × ")}
          </div>
        </div>
      </div>

      {/* Dimension cards */}
      <AnimatePresence mode="popLayout">
        {dims.map((dim, i) => (
          <EditDimensionCard
            key={dim._id}
            dim={dim}
            index={i}
            totalDims={dims.length}
            onChange={(updated) => updateDimension(dim._id, updated)}
            onRemove={() => removeDimension(dim._id)}
          />
        ))}
      </AnimatePresence>

      {/* Add dimension */}
      <button
        onClick={addDimension}
        className="w-full py-3 border-2 border-dashed border-primary/30 rounded-xl text-sm text-primary font-medium hover:border-primary/60 hover:bg-primary/5 transition-colors flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Adicionar dimensão
      </button>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 bg-destructive/10 border border-destructive/20 text-destructive rounded-xl px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Footer actions */}
      <div className="flex items-center justify-between pt-2 border-t border-border">
        <button
          onClick={onCancel}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium border border-border bg-white text-foreground hover:border-primary/40 hover:text-primary transition-colors disabled:opacity-50"
        >
          <X className="w-4 h-4" />
          Cancelar
        </button>

        <button
          onClick={handleSaveAndGenerate}
          disabled={isLoading || totalCards === 0}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all shadow-sm",
            "bg-primary text-white hover:bg-primary/90 active:scale-[0.99]",
            (isLoading || totalCards === 0) && "opacity-60 cursor-not-allowed",
          )}
        >
          {phase === "generating" ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Gerando {totalCards} cartões...
            </>
          ) : isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Salvando dimensões...
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              Salvar e Gerar {totalCards} Cartões
            </>
          )}
        </button>
      </div>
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
          Nenhum cartão gerado ainda. Edite as dimensões e clique em{" "}
          <strong>Salvar e Gerar Cartões</strong>.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">{total}</span> cartões (produto cartesiano)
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
              const levelsMap = Object.fromEntries(
                dimensions.map((d) => {
                  const lvls = d.levels as Array<{ value: string | number; label: string }>;
                  const rawVal = card.attributes[d.key];
                  const match = lvls.find((l) => String(l.value) === String(rawVal));
                  return [d.key, match ? match.label : String(rawVal ?? "—")];
                }),
              );
              return (
                <tr key={card.id} className={cn("hover:bg-muted/20", i % 2 === 0 && "bg-white")}>
                  <td className="px-3 py-2 text-muted-foreground font-mono">
                    {page * PAGE_SIZE + i + 1}
                  </td>
                  {dimensions.map((d) => (
                    <td key={d.key} className="px-3 py-2 font-medium text-foreground">
                      {levelsMap[d.key]}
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
  const [editMode, setEditMode] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: survey, isLoading, isError } = useGetSurvey(surveyId);
  const { mutate: updateSurvey } = useUpdateSurvey();
  const { mutate: resetSurveyMutation } = useResetSurvey();
  const { mutate: deleteSurveyMutation, isPending: isDeleting } = useDeleteSurvey({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListSurveysQueryKey() });
        navigate("/");
      },
    },
  });
  const dimensions = (survey?.dimensions ?? []) as Dimension[];
  const surveyLink = useSurveyLink(surveyId);
  const hasResponses = (survey?.totalChoices ?? 0) > 0;
  const canEdit = survey ? isEditable(survey.status) : false;

  const enterEditMode = () => {
    setTab("dimensions");
    setEditMode(true);
  };

  const exitEditMode = () => setEditMode(false);

  const handlePublish = () => {
    if (!survey) return;
    setIsPublishing(true);
    updateSurvey(
      { surveyId, data: { name: survey.name, status: "published" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSurveyQueryKey(surveyId) });
          setIsPublishing(false);
        },
        onError: () => setIsPublishing(false),
      },
    );
  };

  const handleReset = () => {
    setIsResetting(true);
    setConfirmReset(false);
    resetSurveyMutation(
      { surveyId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetSurveyQueryKey(surveyId) });
          queryClient.invalidateQueries({ queryKey: getListSurveyCardsQueryKey(surveyId) });
          setIsResetting(false);
          setEditMode(false);
        },
        onError: () => setIsResetting(false),
      },
    );
  };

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
        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
          <StatusBadge status={survey.status} />
          {!editMode && canEdit && (
            <button
              onClick={enterEditMode}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
            >
              <Pencil className="w-3.5 h-3.5" />
              Editar dimensões
            </button>
          )}
          {!editMode && survey.status === "testing" && (survey.cardCount ?? 0) > 0 && (
            <button
              onClick={handlePublish}
              disabled={isPublishing}
              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {isPublishing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              Publicar pesquisa
            </button>
          )}
          {!editMode && !canEdit && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground px-3 py-1.5 rounded-lg border border-border bg-muted/30">
              <Lock className="w-3.5 h-3.5" />
              Edição bloqueada
            </span>
          )}
          {!editMode && !confirmReset && (
            <button
              onClick={() => setConfirmReset(true)}
              disabled={isResetting}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-destructive/40 hover:text-destructive transition-colors text-muted-foreground disabled:opacity-50"
            >
              {isResetting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCcw className="w-3.5 h-3.5" />
              )}
              Reiniciar pesquisa
            </button>
          )}
          {!editMode && confirmReset && (
            <div className="flex items-center gap-1.5 bg-destructive/5 border border-destructive/20 rounded-lg px-3 py-1.5">
              <TriangleAlert className="w-3.5 h-3.5 text-destructive shrink-0" />
              <span className="text-xs text-destructive font-medium">Apagar todas as respostas?</span>
              <button
                onClick={handleReset}
                className="text-xs font-semibold text-white bg-destructive hover:bg-destructive/90 px-2 py-0.5 rounded-md transition-colors"
              >
                Sim, reiniciar
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="text-xs font-medium text-muted-foreground hover:text-foreground px-2 py-0.5 rounded-md transition-colors"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Delete survey */}
          {!editMode && !confirmDelete && (
            <button
              onClick={() => setConfirmDelete(true)}
              disabled={isDeleting}
              className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-border bg-white hover:border-destructive/40 hover:text-destructive transition-colors text-muted-foreground disabled:opacity-50"
            >
              {isDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" />
              )}
              Excluir pesquisa
            </button>
          )}
          {!editMode && confirmDelete && (
            <div className="flex items-center gap-1.5 bg-destructive/5 border border-destructive/20 rounded-lg px-3 py-1.5">
              <TriangleAlert className="w-3.5 h-3.5 text-destructive shrink-0" />
              <span className="text-xs text-destructive font-medium">Excluir permanentemente?</span>
              <button
                onClick={() => deleteSurveyMutation({ surveyId })}
                disabled={isDeleting}
                className="text-xs font-semibold text-white bg-destructive hover:bg-destructive/90 px-2 py-0.5 rounded-md transition-colors disabled:opacity-60"
              >
                {isDeleting ? "Excluindo…" : "Sim, excluir"}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="text-xs font-medium text-muted-foreground hover:text-foreground px-2 py-0.5 rounded-md transition-colors"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <StatBox label="Respostas" value={String(survey.totalChoices ?? 0)} sub="comparações registradas" />
        <StatBox label="Dimensões" value={String(dimensions.length)} sub="atributos configurados" />
        <StatBox label="Cartões" value={String(survey.cardCount ?? 0)} sub="produto cartesiano" />
        <StatBox label="Tarefas/respondente" value={String(survey.tasksPerRespondent)} sub="comparações por sessão" />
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

      {/* Analysis actions */}
      {hasResponses && (
        <div className="flex flex-wrap gap-2 mb-6">
          <Link
            href={`/surveys/${surveyId}/analysis`}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Ver Resultados
          </Link>
          <Link
            href={`/surveys/${surveyId}/simulator`}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            Abrir Simulador
          </Link>
          <a
            href={`/api/surveys/${surveyId}/export`}
            download
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <Download className="w-3.5 h-3.5" />
            Baixar dados (.csv)
          </a>
        </div>
      )}

      {/* Diagnostics link — available whenever cards exist */}
      {(survey?.cardCount ?? 0) > 0 && (
        <div className="mb-6">
          <Link
            href={`/surveys/${surveyId}/diagnostics`}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-4 py-2 rounded-lg border border-dashed border-border bg-white hover:border-primary/40 hover:text-primary transition-colors text-muted-foreground"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Diagnóstico de Aleatoriedade
          </Link>
        </div>
      )}

      {/* Tabs — hidden in edit mode */}
      {!editMode && (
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
      )}

      {/* Edit mode label */}
      {editMode && (
        <div className="flex items-center gap-2 mb-6">
          <div className="flex-1 h-px bg-border" />
          <span className="text-xs font-semibold text-primary uppercase tracking-wide px-2">
            Modo de edição
          </span>
          <div className="flex-1 h-px bg-border" />
        </div>
      )}

      {/* Content */}
      <AnimatePresence mode="wait">
        {editMode ? (
          <motion.div
            key="edit"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <EditDimensionsPanel
              surveyId={surveyId}
              initial={dimensionsToDraft(dimensions)}
              hasResponses={hasResponses}
              onCancel={exitEditMode}
              onSaved={exitEditMode}
            />
          </motion.div>
        ) : (
          <motion.div
            key="view"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {tab === "dimensions" && <DimensionsView dimensions={dimensions} />}
            {tab === "cards" && <CardsSection surveyId={surveyId} dimensions={dimensions} />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

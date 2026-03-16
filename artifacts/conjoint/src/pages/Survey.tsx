import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  RefreshCw,
  AlertCircle,
  PartyPopper,
  ArrowRight,
} from "lucide-react";
import { useGetSurvey, useSurveyOffers, useSubmitSurveyChoice } from "@/hooks/use-conjoint";
import { cn } from "@/lib/utils";
import type { SurveyCard, Dimension } from "@workspace/api-client-react";
import { Link, useSearch } from "wouter";

function getOrCreateSessionId(surveyId: number): string {
  const key = `conjoint_session_${surveyId}`;
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}

function pairKey(idA: number, idB: number): string {
  return `${Math.min(idA, idB)}-${Math.max(idA, idB)}`;
}

// ─── Attribute display helpers ─────────────────────────────────────────────────

function getLevelLabel(
  key: string,
  value: string | number,
  dimensions: Dimension[],
): string {
  const dim = dimensions.find((d) => d.key === key);
  if (!dim) return String(value);
  const levels = dim.levels as Array<{ value: string | number; label: string }>;
  const match = levels.find((l) => String(l.value) === String(value));
  return match ? match.label : String(value);
}

// ─── Completion Screen ─────────────────────────────────────────────────────────

function CompletionScreen({ total }: { total: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4"
    >
      <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-5">
        <PartyPopper className="w-10 h-10" />
      </div>
      <h1 className="text-3xl font-bold text-foreground mb-3">Pesquisa concluída!</h1>
      <p className="text-muted-foreground text-base max-w-md mb-2">
        Você completou todas as{" "}
        <strong className="text-foreground">{total} comparações</strong>. Muito obrigado
        pela sua participação!
      </p>
      <p className="text-muted-foreground text-sm mb-8">
        Suas respostas foram salvas e contribuirão para a análise de preferências.
      </p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href="/analysis"
          className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-primary text-white font-semibold hover:bg-primary/90 transition-colors shadow-sm"
        >
          Ver Resultados
          <ArrowRight className="w-4 h-4" />
        </Link>
        <button
          onClick={() => {
            const surveyId = new URLSearchParams(window.location.search).get("s") || "1";
            sessionStorage.removeItem(`conjoint_session_${surveyId}`);
            window.location.reload();
          }}
          className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white border border-border text-foreground font-semibold hover:border-primary/40 hover:text-primary transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Nova Sessão
        </button>
      </div>
    </motion.div>
  );
}

// ─── Offer Card ────────────────────────────────────────────────────────────────

interface OfferCardProps {
  label: string;
  card: SurveyCard;
  dimensions: Dimension[];
  onSelect: () => void;
  isSelected: boolean;
  isRejected: boolean;
  isDisabled: boolean;
}

function OfferCard({
  label,
  card,
  dimensions,
  onSelect,
  isSelected,
  isRejected,
  isDisabled,
}: OfferCardProps) {
  return (
    <motion.div
      layout
      animate={{
        scale: isSelected ? 1.02 : isRejected ? 0.97 : 1,
        opacity: isRejected ? 0.45 : 1,
      }}
      transition={{ duration: 0.25 }}
      className={cn(
        "flex-1 max-w-sm w-full mx-auto rounded-xl border-2 transition-all duration-200 overflow-hidden flex flex-col bg-card",
        isSelected
          ? "border-primary shadow-lg"
          : isRejected
            ? "border-border"
            : "border-border hover:border-primary/50 hover:shadow-md cursor-pointer",
      )}
      onClick={!isDisabled ? onSelect : undefined}
    >
      {/* Card Header */}
      <div
        className={cn(
          "px-5 py-3.5 flex items-center justify-between border-b border-border",
          isSelected ? "bg-primary/8" : "bg-muted/30",
        )}
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold",
              isSelected
                ? "bg-primary text-white"
                : "bg-muted-foreground/15 text-muted-foreground",
            )}
          >
            {label}
          </span>
          <span className="font-semibold text-sm text-foreground">Oferta {label}</span>
        </div>
        {isSelected && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="flex items-center gap-1 text-xs font-semibold text-primary"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Selecionada
          </motion.span>
        )}
      </div>

      {/* Dynamic Attributes */}
      <div className="p-5 flex-1 space-y-3.5">
        {dimensions.map((dim, idx) => {
          const rawValue = card.attributes[dim.key];
          const displayLabel = getLevelLabel(dim.key, rawValue, dimensions);
          const isFirst = idx === 0;

          if (isFirst) {
            return (
              <div
                key={dim.key}
                className="bg-muted/40 rounded-lg p-3.5 flex items-center justify-between border border-border/50"
              >
                <span className="text-muted-foreground text-xs">{dim.displayName}</span>
                <span className="text-2xl font-bold text-foreground tabular-nums">
                  {displayLabel}
                </span>
              </div>
            );
          }

          return (
            <AttributeRow
              key={dim.key}
              label={dim.displayName}
              value={<span className="font-semibold text-xs text-foreground">{displayLabel}</span>}
            />
          );
        })}
      </div>

      {/* CTA */}
      <div className="px-5 pb-5">
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (!isDisabled) onSelect();
          }}
          disabled={isDisabled}
          className={cn(
            "w-full py-3 rounded-full font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2",
            isSelected
              ? "bg-primary text-white cursor-default"
              : isRejected
                ? "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                : "bg-foreground text-background hover:opacity-90 active:scale-95",
          )}
        >
          {isSelected ? (
            <>
              <CheckCircle2 className="w-4 h-4" />
              Escolhida!
            </>
          ) : (
            <>Escolher Oferta {label}</>
          )}
        </button>
      </div>
    </motion.div>
  );
}

function AttributeRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground text-xs truncate min-w-0 mr-3">{label}</span>
      <div className="shrink-0">{value}</div>
    </div>
  );
}

function OfferCardSkeleton() {
  return (
    <div className="flex-1 max-w-sm w-full mx-auto bg-card rounded-xl border-2 border-border overflow-hidden animate-pulse">
      <div className="px-5 py-3.5 border-b border-border bg-muted/30 flex items-center gap-2">
        <div className="w-7 h-7 bg-muted rounded-full" />
        <div className="h-4 w-20 bg-muted rounded" />
      </div>
      <div className="p-5 space-y-3.5">
        <div className="bg-muted/40 rounded-lg p-3.5 flex items-center justify-between">
          <div className="h-3 w-28 bg-muted rounded" />
          <div className="h-7 w-14 bg-muted rounded" />
        </div>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-center justify-between py-2 border-b border-border/40"
          >
            <div className="h-3 w-24 bg-muted rounded" />
            <div className="h-3 w-16 bg-muted rounded" />
          </div>
        ))}
      </div>
      <div className="px-5 pb-5">
        <div className="w-full h-10 bg-muted rounded-full" />
      </div>
    </div>
  );
}

// ─── Main Survey Component ─────────────────────────────────────────────────────

export function Survey() {
  // Read survey ID from ?s= query param (defaults to 1)
  const search = useSearch();
  const params = new URLSearchParams(search);
  const surveyId = parseInt(params.get("s") || "1", 10);

  const sessionId = useRef(getOrCreateSessionId(surveyId)).current;

  const [seenPairs, setSeenPairs] = useState<Set<string>>(new Set());
  const [sessionCount, setSessionCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [selectedSide, setSelectedSide] = useState<"A" | "B" | null>(null);

  const seenStr = [...seenPairs].join(",");

  const { data: surveyDetail, isLoading: isSurveyLoading } = useGetSurvey(surveyId);
  const dimensions = (surveyDetail?.dimensions ?? []) as Dimension[];
  const maxTasks = surveyDetail?.tasksPerRespondent ?? 10;

  const {
    data: pairData,
    isLoading,
    isError,
    refetch,
    isFetching,
  } = useSurveyOffers(surveyId, seenStr);

  useEffect(() => {
    if (!isFetching) setSelectedSide(null);
  }, [isFetching]);

  const { mutate: submitChoice, isPending: isSubmitting } = useSubmitSurveyChoice(surveyId);

  const handleSelect = (side: "A" | "B") => {
    if (!pairData || isSubmitting || isComplete) return;
    setSelectedSide(side);

    const { cardA, cardB } = pairData;
    const chosenCardId = side === "A" ? cardA.id : cardB.id;

    const payload = {
      sessionId,
      cardAId: cardA.id,
      cardBId: cardB.id,
      chosenCardId,
    };

    setTimeout(() => {
      submitChoice(
        { surveyId, data: payload },
        {
          onSuccess: (data) => {
            setSeenPairs((prev) => new Set([...prev, pairKey(cardA.id, cardB.id)]));
            setSessionCount(data.sessionCount);
            if (data.isComplete) {
              setIsComplete(true);
            } else {
              refetch();
            }
          },
        },
      );
    }, 500);
  };

  if (isComplete) return <CompletionScreen total={maxTasks} />;

  if (isError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-4">
        <div className="w-14 h-14 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold mb-2">Erro ao carregar ofertas</h2>
        <p className="text-muted-foreground mb-6 text-sm">
          Não foi possível gerar um novo par de ofertas. Verifique se a pesquisa tem cartões gerados.
        </p>
        <button
          onClick={() => refetch()}
          className="px-6 py-2.5 rounded-full bg-primary text-white font-medium hover:bg-primary/90 transition-colors"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  const progress = (sessionCount / maxTasks) * 100;
  const surveyName = surveyDetail?.name ?? "Pesquisa";

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
          Qual oferta você prefere?
        </h1>
        {!isSurveyLoading && (
          <p className="text-xs text-muted-foreground/60 mb-1">{surveyName}</p>
        )}
        <p className="text-muted-foreground text-sm max-w-lg mx-auto">
          Analise as características de cada plano e escolha a opção que faria mais sentido para
          o seu negócio.
        </p>
      </div>

      {/* Progress */}
      <div className="mb-8 max-w-sm mx-auto">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span className="font-medium">Progresso</span>
          <span className="font-semibold text-foreground">
            {sessionCount} / {maxTasks}
          </span>
        </div>
        <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        </div>
        <div className="flex justify-between mt-2">
          {Array.from({ length: maxTasks }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-colors duration-300",
                i < sessionCount ? "bg-primary" : "bg-muted-foreground/25",
              )}
            />
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="relative min-h-[460px]">
        {isLoading || isFetching ? (
          <div className="flex flex-col md:flex-row gap-5 justify-center items-stretch">
            <OfferCardSkeleton />
            <div className="hidden md:flex items-center justify-center">
              <div className="text-muted-foreground/30 font-bold text-lg px-2">VS</div>
            </div>
            <OfferCardSkeleton />
          </div>
        ) : pairData ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${pairData.cardA.id}-${pairData.cardB.id}-${sessionCount}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
              transition={{ duration: 0.3 }}
              className="flex flex-col md:flex-row gap-5 justify-center items-stretch"
            >
              <OfferCard
                label="A"
                card={pairData.cardA}
                dimensions={dimensions}
                onSelect={() => handleSelect("A")}
                isSelected={selectedSide === "A"}
                isRejected={selectedSide === "B"}
                isDisabled={isSubmitting || selectedSide !== null}
              />

              <div className="hidden md:flex flex-col items-center justify-center gap-2 px-1 shrink-0">
                <div className="w-px flex-1 bg-border" />
                <div className="bg-card border border-border rounded-full w-9 h-9 flex items-center justify-center text-xs font-bold text-muted-foreground shadow-sm">
                  VS
                </div>
                <div className="w-px flex-1 bg-border" />
              </div>

              <div className="flex md:hidden items-center justify-center py-1">
                <div className="flex items-center gap-3 text-muted-foreground/50">
                  <div className="h-px w-10 bg-border" />
                  <span className="font-bold text-xs">VS</span>
                  <div className="h-px w-10 bg-border" />
                </div>
              </div>

              <OfferCard
                label="B"
                card={pairData.cardB}
                dimensions={dimensions}
                onSelect={() => handleSelect("B")}
                isSelected={selectedSide === "B"}
                isRejected={selectedSide === "A"}
                isDisabled={isSubmitting || selectedSide !== null}
              />
            </motion.div>
          </AnimatePresence>
        ) : null}
      </div>
    </div>
  );
}

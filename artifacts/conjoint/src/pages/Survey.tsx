import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  CreditCard,
  Banknote,
  CalendarDays,
  RefreshCw,
  AlertCircle,
  PartyPopper,
  ArrowRight,
  Check,
  X,
} from "lucide-react";
import { useConjointOffers, useSubmitChoice } from "@/hooks/use-conjoint";
import { formatCurrency, formatPercentage, cn } from "@/lib/utils";
import type { Offer } from "@workspace/api-client-react";
import { Link } from "wouter";

const MAX_TASKS = 10;

function getOrCreateSessionId(): string {
  const key = "conjoint_session_id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}

function CompletionScreen() {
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
      <h1 className="text-3xl font-bold text-foreground mb-3">
        Pesquisa concluída!
      </h1>
      <p className="text-muted-foreground text-base max-w-md mb-2">
        Você completou todas as <strong className="text-foreground">10 comparações</strong>. Muito obrigado pela sua participação!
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
            sessionStorage.removeItem("conjoint_session_id");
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

export function Survey() {
  const sessionId = useRef(getOrCreateSessionId()).current;
  const { data: offersData, isLoading, isError, refetch, isFetching } = useConjointOffers();
  const { mutate: submitChoice, isPending: isSubmitting } = useSubmitChoice();

  const [sessionCount, setSessionCount] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  const [selectedSide, setSelectedSide] = useState<"A" | "B" | null>(null);

  useEffect(() => {
    if (!isFetching) setSelectedSide(null);
  }, [isFetching]);

  const handleSelect = (choice: "A" | "B") => {
    if (!offersData || isSubmitting || isComplete) return;
    setSelectedSide(choice);

    const payload = {
      sessionId,
      priceRateA: offersData.offerA.priceRate,
      settlementA: offersData.offerA.settlementSpeed,
      posA: offersData.offerA.posDevice,
      monthlyFeeA: offersData.offerA.monthlyFee,
      priceRateB: offersData.offerB.priceRate,
      settlementB: offersData.offerB.settlementSpeed,
      posB: offersData.offerB.posDevice,
      monthlyFeeB: offersData.offerB.monthlyFee,
      choice,
    };

    setTimeout(() => {
      submitChoice({ data: payload }, {
        onSuccess: (data) => {
          setSessionCount(data.sessionCount);
          if (data.isComplete) {
            setIsComplete(true);
          }
        },
      });
    }, 500);
  };

  if (isComplete) return <CompletionScreen />;

  if (isError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-4">
        <div className="w-14 h-14 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold mb-2">Erro ao carregar ofertas</h2>
        <p className="text-muted-foreground mb-6 text-sm">Não foi possível gerar um novo par de ofertas.</p>
        <button
          onClick={() => refetch()}
          className="px-6 py-2.5 rounded-full bg-primary text-white font-medium hover:bg-primary/90 transition-colors"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  const progress = (sessionCount / MAX_TASKS) * 100;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
          Qual oferta você prefere?
        </h1>
        <p className="text-muted-foreground text-sm max-w-lg mx-auto">
          Analise as características de cada plano e escolha a opção que faria mais sentido para o seu negócio.
        </p>
      </div>

      {/* Progress */}
      <div className="mb-8 max-w-sm mx-auto">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span className="font-medium">Progresso</span>
          <span className="font-semibold text-foreground">{sessionCount} / {MAX_TASKS}</span>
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
          {Array.from({ length: MAX_TASKS }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-1.5 h-1.5 rounded-full transition-colors duration-300",
                i < sessionCount ? "bg-primary" : "bg-muted-foreground/25"
              )}
            />
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="relative min-h-[460px]">
        {isLoading ? (
          <div className="flex flex-col md:flex-row gap-5 justify-center items-stretch">
            <OfferCardSkeleton />
            <div className="hidden md:flex items-center justify-center">
              <div className="text-muted-foreground/30 font-bold text-lg px-2">VS</div>
            </div>
            <OfferCardSkeleton />
          </div>
        ) : offersData ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${offersData.offerA.priceRate}-${offersData.offerB.priceRate}-${sessionCount}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
              transition={{ duration: 0.3 }}
              className="flex flex-col md:flex-row gap-5 justify-center items-stretch"
            >
              <OfferCard
                label="A"
                offer={offersData.offerA}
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
                offer={offersData.offerB}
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

interface OfferCardProps {
  label: string;
  offer: Offer;
  onSelect: () => void;
  isSelected: boolean;
  isRejected: boolean;
  isDisabled: boolean;
}

function OfferCard({ label, offer, onSelect, isSelected, isRejected, isDisabled }: OfferCardProps) {
  const isIncluded = offer.posDevice === "included";
  const isD0 = offer.settlementSpeed === "D0";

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
            : "border-border hover:border-primary/50 hover:shadow-md cursor-pointer"
      )}
      onClick={!isDisabled ? onSelect : undefined}
    >
      {/* Card Header */}
      <div
        className={cn(
          "px-5 py-3.5 flex items-center justify-between border-b border-border",
          isSelected ? "bg-primary/8" : "bg-muted/30"
        )}
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold",
              isSelected
                ? "bg-primary text-white"
                : "bg-muted-foreground/15 text-muted-foreground"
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

      {/* Attributes */}
      <div className="p-5 flex-1 space-y-3.5">
        {/* Taxa — hero highlight */}
        <div className="bg-muted/40 rounded-lg p-3.5 flex items-center justify-between border border-border/50">
          <div className="flex items-center gap-2 text-muted-foreground text-xs">
            <Banknote className="w-4 h-4 shrink-0" />
            <span>Taxa de Processamento</span>
          </div>
          <span className="text-2xl font-bold text-foreground tabular-nums">
            {formatPercentage(offer.priceRate)}
          </span>
        </div>

        {/* Recebimento */}
        <AttributeRow
          icon={<CalendarDays className={cn("w-4 h-4 shrink-0", isD0 ? "text-primary" : "text-muted-foreground")} />}
          label="Recebimento"
          value={
            <span className={cn("font-semibold text-xs", isD0 ? "text-primary" : "text-foreground")}>
              {isD0 ? "Mesmo dia (D0)" : "Próximo dia útil (D1)"}
            </span>
          }
          badge={isD0 ? <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Rápido</span> : null}
        />

        {/* Maquininha POS */}
        <AttributeRow
          icon={<CreditCard className={cn("w-4 h-4 shrink-0", isIncluded ? "text-primary" : "text-muted-foreground")} />}
          label="Maquininha (POS)"
          value={
            <span className={cn("flex items-center gap-1 font-semibold text-xs", isIncluded ? "text-primary" : "text-muted-foreground")}>
              {isIncluded
                ? <><Check className="w-3 h-3" />Inclusa</>
                : <><X className="w-3 h-3" />Não Inclusa</>
              }
            </span>
          }
        />

        {/* Mensalidade */}
        <AttributeRow
          icon={<RefreshCw className="w-4 h-4 shrink-0 text-muted-foreground" />}
          label="Mensalidade"
          value={
            <span className="font-bold text-xs text-foreground">
              {offer.monthlyFee === 0
                ? <span className="text-primary font-bold">Gratuita</span>
                : formatCurrency(offer.monthlyFee)
              }
            </span>
          }
        />
      </div>

      {/* CTA */}
      <div className="px-5 pb-5">
        <button
          onClick={(e) => { e.stopPropagation(); if (!isDisabled) onSelect(); }}
          disabled={isDisabled}
          className={cn(
            "w-full py-3 rounded-full font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2",
            isSelected
              ? "bg-primary text-white cursor-default"
              : isRejected
                ? "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
                : "bg-foreground text-background hover:opacity-90 active:scale-95"
          )}
        >
          {isSelected ? (
            <><CheckCircle2 className="w-4 h-4" />Escolhida!</>
          ) : (
            <>Escolher Oferta {label}</>
          )}
        </button>
      </div>
    </motion.div>
  );
}

function AttributeRow({ icon, label, value, badge }: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
      <div className="flex items-center gap-1.5 text-muted-foreground text-xs min-w-0">
        {icon}
        <span className="truncate">{label}</span>
        {badge}
      </div>
      <div className="ml-3 shrink-0">{value}</div>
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
        {[0, 1, 2].map(i => (
          <div key={i} className="flex items-center justify-between py-2 border-b border-border/40">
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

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
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
      className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4"
    >
      <div className="w-24 h-24 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6 shadow-lg shadow-primary/10">
        <PartyPopper className="w-12 h-12" />
      </div>
      <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
        Pesquisa concluída!
      </h1>
      <p className="text-muted-foreground text-lg max-w-lg mb-2">
        Você completou todas as <strong className="text-foreground">10 comparações</strong>. Muito obrigado pela sua participação!
      </p>
      <p className="text-muted-foreground text-sm mb-10">
        Suas respostas foram salvas e contribuirão para a análise de preferências.
      </p>
      <div className="flex flex-col sm:flex-row gap-4">
        <Link
          href="/analysis"
          className="inline-flex items-center gap-2 px-8 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors shadow-md shadow-primary/20"
        >
          Ver Resultados
          <ArrowRight className="w-4 h-4" />
        </Link>
        <button
          onClick={() => {
            sessionStorage.removeItem("conjoint_session_id");
            window.location.reload();
          }}
          className="inline-flex items-center gap-2 px-8 py-3 bg-muted text-foreground rounded-xl font-semibold hover:bg-muted/80 transition-colors"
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
        <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Erro ao carregar ofertas</h2>
        <p className="text-muted-foreground mb-6">Não foi possível gerar um novo par de ofertas.</p>
        <button
          onClick={() => refetch()}
          className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  const progress = (sessionCount / MAX_TASKS) * 100;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16">
      {/* Header */}
      <div className="text-center mb-10">
        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-3">
          Qual oferta você prefere?
        </h1>
        <p className="text-muted-foreground max-w-xl mx-auto">
          Analise as características de cada plano e escolha a opção que faria mais sentido para o seu negócio.
        </p>
      </div>

      {/* Progress Bar */}
      <div className="mb-10 max-w-md mx-auto">
        <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
          <span className="font-medium">Progresso</span>
          <span className="font-bold text-foreground">{sessionCount} / {MAX_TASKS}</span>
        </div>
        <div className="w-full h-2.5 bg-muted rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-primary rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          />
        </div>
        <div className="flex justify-between mt-1.5">
          {Array.from({ length: MAX_TASKS }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "w-2 h-2 rounded-full transition-colors duration-300",
                i < sessionCount ? "bg-primary" : "bg-muted-foreground/30"
              )}
            />
          ))}
        </div>
      </div>

      {/* Cards */}
      <div className="relative min-h-[480px]">
        {isLoading ? (
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 justify-center items-stretch">
            <OfferCardSkeleton />
            <div className="hidden md:flex items-center justify-center">
              <div className="text-muted-foreground/40 font-bold text-xl italic px-2">VS</div>
            </div>
            <OfferCardSkeleton />
          </div>
        ) : offersData ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${offersData.offerA.priceRate}-${offersData.offerB.priceRate}-${sessionCount}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
              transition={{ duration: 0.35 }}
              className="flex flex-col md:flex-row gap-6 md:gap-4 justify-center items-stretch"
            >
              <OfferCard
                label="A"
                offer={offersData.offerA}
                onSelect={() => handleSelect("A")}
                isSelected={selectedSide === "A"}
                isRejected={selectedSide === "B"}
                isDisabled={isSubmitting || selectedSide !== null}
              />

              <div className="hidden md:flex flex-col items-center justify-center gap-2 px-2 shrink-0">
                <div className="w-px flex-1 bg-border" />
                <div className="bg-muted border border-border rounded-full w-10 h-10 flex items-center justify-center text-sm font-bold text-muted-foreground shadow-sm">
                  VS
                </div>
                <div className="w-px flex-1 bg-border" />
              </div>

              <div className="flex md:hidden items-center justify-center py-2">
                <div className="flex items-center gap-3 text-muted-foreground/60">
                  <div className="h-px w-12 bg-border" />
                  <span className="font-bold text-sm">VS</span>
                  <div className="h-px w-12 bg-border" />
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
        "flex-1 max-w-sm w-full mx-auto rounded-2xl border-2 transition-all duration-200 overflow-hidden",
        "flex flex-col bg-card",
        isSelected
          ? "border-primary shadow-xl shadow-primary/15"
          : isRejected
            ? "border-border"
            : "border-border hover:border-primary/40 hover:shadow-lg cursor-pointer"
      )}
      onClick={!isDisabled ? onSelect : undefined}
    >
      {/* Card Header */}
      <div
        className={cn(
          "px-6 py-4 flex items-center justify-between border-b border-border",
          isSelected ? "bg-primary/5" : "bg-muted/40"
        )}
      >
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
              isSelected
                ? "bg-primary text-primary-foreground"
                : "bg-muted-foreground/15 text-muted-foreground"
            )}
          >
            {label}
          </span>
          <span className="font-semibold text-foreground">Oferta {label}</span>
        </div>
        {isSelected && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="flex items-center gap-1 text-xs font-bold text-primary"
          >
            <CheckCircle2 className="w-4 h-4" />
            Selecionada
          </motion.span>
        )}
      </div>

      {/* Attributes */}
      <div className="p-6 flex-1 space-y-4">
        {/* Taxa de Processamento — destaque visual */}
        <div className="bg-muted/50 rounded-xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-muted-foreground text-sm">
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
            <span className={cn("font-semibold text-sm", isD0 ? "text-primary" : "text-foreground")}>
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
            <span className={cn("flex items-center gap-1.5 font-semibold text-sm", isIncluded ? "text-primary" : "text-muted-foreground")}>
              {isIncluded
                ? <><Check className="w-3.5 h-3.5" />Inclusa</>
                : <><X className="w-3.5 h-3.5" />Não Inclusa</>
              }
            </span>
          }
        />

        {/* Mensalidade */}
        <AttributeRow
          icon={<RefreshCw className="w-4 h-4 shrink-0 text-muted-foreground" />}
          label="Mensalidade"
          value={
            <span className="font-bold text-foreground text-sm">
              {offer.monthlyFee === 0 ? <span className="text-primary font-bold">Gratuita</span> : formatCurrency(offer.monthlyFee)}
            </span>
          }
        />
      </div>

      {/* CTA Button */}
      <div className="px-6 pb-6">
        <button
          onClick={(e) => { e.stopPropagation(); if (!isDisabled) onSelect(); }}
          disabled={isDisabled}
          className={cn(
            "w-full py-3.5 rounded-xl font-semibold text-base transition-all duration-200",
            "flex items-center justify-center gap-2",
            isSelected
              ? "bg-primary text-primary-foreground cursor-default"
              : isRejected
                ? "bg-muted text-muted-foreground cursor-not-allowed opacity-60"
                : "bg-foreground text-background hover:opacity-90 active:scale-95 shadow-sm"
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
    <div className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
      <div className="flex items-center gap-2 text-muted-foreground text-sm min-w-0">
        {icon}
        <span className="truncate">{label}</span>
        {badge}
      </div>
      <div className="ml-4 shrink-0">{value}</div>
    </div>
  );
}

function OfferCardSkeleton() {
  return (
    <div className="flex-1 max-w-sm w-full mx-auto bg-card rounded-2xl border-2 border-border overflow-hidden animate-pulse">
      <div className="px-6 py-4 border-b border-border bg-muted/40 flex items-center gap-2">
        <div className="w-8 h-8 bg-muted rounded-full" />
        <div className="h-4 w-20 bg-muted rounded" />
      </div>
      <div className="p-6 space-y-4">
        <div className="bg-muted/50 rounded-xl p-4 flex items-center justify-between">
          <div className="h-4 w-28 bg-muted rounded" />
          <div className="h-8 w-16 bg-muted rounded" />
        </div>
        {[0, 1, 2].map(i => (
          <div key={i} className="flex items-center justify-between py-2 border-b border-border/50">
            <div className="h-4 w-24 bg-muted rounded" />
            <div className="h-4 w-16 bg-muted rounded" />
          </div>
        ))}
      </div>
      <div className="px-6 pb-6">
        <div className="w-full h-12 bg-muted rounded-xl" />
      </div>
    </div>
  );
}

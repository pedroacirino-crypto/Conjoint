import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, CreditCard, Banknote, CalendarDays, RefreshCw, AlertCircle } from "lucide-react";
import { useConjointOffers, useSubmitChoice } from "@/hooks/use-conjoint";
import { formatCurrency, formatPercentage, cn } from "@/lib/utils";
import type { Offer } from "@workspace/api-client-react";

export function Survey() {
  const { data: offersData, isLoading, isError, refetch, isFetching } = useConjointOffers();
  const { mutate: submitChoice, isPending: isSubmitting } = useSubmitChoice();
  
  const [sessionChoices, setSessionChoices] = useState(0);
  const [selectedSide, setSelectedSide] = useState<"A" | "B" | null>(null);

  // Auto-reset state when new data arrives
  useEffect(() => {
    if (!isFetching) {
      setSelectedSide(null);
    }
  }, [isFetching]);

  const handleSelect = (choice: "A" | "B") => {
    if (!offersData || isSubmitting) return;
    
    setSelectedSide(choice);
    
    const payload = {
      priceRateA: offersData.offerA.priceRate,
      settlementA: offersData.offerA.settlementSpeed,
      posA: offersData.offerA.posDevice,
      monthlyFeeA: offersData.offerA.monthlyFee,
      
      priceRateB: offersData.offerB.priceRate,
      settlementB: offersData.offerB.settlementSpeed,
      posB: offersData.offerB.posDevice,
      monthlyFeeB: offersData.offerB.monthlyFee,
      
      choice
    };

    // Slight delay for animation effect before submitting
    setTimeout(() => {
      submitChoice({ data: payload }, {
        onSuccess: () => {
          setSessionChoices(prev => prev + 1);
          // Refetch is handled by hook invalidation, but we can call it explicitly if needed
        }
      });
    }, 600);
  };

  if (isError) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center text-center p-4">
        <div className="w-16 h-16 bg-destructive/10 text-destructive rounded-full flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold mb-2">Erro ao carregar ofertas</h2>
        <p className="text-muted-foreground mb-6">Não foi possível gerar um novo par de ofertas para comparação.</p>
        <button 
          onClick={() => refetch()}
          className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-20">
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">
          Qual oferta você prefere?
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Analise os detalhes de cada plano abaixo e escolha a opção que faria mais sentido para o seu negócio.
        </p>
        
        {sessionChoices > 0 && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            key={sessionChoices}
            className="mt-6 inline-flex items-center gap-2 bg-accent/10 text-accent-foreground px-4 py-1.5 rounded-full text-sm font-medium border border-accent/20"
          >
            <CheckCircle2 className="w-4 h-4 text-accent" />
            {sessionChoices} comparações realizadas nesta sessão
          </motion.div>
        )}
      </div>

      <div className="relative min-h-[500px]">
        {isLoading ? (
          <div className="flex flex-col md:flex-row gap-6 md:gap-8 justify-center">
             <OfferCardSkeleton />
             <div className="hidden md:flex items-center justify-center">
               <div className="w-px h-32 bg-border"></div>
             </div>
             <OfferCardSkeleton />
          </div>
        ) : offersData ? (
          <AnimatePresence mode="wait">
            <motion.div 
              key={`${offersData.offerA.priceRate}-${sessionChoices}`} // Force re-render on new data
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              transition={{ duration: 0.4, staggerChildren: 0.1 }}
              className="flex flex-col md:flex-row gap-6 md:gap-8 justify-center items-stretch"
            >
              <OfferCard 
                title="Oferta A"
                offer={offersData.offerA}
                onSelect={() => handleSelect("A")}
                isSelected={selectedSide === "A"}
                isDisabled={isSubmitting || (selectedSide !== null && selectedSide !== "A")}
                isNotSelected={selectedSide === "B"}
              />
              
              <div className="flex items-center justify-center py-4 md:py-0">
                <div className="bg-muted rounded-full p-3 border border-border text-muted-foreground shadow-sm relative z-10">
                  <span className="font-display font-bold italic">VS</span>
                </div>
              </div>

              <OfferCard 
                title="Oferta B"
                offer={offersData.offerB}
                onSelect={() => handleSelect("B")}
                isSelected={selectedSide === "B"}
                isDisabled={isSubmitting || (selectedSide !== null && selectedSide !== "B")}
                isNotSelected={selectedSide === "A"}
              />
            </motion.div>
          </AnimatePresence>
        ) : null}
      </div>
    </div>
  );
}

interface OfferCardProps {
  title: string;
  offer: Offer;
  onSelect: () => void;
  isSelected: boolean;
  isDisabled: boolean;
  isNotSelected: boolean;
}

function OfferCard({ title, offer, onSelect, isSelected, isDisabled, isNotSelected }: OfferCardProps) {
  const isIncluded = offer.posDevice === 'included';
  const isD0 = offer.settlementSpeed === 'D0';

  return (
    <motion.div
      layout
      animate={{
        scale: isSelected ? 1.02 : isNotSelected ? 0.95 : 1,
        opacity: isNotSelected ? 0.4 : 1,
      }}
      className={cn(
        "flex-1 max-w-sm w-full mx-auto bg-card rounded-3xl p-6 md:p-8 transition-all duration-300",
        "border-2 flex flex-col relative overflow-hidden",
        isSelected 
          ? "border-primary shadow-xl shadow-primary/20 bg-primary/5" 
          : "border-border shadow-lg shadow-black/5 hover:border-primary/50 hover:shadow-xl"
      )}
    >
      {isSelected && (
        <div className="absolute top-0 right-0 bg-primary text-white px-4 py-1 rounded-bl-xl rounded-tr-2xl text-xs font-bold flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" /> Escolhido
        </div>
      )}

      <h3 className="text-xl font-display font-bold text-foreground mb-6 text-center">{title}</h3>

      <div className="space-y-5 flex-1 mb-8">
        <FeatureRow 
          icon={<Banknote className="w-5 h-5 text-primary" />}
          label="Taxa de Processamento"
          value={<span className="text-2xl font-bold text-foreground">{formatPercentage(offer.priceRate)}</span>}
        />
        
        <div className="h-px w-full bg-border/50" />
        
        <FeatureRow 
          icon={<CalendarDays className={cn("w-5 h-5", isD0 ? "text-accent" : "text-muted-foreground")} />}
          label="Recebimento"
          value={
            <span className={cn("font-semibold", isD0 ? "text-accent" : "text-foreground")}>
              {isD0 ? "Na hora (D0)" : "No dia útil seguinte (D1)"}
            </span>
          }
        />
        
        <div className="h-px w-full bg-border/50" />
        
        <FeatureRow 
          icon={<CreditCard className={cn("w-5 h-5", isIncluded ? "text-primary" : "text-muted-foreground")} />}
          label="Maquininha (POS)"
          value={
            <span className={cn("font-semibold", isIncluded ? "text-primary" : "text-foreground")}>
              {isIncluded ? "Inclusa" : "Não Inclusa"}
            </span>
          }
        />
        
        <div className="h-px w-full bg-border/50" />
        
        <FeatureRow 
          icon={<RefreshCw className="w-5 h-5 text-muted-foreground" />}
          label="Mensalidade"
          value={<span className="font-bold text-lg text-foreground">{formatCurrency(offer.monthlyFee)}</span>}
        />
      </div>

      <button
        onClick={onSelect}
        disabled={isDisabled}
        className={cn(
          "w-full py-4 rounded-xl font-bold text-lg transition-all duration-200 flex items-center justify-center gap-2",
          isSelected 
            ? "bg-primary text-primary-foreground shadow-md"
            : isNotSelected
              ? "bg-muted text-muted-foreground cursor-not-allowed"
              : "bg-foreground text-background hover:bg-foreground/90 hover:scale-[1.02] active:scale-95 shadow-md"
        )}
      >
        {isSelected ? (
          <>Registrando...</>
        ) : (
          <>Escolher {title}</>
        )}
      </button>
    </motion.div>
  );
}

function FeatureRow({ icon, label, value }: { icon: React.ReactNode, label: string, value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2 text-muted-foreground text-sm font-medium">
        {icon}
        {label}
      </div>
      <div className="pl-7">
        {value}
      </div>
    </div>
  );
}

function OfferCardSkeleton() {
  return (
    <div className="flex-1 max-w-sm w-full mx-auto bg-card rounded-3xl p-6 md:p-8 border-2 border-border shadow-md animate-pulse">
      <div className="h-6 w-24 bg-muted rounded-full mx-auto mb-8" />
      
      <div className="space-y-6 flex-1 mb-8">
        <div>
          <div className="flex items-center gap-2 mb-2"><div className="w-5 h-5 bg-muted rounded" /><div className="h-4 w-32 bg-muted rounded" /></div>
          <div className="h-8 w-20 bg-muted rounded ml-7" />
        </div>
        <div className="h-px w-full bg-border/50" />
        <div>
          <div className="flex items-center gap-2 mb-2"><div className="w-5 h-5 bg-muted rounded" /><div className="h-4 w-28 bg-muted rounded" /></div>
          <div className="h-6 w-32 bg-muted rounded ml-7" />
        </div>
        <div className="h-px w-full bg-border/50" />
        <div>
          <div className="flex items-center gap-2 mb-2"><div className="w-5 h-5 bg-muted rounded" /><div className="h-4 w-36 bg-muted rounded" /></div>
          <div className="h-6 w-24 bg-muted rounded ml-7" />
        </div>
        <div className="h-px w-full bg-border/50" />
        <div>
          <div className="flex items-center gap-2 mb-2"><div className="w-5 h-5 bg-muted rounded" /><div className="h-4 w-24 bg-muted rounded" /></div>
          <div className="h-7 w-20 bg-muted rounded ml-7" />
        </div>
      </div>
      
      <div className="w-full h-14 bg-muted rounded-xl" />
    </div>
  );
}

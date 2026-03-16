import { Link } from "wouter";
import { ArrowRight, Activity, TrendingUp, Users, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";

export function Home() {
  return (
    <div className="relative overflow-hidden w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-32">
      {/* Decorative blurred blobs */}
      <div className="absolute top-0 right-0 -mr-32 -mt-32 w-96 h-96 rounded-full bg-primary/10 blur-3xl" />
      <div className="absolute bottom-0 left-0 -ml-32 -mb-32 w-96 h-96 rounded-full bg-accent/10 blur-3xl" />

      <div className="relative z-10 flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8"
        >
          <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
          Plataforma de Pesquisa Ativa
        </motion.div>

        <motion.h1 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="max-w-4xl text-5xl md:text-6xl lg:text-7xl font-display font-extrabold text-foreground tracking-tight leading-tight mb-6"
        >
          Descubra o que realmente <br className="hidden md:block" />
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">
            importa para o lojista
          </span>
        </motion.h1>

        <motion.p 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="max-w-2xl text-lg md:text-xl text-muted-foreground mb-10"
        >
          Participe do nosso experimento de conjoint analysis e nos ajude a entender as preferências de mercado sobre maquininhas de pagamento e taxas.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="flex flex-col sm:flex-row gap-4"
        >
          <Link href="/survey" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-semibold bg-gradient-to-r from-primary to-primary/90 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 hover:-translate-y-0.5 transition-all duration-200">
            Iniciar Pesquisa
            <ArrowRight className="w-5 h-5" />
          </Link>
          <Link href="/analysis" className="inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl text-base font-semibold bg-white border-2 border-border text-foreground shadow-sm hover:border-primary/30 hover:bg-muted/50 transition-all duration-200">
            Ver Resultados
            <Activity className="w-5 h-5 text-muted-foreground" />
          </Link>
        </motion.div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, delay: 0.5 }}
        className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto"
      >
        <FeatureCard 
          icon={<TrendingUp className="w-6 h-6 text-primary" />}
          title="Taxas vs. Liquidação"
          description="Avalie o trade-off entre pagar uma taxa menor ou receber o dinheiro no mesmo dia."
        />
        <FeatureCard 
          icon={<Users className="w-6 h-6 text-accent" />}
          title="Regressão Logística"
          description="Utilizamos modelos estatísticos avançados para calcular a importância relativa de cada atributo."
        />
        <FeatureCard 
          icon={<BarChart3 className="w-6 h-6 text-primary" />}
          title="Dados em Tempo Real"
          description="Os resultados são atualizados instantaneamente a cada nova resposta submetida."
        />
      </motion.div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-card/50 backdrop-blur-sm border border-border/50 rounded-2xl p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="w-12 h-12 rounded-xl bg-background flex items-center justify-center shadow-sm border border-border/50 mb-4">
        {icon}
      </div>
      <h3 className="text-xl font-bold text-foreground mb-2">{title}</h3>
      <p className="text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

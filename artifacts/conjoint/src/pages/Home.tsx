import { Link } from "wouter";
import { ArrowRight, Activity, TrendingUp, Users, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";

export function Home() {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-24">
      <div className="flex flex-col items-center text-center">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6 border border-primary/20"
        >
          <span className="flex h-2 w-2 rounded-full bg-primary animate-pulse" />
          Plataforma de Pesquisa Ativa
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="max-w-3xl text-4xl md:text-5xl lg:text-6xl font-bold text-foreground tracking-tight leading-tight mb-5"
        >
          Descubra o que realmente{" "}
          <span className="text-primary">importa para o lojista</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="max-w-xl text-base md:text-lg text-muted-foreground mb-8 leading-relaxed"
        >
          Participe do nosso experimento de conjoint analysis e nos ajude a entender as preferências de mercado sobre maquininhas de pagamento e taxas.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22 }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <Link
            href="/survey"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold bg-primary text-white shadow-sm hover:bg-primary/90 transition-colors"
          >
            Iniciar Pesquisa
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/analysis"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full text-sm font-semibold bg-white border border-border text-foreground hover:border-primary/40 hover:text-primary transition-colors"
          >
            Ver Resultados
            <Activity className="w-4 h-4" />
          </Link>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 32 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto"
      >
        <FeatureCard
          icon={<TrendingUp className="w-5 h-5 text-primary" />}
          title="Taxas vs. Liquidação"
          description="Avalie o trade-off entre pagar uma taxa menor ou receber o dinheiro no mesmo dia."
        />
        <FeatureCard
          icon={<Users className="w-5 h-5 text-primary" />}
          title="Regressão Logística"
          description="Utilizamos modelos estatísticos avançados para calcular a importância relativa de cada atributo."
        />
        <FeatureCard
          icon={<BarChart3 className="w-5 h-5 text-primary" />}
          title="Dados em Tempo Real"
          description="Os resultados são atualizados instantaneamente a cada nova resposta submetida."
        />
      </motion.div>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="bg-card border border-border rounded-xl p-6 shadow-sm hover:shadow-md transition-shadow">
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-foreground mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground leading-relaxed">{description}</p>
    </div>
  );
}

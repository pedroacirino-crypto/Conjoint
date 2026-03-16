import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { choicesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

const PRICE_RATES = [1.5, 1.9, 2.3, 2.7];
const SETTLEMENT_SPEEDS = ["D0", "D1"];
const POS_DEVICES = ["included", "not_included"];
const MONTHLY_FEES = [0, 10, 20];

function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateOffer() {
  return {
    priceRate: randomFrom(PRICE_RATES),
    settlementSpeed: randomFrom(SETTLEMENT_SPEEDS),
    posDevice: randomFrom(POS_DEVICES),
    monthlyFee: randomFrom(MONTHLY_FEES),
  };
}

router.get("/offers", (_req, res) => {
  const offerA = generateOffer();
  const offerB = generateOffer();
  res.json({ offerA, offerB });
});

const MAX_TASKS_PER_SESSION = 10;

router.post("/choices", async (req, res) => {
  const { sessionId, priceRateA, settlementA, posA, monthlyFeeA, priceRateB, settlementB, posB, monthlyFeeB, choice } = req.body;

  if (!["A", "B"].includes(choice)) {
    res.status(400).json({ error: "choice deve ser A ou B" });
    return;
  }

  if (!sessionId) {
    res.status(400).json({ error: "sessionId é obrigatório" });
    return;
  }

  // Check how many choices this session already has
  const sessionChoices = await db
    .select({ id: choicesTable.id })
    .from(choicesTable)
    .where(eq(choicesTable.sessionId, sessionId));

  if (sessionChoices.length >= MAX_TASKS_PER_SESSION) {
    res.status(400).json({ error: `Limite de ${MAX_TASKS_PER_SESSION} tarefas atingido para esta sessão` });
    return;
  }

  const [inserted] = await db
    .insert(choicesTable)
    .values({
      sessionId,
      priceRateA,
      settlementA,
      posA,
      monthlyFeeA,
      priceRateB,
      settlementB,
      posB,
      monthlyFeeB,
      choice,
    })
    .returning({ id: choicesTable.id });

  const newCount = sessionChoices.length + 1;
  res.status(201).json({
    id: inserted.id,
    message: "Escolha registrada com sucesso",
    sessionCount: newCount,
    isComplete: newCount >= MAX_TASKS_PER_SESSION,
  });
});

router.get("/analysis", async (_req, res) => {
  const choices = await db.select().from(choicesTable);

  if (choices.length < 5) {
    res.json({
      totalChoices: choices.length,
      coefficients: [],
      message: `Dados insuficientes para análise. Colete pelo menos 5 respostas (atual: ${choices.length}).`,
    });
    return;
  }

  // Build feature matrix X (differences A - B) and labels y (1 if A chosen, 0 if B chosen)
  // Features: delta_priceRate, delta_settlementSpeed (D0=1, D1=0), delta_posDevice (included=1, not_included=0), delta_monthlyFee
  const X: number[][] = [];
  const y: number[] = [];

  for (const c of choices) {
    const settlementAVal = c.settlementA === "D0" ? 1 : 0;
    const settlementBVal = c.settlementB === "D0" ? 1 : 0;
    const posAVal = c.posA === "included" ? 1 : 0;
    const posBVal = c.posB === "included" ? 1 : 0;

    X.push([
      c.priceRateA - c.priceRateB,
      settlementAVal - settlementBVal,
      posAVal - posBVal,
      c.monthlyFeeA - c.monthlyFeeB,
    ]);

    y.push(c.choice === "A" ? 1 : 0);
  }

  // Logistic regression via gradient descent
  const features = ["Taxa de Processamento", "Velocidade D0", "Maquininha Inclusa", "Taxa Mensal"];
  const coefficients = logisticRegressionFit(X, y);

  const absCoeffs = coefficients.map(Math.abs);
  const totalAbs = absCoeffs.reduce((a, b) => a + b, 0);

  const result = features.map((attr, i) => ({
    attribute: attr,
    coefficient: Math.round(coefficients[i] * 1000) / 1000,
    relativeImportance: totalAbs > 0 ? Math.round((absCoeffs[i] / totalAbs) * 1000) / 10 : 0,
  }));

  result.sort((a, b) => Math.abs(b.coefficient) - Math.abs(a.coefficient));

  res.json({
    totalChoices: choices.length,
    coefficients: result,
    message: `Análise baseada em ${choices.length} comparações.`,
  });
});

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

function logisticRegressionFit(X: number[][], y: number[], learningRate = 0.1, iterations = 1000): number[] {
  const n = X.length;
  const m = X[0].length;
  let weights = new Array(m).fill(0);
  let bias = 0;

  for (let iter = 0; iter < iterations; iter++) {
    const gradW = new Array(m).fill(0);
    let gradB = 0;

    for (let i = 0; i < n; i++) {
      const z = X[i].reduce((sum, xi, j) => sum + xi * weights[j], 0) + bias;
      const pred = sigmoid(z);
      const error = pred - y[i];

      for (let j = 0; j < m; j++) {
        gradW[j] += error * X[i][j];
      }
      gradB += error;
    }

    for (let j = 0; j < m; j++) {
      weights[j] -= (learningRate / n) * gradW[j];
    }
    bias -= (learningRate / n) * gradB;
  }

  return weights;
}

export default router;

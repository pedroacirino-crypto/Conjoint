import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import {
  surveysTable,
  dimensionsTable,
  cardsTable,
  choicesV2Table,
  type Card,
  type Dimension,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";

// ─── Cartesian product helper ──────────────────────────────────────────────────
function cartesian<T>(arrays: T[][]): T[][] {
  return arrays.reduce<T[][]>(
    (acc, curr) => acc.flatMap((a) => curr.map((b) => [...a, b])),
    [[]]
  );
}

const router: IRouter = Router();

// ─── GET /api/surveys ──────────────────────────────────────────────────────────
router.get("/", async (_req, res) => {
  const surveys = await db.select().from(surveysTable);

  const result = await Promise.all(
    surveys.map(async (s) => {
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(choicesV2Table)
        .where(eq(choicesV2Table.surveyId, s.id));
      const [{ dimCount }] = await db
        .select({ dimCount: sql<number>`count(*)::int` })
        .from(dimensionsTable)
        .where(eq(dimensionsTable.surveyId, s.id));
      const [{ cardCount }] = await db
        .select({ cardCount: sql<number>`count(*)::int` })
        .from(cardsTable)
        .where(eq(cardsTable.surveyId, s.id));
      return { ...s, totalChoices: count, dimensionCount: dimCount, cardCount };
    })
  );

  res.json({ surveys: result });
});

// ─── POST /api/surveys ─────────────────────────────────────────────────────────
router.post("/", async (req, res) => {
  const { name, description, tasksPerRespondent } = req.body as {
    name: string;
    description?: string;
    tasksPerRespondent?: number;
  };

  if (!name?.trim()) {
    res.status(400).json({ error: "Nome da pesquisa é obrigatório" });
    return;
  }

  const [survey] = await db
    .insert(surveysTable)
    .values({
      name: name.trim(),
      description: description?.trim() ?? null,
      tasksPerRespondent: tasksPerRespondent ?? 10,
      status: "draft",
    })
    .returning();

  res.status(201).json(survey);
});

// ─── PUT /api/surveys/:id ──────────────────────────────────────────────────────
router.put("/:id", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const { name, description, tasksPerRespondent, status } = req.body as {
    name?: string;
    description?: string;
    tasksPerRespondent?: number;
    status?: string;
  };

  const [existing] = await db
    .select()
    .from(surveysTable)
    .where(eq(surveysTable.id, surveyId));

  if (!existing) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  const [updated] = await db
    .update(surveysTable)
    .set({
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description: description?.trim() ?? null } : {}),
      ...(tasksPerRespondent !== undefined ? { tasksPerRespondent } : {}),
      ...(status !== undefined ? { status } : {}),
    })
    .where(eq(surveysTable.id, surveyId))
    .returning();

  res.json(updated);
});

// ─── PUT /api/surveys/:id/dimensions ──────────────────────────────────────────
// Replaces all dimensions for the survey (full upsert).
router.put("/:id/dimensions", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const { dimensions } = req.body as {
    dimensions: Array<{
      key: string;
      displayName: string;
      isNumeric: boolean;
      noRepeatInPairs: boolean;
      levels: Array<{ value: string | number; label: string }>;
    }>;
  };

  if (!Array.isArray(dimensions) || dimensions.length === 0) {
    res.status(400).json({ error: "É necessário ao menos uma dimensão" });
    return;
  }

  for (const d of dimensions) {
    if (!d.key || !d.displayName) {
      res.status(400).json({ error: "Cada dimensão precisa de key e displayName" });
      return;
    }
    if (!Array.isArray(d.levels) || d.levels.length < 2) {
      res.status(400).json({ error: `Dimensão "${d.displayName}" precisa de ao menos 2 níveis` });
      return;
    }
  }

  // Replace all dimensions
  await db.delete(dimensionsTable).where(eq(dimensionsTable.surveyId, surveyId));

  const inserted = await db
    .insert(dimensionsTable)
    .values(
      dimensions.map((d, i) => ({
        surveyId,
        key: d.key,
        displayName: d.displayName,
        isNumeric: d.isNumeric ? 1 : 0,
        noRepeatInPairs: d.noRepeatInPairs ? 1 : 0,
        levels: d.levels,
        sortOrder: i,
      }))
    )
    .returning();

  // Wipe existing choices first (FK: choices → cards), then cards
  await db.delete(choicesV2Table).where(eq(choicesV2Table.surveyId, surveyId));
  await db.delete(cardsTable).where(eq(cardsTable.surveyId, surveyId));

  // Reset to testing status so the survey needs regeneration
  await db
    .update(surveysTable)
    .set({ status: "testing" })
    .where(eq(surveysTable.id, surveyId));

  res.json({ dimensions: inserted });
});

// ─── POST /api/surveys/:id/generate ───────────────────────────────────────────
// Generate full-factorial cards from dimensions.
router.post("/:id/generate", async (req, res) => {
  const surveyId = parseInt(req.params.id);

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  if (dimensions.length === 0) {
    res.status(400).json({ error: "A pesquisa não possui dimensões configuradas" });
    return;
  }

  // Delete existing choices first (FK: choices → cards), then cards
  await db.delete(choicesV2Table).where(eq(choicesV2Table.surveyId, surveyId));
  await db.delete(cardsTable).where(eq(cardsTable.surveyId, surveyId));

  // Full factorial: cartesian product of all levels
  const levelArrays = dimensions.map((d) =>
    (d.levels as Array<{ value: string | number; label: string }>).map((l) => ({
      key: d.key,
      value: l.value,
    }))
  );

  const combinations = cartesian(levelArrays);

  const cardValues = combinations.map((combo) => ({
    surveyId,
    attributes: Object.fromEntries(combo.map(({ key, value }) => [key, value])),
  }));

  const inserted = await db.insert(cardsTable).values(cardValues).returning();

  // Move to "testing" (cards generated, editable, not yet published)
  await db
    .update(surveysTable)
    .set({ status: "testing" })
    .where(eq(surveysTable.id, surveyId));

  res.json({
    count: inserted.length,
    cards: inserted.slice(0, 100),
  });
});

// ─── GET /api/surveys/:id/cards ────────────────────────────────────────────────
router.get("/:id/cards", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const cards = await db
    .select()
    .from(cardsTable)
    .where(eq(cardsTable.surveyId, surveyId));

  res.json({ count: cards.length, cards });
});

// ─── GET /api/surveys/:id ──────────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const [survey] = await db
    .select()
    .from(surveysTable)
    .where(eq(surveysTable.id, surveyId));

  if (!survey) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(choicesV2Table)
    .where(eq(choicesV2Table.surveyId, surveyId));

  const [{ cardCount }] = await db
    .select({ cardCount: sql<number>`count(*)::int` })
    .from(cardsTable)
    .where(eq(cardsTable.surveyId, surveyId));

  res.json({ ...survey, totalChoices: count, cardCount, dimensions });
});

// ─── GET /api/surveys/:id/offers ───────────────────────────────────────────────
// Query: ?seen=1-3,5-12  (pairs already seen this session, min-max notation)
router.get("/:id/offers", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const seenRaw = (req.query.seen as string) || "";
  const seenKeys = new Set<string>(
    seenRaw ? seenRaw.split(",").filter(Boolean) : []
  );

  // Load all cards and dimensions (to check noRepeatInPairs constraints)
  const [cards, dimensions] = await Promise.all([
    db.select().from(cardsTable).where(eq(cardsTable.surveyId, surveyId)),
    db.select().from(dimensionsTable).where(eq(dimensionsTable.surveyId, surveyId)),
  ]);

  if (cards.length < 2) {
    res.status(400).json({ error: "Pesquisa não tem cards suficientes" });
    return;
  }

  // Keys of dimensions that must differ between the two cards
  const noRepeatKeys = dimensions
    .filter((d) => d.noRepeatInPairs === 1)
    .map((d) => d.key);

  // Returns true if the pair violates any noRepeat constraint
  function violatesConstraints(a: Card, b: Card): boolean {
    return noRepeatKeys.some(
      (key) => String(a.attributes[key]) === String(b.attributes[key])
    );
  }

  // Load pair counts: each row is {a: minId, b: maxId, cnt}
  const pairCountRows = await db.execute<{ a: number; b: number; cnt: number }>(
    sql`SELECT LEAST(card_a_id, card_b_id) as a,
               GREATEST(card_a_id, card_b_id) as b,
               COUNT(*)::int as cnt
        FROM choices_v2
        WHERE survey_id = ${surveyId}
        GROUP BY 1, 2`
  );
  const pairCounts = new Map<string, number>();
  for (const row of pairCountRows.rows) {
    pairCounts.set(`${row.a}-${row.b}`, Number(row.cnt));
  }

  // Generate K candidate pairs, pick by inverse-frequency weighting
  const K = 40;
  const candidates: Array<{ a: Card; b: Card; weight: number; key: string }> = [];

  for (let attempt = 0; attempt < K * 10 && candidates.length < K; attempt++) {
    const idxA = Math.floor(Math.random() * cards.length);
    let idxB = Math.floor(Math.random() * (cards.length - 1));
    if (idxB >= idxA) idxB++;

    const a = cards[idxA];
    const b = cards[idxB];
    const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;

    if (seenKeys.has(key)) continue;
    if (violatesConstraints(a, b)) continue;

    const count = pairCounts.get(key) ?? 0;
    const weight = 1 / (count + 1);
    candidates.push({ a, b, weight, key });
  }

  if (candidates.length === 0) {
    // Fallback: ignore seen constraint but still respect noRepeat, then try without any constraint
    for (let attempt = 0; attempt < 200; attempt++) {
      const idxA = Math.floor(Math.random() * cards.length);
      let idxB = Math.floor(Math.random() * (cards.length - 1));
      if (idxB >= idxA) idxB++;
      const a = cards[idxA];
      const b = cards[idxB];
      if (!violatesConstraints(a, b)) {
        const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
        res.json({ cardA: a, cardB: b, pairCount: pairCounts.get(key) ?? 0 });
        return;
      }
    }
    // Last resort: ignore all constraints
    const idxA = Math.floor(Math.random() * cards.length);
    let idxB = Math.floor(Math.random() * (cards.length - 1));
    if (idxB >= idxA) idxB++;
    const a = cards[idxA];
    const b = cards[idxB];
    const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
    res.json({ cardA: a, cardB: b, pairCount: pairCounts.get(key) ?? 0 });
    return;
  }

  // Weighted random selection
  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let r = Math.random() * totalWeight;
  let selected = candidates[candidates.length - 1];
  for (const candidate of candidates) {
    r -= candidate.weight;
    if (r <= 0) {
      selected = candidate;
      break;
    }
  }

  res.json({
    cardA: selected.a,
    cardB: selected.b,
    pairCount: pairCounts.get(selected.key) ?? 0,
  });
});

// ─── POST /api/surveys/:id/choices ────────────────────────────────────────────
router.post("/:id/choices", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const { sessionId, cardAId, cardBId, chosenCardId } = req.body as {
    sessionId: string;
    cardAId: number;
    cardBId: number;
    chosenCardId: number;
  };

  if (!sessionId || !cardAId || !cardBId || !chosenCardId) {
    res.status(400).json({ error: "sessionId, cardAId, cardBId e chosenCardId são obrigatórios" });
    return;
  }

  if (chosenCardId !== cardAId && chosenCardId !== cardBId) {
    res.status(400).json({ error: "chosenCardId deve ser cardAId ou cardBId" });
    return;
  }

  // Load survey to get tasksPerRespondent
  const [survey] = await db
    .select()
    .from(surveysTable)
    .where(eq(surveysTable.id, surveyId));

  if (!survey) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  // Check session limit
  const [{ sessionCount }] = await db
    .select({ sessionCount: sql<number>`count(*)::int` })
    .from(choicesV2Table)
    .where(
      sql`survey_id = ${surveyId} AND session_id = ${sessionId}`
    );

  if (sessionCount >= survey.tasksPerRespondent) {
    res.status(400).json({
      error: `Limite de ${survey.tasksPerRespondent} tarefas atingido para esta sessão`,
    });
    return;
  }

  const [inserted] = await db
    .insert(choicesV2Table)
    .values({ surveyId, sessionId, cardAId, cardBId, chosenCardId })
    .returning({ id: choicesV2Table.id });

  const newCount = sessionCount + 1;
  res.status(201).json({
    id: inserted.id,
    message: "Escolha registrada com sucesso",
    sessionCount: newCount,
    isComplete: newCount >= survey.tasksPerRespondent,
  });
});

// ─── GET /api/surveys/:id/analysis ────────────────────────────────────────────
router.get("/:id/analysis", async (req, res) => {
  const surveyId = parseInt(req.params.id);

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  if (dimensions.length === 0) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  const choices = await db
    .select()
    .from(choicesV2Table)
    .where(eq(choicesV2Table.surveyId, surveyId));

  if (choices.length < 5) {
    res.json({
      totalChoices: choices.length,
      coefficients: [],
      message: `Dados insuficientes para análise. Colete pelo menos 5 respostas (atual: ${choices.length}).`,
    });
    return;
  }

  // Load all cards used in choices
  const cardIds = [...new Set(choices.flatMap((c) => [c.cardAId, c.cardBId]))];
  const cards = await db
    .select()
    .from(cardsTable)
    .where(sql`id = ANY(${sql.raw(`ARRAY[${cardIds.join(",")}]`)})`);
  const cardMap = new Map(cards.map((c) => [c.id, c]));

  // Build feature matrix using dynamic dimensions
  const features = buildFeatureNames(dimensions);
  const X: number[][] = [];
  const y: number[] = [];

  for (const choice of choices) {
    const cardA = cardMap.get(choice.cardAId);
    const cardB = cardMap.get(choice.cardBId);
    if (!cardA || !cardB) continue;

    const row = computeFeatureDiff(cardA, cardB, dimensions);
    X.push(row);
    y.push(choice.chosenCardId === choice.cardAId ? 1 : 0);
  }

  const { weights: rawCoeffs, bias } = logisticRegressionFit(X, y);
  const absCoeffs = rawCoeffs.map(Math.abs);
  const totalAbs = absCoeffs.reduce((a, b) => a + b, 0);

  const stdErrors = computeStdErrors(X, rawCoeffs, bias);

  const result = features.map((feat, i) => {
    const coef = rawCoeffs[i];
    const se = stdErrors[i];
    const z = isFinite(se) && se > 1e-9 ? coef / se : 0;
    const pVal = pValueTwoTailed(z);
    return {
      attribute: feat.key,
      displayName: feat.displayName,
      coefficient: Math.round(coef * 10000) / 10000,
      relativeImportance: totalAbs > 0 ? Math.round((absCoeffs[i] / totalAbs) * 1000) / 10 : 0,
      standardError: isFinite(se) ? Math.round(se * 10000) / 10000 : null,
      zScore: Math.round(z * 100) / 100,
      pValue: Math.round(pVal * 10000) / 10000,
    };
  });

  result.sort((a, b) => Math.abs(b.coefficient) - Math.abs(a.coefficient));

  // ── Dimension-level importance (range method) ──────────────────────────────
  const dimensionImportance = computeDimensionImportance(dimensions, features, rawCoeffs);

  // ── Sample size requirements ───────────────────────────────────────────────
  const sampleRequirements = computeSampleRequirements(dimensions, features, choices.length);

  res.json({
    totalChoices: choices.length,
    coefficients: result,
    dimensionImportance,
    sampleRequirements,
    message: `Análise baseada em ${choices.length} comparações.`,
  });
});

// ─── POST /api/surveys/:id/simulate ───────────────────────────────────────────
router.post("/:id/simulate", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  const { products } = req.body as {
    products: Array<{ name: string; attributes: Record<string, string | number> }>;
  };

  if (!Array.isArray(products) || products.length === 0) {
    res.status(400).json({ error: "Pelo menos um produto é necessário" });
    return;
  }

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  const choices = await db
    .select()
    .from(choicesV2Table)
    .where(eq(choicesV2Table.surveyId, surveyId));

  if (choices.length < 5) {
    res.json({
      results: products.map((p) => ({
        name: p.name,
        utility: 0,
        probability: (1 / products.length) * 100,
      })),
      totalChoices: choices.length,
      message: `Dados insuficientes (${choices.length} respostas). Usando probabilidades iguais.`,
    });
    return;
  }

  const cardIds = [...new Set(choices.flatMap((c) => [c.cardAId, c.cardBId]))];
  const cards = await db
    .select()
    .from(cardsTable)
    .where(sql`id = ANY(${sql.raw(`ARRAY[${cardIds.join(",")}]`)})`);
  const cardMap = new Map(cards.map((c) => [c.id, c]));

  const X: number[][] = [];
  const y: number[] = [];
  for (const choice of choices) {
    const cardA = cardMap.get(choice.cardAId);
    const cardB = cardMap.get(choice.cardBId);
    if (!cardA || !cardB) continue;
    X.push(computeFeatureDiff(cardA, cardB, dimensions));
    y.push(choice.chosenCardId === choice.cardAId ? 1 : 0);
  }

  const { weights } = logisticRegressionFit(X, y);

  const utilities = products.map((p) => {
    const features = buildFeatureNames(dimensions);
    let utility = 0;
    for (let i = 0; i < features.length; i++) {
      const feat = features[i];
      utility += weights[i] * encodeLevel(p.attributes[feat.dimKey], feat, dimensions);
    }
    return utility;
  });

  const expUtils = utilities.map(Math.exp);
  const sumExp = expUtils.reduce((a, b) => a + b, 0);

  const results = products.map((p, i) => ({
    name: p.name,
    utility: Math.round(utilities[i] * 1000) / 1000,
    probability: Math.round((expUtils[i] / sumExp) * 1000) / 10,
  }));
  results.sort((a, b) => b.probability - a.probability);

  res.json({
    results,
    totalChoices: choices.length,
    message: `Simulação baseada em ${choices.length} respostas coletadas.`,
  });
});

// ─── GET /api/surveys/:id/randomness-check ────────────────────────────────────
router.get("/:id/randomness-check", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  if (isNaN(surveyId)) { res.status(400).json({ error: "ID inválido" }); return; }

  const sessions     = Math.min(2000, Math.max(10, parseInt((req.query.sessions as string)     || "200", 10)));
  const tasksPerSess = Math.min(50,   Math.max(1,  parseInt((req.query.tasks    as string)     || "8",   10)));

  const [cards, dimensions] = await Promise.all([
    db.select().from(cardsTable).where(eq(cardsTable.surveyId, surveyId)),
    db.select().from(dimensionsTable).where(eq(dimensionsTable.surveyId, surveyId)),
  ]);

  if (cards.length < 2) { res.status(400).json({ error: "Pesquisa precisa de pelo menos 2 cards" }); return; }

  const noRepeatKeys = dimensions.filter((d) => d.noRepeatInPairs === 1).map((d) => d.key);
  const totalPossiblePairs = (cards.length * (cards.length - 1)) / 2;

  // Simulation state
  const pairFreq = new Map<string, number>();
  const cardFreq = new Map<number, number>();
  const dimLevelFreq: Record<string, Record<string, number>> = {};
  for (const dim of dimensions) dimLevelFreq[dim.key] = {};

  function runSession() {
    const seen = new Set<string>();
    for (let task = 0; task < tasksPerSess; task++) {
      const K = 40;
      const candidates: Array<{ a: typeof cards[0]; b: typeof cards[0]; key: string; weight: number }> = [];

      for (let attempt = 0; attempt < K * 10 && candidates.length < K; attempt++) {
        const idxA = Math.floor(Math.random() * cards.length);
        let idxB = Math.floor(Math.random() * (cards.length - 1));
        if (idxB >= idxA) idxB++;
        const a = cards[idxA], b = cards[idxB];
        const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
        if (seen.has(key)) continue;
        if (noRepeatKeys.some((k) => String(a.attributes[k]) === String(b.attributes[k]))) continue;
        candidates.push({ a, b, key, weight: 1 / ((pairFreq.get(key) ?? 0) + 1) });
      }

      if (candidates.length === 0) continue;

      const totalW = candidates.reduce((s, c) => s + c.weight, 0);
      let r = Math.random() * totalW;
      let sel = candidates[candidates.length - 1];
      for (const c of candidates) { r -= c.weight; if (r <= 0) { sel = c; break; } }

      seen.add(sel.key);
      pairFreq.set(sel.key, (pairFreq.get(sel.key) ?? 0) + 1);
      for (const cardObj of [sel.a, sel.b]) {
        cardFreq.set(cardObj.id, (cardFreq.get(cardObj.id) ?? 0) + 1);
        for (const dim of dimensions) {
          const val = String(cardObj.attributes[dim.key] ?? "—");
          dimLevelFreq[dim.key][val] = (dimLevelFreq[dim.key][val] ?? 0) + 1;
        }
      }
    }
  }

  for (let s = 0; s < sessions; s++) runSession();

  // Card stats
  const cardCounts = cards.map((c) => cardFreq.get(c.id) ?? 0);
  const mean = cardCounts.reduce((s, v) => s + v, 0) / cardCounts.length;
  const stdDev = Math.sqrt(cardCounts.reduce((s, v) => s + (v - mean) ** 2, 0) / cardCounts.length);
  const cv = mean > 0 ? stdDev / mean : 0; // coefficient of variation (0 = perfect)

  const cardItems = cards.map((c, i) => ({
    id: c.id,
    count: cardCounts[i],
    pct: mean > 0 ? Math.round((cardCounts[i] / mean) * 1000) / 10 : 0, // % of expected
    attributes: c.attributes,
  })).sort((a, b) => b.count - a.count);

  // Pair coverage
  const pairCovered = pairFreq.size;
  const pairDistrib = [...pairFreq.values()];
  const pairMean = pairDistrib.length > 0 ? pairDistrib.reduce((s, v) => s + v, 0) / pairDistrib.length : 0;
  const pairMax = pairDistrib.length > 0 ? Math.max(...pairDistrib) : 0;
  const pairMin = pairDistrib.length > 0 ? Math.min(...pairDistrib) : 0;

  // Attribute balance + chi-square
  const attributeBalance = dimensions.map((dim) => {
    const freq = dimLevelFreq[dim.key];
    const entries = Object.entries(freq);
    const total = entries.reduce((s, [, n]) => s + n, 0);
    const expected = total / entries.length;
    const chiSq = expected > 0
      ? entries.reduce((s, [, n]) => s + (n - expected) ** 2 / expected, 0)
      : 0;
    const levels = entries
      .map(([val, count]) => ({ value: val, count, pct: Math.round((count / total) * 1000) / 10 }))
      .sort((a, b) => b.count - a.count);
    return {
      key: dim.key,
      displayName: dim.displayName,
      chiSquare: Math.round(chiSq * 100) / 100,
      degreesOfFreedom: Math.max(0, entries.length - 1),
      levels,
    };
  });

  res.json({
    sessions,
    tasksPerSession: tasksPerSess,
    totalTrials: sessions * tasksPerSess,
    totalCards: cards.length,
    totalPossiblePairs,
    cardStats: {
      mean: Math.round(mean * 10) / 10,
      stdDev: Math.round(stdDev * 10) / 10,
      cv: Math.round(cv * 1000) / 10, // as %
      min: Math.min(...cardCounts),
      max: Math.max(...cardCounts),
      items: cardItems,
    },
    pairCoverage: {
      covered: pairCovered,
      total: totalPossiblePairs,
      pct: Math.round((pairCovered / totalPossiblePairs) * 1000) / 10,
      meanFreq: Math.round(pairMean * 10) / 10,
      maxFreq: pairMax,
      minFreq: pairMin,
    },
    attributeBalance,
  });
});

// ─── GET /api/surveys/:id/responses ───────────────────────────────────────────
router.get("/:id/responses", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  if (isNaN(surveyId)) { res.status(400).json({ error: "ID inválido" }); return; }

  const [survey] = await db.select().from(surveysTable).where(eq(surveysTable.id, surveyId));
  if (!survey) { res.status(404).json({ error: "Pesquisa não encontrada" }); return; }

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  const choices = await db
    .select({
      id: choicesV2Table.id,
      sessionId: choicesV2Table.sessionId,
      chosenCardId: choicesV2Table.chosenCardId,
      cardAId: choicesV2Table.cardAId,
      cardBId: choicesV2Table.cardBId,
      createdAt: choicesV2Table.createdAt,
    })
    .from(choicesV2Table)
    .where(eq(choicesV2Table.surveyId, surveyId))
    .orderBy(choicesV2Table.sessionId, choicesV2Table.id);

  const allCardIds = [...new Set(choices.flatMap((c) => [c.cardAId, c.cardBId]))];
  let cardsMap: Record<number, Record<string, string | number>> = {};
  if (allCardIds.length > 0) {
    const { inArray } = await import("drizzle-orm");
    const cardRows = await db
      .select({ id: cardsTable.id, attributes: cardsTable.attributes })
      .from(cardsTable)
      .where(inArray(cardsTable.id, allCardIds));
    cardsMap = Object.fromEntries(cardRows.map((c) => [c.id, c.attributes]));
  }

  const dimKeys = dimensions.map((d) => d.key);
  const dimLabels = dimensions.map((d) => d.displayName);

  const headers = [
    "Sessão",
    "Tarefa",
    "Data/Hora",
    ...dimLabels.map((l) => `A: ${l}`),
    ...dimLabels.map((l) => `B: ${l}`),
    "Escolha",
  ];

  const sessionTaskCounter: Record<string, number> = {};
  const rows: (string | number)[][] = [];

  for (const choice of choices) {
    const sess = choice.sessionId;
    sessionTaskCounter[sess] = (sessionTaskCounter[sess] ?? 0) + 1;
    const tarefa = sessionTaskCounter[sess];
    const attrA = cardsMap[choice.cardAId] ?? {};
    const attrB = cardsMap[choice.cardBId] ?? {};
    const escolha = choice.chosenCardId === choice.cardAId ? "A" : "B";

    rows.push([
      sess,
      tarefa,
      choice.createdAt ? new Date(choice.createdAt).toISOString() : "",
      ...dimKeys.map((k) => String(attrA[k] ?? "")),
      ...dimKeys.map((k) => String(attrB[k] ?? "")),
      escolha,
    ]);
  }

  res.json({ headers, rows, total: rows.length });
});

// ─── GET /api/surveys/:id/export ──────────────────────────────────────────────
router.get("/:id/export", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  if (isNaN(surveyId)) { res.status(400).json({ error: "ID inválido" }); return; }

  const [survey] = await db.select().from(surveysTable).where(eq(surveysTable.id, surveyId));
  if (!survey) { res.status(404).json({ error: "Pesquisa não encontrada" }); return; }

  const dimensions = await db
    .select()
    .from(dimensionsTable)
    .where(eq(dimensionsTable.surveyId, surveyId))
    .orderBy(dimensionsTable.sortOrder);

  const choices = await db
    .select({
      id: choicesV2Table.id,
      sessionId: choicesV2Table.sessionId,
      chosenCardId: choicesV2Table.chosenCardId,
      cardAId: choicesV2Table.cardAId,
      cardBId: choicesV2Table.cardBId,
      createdAt: choicesV2Table.createdAt,
    })
    .from(choicesV2Table)
    .where(eq(choicesV2Table.surveyId, surveyId))
    .orderBy(choicesV2Table.sessionId, choicesV2Table.id);

  const allCardIds = [...new Set(choices.flatMap((c) => [c.cardAId, c.cardBId]))];
  let cardsMap: Record<number, Record<string, string | number>> = {};
  if (allCardIds.length > 0) {
    const { inArray } = await import("drizzle-orm");
    const cardRows = await db
      .select({ id: cardsTable.id, attributes: cardsTable.attributes })
      .from(cardsTable)
      .where(inArray(cardsTable.id, allCardIds));
    cardsMap = Object.fromEntries(cardRows.map((c) => [c.id, c.attributes]));
  }

  const XLSX = await import("xlsx");

  const dimKeys = dimensions.map((d) => d.key);
  const dimLabels = dimensions.map((d) => d.displayName);

  const sessionTaskCounter: Record<string, number> = {};

  const headerRow = [
    "Sessão",
    "Tarefa",
    "Data/Hora",
    ...dimLabels.map((l) => `Oferta A — ${l}`),
    ...dimLabels.map((l) => `Oferta B — ${l}`),
    "Escolha",
  ];

  const dataRows: (string | number)[][] = [];

  for (const choice of choices) {
    const sess = choice.sessionId;
    sessionTaskCounter[sess] = (sessionTaskCounter[sess] ?? 0) + 1;
    const tarefa = sessionTaskCounter[sess];

    const attrA = cardsMap[choice.cardAId] ?? {};
    const attrB = cardsMap[choice.cardBId] ?? {};
    const escolha = choice.chosenCardId === choice.cardAId ? "A" : "B";

    dataRows.push([
      sess,
      tarefa,
      choice.createdAt ? new Date(choice.createdAt).toISOString() : "",
      ...dimKeys.map((k) => attrA[k] ?? ""),
      ...dimKeys.map((k) => attrB[k] ?? ""),
      escolha,
    ]);
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headerRow, ...dataRows]);

  // Bold header row
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  for (let col = range.s.c; col <= range.e.c; col++) {
    const cellAddr = XLSX.utils.encode_cell({ r: 0, c: col });
    if (ws[cellAddr]) ws[cellAddr].s = { font: { bold: true } };
  }

  // Auto column widths
  ws["!cols"] = headerRow.map((h, ci) => {
    const maxLen = Math.max(
      h.length,
      ...dataRows.map((r) => String(r[ci] ?? "").length),
    );
    return { wch: Math.min(maxLen + 2, 50) };
  });

  XLSX.utils.book_append_sheet(wb, ws, "Respostas");

  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  const filename = `pesquisa_${surveyId}_dados.xlsx`;

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(buf);
});

// ─── POST /api/surveys/:id/reset ──────────────────────────────────────────────
router.delete("/:id", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  if (isNaN(surveyId)) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  const [survey] = await db.select().from(surveysTable).where(eq(surveysTable.id, surveyId));
  if (!survey) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  await db.delete(choicesV2Table).where(eq(choicesV2Table.surveyId, surveyId));
  await db.delete(cardsTable).where(eq(cardsTable.surveyId, surveyId));
  await db.delete(dimensionsTable).where(eq(dimensionsTable.surveyId, surveyId));
  await db.delete(surveysTable).where(eq(surveysTable.id, surveyId));

  res.status(204).send();
});

router.post("/:id/reset", async (req, res) => {
  const surveyId = parseInt(req.params.id);
  if (isNaN(surveyId)) {
    res.status(400).json({ error: "ID inválido" });
    return;
  }

  const [survey] = await db.select().from(surveysTable).where(eq(surveysTable.id, surveyId));
  if (!survey) {
    res.status(404).json({ error: "Pesquisa não encontrada" });
    return;
  }

  await db.delete(choicesV2Table).where(eq(choicesV2Table.surveyId, surveyId));

  const [updated] = await db
    .update(surveysTable)
    .set({ status: "draft" })
    .where(eq(surveysTable.id, surveyId))
    .returning();

  res.json({ survey: updated });
});

// ─── Helpers ───────────────────────────────────────────────────────────────────

interface FeatureInfo {
  key: string;
  dimKey: string;
  displayName: string;
  isNumeric: boolean;
  levelIndex?: number; // for binary categorical encoding
}

function computeDimensionImportance(
  dimensions: Dimension[],
  features: FeatureInfo[],
  coefficients: number[]
) {
  const coefByKey = Object.fromEntries(features.map((f, i) => [f.key, coefficients[i] ?? 0]));

  const dimRanges: { key: string; displayName: string; isNumeric: boolean; range: number; levels: { key: string; label: string; coefficient: number; isBaseline: boolean }[] }[] = [];

  for (const dim of dimensions) {
    const dimFeats = features.filter((f) => f.dimKey === dim.key);
    const levels = dim.isNumeric ? [] : (dim.levels as Array<{ value: string | number; label: string }>);

    let levelItems: { key: string; label: string; coefficient: number; isBaseline: boolean }[] = [];
    let rangeVal = 0;

    if (dim.isNumeric) {
      const coef = dimFeats[0] ? coefByKey[dimFeats[0].key] ?? 0 : 0;
      levelItems = [{ key: dim.key, label: dim.displayName, coefficient: Math.round(coef * 10000) / 10000, isBaseline: false }];
      rangeVal = Math.abs(coef);
    } else if (levels.length === 2) {
      // One feature: level[0] = coef, level[1] = 0 (baseline)
      const coef = dimFeats[0] ? coefByKey[dimFeats[0].key] ?? 0 : 0;
      levelItems = [
        { key: `${dim.key}_0`, label: levels[0].label, coefficient: Math.round(coef * 10000) / 10000, isBaseline: false },
        { key: `${dim.key}_1`, label: levels[1].label, coefficient: 0, isBaseline: true },
      ];
      rangeVal = Math.abs(coef);
    } else {
      // N-1 features + baseline (last level, coef = 0)
      const partWorths = dimFeats.map((f) => coefByKey[f.key] ?? 0);
      partWorths.push(0); // baseline

      levelItems = dimFeats.map((f, fi) => ({
        key: f.key,
        label: levels[fi]?.label ?? f.displayName,
        coefficient: Math.round(partWorths[fi] * 10000) / 10000,
        isBaseline: false,
      }));
      levelItems.push({
        key: `${dim.key}_baseline`,
        label: (levels[levels.length - 1]?.label ?? "Ref.") + " (ref.)",
        coefficient: 0,
        isBaseline: true,
      });

      rangeVal = Math.max(...partWorths) - Math.min(...partWorths);
    }

    dimRanges.push({ key: dim.key, displayName: dim.displayName, isNumeric: !!dim.isNumeric, range: rangeVal, levels: levelItems });
  }

  const totalRange = dimRanges.reduce((s, d) => s + d.range, 0);

  return dimRanges
    .map((d) => ({
      key: d.key,
      displayName: d.displayName,
      isNumeric: d.isNumeric,
      importance: totalRange > 0 ? Math.round((d.range / totalRange) * 1000) / 10 : 0,
      levels: d.levels,
    }))
    .sort((a, b) => b.importance - a.importance);
}

function buildFeatureNames(dimensions: Dimension[]): FeatureInfo[] {
  const features: FeatureInfo[] = [];
  for (const dim of dimensions) {
    if (dim.isNumeric) {
      features.push({ key: dim.key, dimKey: dim.key, displayName: dim.displayName, isNumeric: true });
    } else {
      // Binary: one feature comparing first vs other levels
      // For 2 levels: levels[0] encodes as 1, levels[1] as 0 → one feature
      // For >2 levels: one feature per level except the last (baseline)
      const levels = dim.levels as Array<{ value: string | number; label: string }>;
      if (levels.length === 2) {
        features.push({ key: dim.key, dimKey: dim.key, displayName: dim.displayName, isNumeric: false, levelIndex: 0 });
      } else {
        for (let li = 0; li < levels.length - 1; li++) {
          features.push({
            key: `${dim.key}_${levels[li].value}`,
            dimKey: dim.key,
            displayName: `${dim.displayName} — ${levels[li].label}`,
            isNumeric: false,
            levelIndex: li,
          });
        }
      }
    }
  }
  return features;
}

function encodeLevel(
  rawValue: string | number | undefined,
  feat: FeatureInfo,
  dimensions: Dimension[]
): number {
  if (rawValue === undefined) return 0;
  if (feat.isNumeric) return Number(rawValue);

  const dim = dimensions.find((d) => d.key === feat.dimKey)!;
  const levels = dim.levels as Array<{ value: string | number; label: string }>;

  if (feat.levelIndex !== undefined) {
    // Binary: 1 if this value matches level[levelIndex], 0 otherwise
    return String(rawValue) === String(levels[feat.levelIndex].value) ? 1 : 0;
  }
  return 0;
}

function computeFeatureDiff(cardA: Card, cardB: Card, dimensions: Dimension[]): number[] {
  const features = buildFeatureNames(dimensions);
  return features.map((feat) => {
    const vA = encodeLevel(cardA.attributes[feat.dimKey], feat, dimensions);
    const vB = encodeLevel(cardB.attributes[feat.dimKey], feat, dimensions);
    return vA - vB;
  });
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

function logisticRegressionFit(
  X: number[][],
  y: number[],
  lr = 0.1,
  iters = 1000
): { weights: number[]; bias: number } {
  const n = X.length;
  const m = X[0]?.length ?? 0;
  let weights = new Array(m).fill(0);
  let bias = 0;

  for (let iter = 0; iter < iters; iter++) {
    const gradW = new Array(m).fill(0);
    let gradB = 0;
    for (let i = 0; i < n; i++) {
      const z = X[i].reduce((sum, xi, j) => sum + xi * weights[j], 0) + bias;
      const error = sigmoid(z) - y[i];
      for (let j = 0; j < m; j++) gradW[j] += error * X[i][j];
      gradB += error;
    }
    for (let j = 0; j < m; j++) weights[j] -= (lr / n) * gradW[j];
    bias -= (lr / n) * gradB;
  }

  return { weights, bias };
}

// ── Statistical helpers ────────────────────────────────────────────────────────

function erf(x: number): number {
  // Abramowitz & Stegun 7.1.26 — max error ~1.5e-7
  const p = 0.3275911;
  const [a1, a2, a3, a4, a5] = [0.254829592, -0.284496736, 1.421413741, -1.453152027, 1.061405429];
  const t = 1 / (1 + p * Math.abs(x));
  const poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))));
  const r = 1 - poly * Math.exp(-x * x);
  return x >= 0 ? r : -r;
}

function normalCDF(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

function pValueTwoTailed(z: number): number {
  return 2 * (1 - normalCDF(Math.abs(z)));
}

function invertMatrix(m: number[][]): number[][] | null {
  const n = m.length;
  const aug = m.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => +(i === j))]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[pivotRow][col])) pivotRow = row;
    }
    [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    if (Math.abs(aug[col][col]) < 1e-12) return null;
    const piv = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= piv;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const f = aug[row][col];
      for (let j = 0; j < 2 * n; j++) aug[row][j] -= f * aug[col][j];
    }
  }

  return aug.map((row) => row.slice(n));
}

function computeStdErrors(X: number[][], weights: number[], bias: number): number[] {
  const n = X.length;
  const k = weights.length;
  if (n === 0 || k === 0) return new Array(k).fill(Infinity);

  // Fisher Information Matrix: I = Xᵀ diag(p·(1−p)) X
  const FIM: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
  for (let i = 0; i < n; i++) {
    const z = X[i].reduce((s, xi, j) => s + xi * weights[j], 0) + bias;
    const p = sigmoid(z);
    const w = p * (1 - p);
    for (let j = 0; j < k; j++) {
      for (let l = 0; l < k; l++) FIM[j][l] += w * X[i][j] * X[i][l];
    }
  }
  for (let j = 0; j < k; j++) FIM[j][j] += 1e-6; // small ridge for stability

  const inv = invertMatrix(FIM);
  if (!inv) return new Array(k).fill(Infinity);

  return inv.map((row, i) => Math.sqrt(Math.max(0, row[i])));
}

function computeSampleRequirements(
  dimensions: Dimension[],
  features: FeatureInfo[],
  currentChoices: number
) {
  const k = features.length;
  const lMax = Math.max(
    ...dimensions.map((d) => (d.isNumeric ? 1 : (d.levels as Array<unknown>).length)),
    1
  );

  // Orme (2010) total comparisons: ceil(factor × L_max / 2)
  // Parameters rule: ceil(k × multiplier)
  const minAt = (ormeFactor: number, mult: number) =>
    Math.max(Math.ceil((ormeFactor * lMax) / 2), Math.ceil(k * mult));

  const minChoices = {
    at90: minAt(420, 10),
    at95: minAt(500, 15),
    at99: minAt(600, 25),
  };

  // Per-dimension share, weighted by number of parameters
  const dimParams = dimensions.map((d) => ({
    key: d.key,
    displayName: d.displayName,
    params: d.isNumeric ? 1 : Math.max(1, (d.levels as Array<unknown>).length - 1),
  }));
  const totalParams = dimParams.reduce((s, d) => s + d.params, 0) || 1;

  const perDimension = dimParams.map((dim) => {
    const share = dim.params / totalParams;
    return {
      key: dim.key,
      displayName: dim.displayName,
      minChoices: {
        at90: Math.max(1, Math.round(minChoices.at90 * share)),
        at95: Math.max(1, Math.round(minChoices.at95 * share)),
        at99: Math.max(1, Math.round(minChoices.at99 * share)),
      },
    };
  });

  return { totalParams: k, lMax, minChoices, currentChoices, perDimension };
}

export default router;

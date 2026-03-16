import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import {
  surveysTable,
  dimensionsTable,
  cardsTable,
} from "./schema/surveys";

const { Pool } = pg;

async function seed() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);

  console.log("Seeding default conjoint survey...");

  // Check if survey already exists
  const existing = await db.select().from(surveysTable);
  if (existing.length > 0) {
    console.log("Survey already exists, skipping seed.");
    await pool.end();
    return;
  }

  // 1. Create survey
  const [survey] = await db
    .insert(surveysTable)
    .values({
      name: "Maquininhas de Pagamento",
      description: "Pesquisa de preferências sobre terminais de pagamento POS para lojistas brasileiros.",
      tasksPerRespondent: 10,
      status: "active",
    })
    .returning();

  console.log(`Created survey id=${survey.id}`);

  // 2. Create dimensions
  const dimensionDefs = [
    {
      key: "priceRate",
      displayName: "Taxa de Processamento",
      levels: [
        { value: 1.5, label: "1,50%" },
        { value: 1.9, label: "1,90%" },
        { value: 2.3, label: "2,30%" },
        { value: 2.7, label: "2,70%" },
      ],
      isNumeric: 1,
      sortOrder: 0,
    },
    {
      key: "settlementSpeed",
      displayName: "Prazo de Recebimento",
      levels: [
        { value: "D0", label: "Mesmo dia (D0)" },
        { value: "D1", label: "Próximo dia útil (D1)" },
      ],
      isNumeric: 0,
      sortOrder: 1,
    },
    {
      key: "posDevice",
      displayName: "Maquininha (POS)",
      levels: [
        { value: "included", label: "Inclusa" },
        { value: "not_included", label: "Não Inclusa" },
      ],
      isNumeric: 0,
      sortOrder: 2,
    },
    {
      key: "monthlyFee",
      displayName: "Mensalidade",
      levels: [
        { value: 0, label: "Gratuita" },
        { value: 10, label: "R$ 10,00" },
        { value: 20, label: "R$ 20,00" },
      ],
      isNumeric: 1,
      sortOrder: 3,
    },
  ];

  const insertedDimensions = await db
    .insert(dimensionsTable)
    .values(dimensionDefs.map((d) => ({ ...d, surveyId: survey.id })))
    .returning();

  console.log(`Created ${insertedDimensions.length} dimensions`);

  // 3. Generate all cards (full factorial: 4 × 2 × 2 × 3 = 48 cards)
  const allLevels = dimensionDefs.map((d) => d.levels.map((l) => ({ key: d.key, value: l.value })));

  function cartesian<T>(arrays: T[][]): T[][] {
    return arrays.reduce<T[][]>(
      (acc, curr) => acc.flatMap((a) => curr.map((b) => [...a, b])),
      [[]]
    );
  }

  const combinations = cartesian(allLevels);
  const cardValues = combinations.map((combo) => {
    const attributes: Record<string, string | number> = {};
    for (const { key, value } of combo) {
      attributes[key] = value;
    }
    return { surveyId: survey.id, attributes };
  });

  await db.insert(cardsTable).values(cardValues);
  console.log(`Created ${cardValues.length} cards`);

  await pool.end();
  console.log("Seed complete!");
}

seed().catch((e) => {
  console.error(e);
  process.exit(1);
});

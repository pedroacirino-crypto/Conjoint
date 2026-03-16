import { pgTable, serial, text, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { z } from "zod/v4";

export const surveysTable = pgTable("surveys", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  tasksPerRespondent: integer("tasks_per_respondent").notNull().default(10),
  status: text("status").notNull().default("active"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type Survey = typeof surveysTable.$inferSelect;

export const DimensionLevelSchema = z.object({
  value: z.union([z.string(), z.number()]),
  label: z.string(),
});
export type DimensionLevel = z.infer<typeof DimensionLevelSchema>;

export const dimensionsTable = pgTable("dimensions", {
  id: serial("id").primaryKey(),
  surveyId: integer("survey_id").notNull().references(() => surveysTable.id),
  key: text("key").notNull(),
  displayName: text("display_name").notNull(),
  levels: jsonb("levels").notNull().$type<DimensionLevel[]>(),
  isNumeric: integer("is_numeric").notNull().default(0),
  noRepeatInPairs: integer("no_repeat_in_pairs").notNull().default(0),
  sortOrder: integer("sort_order").notNull().default(0),
});

export type Dimension = typeof dimensionsTable.$inferSelect;

export const cardsTable = pgTable("cards", {
  id: serial("id").primaryKey(),
  surveyId: integer("survey_id").notNull().references(() => surveysTable.id),
  attributes: jsonb("attributes").notNull().$type<Record<string, string | number>>(),
});

export type Card = typeof cardsTable.$inferSelect;

export const choicesV2Table = pgTable("choices_v2", {
  id: serial("id").primaryKey(),
  surveyId: integer("survey_id").notNull().references(() => surveysTable.id),
  sessionId: text("session_id").notNull(),
  cardAId: integer("card_a_id").notNull().references(() => cardsTable.id),
  cardBId: integer("card_b_id").notNull().references(() => cardsTable.id),
  chosenCardId: integer("chosen_card_id").notNull().references(() => cardsTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type ChoiceV2 = typeof choicesV2Table.$inferSelect;

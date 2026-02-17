import { pgTable, text, serial, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const contextDataSchema = z.object({
  objects: z.array(z.string()),
  attributes: z.array(z.string()),
  matrix: z.array(z.array(z.boolean()))
});

export type ContextData = z.infer<typeof contextDataSchema>;

export const multivalueDataSchema = z.object({
  objects: z.array(z.string()),
  attributes: z.array(z.string()),
  values: z.array(z.array(z.string())),
});

export type MultivalueData = z.infer<typeof multivalueDataSchema>;

export const scalingMethod = z.enum(["nominal", "ordinal", "dichotomic", "interordinal", "range"]);
export type ScalingMethod = z.infer<typeof scalingMethod>;

export const scalingConfigSchema = z.object({
  attribute: z.string(),
  method: scalingMethod,
  thresholds: z.array(z.number()).optional(),
  bins: z.number().min(2).max(50).optional(),
});
export type ScalingConfig = z.infer<typeof scalingConfigSchema>;

export const contexts = pgTable("contexts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  data: jsonb("data").$type<ContextData>().notNull(),
  multivalueData: jsonb("multivalue_data").$type<MultivalueData>(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertContextSchema = createInsertSchema(contexts).omit({ 
  id: true, 
  createdAt: true 
});

export type Context = typeof contexts.$inferSelect;
export type InsertContext = z.infer<typeof insertContextSchema>;

export interface FormalConcept {
  id: number;
  extent: string[];
  intent: string[];
  extentIndices: number[];
  intentIndices: number[];
  parents: number[];
  children: number[];
  level: number;
}

export interface Implication {
  id: number;
  premise: string[];
  conclusion: string[];
  premiseIndices: number[];
  conclusionIndices: number[];
  support: number;
  supportRatio: number;
}

export interface ExcelParseResult {
  objects: string[];
  attributes: string[];
  values: string[][];
  isBinary: boolean;
  uniqueValuesPerAttribute: Record<string, string[]>;
}

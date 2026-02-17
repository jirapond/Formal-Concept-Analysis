import { pgTable, text, serial, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// FCA Data Structures stored in JSON
// Context Data: { objects: string[], attributes: string[], matrix: boolean[][] }
export const contextDataSchema = z.object({
  objects: z.array(z.string()),
  attributes: z.array(z.string()),
  matrix: z.array(z.array(z.boolean()))
});

export type ContextData = z.infer<typeof contextDataSchema>;

export const contexts = pgTable("contexts", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  data: jsonb("data").$type<ContextData>().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertContextSchema = createInsertSchema(contexts).omit({ 
  id: true, 
  createdAt: true 
});

export type Context = typeof contexts.$inferSelect;
export type InsertContext = z.infer<typeof insertContextSchema>;

// Computed Concept Type (not stored in DB, but used in API/Frontend)
export interface FormalConcept {
  id: number; // calculated index
  extent: string[]; // objects
  intent: string[]; // attributes
  extentIndices: number[];
  intentIndices: number[];
  parents: number[]; // indices of parent concepts
  children: number[]; // indices of child concepts
  level: number;
}

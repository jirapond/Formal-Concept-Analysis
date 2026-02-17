import { db } from "./db";
import {
  contexts,
  type Context,
  type InsertContext
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  getContexts(): Promise<Context[]>;
  getContext(id: number): Promise<Context | undefined>;
  createContext(context: InsertContext): Promise<Context>;
  updateContext(id: number, context: Partial<InsertContext>): Promise<Context>;
  deleteContext(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getContexts(): Promise<Context[]> {
    return await db.select().from(contexts);
  }

  async getContext(id: number): Promise<Context | undefined> {
    const [context] = await db.select().from(contexts).where(eq(contexts.id, id));
    return context;
  }

  async createContext(insertContext: InsertContext): Promise<Context> {
    const [context] = await db.insert(contexts).values(insertContext).returning();
    return context;
  }

  async updateContext(id: number, updates: Partial<InsertContext>): Promise<Context> {
    const [updated] = await db.update(contexts)
      .set(updates)
      .where(eq(contexts.id, id))
      .returning();
    return updated;
  }

  async deleteContext(id: number): Promise<void> {
    await db.delete(contexts).where(eq(contexts.id, id));
  }
}

export const storage = new DatabaseStorage();

import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get(api.contexts.list.path, async (req, res) => {
    const contexts = await storage.getContexts();
    res.json(contexts);
  });

  app.get(api.contexts.get.path, async (req, res) => {
    const context = await storage.getContext(Number(req.params.id));
    if (!context) {
      return res.status(404).json({ message: 'Context not found' });
    }
    res.json(context);
  });

  app.post(api.contexts.create.path, async (req, res) => {
    try {
      const input = api.contexts.create.input.parse(req.body);
      const context = await storage.createContext(input);
      res.status(201).json(context);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.put(api.contexts.update.path, async (req, res) => {
    try {
      const input = api.contexts.update.input.parse(req.body);
      const context = await storage.updateContext(Number(req.params.id), input);
      if (!context) {
         return res.status(404).json({ message: 'Context not found' });
      }
      res.json(context);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      throw err;
    }
  });

  app.delete(api.contexts.delete.path, async (req, res) => {
    await storage.deleteContext(Number(req.params.id));
    res.status(204).send();
  });

  // Seed data if empty
  const existing = await storage.getContexts();
  if (existing.length === 0) {
    await storage.createContext({
      name: "Solar System Planets",
      description: "Basic characteristics of planets",
      data: {
        objects: ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"],
        attributes: ["Small", "Medium", "Large", "Near Sun", "Far Sun", "Has Moons"],
        // Simple example matrix
        matrix: [
          [true, false, false, true, false, false], // Mercury
          [true, false, false, true, false, false], // Venus
          [true, false, false, true, false, true],  // Earth
          [true, false, false, true, false, true],  // Mars
          [false, false, true, false, true, true],  // Jupiter
          [false, false, true, false, true, true],  // Saturn
          [false, true, false, false, true, true],  // Uranus
          [false, true, false, false, true, true],  // Neptune
        ]
      }
    });
  }

  return httpServer;
}

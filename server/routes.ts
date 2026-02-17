import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import multer from "multer";
import * as XLSX from "xlsx";
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import type { ExcelParseResult, ContextData, MultivalueData, ScalingConfig } from "@shared/schema";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 }
});

function parseExcelBuffer(buffer: Buffer): ExcelParseResult {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawData: string[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  if (rawData.length < 2) {
    throw new Error("Excel file must have at least a header row and one data row");
  }

  const headerRow = rawData[0].map(String);
  const attributes = headerRow.slice(1);
  const objects: string[] = [];
  const values: string[][] = [];

  for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row[0] && row.every((c: any) => !c)) continue;
    objects.push(String(row[0] || `Object ${i}`));
    const rowValues: string[] = [];
    for (let j = 1; j < headerRow.length; j++) {
      rowValues.push(String(row[j] ?? ""));
    }
    values.push(rowValues);
  }

  const uniqueValuesPerAttribute: Record<string, string[]> = {};
  for (let j = 0; j < attributes.length; j++) {
    const uniqueVals = new Set<string>();
    for (let i = 0; i < values.length; i++) {
      const v = values[i][j];
      if (v !== "") uniqueVals.add(v);
    }
    uniqueValuesPerAttribute[attributes[j]] = Array.from(uniqueVals).sort();
  }

  const binaryValues = new Set(["0", "1", "true", "false", "yes", "no", "x", ""]);
  let isBinary = true;
  for (const attr of attributes) {
    const vals = uniqueValuesPerAttribute[attr];
    if (vals.some(v => !binaryValues.has(v.toLowerCase()))) {
      isBinary = false;
      break;
    }
  }

  return { objects, attributes, values, isBinary, uniqueValuesPerAttribute };
}

function applyScaling(
  multivalueData: MultivalueData,
  scalingConfigs: ScalingConfig[]
): ContextData {
  const { objects, attributes, values } = multivalueData;
  const newAttributes: string[] = [];
  const columnMappings: { attrIndex: number; matchFn: (val: string) => boolean }[] = [];

  for (let j = 0; j < attributes.length; j++) {
    const attr = attributes[j];
    const config = scalingConfigs.find(c => c.attribute === attr);
    const method = config?.method || "nominal";

    const uniqueVals = new Set<string>();
    for (let i = 0; i < values.length; i++) {
      const v = values[i][j];
      if (v !== "") uniqueVals.add(v);
    }
    const sortedVals = Array.from(uniqueVals).sort();

    const allNumeric = sortedVals.every(v => !isNaN(Number(v)) && v !== "");

    if (method === "nominal") {
      for (const val of sortedVals) {
        newAttributes.push(`${attr}=${val}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v === val,
        });
      }
    } else if (method === "dichotomic") {
      if (sortedVals.length === 2) {
        newAttributes.push(`${attr}=${sortedVals[1]}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v === sortedVals[1],
        });
      } else {
        for (const val of sortedVals) {
          newAttributes.push(`${attr}=${val}`);
          columnMappings.push({
            attrIndex: j,
            matchFn: (v) => v === val,
          });
        }
      }
    } else if (method === "range" && allNumeric) {
      const numVals = sortedVals.map(Number).sort((a, b) => a - b);
      const minVal = numVals[0];
      const maxVal = numVals[numVals.length - 1];
      const binCount = config?.bins || 5;

      if (minVal === maxVal) {
        newAttributes.push(`${attr}=${minVal}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: () => true,
        });
      } else {
        const binWidth = (maxVal - minVal) / binCount;
        for (let b = 0; b < binCount; b++) {
          const lo = minVal + b * binWidth;
          const hi = b === binCount - 1 ? maxVal : minVal + (b + 1) * binWidth;
          const loLabel = Number.isInteger(lo) ? lo.toString() : lo.toFixed(1);
          const hiLabel = Number.isInteger(hi) ? hi.toString() : hi.toFixed(1);
          const label = `${attr}:[${loLabel}-${hiLabel}]`;
          newAttributes.push(label);
          const capturedLo = lo;
          const capturedHi = hi;
          const isLast = b === binCount - 1;
          columnMappings.push({
            attrIndex: j,
            matchFn: (v) => {
              if (v === "") return false;
              const n = Number(v);
              return isLast ? (n >= capturedLo && n <= capturedHi) : (n >= capturedLo && n < capturedHi);
            },
          });
        }
      }
    } else if (method === "ordinal" && allNumeric) {
      const numVals = sortedVals.map(Number).sort((a, b) => a - b);
      for (const threshold of numVals) {
        newAttributes.push(`${attr}>=${threshold}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v !== "" && Number(v) >= threshold,
        });
      }
    } else if (method === "interordinal" && allNumeric) {
      const numVals = sortedVals.map(Number).sort((a, b) => a - b);
      for (const threshold of numVals) {
        newAttributes.push(`${attr}>=${threshold}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v !== "" && Number(v) >= threshold,
        });
      }
      for (const threshold of numVals) {
        newAttributes.push(`${attr}<=${threshold}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v !== "" && Number(v) <= threshold,
        });
      }
    } else {
      for (const val of sortedVals) {
        newAttributes.push(`${attr}=${val}`);
        columnMappings.push({
          attrIndex: j,
          matchFn: (v) => v === val,
        });
      }
    }
  }

  const matrix: boolean[][] = [];
  for (let i = 0; i < objects.length; i++) {
    const row: boolean[] = [];
    for (const mapping of columnMappings) {
      row.push(mapping.matchFn(values[i][mapping.attrIndex]));
    }
    matrix.push(row);
  }

  return { objects, attributes: newAttributes, matrix };
}

function valuesToBinaryContext(multivalueData: MultivalueData): ContextData {
  const { objects, attributes, values } = multivalueData;
  const trueValues = new Set(["1", "true", "yes", "x", "TRUE"]);
  const matrix: boolean[][] = values.map(row =>
    row.map(v => trueValues.has(v))
  );
  return { objects, attributes, matrix };
}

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

  app.post(api.contexts.upload.path, upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }
      const result = parseExcelBuffer(req.file.buffer);
      res.json(result);
    } catch (err: any) {
      return res.status(400).json({ message: err.message || "Failed to parse file" });
    }
  });

  app.post(api.contexts.scale.path, async (req, res) => {
    try {
      const input = api.contexts.scale.input.parse(req.body);
      const { multivalueData, scalingConfigs, name, description } = input;

      let binaryData: ContextData;
      const allNominal = scalingConfigs.length === 0 || 
        scalingConfigs.every(c => c.method === "nominal");
      
      const binaryValues = new Set(["0", "1", "true", "false", "yes", "no", "x", "", "TRUE", "FALSE"]);
      const isBinaryData = multivalueData.values.every(row => 
        row.every(v => binaryValues.has(v.toLowerCase()))
      );

      if (isBinaryData && scalingConfigs.length === 0) {
        binaryData = valuesToBinaryContext(multivalueData);
      } else {
        binaryData = applyScaling(multivalueData, scalingConfigs);
      }

      const context = await storage.createContext({
        name,
        description: description || null,
        data: binaryData,
        multivalueData,
      });
      res.status(201).json(context);
    } catch (err: any) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      }
      return res.status(400).json({ message: err.message || "Scaling failed" });
    }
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
        matrix: [
          [true, false, false, true, false, false],
          [true, false, false, true, false, false],
          [true, false, false, true, false, true],
          [true, false, false, true, false, true],
          [false, false, true, false, true, true],
          [false, false, true, false, true, true],
          [false, true, false, false, true, true],
          [false, true, false, false, true, true],
        ]
      }
    });

    try {
      const csvPath = path.join(__dirname, "data", "Green_Consumption_Behavior_2024.csv");
      if (fs.existsSync(csvPath)) {
        const csvContent = fs.readFileSync(csvPath, "utf-8");
        const lines = csvContent.split("\n").filter(l => l.trim());
        const header = lines[0].split(",");

        const selectedCols = [
          "Gender", "Income_Level", "Cultural_Eco_Alignment",
          "Emotional_Guilt_Score", "Emotional_Pride_Score",
          "Social_Influence_Score", "Green_Knowledge_Level",
          "Clicks_on_Green_Products", "Previous_Green_Purchases",
          "Device_Type", "Referral_Source", "Product_Category",
          "Green_Product_Rating", "Green_Purchase_Made"
        ];
        const colIndices = selectedCols.map(c => header.indexOf(c)).filter(i => i >= 0);
        const attributes = colIndices.map(i => header[i]);

        const sampleSize = 100;
        const step = Math.max(1, Math.floor((lines.length - 1) / sampleSize));
        const objects: string[] = [];
        const values: string[][] = [];

        for (let i = 1; i < lines.length && objects.length < sampleSize; i += step) {
          const parts = lines[i].split(",");
          objects.push(parts[0] || `User${i}`);
          values.push(colIndices.map(j => parts[j] || ""));
        }

        const multivalueData: MultivalueData = { objects, attributes, values };

        const scalingConfigs: ScalingConfig[] = attributes.map(attr => {
          const vals = new Set<string>();
          for (const row of values) {
            const idx = attributes.indexOf(attr);
            if (row[idx]) vals.add(row[idx]);
          }
          const allNumeric = Array.from(vals).every(v => !isNaN(Number(v)) && v !== "");
          const uniqueCount = vals.size;

          if (allNumeric && uniqueCount > 10) {
            return { attribute: attr, method: "range" as const, bins: 5 };
          } else if (allNumeric && uniqueCount <= 10) {
            return { attribute: attr, method: "ordinal" as const };
          } else {
            return { attribute: attr, method: "nominal" as const };
          }
        });

        const binaryData = applyScaling(multivalueData, scalingConfigs);

        await storage.createContext({
          name: "Green Consumption Behavior 2024",
          description: "Consumer green purchasing behavior dataset (100 sampled users). Attributes include demographics, psychological scores, and purchase behavior. Scaled from multivalue data.",
          data: binaryData,
          multivalueData,
        });
      }
    } catch (err) {
      console.error("Failed to seed Green Consumption data:", err);
    }
  }

  return httpServer;
}

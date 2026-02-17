import type { Implication } from "@shared/schema";

export type Language = "en" | "th";

export interface InsightCard {
  id: number;
  titleEn: string;
  titleTh: string;
  descriptionEn: string;
  descriptionTh: string;
  strength: "strong" | "moderate" | "weak";
  supportRatio: number;
  support: number;
  totalObjects: number;
  premise: string[];
  conclusion: string[];
  category: string;
}

interface ParsedAttribute {
  base: string;
  operator: string;
  value: string;
  raw: string;
}

function parseAttribute(attr: string): ParsedAttribute {
  const rangeMatch = attr.match(/^(.+?):\[(.+?)-(.+?)\]$/);
  if (rangeMatch) {
    return { base: rangeMatch[1], operator: "range", value: `${rangeMatch[2]}-${rangeMatch[3]}`, raw: attr };
  }

  const opMatch = attr.match(/^(.+?)(>=|<=|>|<|=)(.+)$/);
  if (opMatch) {
    return { base: opMatch[1], operator: opMatch[2], value: opMatch[3], raw: attr };
  }

  return { base: attr, operator: "is", value: attr, raw: attr };
}

function describeAttribute(parsed: ParsedAttribute, lang: Language): string {
  const name = parsed.base.replace(/_/g, " ");
  if (parsed.operator === "range") {
    const [lo, hi] = parsed.value.split("-");
    return lang === "en"
      ? `${name} is in range ${lo} to ${hi}`
      : `${name} อยู่ในช่วง ${lo} ถึง ${hi}`;
  }
  if (parsed.operator === ">=") {
    return lang === "en"
      ? `${name} is at least ${parsed.value}`
      : `${name} มีค่าตั้งแต่ ${parsed.value} ขึ้นไป`;
  }
  if (parsed.operator === "<=") {
    return lang === "en"
      ? `${name} is at most ${parsed.value}`
      : `${name} มีค่าไม่เกิน ${parsed.value}`;
  }
  if (parsed.operator === ">") {
    return lang === "en"
      ? `${name} is greater than ${parsed.value}`
      : `${name} มีค่ามากกว่า ${parsed.value}`;
  }
  if (parsed.operator === "<") {
    return lang === "en"
      ? `${name} is less than ${parsed.value}`
      : `${name} มีค่าน้อยกว่า ${parsed.value}`;
  }
  if (parsed.operator === "=") {
    return lang === "en"
      ? `${name} is "${parsed.value}"`
      : `${name} เป็น "${parsed.value}"`;
  }
  return lang === "en" ? `has "${parsed.raw}"` : `มี "${parsed.raw}"`;
}

function describeAttributes(attrs: string[], lang: Language): string {
  const parsed = attrs.map(parseAttribute);
  const descriptions = parsed.map(p => describeAttribute(p, lang));
  if (descriptions.length === 1) return descriptions[0];
  const joiner = lang === "en" ? " AND " : " และ ";
  return descriptions.join(joiner);
}

function getStrength(ratio: number): "strong" | "moderate" | "weak" {
  if (ratio >= 0.3) return "strong";
  if (ratio >= 0.1) return "moderate";
  return "weak";
}

function getStrengthLabel(strength: "strong" | "moderate" | "weak", lang: Language): string {
  const labels = {
    strong: { en: "Strong Pattern", th: "รูปแบบชัดเจน" },
    moderate: { en: "Moderate Pattern", th: "รูปแบบปานกลาง" },
    weak: { en: "Weak Pattern", th: "รูปแบบเล็กน้อย" },
  };
  return labels[strength][lang];
}

function categorizeRule(premise: ParsedAttribute[], conclusion: ParsedAttribute[]): string {
  const allAttrs = [...premise, ...conclusion];
  const bases = allAttrs.map(a => a.base.toLowerCase());

  const demographicKeys = ["age", "gender", "income", "income_level", "device", "device_type"];
  const behaviorKeys = ["clicks", "purchase", "previous", "session", "time_spent", "green_purchase", "green_consumption"];
  const psychKeys = ["emotional", "guilt", "pride", "social", "influence", "cultural", "knowledge", "eco", "alignment"];
  const productKeys = ["product", "category", "rating", "referral", "source"];

  const hasDemographic = bases.some(b => demographicKeys.some(k => b.includes(k)));
  const hasBehavior = bases.some(b => behaviorKeys.some(k => b.includes(k)));
  const hasPsych = bases.some(b => psychKeys.some(k => b.includes(k)));
  const hasProduct = bases.some(b => productKeys.some(k => b.includes(k)));

  if (hasDemographic && hasBehavior) return "demographic-behavior";
  if (hasPsych && hasBehavior) return "psychographic-behavior";
  if (hasDemographic && hasPsych) return "demographic-psychographic";
  if (hasProduct && hasBehavior) return "product-behavior";
  if (hasPsych) return "psychographic";
  if (hasBehavior) return "behavior";
  if (hasDemographic) return "demographic";
  if (hasProduct) return "product";
  return "general";
}

const categoryLabels: Record<string, { en: string; th: string }> = {
  "demographic-behavior": { en: "Demographics & Behavior", th: "ข้อมูลประชากร & พฤติกรรม" },
  "psychographic-behavior": { en: "Psychology & Behavior", th: "จิตวิทยา & พฤติกรรม" },
  "demographic-psychographic": { en: "Demographics & Psychology", th: "ข้อมูลประชากร & จิตวิทยา" },
  "product-behavior": { en: "Product & Behavior", th: "ผลิตภัณฑ์ & พฤติกรรม" },
  "psychographic": { en: "Psychographic Insights", th: "ข้อมูลเชิงจิตวิทยา" },
  "behavior": { en: "Behavioral Patterns", th: "รูปแบบพฤติกรรม" },
  "demographic": { en: "Demographic Patterns", th: "รูปแบบประชากร" },
  "product": { en: "Product Insights", th: "ข้อมูลเชิงผลิตภัณฑ์" },
  "general": { en: "General Insights", th: "ข้อมูลเชิงลึกทั่วไป" },
};

export function getCategoryLabel(category: string, lang: Language): string {
  return categoryLabels[category]?.[lang] || categoryLabels["general"][lang];
}

export function generateInsights(
  implications: Implication[],
  totalObjects: number
): InsightCard[] {
  const sorted = [...implications].sort((a, b) => b.supportRatio - a.supportRatio);

  return sorted.map((impl, idx) => {
    const premiseParsed = impl.premise.map(parseAttribute);
    const conclusionParsed = impl.conclusion.map(parseAttribute);

    const premiseDescEn = describeAttributes(impl.premise, "en");
    const premiseDescTh = describeAttributes(impl.premise, "th");
    const conclusionDescEn = describeAttributes(impl.conclusion, "en");
    const conclusionDescTh = describeAttributes(impl.conclusion, "th");

    const strength = getStrength(impl.supportRatio);
    const category = categorizeRule(premiseParsed, conclusionParsed);

    const pctText = (impl.supportRatio * 100).toFixed(1);

    const titleEn = `When ${premiseDescEn}, then ${conclusionDescEn}`;
    const titleTh = `เมื่อ${premiseDescTh} จะพบว่า${conclusionDescTh}`;

    const descriptionEn = `Recommendation: Objects where ${premiseDescEn} always also have ${conclusionDescEn}. This pattern applies to ${impl.support} out of ${totalObjects} objects (${pctText}%). ${getStrengthLabel(strength, "en")}.`;
    const descriptionTh = `คำแนะนำ: วัตถุที่${premiseDescTh} จะมี${conclusionDescTh}ด้วยเสมอ รูปแบบนี้พบใน ${impl.support} จาก ${totalObjects} วัตถุ (${pctText}%) ${getStrengthLabel(strength, "th")}`;

    return {
      id: idx,
      titleEn,
      titleTh,
      descriptionEn,
      descriptionTh,
      strength,
      supportRatio: impl.supportRatio,
      support: impl.support,
      totalObjects,
      premise: impl.premise,
      conclusion: impl.conclusion,
      category,
    };
  });
}

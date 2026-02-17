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

export interface CategorySummary {
  category: string;
  ruleCount: number;
  strongCount: number;
  moderateCount: number;
  weakCount: number;
  avgSupportRatio: number;
  keyAttributes: string[];
  topRules: InsightCard[];
  summaryEn: string;
  summaryTh: string;
  actionEn: string[];
  actionTh: string[];
}

function extractKeyAttributes(cards: InsightCard[]): string[] {
  const freq: Record<string, number> = {};
  for (const c of cards) {
    for (const attr of [...c.premise, ...c.conclusion]) {
      const parsed = parseAttribute(attr);
      const base = parsed.base.replace(/_/g, " ");
      freq[base] = (freq[base] || 0) + 1;
    }
  }
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);
}

function generateActionItems(cards: InsightCard[], category: string, lang: Language): string[] {
  const actions: string[] = [];
  const strong = cards.filter(c => c.strength === "strong");
  const topRules = (strong.length > 0 ? strong : cards).slice(0, 5);

  const premiseAttrs = new Set<string>();
  const conclusionAttrs = new Set<string>();
  for (const r of topRules) {
    for (const p of r.premise) {
      premiseAttrs.add(parseAttribute(p).base.replace(/_/g, " "));
    }
    for (const c of r.conclusion) {
      conclusionAttrs.add(parseAttribute(c).base.replace(/_/g, " "));
    }
  }

  const premiseList = Array.from(premiseAttrs).slice(0, 4);
  const conclusionList = Array.from(conclusionAttrs).slice(0, 4);

  if (premiseList.length > 0 && conclusionList.length > 0) {
    if (lang === "en") {
      actions.push(
        `Focus on monitoring "${premiseList.join('", "')}" as key driving factors - they reliably predict "${conclusionList.join('", "')}".`
      );
      actions.push(
        `Use the relationship between these attributes to build predictive models or decision criteria.`
      );
    } else {
      actions.push(
        `ให้ความสำคัญกับการติดตาม "${premiseList.join('", "')}" เนื่องจากเป็นปัจจัยหลักที่สามารถทำนาย "${conclusionList.join('", "')}" ได้อย่างน่าเชื่อถือ`
      );
      actions.push(
        `ใช้ความสัมพันธ์ระหว่างคุณลักษณะเหล่านี้เพื่อสร้างแบบจำลองเชิงพยากรณ์หรือเกณฑ์การตัดสินใจ`
      );
    }
  }

  const avgPct = (cards.reduce((s, c) => s + c.supportRatio, 0) / cards.length * 100).toFixed(1);
  if (lang === "en") {
    actions.push(
      `These ${cards.length} rules cover an average of ${avgPct}% of all objects - ${Number(avgPct) >= 20 ? "a significant portion worth strategic attention" : "a subset that may warrant targeted investigation"}.`
    );
    if (strong.length > 0) {
      actions.push(
        `Prioritize the ${strong.length} strong pattern(s) for immediate application, as they have the highest reliability.`
      );
    }
  } else {
    actions.push(
      `กฎทั้ง ${cards.length} ข้อนี้ครอบคลุมเฉลี่ย ${avgPct}% ของวัตถุทั้งหมด - ${Number(avgPct) >= 20 ? "เป็นสัดส่วนที่มีนัยสำคัญควรให้ความสนใจเชิงกลยุทธ์" : "เป็นกลุ่มย่อยที่ควรศึกษาเพิ่มเติมเฉพาะกลุ่ม"}`
    );
    if (strong.length > 0) {
      actions.push(
        `ให้ความสำคัญกับ ${strong.length} รูปแบบที่ชัดเจนก่อน เนื่องจากมีความน่าเชื่อถือสูงสุดและสามารถนำไปใช้ได้ทันที`
      );
    }
  }

  return actions;
}

function generateSummaryText(
  cards: InsightCard[],
  category: string,
  totalObjects: number,
  lang: Language
): string {
  const strongCount = cards.filter(c => c.strength === "strong").length;
  const modCount = cards.filter(c => c.strength === "moderate").length;
  const weakCount = cards.filter(c => c.strength === "weak").length;
  const keyAttrs = extractKeyAttributes(cards);
  const catLabel = getCategoryLabel(category, lang);

  if (lang === "en") {
    let s = `In the "${catLabel}" category, ${cards.length} implication rules were discovered from ${totalObjects} objects. `;
    if (strongCount > 0) {
      s += `${strongCount} rule(s) show strong patterns (covering 30%+ of objects). `;
    }
    if (modCount > 0) {
      s += `${modCount} rule(s) show moderate patterns. `;
    }
    if (weakCount > 0) {
      s += `${weakCount} rule(s) show weaker patterns. `;
    }
    s += `The most frequently involved attributes are: ${keyAttrs.join(", ")}. `;
    s += `These rules reveal that certain attribute combinations always co-occur, which can guide decision-making and resource allocation.`;
    return s;
  } else {
    let s = `ในหมวดหมู่ "${catLabel}" พบกฎนัยสำคัญทั้งหมด ${cards.length} ข้อจาก ${totalObjects} วัตถุ `;
    if (strongCount > 0) {
      s += `มี ${strongCount} ข้อที่เป็นรูปแบบชัดเจน (ครอบคลุมมากกว่า 30% ของวัตถุ) `;
    }
    if (modCount > 0) {
      s += `${modCount} ข้อเป็นรูปแบบปานกลาง `;
    }
    if (weakCount > 0) {
      s += `${weakCount} ข้อเป็นรูปแบบเล็กน้อย `;
    }
    s += `คุณลักษณะที่เกี่ยวข้องบ่อยที่สุดคือ: ${keyAttrs.join(", ")} `;
    s += `กฎเหล่านี้แสดงให้เห็นว่าคุณลักษณะบางอย่างเกิดขึ้นร่วมกันเสมอ ซึ่งสามารถใช้เป็นแนวทางในการตัดสินใจและจัดสรรทรัพยากร`;
    return s;
  }
}

export function generateOverallSummary(
  insights: InsightCard[],
  totalObjects: number,
  lang: Language
): { summaryText: string; actions: string[] } {
  if (insights.length === 0) {
    return {
      summaryText: lang === "en"
        ? "No implication rules were found in this context."
        : "ไม่พบกฎนัยสำคัญในข้อมูลชุดนี้",
      actions: [],
    };
  }

  const strongCount = insights.filter(c => c.strength === "strong").length;
  const modCount = insights.filter(c => c.strength === "moderate").length;
  const weakCount = insights.filter(c => c.strength === "weak").length;
  const categories = Array.from(new Set(insights.map(i => i.category)));
  const keyAttrs = extractKeyAttributes(insights);

  let summaryText: string;
  if (lang === "en") {
    summaryText = `Overall, ${insights.length} implication rules were discovered across ${categories.length} category(ies) from ${totalObjects} objects. `;
    summaryText += `Strength breakdown: ${strongCount} strong, ${modCount} moderate, ${weakCount} weak. `;
    summaryText += `Key attributes driving these patterns: ${keyAttrs.join(", ")}. `;
    summaryText += `These rules mean that when certain attributes are present, other attributes are guaranteed to also be present — this knowledge can be used for prediction, quality assurance, and strategic planning.`;
  } else {
    summaryText = `โดยรวมพบกฎนัยสำคัญทั้งหมด ${insights.length} ข้อ จาก ${categories.length} หมวดหมู่ ใน ${totalObjects} วัตถุ `;
    summaryText += `แบ่งตามระดับความชัดเจน: ชัดเจน ${strongCount} ข้อ, ปานกลาง ${modCount} ข้อ, เล็กน้อย ${weakCount} ข้อ `;
    summaryText += `คุณลักษณะหลักที่ขับเคลื่อนรูปแบบเหล่านี้: ${keyAttrs.join(", ")} `;
    summaryText += `กฎเหล่านี้หมายความว่าเมื่อมีคุณลักษณะบางอย่างเกิดขึ้น คุณลักษณะอื่นจะเกิดขึ้นร่วมด้วยเสมอ — ความรู้นี้สามารถนำไปใช้ในการพยากรณ์ การควบคุมคุณภาพ และการวางแผนเชิงกลยุทธ์`;
  }

  const actions = generateActionItems(insights, "all", lang);

  return { summaryText, actions };
}

export function generateCategorySummaries(
  insights: InsightCard[],
  totalObjects: number
): CategorySummary[] {
  const grouped: Record<string, InsightCard[]> = {};
  for (const insight of insights) {
    if (!grouped[insight.category]) grouped[insight.category] = [];
    grouped[insight.category].push(insight);
  }

  return Object.entries(grouped)
    .map(([category, cards]) => {
      const strongCount = cards.filter(c => c.strength === "strong").length;
      const moderateCount = cards.filter(c => c.strength === "moderate").length;
      const weakCount = cards.filter(c => c.strength === "weak").length;
      const avgSupportRatio = cards.reduce((s, c) => s + c.supportRatio, 0) / cards.length;
      const keyAttributes = extractKeyAttributes(cards);
      const topRules = cards.slice(0, 3);

      return {
        category,
        ruleCount: cards.length,
        strongCount,
        moderateCount,
        weakCount,
        avgSupportRatio,
        keyAttributes,
        topRules,
        summaryEn: generateSummaryText(cards, category, totalObjects, "en"),
        summaryTh: generateSummaryText(cards, category, totalObjects, "th"),
        actionEn: generateActionItems(cards, category, "en"),
        actionTh: generateActionItems(cards, category, "th"),
      };
    })
    .sort((a, b) => b.strongCount - a.strongCount || b.ruleCount - a.ruleCount);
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

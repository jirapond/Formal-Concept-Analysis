import { ContextData, FormalConcept, Implication } from "@shared/schema";

function isSubset(a: number[], b: number[]): boolean {
  if (a.length > b.length) return false;
  const bSet = new Set(b);
  return a.every(val => bSet.has(val));
}

function areEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const aSet = new Set(a);
  return b.every(val => aSet.has(val));
}

function getExtent(attributeIndices: number[], matrix: boolean[][], objectCount: number): number[] {
  const extent: number[] = [];
  for (let i = 0; i < objectCount; i++) {
    let hasAll = true;
    for (const attrIdx of attributeIndices) {
      if (!matrix[i][attrIdx]) {
        hasAll = false;
        break;
      }
    }
    if (hasAll) extent.push(i);
  }
  return extent;
}

function getIntent(objectIndices: number[], matrix: boolean[][], attributeCount: number): number[] {
  const intent: number[] = [];
  if (objectIndices.length === 0) {
    return Array.from({ length: attributeCount }, (_, i) => i);
  }
  for (let j = 0; j < attributeCount; j++) {
    let isCommon = true;
    for (const objIdx of objectIndices) {
      if (!matrix[objIdx][j]) {
        isCommon = false;
        break;
      }
    }
    if (isCommon) intent.push(j);
  }
  return intent;
}

function intentToKey(intent: number[]): string {
  return intent.join(",");
}

function nextClosure(
  current: number[],
  attributeCount: number,
  matrix: boolean[][],
  objectCount: number
): number[] | null {
  const currentSet = new Set(current);
  
  for (let i = attributeCount - 1; i >= 0; i--) {
    if (currentSet.has(i)) {
      currentSet.delete(i);
    } else {
      const candidate = new Set(currentSet);
      candidate.add(i);
      
      const candidateArr = Array.from(candidate).sort((a, b) => a - b);
      const extent = getExtent(candidateArr, matrix, objectCount);
      const closure = getIntent(extent, matrix, attributeCount);
      
      let isValid = true;
      for (const attr of closure) {
        if (attr < i && !candidate.has(attr)) {
          isValid = false;
          break;
        }
      }
      
      if (isValid) {
        return closure.sort((a, b) => a - b);
      }
    }
  }
  
  return null;
}

export function computeConcepts(data: ContextData): FormalConcept[] {
  const { objects, attributes, matrix } = data;
  const concepts: FormalConcept[] = [];
  const seenIntents = new Set<string>();
  
  const maxConcepts = 2000;
  
  if (objects.length <= 30 && attributes.length <= 30) {
    let current: number[] = getIntent([], matrix, attributes.length);
    current.sort((a, b) => a - b);
    
    const addConcept = (intentIndices: number[]) => {
      const key = intentToKey(intentIndices);
      if (seenIntents.has(key)) return;
      seenIntents.add(key);
      
      const extentIndices = getExtent(intentIndices, matrix, objects.length);
      concepts.push({
        id: 0,
        extent: extentIndices.map(i => objects[i]),
        intent: intentIndices.map(i => attributes[i]),
        extentIndices,
        intentIndices,
        parents: [],
        children: [],
        level: 0,
      });
    };
    
    addConcept(current);
    
    let iterations = 0;
    while (concepts.length < maxConcepts && iterations < 100000) {
      iterations++;
      const next = nextClosure(current, attributes.length, matrix, objects.length);
      if (!next) break;
      addConcept(next);
      current = next;
    }
  } else {
    const addConceptFromIntent = (intentIndices: number[]) => {
      const sorted = [...intentIndices].sort((a, b) => a - b);
      const key = intentToKey(sorted);
      if (seenIntents.has(key)) return;
      seenIntents.add(key);
      
      const extentIndices = getExtent(sorted, matrix, objects.length);
      const closedIntent = getIntent(extentIndices, matrix, attributes.length);
      
      if (!areEqual(sorted, closedIntent.sort((a, b) => a - b))) return;
      
      concepts.push({
        id: 0,
        extent: extentIndices.map(i => objects[i]),
        intent: sorted.map(i => attributes[i]),
        extentIndices,
        intentIndices: sorted,
        parents: [],
        children: [],
        level: 0,
      });
    };
    
    const allAttrs = Array.from({ length: attributes.length }, (_, i) => i);
    addConceptFromIntent(allAttrs);
    
    for (let i = 0; i < objects.length && concepts.length < maxConcepts; i++) {
      const objectIntent: number[] = [];
      for (let j = 0; j < attributes.length; j++) {
        if (matrix[i][j]) objectIntent.push(j);
      }
      addConceptFromIntent(objectIntent);
    }
    
    let changed = true;
    let rounds = 0;
    while (changed && concepts.length < maxConcepts && rounds < 50) {
      changed = false;
      rounds++;
      const len = concepts.length;
      for (let i = 0; i < len && concepts.length < maxConcepts; i++) {
        for (let j = i + 1; j < len && concepts.length < maxConcepts; j++) {
          const intersection = concepts[i].intentIndices.filter(x =>
            concepts[j].intentIndices.includes(x)
          );
          const key = intentToKey(intersection.sort((a, b) => a - b));
          if (!seenIntents.has(key)) {
            addConceptFromIntent(intersection);
            changed = true;
          }
        }
      }
    }
  }

  concepts.sort((a, b) => b.extentIndices.length - a.extentIndices.length);
  concepts.forEach((c, i) => c.id = i);

  for (let i = 0; i < concepts.length; i++) {
    for (let j = 0; j < concepts.length; j++) {
      if (i === j) continue;
      
      const child = concepts[i];
      const parent = concepts[j];
      
      if (child.extentIndices.length >= parent.extentIndices.length) continue;
      
      if (isSubset(child.extentIndices, parent.extentIndices)) {
        let isDirect = true;
        for (let k = 0; k < concepts.length; k++) {
          if (k === i || k === j) continue;
          const mid = concepts[k];
          if (mid.extentIndices.length <= child.extentIndices.length ||
              mid.extentIndices.length >= parent.extentIndices.length) continue;
          
          if (isSubset(child.extentIndices, mid.extentIndices) && 
              isSubset(mid.extentIndices, parent.extentIndices)) {
            isDirect = false;
            break;
          }
        }
        
        if (isDirect) {
          if (!child.parents.includes(parent.id)) child.parents.push(parent.id);
          if (!parent.children.includes(child.id)) parent.children.push(child.id);
        }
      }
    }
  }

  const calculateLevel = (conceptId: number, currentLevel: number) => {
    const concept = concepts.find(c => c.id === conceptId);
    if (!concept) return;
    if (currentLevel > concept.level) concept.level = currentLevel;
    concept.children.forEach(childId => calculateLevel(childId, currentLevel + 1));
  };
  
  const roots = concepts.filter(c => c.parents.length === 0);
  roots.forEach(root => calculateLevel(root.id, 0));

  return concepts;
}

function closureOfAttributes(
  attrIndices: number[],
  matrix: boolean[][],
  objectCount: number,
  attributeCount: number
): number[] {
  const extent = getExtent(attrIndices, matrix, objectCount);
  return getIntent(extent, matrix, attributeCount);
}

export function computeImplications(data: ContextData): Implication[] {
  const { objects, attributes, matrix } = data;
  const n = attributes.length;
  const m = objects.length;
  const implications: Implication[] = [];
  const maxImplications = 5000;

  const closureCache = new Map<string, number[]>();

  function getClosure(indices: number[]): number[] {
    const key = indices.join(",");
    if (closureCache.has(key)) return closureCache.get(key)!;
    const result = closureOfAttributes(indices, matrix, m, n);
    closureCache.set(key, result);
    return result;
  }

  function getSupport(indices: number[]): number {
    return getExtent(indices, matrix, m).length;
  }

  for (let i = 0; i < n && implications.length < maxImplications; i++) {
    const closure = getClosure([i]);
    if (closure.length > 1) {
      const conclusion = closure.filter(x => x !== i);
      const support = getSupport(closure);
      implications.push({
        id: implications.length,
        premise: [attributes[i]],
        conclusion: conclusion.map(j => attributes[j]),
        premiseIndices: [i],
        conclusionIndices: conclusion,
        support,
        supportRatio: m > 0 ? support / m : 0,
      });
    }
  }

  if (n <= 100) {
    for (let i = 0; i < n && implications.length < maxImplications; i++) {
      for (let j = i + 1; j < n && implications.length < maxImplications; j++) {
        const pair = [i, j];
        const closure = getClosure(pair);

        if (closure.length <= 2) continue;

        const singleClosureI = getClosure([i]);
        const singleClosureJ = getClosure([j]);
        const unionSingle = new Set([...singleClosureI, ...singleClosureJ]);

        let hasNew = false;
        for (let k = 0; k < closure.length; k++) {
          if (!unionSingle.has(closure[k])) { hasNew = true; break; }
        }
        if (!hasNew) continue;

        const conclusion = closure.filter(x => x !== i && x !== j);
        const support = getSupport(closure);
        implications.push({
          id: implications.length,
          premise: pair.map(x => attributes[x]),
          conclusion: conclusion.map(x => attributes[x]),
          premiseIndices: pair,
          conclusionIndices: conclusion,
          support,
          supportRatio: m > 0 ? support / m : 0,
        });
      }
    }
  }

  implications.sort((a, b) => {
    if (a.premise.length !== b.premise.length) return a.premise.length - b.premise.length;
    return b.support - a.support;
  });

  implications.forEach((impl, i) => impl.id = i);

  return implications;
}

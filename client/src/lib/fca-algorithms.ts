import { ContextData, FormalConcept } from "@shared/schema";

/**
 * Basic implementation of Concept Analysis algorithms
 */

// Helper: Check if set A is subset of set B (using indices)
function isSubset(a: number[], b: number[]): boolean {
  if (a.length > b.length) return false;
  const bSet = new Set(b);
  return a.every(val => bSet.has(val));
}

// Helper: Check if arrays are equal (using indices)
function areEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  return isSubset(a, b);
}

// Compute closure of attributes (Galois connection)
// Returns the extent (objects) that have all these attributes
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

// Compute closure of objects (Galois connection)
// Returns the intent (attributes) common to all these objects
function getIntent(objectIndices: number[], matrix: boolean[][], attributeCount: number): number[] {
  const intent: number[] = [];
  // If no objects, intent is all attributes (bottom concept in standard def, top in others depending on orientation)
  // Usually empty extent -> all attributes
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

export function computeConcepts(data: ContextData): FormalConcept[] {
  const { objects, attributes, matrix } = data;
  const concepts: FormalConcept[] = [];
  
  // Naive algorithm:
  // Since n and m are small for this demo, we can iterate all subsets of objects?
  // No, 2^n is too big. 
  // Better: Next Closure (Ganter) is standard but complex to implement quickly.
  // Alternative for small datasets: Intersection of object rows.
  
  // 1. Start with the concept ({all objects}, {common attributes}) - usually the Top Concept if we define hierarchy by Intent subset
  // Wait, standard definition: (A, B) <= (C, D) iff A subset C (and D subset B)
  // Let's compute all possible intents by intersecting rows.
  
  const distinctIntents = new Set<string>();
  
  // Power set of rows intersection is too heavy.
  // Let's just implement a simple FindAllConcepts using intersections.
  
  // Basic strategy:
  // Every concept's intent is the intersection of some set of object rows.
  // So we can take every single object row as a potential intent generator,
  // plus intersections of them.
  
  const generatedIntents: number[][] = [];
  
  // Add "all attributes" (corresponding to empty extent)
  generatedIntents.push(Array.from({ length: attributes.length }, (_, i) => i));
  
  // Add intent of each single object
  for (let i = 0; i < objects.length; i++) {
    const objectIntent = [];
    for (let j = 0; j < attributes.length; j++) {
      if (matrix[i][j]) objectIntent.push(j);
    }
    generatedIntents.push(objectIntent);
  }

  // Intersect existing intents to find new ones until stable
  let changed = true;
  while (changed) {
    changed = false;
    const len = generatedIntents.length;
    for (let i = 0; i < len; i++) {
      for (let j = i + 1; j < len; j++) {
        // Intersect i and j
        const intersection = generatedIntents[i].filter(x => generatedIntents[j].includes(x));
        
        // Check if this intersection is new
        const isNew = !generatedIntents.some(existing => areEqual(existing, intersection));
        if (isNew) {
          generatedIntents.push(intersection);
          changed = true;
        }
      }
    }
    // Safety break for very large lattices in demo
    if (generatedIntents.length > 500) break; 
  }

  // Now for each unique intent, find its extent to form a concept
  generatedIntents.forEach((intentIndices, index) => {
    const extentIndices = getExtent(intentIndices, matrix, objects.length);
    
    // Double check closure (optional but good for correctness)
    const closureIntent = getIntent(extentIndices, matrix, attributes.length);
    
    // Only add if it's a closed set (intent should equal closureIntent)
    if (areEqual(intentIndices, closureIntent)) {
        // Check for duplicates before adding
        const alreadyExists = concepts.some(c => areEqual(c.intentIndices, intentIndices));
        if (!alreadyExists) {
           concepts.push({
            id: 0, // Assigned later
            extent: extentIndices.map(i => objects[i]),
            intent: intentIndices.map(i => attributes[i]),
            extentIndices,
            intentIndices,
            parents: [],
            children: [],
            level: 0
          });
        }
    }
  });

  // Assign IDs and Sort by extent size (Top concept has largest extent)
  concepts.sort((a, b) => b.extentIndices.length - a.extentIndices.length);
  concepts.forEach((c, i) => c.id = i);

  // Build Hierarchy (Parent/Child relations)
  // A is subconcept of B (A <= B) iff Extent(A) is subset of Extent(B)
  // This means A is a child of B
  // We want direct parents/children only (covering relation)
  
  for (let i = 0; i < concepts.length; i++) {
    for (let j = 0; j < concepts.length; j++) {
      if (i === j) continue;
      
      const child = concepts[i];
      const parent = concepts[j];
      
      // Check if child <= parent (Extent check)
      if (isSubset(child.extentIndices, parent.extentIndices)) {
        // It is a subconcept. Is it a direct subconcept?
        // Check if there is any concept K such that Child < K < Parent
        let isDirect = true;
        for (let k = 0; k < concepts.length; k++) {
          if (k === i || k === j) continue;
          const intermediate = concepts[k];
          
          if (isSubset(child.extentIndices, intermediate.extentIndices) && 
              isSubset(intermediate.extentIndices, parent.extentIndices)) {
            isDirect = false;
            break;
          }
        }
        
        if (isDirect) {
          child.parents.push(parent.id);
          parent.children.push(child.id);
        }
      }
    }
  }

  // Calculate levels (distance from top)
  const calculateLevel = (conceptId: number, currentLevel: number) => {
    const concept = concepts.find(c => c.id === conceptId);
    if (!concept) return;
    if (currentLevel > concept.level) concept.level = currentLevel;
    
    concept.children.forEach(childId => calculateLevel(childId, currentLevel + 1));
  };
  
  // Start from roots (concepts with no parents)
  const roots = concepts.filter(c => c.parents.length === 0);
  roots.forEach(root => calculateLevel(root.id, 0));

  return concepts;
}

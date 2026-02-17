import { useEffect, useRef } from "react";
import { Network, Options, Data } from "vis-network/standalone";
import { FormalConcept } from "@shared/schema";

interface LatticeGraphProps {
  concepts: FormalConcept[];
  onNodeClick?: (conceptId: number) => void;
}

export function LatticeGraph({ concepts, onNodeClick }: LatticeGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const networkRef = useRef<Network | null>(null);

  useEffect(() => {
    if (!containerRef.current || concepts.length === 0) return;

    // Transform concepts to Vis.js nodes
    const nodes = concepts.map((c) => {
      // Create a label. 
      // Top concept (all objects) often labeled empty if intents are full?
      // Convention: Label node with Attributes (Intent) introduced at this node
      // and Objects (Extent) introduced at this node.
      
      // Simplifying: Just show ID or small counts for visual cleanliness
      // Hover shows full details.
      
      const intentLabel = c.intent.length > 3 
        ? `${c.intent.slice(0, 3).join(", ")}...` 
        : c.intent.join(", ");
        
      return {
        id: c.id,
        label: `C${c.id}`,
        title: `
          <b>Concept ${c.id}</b><br/>
          <b>Extent (${c.extent.length}):</b> ${c.extent.join(", ")}<br/>
          <b>Intent (${c.intent.length}):</b> ${c.intent.join(", ")}
        `,
        shape: "dot",
        size: 15 + (c.extent.length * 2), // Size by extent magnitude
        color: {
          background: "#6366f1", // Indigo 500
          border: "#4338ca", // Indigo 700
          highlight: { background: "#818cf8", border: "#4f46e5" },
        },
        font: { color: "#64748b", face: "monospace" },
        level: c.level, // Use calculated level for hierarchical layout
      };
    });

    // Transform relations to Vis.js edges
    const edges: { from: number; to: number }[] = [];
    concepts.forEach((c) => {
      c.children.forEach((childId) => {
        edges.push({ from: c.id, to: childId });
      });
    });

    const data: Data = { nodes, edges };

    const options: Options = {
      layout: {
        hierarchical: {
          direction: "UD", // Up-Down
          sortMethod: "directed",
          levelSeparation: 100,
          nodeSpacing: 150,
          shakeTowards: "roots", 
        },
      },
      physics: {
        enabled: false, // Hierarchical layout usually works best without physics jitter
      },
      edges: {
        color: { color: "#cbd5e1", highlight: "#94a3b8" },
        width: 1,
        smooth: {
          type: "cubicBezier",
          forceDirection: "vertical",
          roundness: 0.4,
        },
      },
      interaction: {
        hover: true,
        zoomView: true,
        dragView: true,
      },
    };

    if (networkRef.current) {
      networkRef.current.destroy();
    }

    networkRef.current = new Network(containerRef.current, data, options);

    networkRef.current.on("click", (params) => {
      if (params.nodes.length > 0 && onNodeClick) {
        onNodeClick(params.nodes[0]);
      }
    });

    return () => {
      if (networkRef.current) {
        networkRef.current.destroy();
        networkRef.current = null;
      }
    };
  }, [concepts, onNodeClick]);

  return (
    <div 
      ref={containerRef} 
      className="w-full h-full min-h-[500px] border rounded-xl bg-white/50 dark:bg-black/20 backdrop-blur-sm"
    />
  );
}

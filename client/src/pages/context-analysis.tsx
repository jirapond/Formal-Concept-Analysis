import { useRoute } from "wouter";
import { ArrowLeft, Loader2, Table as TableIcon, Info } from "lucide-react";
import { useContext } from "@/hooks/use-contexts";
import { LayoutShell } from "@/components/layout-shell";
import { Button } from "@/components/ui/button";
import { LatticeGraph } from "@/components/ui/lattice-graph";
import { computeConcepts } from "@/lib/fca-algorithms";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FormalConcept } from "@shared/schema";
import { Badge } from "@/components/ui/badge";

export default function ContextAnalysis() {
  const [match, params] = useRoute("/context/:id/analysis");
  const id = parseInt(params?.id || "0");
  const { data: context, isLoading, error } = useContext(id);
  const [selectedConcept, setSelectedConcept] = useState<FormalConcept | null>(null);

  const concepts = useMemo(() => {
    if (!context?.data) return [];
    return computeConcepts(context.data);
  }, [context?.data]);

  if (isLoading) {
    return (
      <LayoutShell>
        <div className="flex h-[80vh] items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </LayoutShell>
    );
  }

  if (error || !context) {
    return (
      <LayoutShell>
        <div className="text-center py-20">
          <h2 className="text-2xl font-bold text-destructive">Error Loading Analysis</h2>
          <Link href="/">
             <Button variant="link">Return to Dashboard</Button>
          </Link>
        </div>
      </LayoutShell>
    );
  }

  const handleNodeClick = (nodeId: number) => {
    const concept = concepts.find(c => c.id === nodeId);
    if (concept) setSelectedConcept(concept);
  };

  return (
    <LayoutShell>
      <div className="h-[calc(100vh-100px)] flex flex-col gap-6">
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-500" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{context.name} <span className="text-slate-400 font-normal">Analysis</span></h1>
              <p className="text-sm text-slate-500">
                {concepts.length} concepts found from {context.data.objects.length} objects and {context.data.attributes.length} attributes.
              </p>
            </div>
          </div>
          
          <Link href={`/context/${id}/edit`}>
            <Button variant="outline" className="gap-2">
              <TableIcon className="w-4 h-4" /> Edit Data
            </Button>
          </Link>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-3 gap-6 min-h-0">
          {/* Main Visualization Area */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-slate-500">Concept Lattice</h3>
              <div className="flex gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500"></div> Concept Node</span>
                <span className="flex items-center gap-1"><div className="w-6 h-[1px] bg-slate-400"></div> Relation</span>
              </div>
            </div>
            <div className="flex-1 relative bg-slate-50/30 dark:bg-slate-950/30">
              <LatticeGraph concepts={concepts} onNodeClick={handleNodeClick} />
            </div>
          </div>

          {/* Sidebar Info Area */}
          <div className="flex flex-col gap-6 overflow-hidden">
            {/* Selected Concept Detail */}
            <Card className="flex-1 flex flex-col overflow-hidden shadow-md border-slate-200 dark:border-slate-800">
              <CardHeader className="bg-slate-50 dark:bg-slate-900 pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  {selectedConcept ? `Concept #${selectedConcept.id}` : "Concept Details"}
                  {selectedConcept && (
                    <Badge variant="secondary" className="font-mono">Level {selectedConcept.level}</Badge>
                  )}
                </CardTitle>
                <CardDescription>
                  {selectedConcept 
                    ? "Review the extent and intent of this node." 
                    : "Select a node in the graph to view details."}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-0">
                {selectedConcept ? (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    <div className="p-4">
                      <h4 className="text-xs font-bold uppercase text-slate-400 mb-2">Extent (Objects)</h4>
                      {selectedConcept.extent.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedConcept.extent.map((obj, i) => (
                            <Badge key={i} variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800 hover:bg-blue-100">
                              {obj}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400 italic">Empty Extent</span>
                      )}
                    </div>
                    <div className="p-4">
                      <h4 className="text-xs font-bold uppercase text-slate-400 mb-2">Intent (Attributes)</h4>
                       {selectedConcept.intent.length > 0 ? (
                        <div className="flex flex-wrap gap-2">
                          {selectedConcept.intent.map((attr, i) => (
                            <Badge key={i} variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800 hover:bg-purple-100">
                              {attr}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <span className="text-sm text-slate-400 italic">Empty Intent</span>
                      )}
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-900/50 text-xs text-slate-500 space-y-1">
                      <div className="flex justify-between">
                         <span>Direct Parents:</span>
                         <span>{selectedConcept.parents.length > 0 ? selectedConcept.parents.join(", ") : "None (Root)"}</span>
                      </div>
                      <div className="flex justify-between">
                         <span>Direct Children:</span>
                         <span>{selectedConcept.children.length > 0 ? selectedConcept.children.join(", ") : "None (Leaf)"}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-48 text-slate-400">
                    <Info className="w-10 h-10 mb-2 opacity-20" />
                    <p className="text-sm">Click a node to inspect</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* List of All Concepts (Collapsible/Scrollable) */}
            <Card className="flex-1 flex flex-col overflow-hidden shadow-sm border-slate-200 dark:border-slate-800">
              <CardHeader className="py-3 px-4 bg-slate-50 dark:bg-slate-900">
                <CardTitle className="text-sm font-semibold">All Concepts ({concepts.length})</CardTitle>
              </CardHeader>
              <div className="flex-1 overflow-y-auto">
                 <Table>
                   <TableHeader>
                     <TableRow>
                       <TableHead className="w-[50px]">ID</TableHead>
                       <TableHead>Size (Ext/Int)</TableHead>
                       <TableHead className="text-right">Action</TableHead>
                     </TableRow>
                   </TableHeader>
                   <TableBody>
                     {concepts.map((c) => (
                       <TableRow 
                         key={c.id} 
                         className={selectedConcept?.id === c.id ? "bg-muted/50" : "cursor-pointer"}
                         onClick={() => setSelectedConcept(c)}
                       >
                         <TableCell className="font-mono font-medium">{c.id}</TableCell>
                         <TableCell>
                           <div className="flex items-center gap-2 text-xs">
                             <span title="Extent Size" className="bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded dark:bg-blue-900 dark:text-blue-300">{c.extent.length}</span>
                             <span className="text-slate-300">/</span>
                             <span title="Intent Size" className="bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded dark:bg-purple-900 dark:text-purple-300">{c.intent.length}</span>
                           </div>
                         </TableCell>
                         <TableCell className="text-right">
                           <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                             <ArrowLeft className="w-3 h-3 rotate-180" />
                           </Button>
                         </TableCell>
                       </TableRow>
                     ))}
                   </TableBody>
                 </Table>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </LayoutShell>
  );
}

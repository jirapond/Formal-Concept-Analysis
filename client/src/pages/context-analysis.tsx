import { useRoute } from "wouter";
import { ArrowLeft, Loader2, Table as TableIcon, Info, Search, ArrowRight, Filter, Lightbulb, TrendingUp } from "lucide-react";
import { useContext } from "@/hooks/use-contexts";
import { LayoutShell } from "@/components/layout-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LatticeGraph } from "@/components/ui/lattice-graph";
import { computeConcepts, computeImplications } from "@/lib/fca-algorithms";
import { generateInsights, generateCategorySummaries, generateOverallSummary, getCategoryLabel, type Language } from "@/lib/implication-interpreter";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormalConcept } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ContextAnalysis() {
  const [match, params] = useRoute("/context/:id/analysis");
  const id = parseInt(params?.id || "0");
  const { data: context, isLoading, error } = useContext(id);
  const [selectedConcept, setSelectedConcept] = useState<FormalConcept | null>(null);
  const [ruleSearch, setRuleSearch] = useState("");
  const [ruleFilter, setRuleFilter] = useState<"all" | "single" | "pair">("all");
  const [insightLang, setInsightLang] = useState<Language>("th");
  const [insightSearch, setInsightSearch] = useState("");
  const [insightCategory, setInsightCategory] = useState<string>("all");
  const [insightStrength, setInsightStrength] = useState<string>("all");
  const [expandedSummary, setExpandedSummary] = useState<string | null>("overall");

  const concepts = useMemo(() => {
    if (!context?.data) return [];
    return computeConcepts(context.data);
  }, [context?.data]);

  const implications = useMemo(() => {
    if (!context?.data) return [];
    return computeImplications(context.data);
  }, [context?.data]);

  const insights = useMemo(() => {
    if (!context?.data || implications.length === 0) return [];
    return generateInsights(implications, context.data.objects.length);
  }, [implications, context?.data]);

  const insightCategories = useMemo(() => {
    const cats = new Set(insights.map(i => i.category));
    return Array.from(cats);
  }, [insights]);

  const categorySummaries = useMemo(() => {
    if (!context?.data || insights.length === 0) return [];
    return generateCategorySummaries(insights, context.data.objects.length);
  }, [insights, context?.data]);

  const overallSummary = useMemo(() => {
    if (!context?.data) return { summaryText: "", actions: [] };
    return generateOverallSummary(insights, context.data.objects.length, insightLang);
  }, [insights, context?.data, insightLang]);

  const filteredInsights = useMemo(() => {
    let result = insights;

    if (insightCategory !== "all") {
      result = result.filter(i => i.category === insightCategory);
    }

    if (insightStrength !== "all") {
      result = result.filter(i => i.strength === insightStrength);
    }

    if (insightSearch.trim()) {
      const q = insightSearch.toLowerCase().trim();
      result = result.filter(i => {
        const title = insightLang === "en" ? i.titleEn : i.titleTh;
        const desc = insightLang === "en" ? i.descriptionEn : i.descriptionTh;
        return title.toLowerCase().includes(q) || desc.toLowerCase().includes(q) ||
          i.premise.some(p => p.toLowerCase().includes(q)) ||
          i.conclusion.some(c => c.toLowerCase().includes(q));
      });
    }

    return result;
  }, [insights, insightCategory, insightStrength, insightSearch, insightLang]);

  const filteredImplications = useMemo(() => {
    let result = implications;

    if (ruleFilter === "single") {
      result = result.filter(r => r.premise.length === 1);
    } else if (ruleFilter === "pair") {
      result = result.filter(r => r.premise.length === 2);
    }

    if (ruleSearch.trim()) {
      const q = ruleSearch.toLowerCase().trim();
      result = result.filter(r =>
        r.premise.some(p => p.toLowerCase().includes(q)) ||
        r.conclusion.some(c => c.toLowerCase().includes(q))
      );
    }

    return result;
  }, [implications, ruleSearch, ruleFilter]);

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
             <Button variant="ghost">Return to Dashboard</Button>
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
      <div className="h-[calc(100vh-100px)] flex flex-col gap-4">
        <div className="flex items-center justify-between shrink-0 flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-500" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold" data-testid="text-context-name">{context.name} <span className="text-slate-400 font-normal">Analysis</span></h1>
              <p className="text-sm text-slate-500" data-testid="text-analysis-stats">
                {concepts.length} concepts, {implications.length} implications from {context.data.objects.length} objects and {context.data.attributes.length} attributes
              </p>
            </div>
          </div>
          
          <Link href={`/context/${id}/edit`}>
            <Button variant="outline" className="gap-2" data-testid="button-edit-data">
              <TableIcon className="w-4 h-4" /> Edit Data
            </Button>
          </Link>
        </div>

        <Tabs defaultValue="lattice" className="flex-1 flex flex-col min-h-0">
          <TabsList className="shrink-0" data-testid="tabs-analysis">
            <TabsTrigger value="lattice" data-testid="tab-lattice">Concept Lattice</TabsTrigger>
            <TabsTrigger value="implications" data-testid="tab-implications">
              Implication Rules ({implications.length})
            </TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights">
              <Lightbulb className="w-4 h-4 mr-1" />
              {insightLang === "th" ? "คำแนะนำ" : "Insights"} ({insights.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="lattice" className="flex-1 min-h-0 mt-4">
            <div className="h-full grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2 bg-slate-50/50 dark:bg-slate-900/50">
                  <h3 className="font-semibold text-sm uppercase tracking-wider text-slate-500">Concept Lattice</h3>
                  <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1"><div className="w-2 h-2 rounded-full bg-indigo-500"></div> Concept Node</span>
                    <span className="flex items-center gap-1"><div className="w-6 h-[1px] bg-slate-400"></div> Relation</span>
                  </div>
                </div>
                <div className="flex-1 relative bg-slate-50/30 dark:bg-slate-950/30">
                  <LatticeGraph concepts={concepts} onNodeClick={handleNodeClick} />
                </div>
              </div>

              <div className="flex flex-col gap-4 overflow-hidden">
                <Card className="flex-1 flex flex-col overflow-hidden shadow-md border-slate-200 dark:border-slate-800">
                  <CardHeader className="bg-slate-50 dark:bg-slate-900 pb-3">
                    <CardTitle className="flex items-center justify-between gap-2 text-lg flex-wrap">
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
                                <Badge key={i} variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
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
                                <Badge key={i} variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800">
                                  {attr}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-sm text-slate-400 italic">Empty Intent</span>
                          )}
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-900/50 text-xs text-slate-500 space-y-1">
                          <div className="flex justify-between gap-2">
                             <span>Direct Parents:</span>
                             <span>{selectedConcept.parents.length > 0 ? selectedConcept.parents.join(", ") : "None (Root)"}</span>
                          </div>
                          <div className="flex justify-between gap-2">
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
                             data-testid={`row-concept-${c.id}`}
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
          </TabsContent>

          <TabsContent value="implications" className="flex-1 min-h-0 mt-4">
            <div className="h-full flex flex-col gap-4">
              <p className="text-sm text-muted-foreground shrink-0">
                Attribute closure implications (premise size 1-2). An implication A → B means every object with attributes A also has attributes B.
              </p>
              <div className="flex items-center gap-3 flex-wrap shrink-0">
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search rules by attribute name..."
                    value={ruleSearch}
                    onChange={(e) => setRuleSearch(e.target.value)}
                    className="pl-9"
                    data-testid="input-rule-search"
                  />
                </div>
                <Select value={ruleFilter} onValueChange={(v) => setRuleFilter(v as "all" | "single" | "pair")}>
                  <SelectTrigger className="w-[180px]" data-testid="select-rule-filter">
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Rules</SelectItem>
                    <SelectItem value="single">Single Premise</SelectItem>
                    <SelectItem value="pair">Pair Premise</SelectItem>
                  </SelectContent>
                </Select>
                <Badge variant="secondary" data-testid="badge-rule-count">
                  {filteredImplications.length} / {implications.length} rules
                </Badge>
              </div>

              <div className="flex-1 overflow-y-auto border rounded-lg">
                {filteredImplications.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                    <Info className="w-10 h-10 mb-2 opacity-20" />
                    <p className="text-sm">
                      {implications.length === 0 
                        ? "No implication rules found in this context." 
                        : "No rules match your search."}
                    </p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">#</TableHead>
                        <TableHead>Premise</TableHead>
                        <TableHead className="w-[40px] text-center"></TableHead>
                        <TableHead>Conclusion</TableHead>
                        <TableHead className="w-[100px] text-right">Support</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredImplications.slice(0, 500).map((impl) => (
                        <TableRow key={impl.id} data-testid={`row-implication-${impl.id}`}>
                          <TableCell className="font-mono text-xs text-muted-foreground">{impl.id + 1}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {impl.premise.map((p, i) => (
                                <Badge key={i} variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800 text-xs">
                                  {p}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <ArrowRight className="w-4 h-4 text-muted-foreground mx-auto" />
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {impl.conclusion.map((c, i) => (
                                <Badge key={i} variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 text-xs">
                                  {c}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex flex-col items-end gap-0.5">
                              <span className="text-xs font-mono">{impl.support} obj</span>
                              <span className="text-xs text-muted-foreground">{(impl.supportRatio * 100).toFixed(1)}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {filteredImplications.length > 500 && (
                  <div className="p-3 text-center text-sm text-muted-foreground border-t">
                    Showing first 500 of {filteredImplications.length} rules. Use the search to narrow results.
                  </div>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="insights" className="flex-1 min-h-0 mt-4">
            <div className="h-full flex flex-col gap-4">
              <div className="flex items-center gap-3 flex-wrap shrink-0">
                <div className="flex items-center gap-1 border rounded-md p-0.5" data-testid="toggle-insight-lang">
                  <Button
                    variant={insightLang === "th" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setInsightLang("th")}
                    data-testid="button-lang-th"
                  >
                    TH ไทย
                  </Button>
                  <Button
                    variant={insightLang === "en" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setInsightLang("en")}
                    data-testid="button-lang-en"
                  >
                    EN English
                  </Button>
                </div>

                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={insightLang === "th" ? "ค้นหาคำแนะนำ..." : "Search insights..."}
                    value={insightSearch}
                    onChange={(e) => setInsightSearch(e.target.value)}
                    className="pl-9"
                    data-testid="input-insight-search"
                  />
                </div>

                <Select value={insightCategory} onValueChange={setInsightCategory}>
                  <SelectTrigger className="w-[200px]" data-testid="select-insight-category">
                    <Filter className="w-4 h-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{insightLang === "th" ? "ทุกหมวดหมู่" : "All Categories"}</SelectItem>
                    {insightCategories.map(cat => (
                      <SelectItem key={cat} value={cat}>{getCategoryLabel(cat, insightLang)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={insightStrength} onValueChange={setInsightStrength}>
                  <SelectTrigger className="w-[180px]" data-testid="select-insight-strength">
                    <TrendingUp className="w-4 h-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{insightLang === "th" ? "ทุกระดับ" : "All Strengths"}</SelectItem>
                    <SelectItem value="strong">{insightLang === "th" ? "ชัดเจน" : "Strong"}</SelectItem>
                    <SelectItem value="moderate">{insightLang === "th" ? "ปานกลาง" : "Moderate"}</SelectItem>
                    <SelectItem value="weak">{insightLang === "th" ? "เล็กน้อย" : "Weak"}</SelectItem>
                  </SelectContent>
                </Select>

                <Badge variant="secondary" data-testid="badge-insight-count">
                  {filteredInsights.length} / {insights.length} {insightLang === "th" ? "รายการ" : "insights"}
                </Badge>
              </div>

              <div className="flex-1 overflow-y-auto">
                {insights.length > 0 && (
                  <div className="mb-4 space-y-3" data-testid="section-summary">
                    <Card
                      className={`cursor-pointer transition-colors ${expandedSummary === "overall" ? "border-primary/30" : ""}`}
                      onClick={() => setExpandedSummary(expandedSummary === "overall" ? null : "overall")}
                      data-testid="card-summary-overall"
                    >
                      <CardHeader className="pb-2">
                        <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                          <Lightbulb className="w-5 h-5 text-amber-500" />
                          {insightLang === "th" ? "สรุปภาพรวมทั้งหมด" : "Overall Summary"}
                          <Badge variant="secondary" className="text-xs">{insights.length} {insightLang === "th" ? "กฎ" : "rules"}</Badge>
                          <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800">
                            {insights.filter(i => i.strength === "strong").length} {insightLang === "th" ? "ชัดเจน" : "strong"}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      {expandedSummary === "overall" && (
                        <CardContent className="pt-0">
                          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                            {overallSummary.summaryText}
                          </p>
                          {overallSummary.actions.length > 0 && (
                            <div className="space-y-2">
                              <h4 className="text-sm font-semibold flex items-center gap-1">
                                <TrendingUp className="w-4 h-4 text-primary" />
                                {insightLang === "th" ? "สิ่งที่ควรทำ" : "Recommended Actions"}
                              </h4>
                              <ul className="space-y-1.5">
                                {overallSummary.actions.map((action, i) => (
                                  <li key={i} className="text-sm text-muted-foreground flex gap-2">
                                    <span className="text-primary font-semibold shrink-0">{i + 1}.</span>
                                    <span className="leading-relaxed">{action}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </CardContent>
                      )}
                    </Card>

                    {categorySummaries.length > 1 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {categorySummaries.map((cs) => (
                          <Card
                            key={cs.category}
                            className={`cursor-pointer transition-colors ${expandedSummary === cs.category ? "border-primary/30" : ""}`}
                            onClick={() => setExpandedSummary(expandedSummary === cs.category ? null : cs.category)}
                            data-testid={`card-summary-${cs.category}`}
                          >
                            <CardHeader className="pb-2">
                              <CardTitle className="text-sm flex items-center gap-2 flex-wrap">
                                {getCategoryLabel(cs.category, insightLang)}
                                <Badge variant="secondary" className="text-xs">{cs.ruleCount}</Badge>
                                {cs.strongCount > 0 && (
                                  <Badge variant="outline" className="text-xs bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800">
                                    {cs.strongCount} {insightLang === "th" ? "ชัดเจน" : "strong"}
                                  </Badge>
                                )}
                              </CardTitle>
                              <CardDescription className="text-xs">
                                {insightLang === "th" ? "คุณลักษณะหลัก" : "Key attributes"}: {cs.keyAttributes.slice(0, 4).join(", ")}
                              </CardDescription>
                            </CardHeader>
                            {expandedSummary === cs.category && (
                              <CardContent className="pt-0">
                                <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                                  {insightLang === "th" ? cs.summaryTh : cs.summaryEn}
                                </p>
                                <div className="space-y-2">
                                  <h4 className="text-sm font-semibold flex items-center gap-1">
                                    <TrendingUp className="w-4 h-4 text-primary" />
                                    {insightLang === "th" ? "สิ่งที่ควรทำ" : "Recommended Actions"}
                                  </h4>
                                  <ul className="space-y-1.5">
                                    {(insightLang === "th" ? cs.actionTh : cs.actionEn).map((action, i) => (
                                      <li key={i} className="text-sm text-muted-foreground flex gap-2">
                                        <span className="text-primary font-semibold shrink-0">{i + 1}.</span>
                                        <span className="leading-relaxed">{action}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </CardContent>
                            )}
                          </Card>
                        ))}
                      </div>
                    )}

                    <div className="border-t pt-3">
                      <h3 className="text-sm font-semibold text-muted-foreground mb-2">
                        {insightLang === "th" ? "รายละเอียดแต่ละกฎ" : "Individual Rule Details"}
                      </h3>
                    </div>
                  </div>
                )}

                {filteredInsights.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                    <Lightbulb className="w-10 h-10 mb-2 opacity-20" />
                    <p className="text-sm">
                      {insights.length === 0
                        ? (insightLang === "th" ? "ไม่พบคำแนะนำจากข้อมูลนี้" : "No insights found for this context.")
                        : (insightLang === "th" ? "ไม่มีคำแนะนำที่ตรงกับการค้นหา" : "No insights match your filters.")}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredInsights.slice(0, 200).map((insight) => (
                      <Card key={insight.id} className="flex flex-col" data-testid={`card-insight-${insight.id}`}>
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <Badge
                              variant="outline"
                              className={
                                insight.strength === "strong"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800"
                                  : insight.strength === "moderate"
                                  ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800"
                                  : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700"
                              }
                            >
                              {insight.strength === "strong"
                                ? (insightLang === "th" ? "ชัดเจน" : "Strong")
                                : insight.strength === "moderate"
                                ? (insightLang === "th" ? "ปานกลาง" : "Moderate")
                                : (insightLang === "th" ? "เล็กน้อย" : "Weak")}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {getCategoryLabel(insight.category, insightLang)}
                            </Badge>
                          </div>
                          <CardTitle className="text-sm mt-2 leading-relaxed">
                            <Lightbulb className="w-4 h-4 inline mr-1 text-amber-500" />
                            {insightLang === "th" ? insight.titleTh : insight.titleEn}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="flex-1 pt-0">
                          <p className="text-sm text-muted-foreground leading-relaxed mb-3">
                            {insightLang === "th" ? insight.descriptionTh : insight.descriptionEn}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground border-t pt-2">
                            <span className="flex items-center gap-1">
                              <TrendingUp className="w-3 h-3" />
                              {insightLang === "th" ? "สนับสนุน" : "Support"}: {insight.support}/{insight.totalObjects} ({(insight.supportRatio * 100).toFixed(1)}%)
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-2">
                            {insight.premise.map((p, i) => (
                              <Badge key={`p-${i}`} variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800 text-xs">
                                {p}
                              </Badge>
                            ))}
                            <ArrowRight className="w-3 h-3 text-muted-foreground self-center mx-0.5" />
                            {insight.conclusion.map((c, i) => (
                              <Badge key={`c-${i}`} variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800 text-xs">
                                {c}
                              </Badge>
                            ))}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
                {filteredInsights.length > 200 && (
                  <div className="p-3 text-center text-sm text-muted-foreground mt-3">
                    {insightLang === "th"
                      ? `แสดง 200 จาก ${filteredInsights.length} รายการ ใช้การค้นหาเพื่อจำกัดผลลัพธ์`
                      : `Showing first 200 of ${filteredInsights.length} insights. Use filters to narrow results.`}
                  </div>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </LayoutShell>
  );
}

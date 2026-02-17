import { useState, useCallback } from "react";
import { Upload, FileSpreadsheet, Loader2, ArrowRight, Settings2, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import type { ExcelParseResult, ScalingConfig, ScalingMethod } from "@shared/schema";

interface ExcelImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "upload" | "preview" | "scaling" | "saving";

export function ExcelImportDialog({ open, onOpenChange }: ExcelImportDialogProps) {
  const [step, setStep] = useState<Step>("upload");
  const [parseResult, setParseResult] = useState<ExcelParseResult | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scalingConfigs, setScalingConfigs] = useState<ScalingConfig[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const reset = () => {
    setStep("upload");
    setParseResult(null);
    setName("");
    setDescription("");
    setScalingConfigs([]);
    setIsUploading(false);
    setIsSaving(false);
  };

  const handleFileUpload = async (file: File) => {
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch(api.contexts.upload.path, {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Upload failed");
      }

      const result: ExcelParseResult = await res.json();
      setParseResult(result);
      setName(file.name.replace(/\.(xlsx|xls|csv)$/i, ""));

      const defaultConfigs: ScalingConfig[] = result.attributes.map(attr => {
        const vals = result.uniqueValuesPerAttribute[attr] || [];
        const allNumeric = vals.every(v => !isNaN(Number(v)) && v !== "");
        let method: ScalingMethod = "nominal";
        let bins: number | undefined;
        if (!result.isBinary && allNumeric) {
          if (vals.length > 10) {
            method = "range";
            bins = Math.min(Math.max(3, Math.ceil(Math.sqrt(vals.length))), 10);
          } else {
            method = "ordinal";
          }
        }
        return { attribute: attr, method, bins };
      });
      setScalingConfigs(defaultConfigs);

      setStep("preview");
    } catch (e: any) {
      toast({ variant: "destructive", title: "Upload failed", description: e.message });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileUpload(file);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const updateScalingMethod = (attribute: string, method: ScalingMethod) => {
    setScalingConfigs(prev =>
      prev.map(c => c.attribute === attribute ? { ...c, method, bins: method === "range" ? (c.bins || 5) : undefined } : c)
    );
  };

  const updateBinCount = (attribute: string, bins: number) => {
    setScalingConfigs(prev =>
      prev.map(c => c.attribute === attribute ? { ...c, bins } : c)
    );
  };

  const handleSave = async () => {
    if (!parseResult || !name.trim()) return;
    setIsSaving(true);
    setStep("saving");

    try {
      const res = await fetch(api.contexts.scale.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          multivalueData: {
            objects: parseResult.objects,
            attributes: parseResult.attributes,
            values: parseResult.values,
          },
          scalingConfigs: parseResult.isBinary ? [] : scalingConfigs,
          name: name.trim(),
          description: description.trim() || undefined,
        }),
        credentials: "include",
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Save failed");
      }

      toast({ title: "Imported successfully", description: "Your context has been created from the Excel file." });
      queryClient.invalidateQueries({ queryKey: [api.contexts.list.path] });
      onOpenChange(false);
      reset();
    } catch (e: any) {
      toast({ variant: "destructive", title: "Import failed", description: e.message });
      setStep("scaling");
    } finally {
      setIsSaving(false);
    }
  };

  const maxPreviewRows = 8;
  const maxPreviewCols = 6;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            {step === "upload" && "Import from Excel"}
            {step === "preview" && "Preview Data"}
            {step === "scaling" && "Configure Scaling"}
            {step === "saving" && "Importing..."}
          </DialogTitle>
          <DialogDescription>
            {step === "upload" && "Upload an Excel (.xlsx, .xls) or CSV file. First column = object names, first row = attribute names."}
            {step === "preview" && `Parsed ${parseResult?.objects.length} objects and ${parseResult?.attributes.length} attributes.`}
            {step === "scaling" && "Choose how to convert multivalue attributes into binary (true/false) attributes for FCA."}
            {step === "saving" && "Processing your data..."}
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <div
            className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
              dragOver
                ? "border-primary bg-primary/5"
                : "border-slate-200 dark:border-slate-700"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            data-testid="drop-zone-upload"
          >
            {isUploading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-10 h-10 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Parsing file...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <Upload className="w-8 h-8 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-lg">Drop your file here</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Supports .xlsx, .xls, .csv (up to 50MB)
                  </p>
                </div>
                <label>
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={handleFileInput}
                    className="hidden"
                    data-testid="input-file-upload"
                  />
                  <Button variant="outline" asChild>
                    <span data-testid="button-browse-files">Browse Files</span>
                  </Button>
                </label>
              </div>
            )}
          </div>
        )}

        {step === "preview" && parseResult && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="import-name">Context Name</Label>
                <Input
                  id="import-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Customer Survey Data"
                  data-testid="input-import-name"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="import-desc">Description (Optional)</Label>
                <Input
                  id="import-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description"
                  data-testid="input-import-desc"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant={parseResult.isBinary ? "default" : "secondary"}>
                {parseResult.isBinary ? "Binary Data" : "Multivalue Data"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {parseResult.objects.length} objects, {parseResult.attributes.length} attributes
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border max-h-[300px] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 bg-muted/50 z-10 font-mono text-xs">Object</TableHead>
                    {parseResult.attributes.slice(0, maxPreviewCols).map((attr, i) => (
                      <TableHead key={i} className="text-xs font-medium whitespace-nowrap">{attr}</TableHead>
                    ))}
                    {parseResult.attributes.length > maxPreviewCols && (
                      <TableHead className="text-xs text-muted-foreground">+{parseResult.attributes.length - maxPreviewCols} more</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parseResult.objects.slice(0, maxPreviewRows).map((obj, i) => (
                    <TableRow key={i}>
                      <TableCell className="sticky left-0 bg-background z-10 font-medium text-sm">{obj}</TableCell>
                      {parseResult.values[i].slice(0, maxPreviewCols).map((val, j) => (
                        <TableCell key={j} className="text-sm font-mono">{val || "-"}</TableCell>
                      ))}
                      {parseResult.attributes.length > maxPreviewCols && (
                        <TableCell className="text-muted-foreground text-xs">...</TableCell>
                      )}
                    </TableRow>
                  ))}
                  {parseResult.objects.length > maxPreviewRows && (
                    <TableRow>
                      <TableCell colSpan={Math.min(parseResult.attributes.length, maxPreviewCols) + 2} className="text-center text-muted-foreground text-xs py-2">
                        +{parseResult.objects.length - maxPreviewRows} more rows
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {step === "scaling" && parseResult && (
          <div className="space-y-4">
            {(() => {
              let totalAttrs = 0;
              for (const attr of parseResult.attributes) {
                const config = scalingConfigs.find(c => c.attribute === attr);
                const vals = parseResult.uniqueValuesPerAttribute[attr] || [];
                const m = config?.method || "nominal";
                if (m === "range") totalAttrs += (config?.bins || 5);
                else if (m === "dichotomic" && vals.length === 2) totalAttrs += 1;
                else if (m === "ordinal") totalAttrs += vals.length;
                else if (m === "interordinal") totalAttrs += vals.length * 2;
                else totalAttrs += vals.length;
              }
              return (
                <div className="flex items-center justify-between">
                  <p className="text-sm text-muted-foreground">
                    Choose how to convert multivalue attributes into binary form.
                  </p>
                  <Badge variant={totalAttrs > 100 ? "destructive" : "secondary"} data-testid="badge-total-attrs">
                    {totalAttrs} binary attributes
                  </Badge>
                </div>
              );
            })()}
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {parseResult.attributes.map((attr, i) => {
                const config = scalingConfigs.find(c => c.attribute === attr);
                const vals = parseResult.uniqueValuesPerAttribute[attr] || [];
                const allNumeric = vals.every(v => !isNaN(Number(v)) && v !== "");

                return (
                  <Collapsible key={attr}>
                    <div className="border rounded-lg p-3">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{attr}</span>
                            <Badge variant="outline" className="text-xs shrink-0">
                              {vals.length} values
                            </Badge>
                            {allNumeric && (
                              <Badge variant="secondary" className="text-xs shrink-0">numeric</Badge>
                            )}
                            {vals.length > 20 && config?.method !== "range" && config?.method !== "dichotomic" && (
                              <Badge variant="destructive" className="text-xs shrink-0">
                                {config?.method === "interordinal" ? vals.length * 2 : vals.length} cols
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Select
                            value={config?.method || "nominal"}
                            onValueChange={(v) => updateScalingMethod(attr, v as ScalingMethod)}
                          >
                            <SelectTrigger className="w-[160px]" data-testid={`select-scaling-${i}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="nominal">Nominal</SelectItem>
                              <SelectItem value="dichotomic">Dichotomic</SelectItem>
                              {allNumeric && <SelectItem value="range">Range (Bins)</SelectItem>}
                              {allNumeric && <SelectItem value="ordinal">Ordinal</SelectItem>}
                              {allNumeric && <SelectItem value="interordinal">Interordinal</SelectItem>}
                            </SelectContent>
                          </Select>
                          {config?.method === "range" && (
                            <Input
                              type="number"
                              min={2}
                              max={50}
                              value={config.bins || 5}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                if (!isNaN(val)) updateBinCount(attr, Math.max(2, Math.min(50, val)));
                              }}
                              className="w-[70px]"
                              data-testid={`input-bins-${i}`}
                            />
                          )}
                          <CollapsibleTrigger asChild>
                            <Button variant="ghost" size="icon" data-testid={`button-expand-attr-${i}`}>
                              <ChevronDown className="w-4 h-4" />
                            </Button>
                          </CollapsibleTrigger>
                        </div>
                      </div>
                      <CollapsibleContent className="mt-2 pt-2 border-t">
                        <div className="flex flex-wrap gap-1">
                          {vals.slice(0, 20).map((v, vi) => (
                            <Badge key={vi} variant="outline" className="text-xs font-mono">{v}</Badge>
                          ))}
                          {vals.length > 20 && (
                            <Badge variant="outline" className="text-xs text-muted-foreground">+{vals.length - 20} more</Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">
                          {config?.method === "nominal" && `Creates ${vals.length} binary attributes, one per unique value (${attr}=value).`}
                          {config?.method === "dichotomic" && vals.length === 2 
                            ? `Creates 1 binary attribute for the second value (${attr}=${vals[1]}).`
                            : config?.method === "dichotomic" && `Creates ${vals.length} binary attributes (same as nominal for >2 values).`}
                          {config?.method === "range" && `Creates ${config.bins || 5} binary attributes by dividing the range into equal-width bins.`}
                          {config?.method === "ordinal" && `Creates ${vals.length} binary attributes with >= thresholds (${attr}>=n). ${vals.length > 20 ? "Warning: many unique values will create many attributes!" : ""}`}
                          {config?.method === "interordinal" && `Creates ${vals.length * 2} binary attributes with >= and <= thresholds. ${vals.length > 20 ? "Warning: many unique values will create many attributes!" : ""}`}
                        </p>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                );
              })}
            </div>
          </div>
        )}

        {step === "saving" && (
          <div className="flex flex-col items-center gap-4 py-8">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <p className="text-muted-foreground">Scaling and saving your context...</p>
          </div>
        )}

        <DialogFooter className="flex-row gap-2">
          {step === "preview" && parseResult?.isBinary && (
            <Button
              onClick={handleSave}
              disabled={!name.trim() || isSaving}
              className="gap-2"
              data-testid="button-import-binary"
            >
              <ArrowRight className="w-4 h-4" /> Import as Binary
            </Button>
          )}
          {step === "preview" && !parseResult?.isBinary && (
            <Button
              onClick={() => setStep("scaling")}
              disabled={!name.trim()}
              className="gap-2"
              data-testid="button-next-scaling"
            >
              <Settings2 className="w-4 h-4" /> Next: Configure Scaling
            </Button>
          )}
          {step === "scaling" && (
            <>
              <Button variant="outline" onClick={() => setStep("preview")} data-testid="button-back-preview">
                Back
              </Button>
              <Button
                onClick={handleSave}
                disabled={!name.trim() || isSaving}
                className="gap-2"
                data-testid="button-apply-scaling"
              >
                <ArrowRight className="w-4 h-4" /> Apply Scaling & Import
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useRoute, useLocation } from "wouter";
import { ArrowLeft, Loader2, GitGraph } from "lucide-react";
import { useContext, useUpdateContext } from "@/hooks/use-contexts";
import { LayoutShell } from "@/components/layout-shell";
import { MatrixEditor } from "@/components/matrix-editor";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ContextData } from "@shared/schema";
import { Link } from "wouter";

export default function ContextEditor() {
  const [match, params] = useRoute("/context/:id/edit");
  const id = parseInt(params?.id || "0");
  const { data: context, isLoading, error } = useContext(id);
  const updateMutation = useUpdateContext();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const handleSave = async (data: ContextData) => {
    try {
      await updateMutation.mutateAsync({ id, data: { data } });
      toast({ title: "Saved successfully", description: "Context matrix updated." });
    } catch (e) {
      toast({ variant: "destructive", title: "Save failed", description: (e as Error).message });
    }
  };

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
          <h2 className="text-2xl font-bold text-destructive">Error Loading Context</h2>
          <Button variant="link" onClick={() => setLocation("/")}>Return to Dashboard</Button>
        </div>
      </LayoutShell>
    );
  }

  return (
    <LayoutShell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-slate-500" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{context.name}</h1>
              <p className="text-sm text-slate-500">Edit Objects and Attributes</p>
            </div>
          </div>
          
          <Link href={`/context/${id}/analysis`}>
            <Button variant="outline" className="gap-2">
              <GitGraph className="w-4 h-4" /> Go to Analysis
            </Button>
          </Link>
        </div>

        <div className="bg-slate-50 dark:bg-slate-950/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
           <MatrixEditor 
             initialData={context.data} 
             onSave={handleSave} 
             isSaving={updateMutation.isPending}
           />
        </div>
      </div>
    </LayoutShell>
  );
}

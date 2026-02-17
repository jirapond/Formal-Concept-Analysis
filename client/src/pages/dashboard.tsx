import { Link } from "wouter";
import { Plus, Table, Network, Trash2, ArrowRight, GitGraph, FileSpreadsheet } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useContexts, useCreateContext, useDeleteContext } from "@/hooks/use-contexts";
import { LayoutShell } from "@/components/layout-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { ExcelImportDialog } from "@/components/excel-import-dialog";

export default function Dashboard() {
  const { data: contexts, isLoading, error } = useContexts();
  const createMutation = useCreateContext();
  const deleteMutation = useDeleteContext();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const { toast } = useToast();

  const handleCreate = async () => {
    if (!newName.trim()) return;
    
    try {
      await createMutation.mutateAsync({
        name: newName,
        description: newDesc,
        data: {
          objects: ["Object 1", "Object 2"],
          attributes: ["Attr 1", "Attr 2"],
          matrix: [[false, false], [false, false]]
        }
      });
      setIsCreateOpen(false);
      setNewName("");
      setNewDesc("");
      toast({ title: "Context created", description: "You can now edit the matrix." });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: (e as Error).message });
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync(id);
      toast({ title: "Context deleted" });
    } catch (e) {
      toast({ variant: "destructive", title: "Error", description: (e as Error).message });
    }
  };

  return (
    <LayoutShell>
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-10">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-2 text-slate-500 text-lg">
            Manage your Formal Contexts and visualize concept lattices.
          </p>
        </div>
        
        <div className="flex items-center gap-3 flex-wrap">
          <Button 
            size="lg" 
            variant="outline"
            onClick={() => setIsImportOpen(true)}
            data-testid="button-import-excel"
          >
            <FileSpreadsheet className="mr-2 h-5 w-5" /> Import Excel
          </Button>
          <ExcelImportDialog open={isImportOpen} onOpenChange={setIsImportOpen} />

        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button size="lg" className="shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/30 transition-all">
              <Plus className="mr-2 h-5 w-5" /> New Context
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Context</DialogTitle>
              <DialogDescription>
                Start a new analysis by creating an empty context. You can populate the matrix in the next step.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Name</Label>
                <Input 
                  id="name" 
                  value={newName} 
                  onChange={(e) => setNewName(e.target.value)} 
                  placeholder="e.g. Solar System Planets"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="desc">Description (Optional)</Label>
                <Input 
                  id="desc" 
                  value={newDesc} 
                  onChange={(e) => setNewDesc(e.target.value)} 
                  placeholder="Brief description of the dataset"
                />
              </div>
            </div>
            <DialogFooter>
              <Button onClick={handleCreate} disabled={createMutation.isPending}>
                {createMutation.isPending ? "Creating..." : "Create Context"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 rounded-2xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-10 rounded-2xl bg-destructive/5 text-destructive border border-destructive/20 text-center">
          <p className="font-semibold">Failed to load contexts</p>
          <p className="text-sm opacity-80">{(error as Error).message}</p>
        </div>
      ) : contexts?.length === 0 ? (
        <div className="text-center py-20 rounded-3xl bg-white dark:bg-slate-900 border-2 border-dashed border-slate-200 dark:border-slate-800">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <Network className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No contexts found</h3>
          <p className="text-slate-500 max-w-sm mx-auto mb-6">
            Get started by creating your first formal context to analyze concepts and build lattices.
          </p>
          <Button variant="outline" onClick={() => setIsCreateOpen(true)}>
            Create First Context
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {contexts?.map((context) => (
            <div 
              key={context.id} 
              className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm hover:shadow-lg hover:border-primary/50 transition-all duration-300 flex flex-col"
            >
              <div className="mb-4">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1 group-hover:text-primary transition-colors">
                  {context.name}
                </h3>
                <p className="text-sm text-slate-500 line-clamp-2 min-h-[2.5em]">
                  {context.description || "No description provided."}
                </p>
              </div>
              
              <div className="flex gap-4 mb-6 text-xs text-slate-400 font-mono">
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{context.data.objects.length}</span> Objects
                </div>
                <div className="flex items-center gap-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">{context.data.attributes.length}</span> Attributes
                </div>
              </div>

              <div className="mt-auto flex items-center justify-between gap-3">
                 <Link href={`/context/${context.id}/edit`} className="flex-1">
                   <Button variant="outline" className="w-full gap-2 group-hover:bg-primary/5 group-hover:border-primary/20">
                     <Table className="w-4 h-4" /> Edit Data
                   </Button>
                 </Link>
                 
                 <Link href={`/context/${context.id}/analysis`} className="flex-1">
                   <Button className="w-full gap-2 bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:bg-primary hover:text-white dark:hover:bg-primary dark:hover:text-white">
                     <GitGraph className="w-4 h-4" /> Analyze
                   </Button>
                 </Link>

                 <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete Context?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This action cannot be undone. This will permanently delete "{context.name}" and all its data.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={() => handleDelete(context.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          ))}
        </div>
      )}
    </LayoutShell>
  );
}

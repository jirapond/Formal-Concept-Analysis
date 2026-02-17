import { useState, useEffect } from "react";
import { Plus, Trash2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ContextData } from "@shared/schema";
import { clsx } from "clsx";

interface MatrixEditorProps {
  initialData: ContextData;
  onSave: (data: ContextData) => void;
  isSaving?: boolean;
}

export function MatrixEditor({ initialData, onSave, isSaving }: MatrixEditorProps) {
  const [data, setData] = useState<ContextData>(initialData);
  const [newRowName, setNewRowName] = useState("");
  const [newColName, setNewColName] = useState("");

  // Keep local state in sync if initialData changes (e.g. after save/load)
  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const toggleCell = (rowIndex: number, colIndex: number) => {
    const newMatrix = [...data.matrix];
    newMatrix[rowIndex] = [...newMatrix[rowIndex]];
    newMatrix[rowIndex][colIndex] = !newMatrix[rowIndex][colIndex];
    setData({ ...data, matrix: newMatrix });
  };

  const addRow = () => {
    if (!newRowName.trim()) return;
    const newMatrix = [...data.matrix, Array(data.attributes.length).fill(false)];
    setData({
      ...data,
      objects: [...data.objects, newRowName.trim()],
      matrix: newMatrix,
    });
    setNewRowName("");
  };

  const addColumn = () => {
    if (!newColName.trim()) return;
    const newMatrix = data.matrix.map(row => [...row, false]);
    setData({
      ...data,
      attributes: [...data.attributes, newColName.trim()],
      matrix: newMatrix,
    });
    setNewColName("");
  };

  const removeRow = (index: number) => {
    const newObjects = data.objects.filter((_, i) => i !== index);
    const newMatrix = data.matrix.filter((_, i) => i !== index);
    setData({ ...data, objects: newObjects, matrix: newMatrix });
  };

  const removeColumn = (index: number) => {
    const newAttributes = data.attributes.filter((_, i) => i !== index);
    const newMatrix = data.matrix.map(row => row.filter((_, i) => i !== index));
    setData({ ...data, attributes: newAttributes, matrix: newMatrix });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center bg-white dark:bg-slate-900 p-4 rounded-xl border shadow-sm">
        <div>
          <h2 className="text-lg font-semibold">Incidence Matrix</h2>
          <p className="text-sm text-muted-foreground">Define objects (rows) and attributes (columns)</p>
        </div>
        <Button 
          onClick={() => onSave(data)} 
          disabled={isSaving}
          className="w-full sm:w-auto gap-2 shadow-lg shadow-primary/20"
        >
          <Save className="w-4 h-4" />
          {isSaving ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      <div className="overflow-x-auto rounded-xl border bg-white dark:bg-slate-900 shadow-sm p-1">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="p-3 text-left min-w-[150px] sticky left-0 bg-white dark:bg-slate-900 z-10 border-b border-r">
                <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">Objects \ Attributes</span>
              </th>
              {data.attributes.map((attr, i) => (
                <th key={i} className="group relative p-2 min-w-[100px] border-b border-r last:border-r-0">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-sm font-medium writing-mode-vertical">{attr}</span>
                    <button 
                      onClick={() => removeColumn(i)}
                      className="opacity-0 group-hover:opacity-100 absolute -top-1 -right-1 bg-destructive text-white rounded-full p-0.5 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </th>
              ))}
              <th className="p-2 min-w-[150px] border-b bg-muted/20">
                <div className="flex gap-2">
                  <Input 
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New Attribute"
                    className="h-8 text-xs bg-white dark:bg-slate-950"
                    onKeyDown={(e) => e.key === 'Enter' && addColumn()}
                  />
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={addColumn}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {data.objects.map((obj, i) => (
              <tr key={i} className="group">
                <td className="p-2 border-b border-r sticky left-0 bg-white dark:bg-slate-900 z-10 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-sm truncate max-w-[120px]" title={obj}>{obj}</span>
                    <button 
                      onClick={() => removeRow(i)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </td>
                {data.matrix[i].map((cell, j) => (
                  <td 
                    key={j} 
                    onClick={() => toggleCell(i, j)}
                    className={clsx(
                      "p-0 border-b border-r last:border-r-0 cursor-pointer text-center transition-all duration-200 hover:opacity-80",
                      cell ? "bg-primary/90 text-primary-foreground" : "bg-transparent hover:bg-slate-50 dark:hover:bg-slate-800"
                    )}
                  >
                    <div className="h-10 w-full flex items-center justify-center">
                      {cell ? "×" : ""}
                    </div>
                  </td>
                ))}
                <td className="p-2 border-b bg-muted/20"></td>
              </tr>
            ))}
            <tr>
              <td className="p-2 border-r sticky left-0 bg-muted/20 z-10">
                <div className="flex gap-2">
                  <Input 
                    value={newRowName}
                    onChange={(e) => setNewRowName(e.target.value)}
                    placeholder="New Object"
                    className="h-8 text-xs bg-white dark:bg-slate-950"
                    onKeyDown={(e) => e.key === 'Enter' && addRow()}
                  />
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={addRow}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </td>
              <td colSpan={data.attributes.length + 1} className="bg-muted/20"></td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div className="text-xs text-muted-foreground text-center">
        Click cells to toggle relations. Use the input fields to add more rows or columns.
      </div>
    </div>
  );
}

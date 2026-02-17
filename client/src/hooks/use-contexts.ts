import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type errorSchemas } from "@shared/routes";
import { type InsertContext, type Context } from "@shared/schema";
import { z } from "zod";

export function useContexts() {
  return useQuery({
    queryKey: [api.contexts.list.path],
    queryFn: async () => {
      const res = await fetch(api.contexts.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch contexts");
      return api.contexts.list.responses[200].parse(await res.json());
    },
  });
}

export function useContext(id: number) {
  return useQuery({
    queryKey: [api.contexts.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.contexts.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch context");
      return api.contexts.get.responses[200].parse(await res.json());
    },
    enabled: !!id && !isNaN(id),
  });
}

export function useCreateContext() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertContext) => {
      const res = await fetch(api.contexts.create.path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      
      if (!res.ok) {
        if (res.status === 400) {
          const error = await res.json();
          throw new Error(error.message || "Validation failed");
        }
        throw new Error("Failed to create context");
      }
      return api.contexts.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.contexts.list.path] });
    },
  });
}

export function useUpdateContext() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertContext> }) => {
      const url = buildUrl(api.contexts.update.path, { id });
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to update context");
      return api.contexts.update.responses[200].parse(await res.json());
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.contexts.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.contexts.get.path, data.id] });
    },
  });
}

export function useDeleteContext() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const url = buildUrl(api.contexts.delete.path, { id });
      const res = await fetch(url, { 
        method: "DELETE",
        credentials: "include" 
      });
      if (!res.ok) throw new Error("Failed to delete context");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.contexts.list.path] });
    },
  });
}

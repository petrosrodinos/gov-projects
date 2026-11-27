import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { createTask, deleteTask, getTasks, updateTask } from "../services/collaboration.services";
import type { TaskQuery } from "../interfaces/collaboration.interfaces";

export const useGetTasks = (query: TaskQuery = {}, enabled = true) => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["tasks", orgId, query], queryFn: () => getTasks(query), enabled: enabled && !!orgId, placeholderData: keepPreviousData });
};

const invalidateTasks = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ["tasks"] });
  qc.invalidateQueries({ queryKey: ["opportunity"] });
  qc.invalidateQueries({ queryKey: ["dashboard"] });
};

export const useCreateTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createTask,
    onSuccess: (task) => {
      invalidateTasks(qc);
      toast({ title: "Task created", description: task.title, duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not create task", description: error.message, variant: "error" }),
  });
};

export const useUpdateTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateTask,
    onSuccess: () => {
      invalidateTasks(qc);
      toast({ title: "Task updated", duration: 1500 });
    },
    onError: (error: Error) => toast({ title: "Could not update task", description: error.message, variant: "error" }),
  });
};

export const useDeleteTask = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: deleteTask,
    onSuccess: () => {
      invalidateTasks(qc);
      toast({ title: "Task deleted", duration: 1500 });
    },
    onError: (error: Error) => toast({ title: "Could not delete task", description: error.message, variant: "error" }),
  });
};

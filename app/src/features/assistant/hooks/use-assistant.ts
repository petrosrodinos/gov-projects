import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/hooks/use-toast";
import { useOrganizationStore } from "@/stores/organization";
import { createConversation, deleteConversation, getConversation, getConversations, sendAssistantMessage } from "../services/assistant.services";

export const useConversations = () => {
  const orgId = useOrganizationStore((s) => s.organizationId);
  return useQuery({ queryKey: ["assistant-conversations", orgId], queryFn: getConversations, enabled: !!orgId });
};

export const useConversation = (id: string | null) => useQuery({ queryKey: ["assistant-conversation", id], queryFn: () => getConversation(id!), enabled: !!id });

export const useCreateConversation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createConversation,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["assistant-conversations"] }),
    onError: (error: Error) => toast({ title: "Could not start conversation", description: error.message, variant: "error" }),
  });
};

export const useDeleteConversation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteConversation,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["assistant-conversations"] });
      toast({ title: "Conversation deleted", duration: 1500 });
    },
    onError: (error: Error) => toast({ title: "Could not delete conversation", description: error.message, variant: "error" }),
  });
};

export const useSendAssistantMessage = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: sendAssistantMessage,
    onSuccess: (_msg, vars) => {
      queryClient.invalidateQueries({ queryKey: ["assistant-conversation", vars.conversationId] });
      queryClient.invalidateQueries({ queryKey: ["assistant-conversations"] });
    },
    onError: (error: Error) => toast({ title: "Assistant error", description: error.message, variant: "error" }),
  });
};

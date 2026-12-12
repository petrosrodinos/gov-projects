import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { AssistantContext, AssistantMessage, Conversation } from "../interfaces/assistant.interfaces";
import type { Language } from "@/features/user/interfaces/user.interface";

export const getConversations = async (): Promise<Conversation[]> => {
  try {
    return (await axiosInstance.get(ApiRoutes.assistant.conversations)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load conversations."));
  }
};

export const getConversation = async (id: string): Promise<Conversation> => {
  try {
    return (await axiosInstance.get(ApiRoutes.assistant.conversation(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load conversation."));
  }
};

export const createConversation = async (context?: AssistantContext): Promise<Conversation> => {
  try {
    return (await axiosInstance.post(ApiRoutes.assistant.conversations, { context })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to start conversation."));
  }
};

export const deleteConversation = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.assistant.conversation(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete conversation."));
  }
};

export const sendAssistantMessage = async ({ conversationId, content, context, language }: { conversationId: string; content: string; context?: AssistantContext; language: Language }): Promise<AssistantMessage> => {
  try {
    return (await axiosInstance.post(ApiRoutes.assistant.messages(conversationId), { content, context, language }, { timeout: 120_000 })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "The assistant could not answer right now."));
  }
};

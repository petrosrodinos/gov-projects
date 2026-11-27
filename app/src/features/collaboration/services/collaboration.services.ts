import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { Paginated } from "@/features/procurement/interfaces/procurement.interfaces";
import type { CreateTaskDto, Task, TaskQuery, UpdateTaskDto } from "../interfaces/collaboration.interfaces";

const toParams = (query: TaskQuery) =>
  Object.fromEntries(
    Object.entries(query)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0))
      .map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : v]),
  );

export const getTasks = async (query: TaskQuery = {}): Promise<Paginated<Task>> => {
  try {
    return (await axiosInstance.get(ApiRoutes.tasks.prefix, { params: toParams(query) })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load tasks."));
  }
};

export const createTask = async (data: CreateTaskDto): Promise<Task> => {
  try {
    return (await axiosInstance.post(ApiRoutes.tasks.prefix, data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to create task."));
  }
};

export const updateTask = async ({ id, ...data }: UpdateTaskDto & { id: string }): Promise<Task> => {
  try {
    return (await axiosInstance.patch(ApiRoutes.tasks.detail(id), data)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update task."));
  }
};

export const deleteTask = async (id: string) => {
  try {
    return (await axiosInstance.delete(ApiRoutes.tasks.detail(id))).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete task."));
  }
};

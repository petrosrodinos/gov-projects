import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import { ApiRoutes } from "@/config/api/routes";
import type { SavedItemType } from "../interfaces/saved-items.interfaces";

/** Save (`saved: true`) or remove from saved (`saved: false`) an opportunity, consultation, award or contract. */
export const setSavedItem = async ({ type, id, saved }: { type: SavedItemType; id: string; saved: boolean }): Promise<{ is_saved: boolean }> => {
  try {
    const url = ApiRoutes.savedItems.item(type, id);
    return (saved ? await axiosInstance.put(url) : await axiosInstance.delete(url)).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, saved ? `Failed to save ${type}.` : `Failed to remove ${type} from saved.`));
  }
};

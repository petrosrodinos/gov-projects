import { formatAuthUser } from "../utils/auth.utils";
import axiosInstance, { apiErrorMessage } from "@/config/api/axios";
import type { CurrentUser, SignInUser, SignUpUser, UpdateProfileDto } from "../interfaces/auth.interface";
import { ApiRoutes } from "@/config/api/routes";
import type { LoggedInUser } from "@/features/user/interfaces/user.interface";

export const signIn = async ({ email, password }: SignInUser): Promise<LoggedInUser> => {
  try {
    const response = await axiosInstance.post(ApiRoutes.auth.email.login, { email, password });
    return formatAuthUser(response.data);
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to sign in. Please try again."));
  }
};

export const signUp = async (data: SignUpUser): Promise<LoggedInUser> => {
  try {
    const response = await axiosInstance.post(ApiRoutes.auth.email.register, data);
    return formatAuthUser(response.data);
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to sign up. Please try again."));
  }
};

export const refreshAccountToken = async (): Promise<LoggedInUser> => {
  try {
    const response = await axiosInstance.post(ApiRoutes.auth.email.refresh_token);
    return formatAuthUser(response.data);
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to refresh session."));
  }
};

export const adminLoginToAccount = async (account_uuid: string): Promise<LoggedInUser> => {
  try {
    const response = await axiosInstance.post(ApiRoutes.auth.email.admin_login_to_account(account_uuid));
    return formatAuthUser(response.data);
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to log in to account."));
  }
};

export const getMe = async (): Promise<CurrentUser> => {
  try {
    const response = await axiosInstance.get(ApiRoutes.auth.me);
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to load your account."));
  }
};

export const deleteMyAccount = async (password: string): Promise<{ success: boolean }> => {
  try {
    return (await axiosInstance.delete(ApiRoutes.auth.me, { data: { password } })).data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to delete your account."));
  }
};

export const updateMe = async (data: UpdateProfileDto) => {
  try {
    const response = await axiosInstance.patch(ApiRoutes.auth.me, data);
    return response.data;
  } catch (error) {
    throw new Error(apiErrorMessage(error, "Failed to update your profile."));
  }
};

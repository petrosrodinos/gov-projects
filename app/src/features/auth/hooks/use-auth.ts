import { adminLoginToAccount, deleteMyAccount, getMe, refreshAccountToken, signIn, signUp, updateMe } from "../services/auth";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/auth";
import { useNavigate } from "react-router-dom";
import type { SignInUser, SignUpUser, UpdateProfileDto } from "../interfaces/auth.interface";
import { Routes } from "@/routes/routes";
import type { LoggedInUser } from "@/features/user/interfaces/user.interface";
import { toast } from "@/hooks/use-toast";

export function useSignin(redirectTo?: string) {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SignInUser) => signIn(data),
    onSuccess: (data: LoggedInUser) => {
      queryClient.clear();
      login({ ...data, isLoggedIn: true });
      toast({ title: "Welcome back", description: "You are signed in.", duration: 2000 });
      navigate(redirectTo ?? Routes.dashboard);
    },
    onError: (error: Error) => {
      toast({ title: "Could not sign in", description: error.message, duration: 4000, variant: "error" });
    },
  });
}

export function useSignup(redirectTo?: string) {
  const login = useAuthStore((state) => state.login);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SignUpUser) => signUp(data),
    onSuccess: (data) => {
      queryClient.clear();
      login({ ...data, isLoggedIn: true });
      toast({ title: "Account created", description: "Let's set up your organization.", duration: 2000 });
      navigate(redirectTo ?? Routes.onboarding);
    },
    onError: (error: Error) => {
      toast({ title: "Could not sign up", description: error.message, duration: 4000, variant: "error" });
    },
  });
}

export function useGetMe(enabled = true) {
  return useQuery({ queryKey: ["me"], queryFn: getMe, enabled, staleTime: 60_000 });
}

/** Permanently deletes the account, then clears all local state and returns to sign-in. */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((state) => state.logout);
  return useMutation({
    mutationFn: deleteMyAccount,
    onSuccess: () => {
      queryClient.clear();
      logout();
    },
    onError: (error: Error) => toast({ title: "Could not delete account", description: error.message, variant: "error" }),
  });
}

export function useUpdateMe() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((s) => s.updateUser);
  return useMutation({
    mutationFn: (data: UpdateProfileDto) => updateMe(data),
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
      updateUser({ full_name: user.full_name });
      toast({ title: "Profile updated", duration: 2000 });
    },
    onError: (error: Error) => toast({ title: "Could not update profile", description: error.message, variant: "error" }),
  });
}

export function useRefreshAccountToken() {
  const login = useAuthStore((state) => state.login);
  return useMutation({
    mutationFn: () => refreshAccountToken(),
    onSuccess: (data: LoggedInUser) => login({ ...data, isLoggedIn: true }),
  });
}

export function useAdminLoginToAccount() {
  const login = useAuthStore((state) => state.login);
  return useMutation({
    mutationFn: (account_uuid: string) => adminLoginToAccount(account_uuid),
    onSuccess: (data: LoggedInUser) => {
      toast({ title: "Admin login successful", duration: 2000 });
      login({ ...data, isLoggedIn: true });
    },
    onError: (error: Error) => toast({ title: "Could not log in to account", description: error.message, variant: "error" }),
  });
}

import type { LoggedInUser } from "@/features/user/interfaces/user.interface";
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { Routes } from "@/routes/routes";
import { getOrganizationStoreState } from "@/stores/organization";

interface UserStore extends LoggedInUser {
  login(user: LoggedInUser): void;
  logout(): void;
  updateUser(user: Partial<LoggedInUser>): void;
}

const initialValues: Omit<UserStore, "login" | "logout" | "updateUser"> = {
  isLoggedIn: false,
  user_uuid: null,
  role: null,
  full_name: "",
  email: null,
  access_token: null,
  expires_in: null,
  avatar: null,
};

const STORE_KEY = "auth";

export const useAuthStore = create<UserStore>()(
  devtools(
    persist(
      (set) => ({
        ...initialValues,
        login: (user: LoggedInUser) => set((state) => ({ ...state, ...user })),
        logout: () => {
          set(initialValues);
          getOrganizationStoreState().setOrganization(null);
          localStorage.removeItem(STORE_KEY);
          if (!window.location.pathname.startsWith(Routes.auth.root)) window.location.href = Routes.auth.sign_in;
        },
        updateUser: (user: Partial<LoggedInUser>) => set((state) => ({ ...state, ...user })),
      }),
      { name: STORE_KEY },
    ),
  ),
);

export const getAuthStoreState = () => useAuthStore.getState();

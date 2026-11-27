import type { LoggedInUser } from "@/features/user/interfaces/user.interface";

export const generateInitials = (value: string) => {
  if (!value) return "AN";
  return value
    .split(" ")
    .map((name) => name[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

/** Maps the API auth response ({ access_token, expires_in, user }) to the auth store shape. */
interface AuthApiResponse {
  access_token: string;
  expires_in: number;
  user: { id: string; email: string; full_name?: string | null; role?: string | null };
}

export const formatAuthUser = (data: AuthApiResponse): LoggedInUser => ({
  user_uuid: data.user.id,
  email: data.user.email,
  access_token: data.access_token,
  expires_in: data.expires_in,
  avatar: null,
  full_name: data?.user?.full_name || data?.user?.email?.split("@")[0] || "User",
  role: (data?.user?.role as LoggedInUser["role"]) ?? null,
});

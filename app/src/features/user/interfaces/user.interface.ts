
export interface User {
    id: string;
    uuid: string;
    email: string;
    role: RoleType;
    created_at: string;
    updated_at: string;
}



export interface LoggedInUser {
    user_uuid: string | null;
    email: string | null;
    role: RoleType | null;
    access_token: string | null;
    expires_in: number | null;
    avatar?: string | null;
    full_name?: string | null;
    isLoggedIn?: boolean | null;
}



export const RoleTypes = {
    USER: "USER",
    ADMIN: "ADMIN",
    SUPER_ADMIN: "SUPER_ADMIN",
    SUPPORT: "SUPPORT",
} as const;

export type RoleType = (typeof RoleTypes)[keyof typeof RoleTypes];

/** Supported languages: the user's UI preference and the language of each AI generation. Greek is the default. */
export const Languages = {
    EL: "el",
    EN: "en",
} as const;

export type Language = (typeof Languages)[keyof typeof Languages];

export const DEFAULT_LANGUAGE: Language = Languages.EL;

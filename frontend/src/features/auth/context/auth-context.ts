import { createContext } from "react";
import type { ApiError } from "../../../shared/utils/getErrorMessage";
import type { CurrentUser, LoginCredentials } from "../types/auth.types";

export interface AuthContextType {
  user: CurrentUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: ApiError | null;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  clearSession: () => void;
  refreshUser: () => Promise<void>;
  applyUser: (user: CurrentUser) => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

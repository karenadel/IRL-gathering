import { useCallback, useEffect, useState, type ReactNode } from "react";

import { loginUser, logoutUser, getCurrentUser } from "../api/auth.api";
import type { CurrentUser, LoginCredentials } from "../types/auth.types";
import {
  getApiError,
  type ApiError,
} from "../../../shared/utils/getErrorMessage";
import { AuthContext, type AuthContextType } from "./auth-context";

interface SessionResult {
  user: CurrentUser | null;
  authError: ApiError | null;
}

// Pure fetch helper: no React state in here
async function loadSession(): Promise<SessionResult> {
  try {
    const response = await getCurrentUser();
    return { user: response.user, authError: null };
  } catch (error) {
    const apiError = getApiError(error);

    // A plain 401 just means "not logged in", so it isn't shown as an error.
    // Suspended accounts and any other errors are surfaced.
    const isLoggedOut =
      apiError.status === 401 && apiError.code !== "ACCOUNT_SUSPENDED";

    return { user: null, authError: isLoggedOut ? null : apiError };
  }
}

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<ApiError | null>(null);

  // Initial session check
  useEffect(() => {
    let cancelled = false;

    loadSession().then((result) => {
      if (cancelled) return;
      setUser(result.user);
      setAuthError(result.authError);
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Manual refresh (called from event handlers, so no lint issue)
  const refreshUser = useCallback(async () => {
    const result = await loadSession();
    setUser(result.user);
    setAuthError(result.authError);
    setIsLoading(false);
  }, []);

  const login = async (credentials: LoginCredentials) => {
    const response = await loginUser(credentials);
    setUser(response.user);
    setAuthError(null);
  };

  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      setUser(null);
      setAuthError(null);
    }
  };
  const applyUser = (user: CurrentUser) => {
  setUser(user);
  setAuthError(null);
  };

  const value: AuthContextType = {
    user,
    isAuthenticated: user !== null,
    isLoading,
    authError,
    login,
    logout,
    refreshUser,
    applyUser,
  };
  

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
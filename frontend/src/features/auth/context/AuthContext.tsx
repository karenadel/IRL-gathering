import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { setSessionExpiredHandler } from "../../../api/client";
import { invalidateQuestReads } from "../../quests/api/quests.api";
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
    const isLoggedOut = apiError.status === 401;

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

  const navigate = useNavigate();
  const location = useLocation();

  // Set once a session expiry has been handled, so simultaneous 401s from
  // parallel requests redirect and notify only once. Reset when a new session
  // starts (login) or ends (logout).
  const handlingExpiryRef = useRef(false);

  // Initial session check
  useEffect(() => {
    let cancelled = false;

    // StrictMode may dispose its first effect before this microtask. Do not
    // start a redundant session request for an effect that already ended.
    queueMicrotask(() => {
      if (cancelled) return;
      void loadSession().then((result) => {
        if (cancelled) return;
        setUser(result.user);
        setAuthError(result.authError);
        setIsLoading(false);
      });
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Centralized session expiry: the API client reports 401 UNAUTHENTICATED
  // here. INVALID_CREDENTIALS and 403 ACCOUNT_SUSPENDED never reach this.
  useEffect(() => {
    const unsubscribe = setSessionExpiredHandler(() => {
      if (handlingExpiryRef.current) return;

      // During startup /auth/me returns 401 when nobody is signed in. That is
      // a normal signed-out state, not an expired session, so there is no
      // previously authenticated user to notify.
      if (user === null) return;

      handlingExpiryRef.current = true;
      invalidateQuestReads();

      // The server session is already invalid, so there is no /auth/logout
      // call: only the local authentication state is cleared.
      setUser(null);
      setAuthError(null);

      const { pathname, search, hash } = location;
      navigate("/login", {
        replace: true,
        state: {
          sessionExpired: true,
          ...(pathname === "/change-password"
            ? {}
            : { from: { pathname, search, hash } }),
        },
      });
    });

    return unsubscribe;
  }, [user, location, navigate]);

  // Manual refresh (called from event handlers, so no lint issue)
  const refreshUser = useCallback(async () => {
    const result = await loadSession();
    invalidateQuestReads();
    setUser(result.user);
    setAuthError(result.authError);
    setIsLoading(false);
  }, []);

  const login = async (credentials: LoginCredentials) => {
    const response = await loginUser(credentials);
    invalidateQuestReads();
    handlingExpiryRef.current = false;
    setUser(response.user);
    setAuthError(null);
  };

  // The server already revoked this session after an accepted role invitation.
  const clearSession = useCallback(() => {
    invalidateQuestReads();
    handlingExpiryRef.current = true;
    setUser(null);
    setAuthError(null);
  }, []);

  const logout = async () => {
    try {
      await logoutUser();
    } catch {
      // The local session is cleared even when the server call fails.
    } finally {
      invalidateQuestReads();
      handlingExpiryRef.current = false;
      setUser(null);
      setAuthError(null);
    }
  };

  const applyUser = (user: CurrentUser) => {
    invalidateQuestReads();
    handlingExpiryRef.current = false;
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
    clearSession,
    refreshUser,
    applyUser,
  };
  

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

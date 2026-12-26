import { useCallback, useEffect, useRef, useState } from 'react';

import storage from '@/utils/storage.ts';

import { teamService } from '@admin/services/team.service';
import { STORAGE_KEY } from '@admin/utils/constants';

export function useAdminAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [remainingTime, setRemainingTime] = useState<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearAdmin = useCallback(() => {
    storage.remove(STORAGE_KEY.ADMIN_AUTH_TOKEN);
    storage.remove(STORAGE_KEY.ADMIN_EXPIRE_KEY);
    setIsAuthenticated(false);
    setRemainingTime(0);
  }, []);

  const checkExpiry = useCallback(() => {
    const expireTime = storage.get(STORAGE_KEY.ADMIN_EXPIRE_KEY);
    if (!expireTime) {
      setRemainingTime(0);
      return;
    }
    const diff = Number(expireTime) - Date.now();
    if (diff <= 0) {
      clearAdmin();
      if (intervalRef.current) clearInterval(intervalRef.current);
    } else {
      setRemainingTime(diff);
    }
  }, [clearAdmin]);

  const startExpiryCheck = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    checkExpiry();
    intervalRef.current = setInterval(checkExpiry, 1_000);
  }, [checkExpiry]);

  const checkAuth = useCallback(() => {
    const token = storage.get<string>(STORAGE_KEY.ADMIN_AUTH_TOKEN);
    const expireTime = storage.get(STORAGE_KEY.ADMIN_EXPIRE_KEY);
    if (!token || !expireTime || Date.now() > Number(expireTime)) {
      clearAdmin();
      setIsLoading(false);
      return false;
    }

    setIsAuthenticated(true);
    setIsLoading(false);
    startExpiryCheck();
    return true;
  }, [clearAdmin, startExpiryCheck]);

  useEffect(() => {
    checkAuth();
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [checkAuth]);

  /** Resolves to an error message, or `null` on success. */
  const login = async (password: string): Promise<string | null> => {
    try {
      const { token, expiresAt } = await teamService.login(password);
      storage.set(STORAGE_KEY.ADMIN_AUTH_TOKEN, token);
      storage.set(STORAGE_KEY.ADMIN_EXPIRE_KEY, String(expiresAt));
      setIsAuthenticated(true);
      startExpiryCheck();
      return null;
    } catch (err) {
      clearAdmin();
      return err instanceof Error ? err.message : 'Login failed';
    }
  };

  const logout = () => {
    clearAdmin();
    if (intervalRef.current) clearInterval(intervalRef.current);
  };

  return {
    isAuthenticated,
    isLoading,
    remainingTime,
    login,
    logout,
    checkAuth,
  };
}

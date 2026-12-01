import { useCallback, useEffect, useState } from "react";

import {
  getMyOrganization,
  updateMyOrganization,
} from "../api/organization.api";

import type {
  Organization,
  UpdateOrganizationPayload,
} from "../types/organization.types";

import { getApiError } from "../../../shared/utils/getErrorMessage";

function useOrganization() {
  const [organization, setOrganization] = useState<Organization | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const fetchOrganization = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const data = await getMyOrganization();
      setOrganization(data);
    } catch (err) {
      const apiError = getApiError(err);
      setError(apiError.message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const saveOrganization = async (
    data: UpdateOrganizationPayload
  ): Promise<boolean> => {
    setIsSaving(true);
    setError(null);
    setFieldErrors({});

    try {
      const updatedOrganization = await updateMyOrganization(data);

      setOrganization(updatedOrganization);

      return true;
    } catch (err) {
      const apiError = getApiError(err);

      setError(apiError.message);
      setFieldErrors(apiError.fieldErrors ?? {});

      return false;
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
  queueMicrotask(() => {
    void fetchOrganization();
  });
}, [fetchOrganization]);

  return {
    organization,
    isLoading,
    isSaving,
    error,
    fieldErrors,
    saveOrganization,
    refetch: fetchOrganization,
  };
}

export default useOrganization;
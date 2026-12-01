import { useCallback, useEffect, useState } from "react";

import {
  deleteOrganizationLogo,
  getMyOrganization,
  updateMyOrganization,
  uploadOrganizationLogo,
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
  const [isUpdatingLogo, setIsUpdatingLogo] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const fetchOrganization = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setLogoError(null);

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

  const uploadLogo = async (file: File): Promise<boolean> => {
    setIsUpdatingLogo(true);
    setLogoError(null);

    try {
      const logoUrl = await uploadOrganizationLogo(file);
      setOrganization((current) =>
        current ? { ...current, logoUrl } : current
      );

      return true;
    } catch (err) {
      const apiError = getApiError(err);
      setLogoError(apiError.message);

      return false;
    } finally {
      setIsUpdatingLogo(false);
    }
  };

  const removeLogo = async (): Promise<boolean> => {
    setIsUpdatingLogo(true);
    setLogoError(null);

    try {
      await deleteOrganizationLogo();
      setOrganization((current) =>
        current ? { ...current, logoUrl: null } : current
      );

      return true;
    } catch (err) {
      const apiError = getApiError(err);
      setLogoError(apiError.message);

      return false;
    } finally {
      setIsUpdatingLogo(false);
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
    isUpdatingLogo,
    error,
    logoError,
    fieldErrors,
    saveOrganization,
    uploadLogo,
    removeLogo,
    refetch: fetchOrganization,
  };
}

export default useOrganization;
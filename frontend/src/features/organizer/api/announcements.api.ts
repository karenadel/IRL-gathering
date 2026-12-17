import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  Announcement,
  AnnouncementImageUploadResponse,
  AnnouncementListParams,
  AnnouncementListResponse,
  AnnouncementPayload,
  AnnouncementResponse,
  AnnouncementStatisticsResponse,
} from "../types/announcement.types";

const BASE = ENDPOINTS.ORGANIZER_ANNOUNCEMENTS.LIST;

const detailPath = (id: string) =>
  `${BASE}/${encodeURIComponent(id)}`;

export const getAnnouncementsOverview = async (
  params?: AnnouncementListParams
): Promise<AnnouncementListResponse> => {
  const response = await api.get<AnnouncementListResponse>(BASE, {
    params: params?.state ? { state: params.state } : undefined,
  });

  return response.data;
};

export const getAnnouncements = async (
  params?: AnnouncementListParams
): Promise<Announcement[]> => {
  const data = await getAnnouncementsOverview(params);

  return data.announcements;
};

export const getAnnouncementStatistics =
  async (): Promise<AnnouncementStatisticsResponse> => {
    const response = await api.get<AnnouncementStatisticsResponse>(
      `${BASE}/statistics`
    );

    return response.data;
  };

/**
 * Uploads a cover image (multipart field `image`) and returns the stored HTTPS
 * URL. The returned URL must still be sent with the create/update payload.
 */
export const uploadAnnouncementImage = async (file: File): Promise<string> => {
  const form = new FormData();
  form.append("image", file);

  let response: Response;
  try {
    response = await fetch(`/api${BASE}/image`, {
      method: "POST",
      credentials: "include",
      body: form,
    });
  } catch {
    throw new Error(
      "We couldn't reach the server to upload the image. Please try again."
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | Partial<AnnouncementImageUploadResponse> & {
        error?: { code?: string; message?: string };
      }
    | null;

  if (!response.ok || !payload?.imageUrl) {
    if (response.status === 401) {
      throw new Error("Your session has expired. Please log in again.");
    }

    throw new Error(
      payload?.error?.message ?? "Image upload failed. Please try again."
    );
  }

  return payload.imageUrl;
};

export const getAnnouncement = async (id: string): Promise<Announcement> => {
  const response = await api.get<AnnouncementResponse>(detailPath(id));

  return response.data.announcement;
};

export const createAnnouncement = async (
  data: AnnouncementPayload
): Promise<Announcement> => {
  const response = await api.post<AnnouncementResponse>(BASE, data);

  return response.data.announcement;
};

export const updateAnnouncement = async (
  id: string,
  data: AnnouncementPayload
): Promise<Announcement> => {
  const response = await api.patch<AnnouncementResponse>(detailPath(id), data);

  return response.data.announcement;
};

export const publishAnnouncement = async (
  id: string
): Promise<Announcement> => {
  const response = await api.post<AnnouncementResponse>(
    `${detailPath(id)}/publish`
  );

  return response.data.announcement;
};

export const closeAnnouncement = async (id: string): Promise<Announcement> => {
  const response = await api.post<AnnouncementResponse>(
    `${detailPath(id)}/close`
  );

  return response.data.announcement;
};

export const withdrawAnnouncement = async (
  id: string
): Promise<Announcement> => {
  const response = await api.post<AnnouncementResponse>(
    `${detailPath(id)}/withdraw`
  );

  return response.data.announcement;
};

export const deleteAnnouncement = async (id: string): Promise<void> => {
  await api.delete(detailPath(id));
};

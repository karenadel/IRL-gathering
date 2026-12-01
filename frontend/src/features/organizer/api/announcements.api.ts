import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";

import type {
  Announcement,
  AnnouncementListParams,
  AnnouncementListResponse,
  AnnouncementPayload,
  AnnouncementResponse,
} from "../types/announcement.types";

const BASE = ENDPOINTS.ORGANIZER_ANNOUNCEMENTS.LIST;

const detailPath = (id: string) =>
  `${BASE}/${encodeURIComponent(id)}`;

export const getAnnouncements = async (
  params?: AnnouncementListParams
): Promise<Announcement[]> => {
  const response = await api.get<AnnouncementListResponse>(BASE, {
    params: params?.state ? { state: params.state } : undefined,
  });

  return response.data.announcements;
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

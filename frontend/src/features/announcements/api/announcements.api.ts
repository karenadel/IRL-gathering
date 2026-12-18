import api from "../../../api/client";

export interface AnnouncementOrganization {
  id: string;
  name: string;
}

export interface StudentAnnouncement {
  id: string;
  organization: AnnouncementOrganization;
  title: string;
  description: string;
  category: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  imageUrl: string | null;
  publishStartAt: string;
  publishEndAt: string;
  isSaved: boolean;
  savedCount?: number;
  savedAt: string | null;
}

export interface SavedAnnouncement
  extends Omit<StudentAnnouncement, "isSaved"> {
  isSaved: true;
}

export interface AnnouncementFilters {
  search?: string;
  category?: string;
  organizationId?: string;
  sort?: "newest" | "most_saved";
  limit?: number;
}

const announcementPath = (announcementId: string) =>
  `/announcements/${encodeURIComponent(announcementId)}`;

export const getAnnouncements = async (
  filters: AnnouncementFilters = {},
  signal?: AbortSignal,
): Promise<StudentAnnouncement[]> => {
  const params: Record<string, string | number> = {};
  if (filters.search?.trim()) params.search = filters.search.trim();
  if (filters.category?.trim()) params.category = filters.category.trim();
  if (filters.organizationId?.trim()) {
    params.organizationId = filters.organizationId.trim();
  }
  if (filters.sort) params.sort = filters.sort;
  if (filters.limit !== undefined) params.limit = filters.limit;

  const response = await api.get<{ announcements: StudentAnnouncement[] }>(
    "/announcements",
    { params, signal },
  );
  return response.data.announcements;
};

export const getSavedAnnouncements = async (signal?: AbortSignal): Promise<
  SavedAnnouncement[]
> => {
  const response = await api.get<{ announcements: SavedAnnouncement[] }>(
    "/announcements/saved",
    { signal },
  );
  return response.data.announcements.map((item) => ({
    ...item,
    isSaved: true,
  }));
};

export const getAnnouncement = async (
  announcementId: string,
): Promise<StudentAnnouncement> => {
  const response = await api.get<{ announcement: StudentAnnouncement }>(
    announcementPath(announcementId),
  );
  return response.data.announcement;
};

export const saveAnnouncement = async (
  announcementId: string,
): Promise<{ announcementId: string; savedAt: string }> => {
  const response = await api.put<{
    announcementId: string;
    savedAt: string;
  }>(`${announcementPath(announcementId)}/save`);
  return response.data;
};

export const unsaveAnnouncement = async (
  announcementId: string,
): Promise<void> => {
  await api.delete(`${announcementPath(announcementId)}/save`);
};

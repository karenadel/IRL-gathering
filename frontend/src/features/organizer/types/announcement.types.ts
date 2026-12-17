export type AnnouncementLifecycleState =
  | "draft"
  | "published"
  | "closed"
  | "withdrawn";

export interface Announcement {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  category: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  publishStartAt: string;
  publishEndAt: string;
  lifecycleState: AnnouncementLifecycleState;
  createdAt: string;
  updatedAt: string;
  /** Current saves across all non-deleted announcements owned by the organizer. */
  saveCount: number;
  /** Stored HTTPS cover image URL, or null when no cover is set. */
  imageUrl: string | null;
  /**
   * Engagement counters are not part of the organizer DTO yet.
   * TODO(backend): include viewCount and commentCount in the DTO.
   */
  viewCount?: number;
  commentCount?: number;
}

export interface AnnouncementPayload {
  /** Omit on edit to leave an existing cover unchanged; null removes it. */
  imageUrl?: string | null;
  title: string;
  description: string;
  category: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  publishStartAt: string;
  publishEndAt: string;
}

export interface AnnouncementListResponse {
  totalSaves: number;
  announcements: Announcement[];
}

export interface AnnouncementStatisticsResponse {
  totalAnnouncements: number;
  totalSaves: number;
  publishedAnnouncements: number;
}

export interface AnnouncementImageUploadResponse {
  imageUrl: string;
}

export interface AnnouncementResponse {
  announcement: Announcement;
}

export interface AnnouncementListParams {
  state?: AnnouncementLifecycleState;
}

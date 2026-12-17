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
  /**
   * The current organizer announcement DTO does not expose save counts yet.
   * This optional field lets the UI use the value automatically once the
   * backend includes it, without inventing statistics.
   */
  saveCount?: number;
  /**
   * Optional future organizer DTO fields. The current API does not expose
   * covers, views or comments yet, so the UI shows graceful fallbacks.
   * TODO(backend): include imageUrl, viewCount and commentCount in the DTO.
   */
  imageUrl?: string | null;
  viewCount?: number;
  commentCount?: number;
}

export interface AnnouncementPayload {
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
  announcements: Announcement[];
}

export interface AnnouncementResponse {
  announcement: Announcement;
}

export interface AnnouncementListParams {
  state?: AnnouncementLifecycleState;
}

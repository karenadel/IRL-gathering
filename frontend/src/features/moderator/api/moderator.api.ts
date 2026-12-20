import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  AccountSanction,
  AccountSanctionType,
} from "../../admin/types/admin.types";

const USERS_BASE = ENDPOINTS.MODERATION.USERS;
const MODERATION_BASE = "/moderation";

export interface IssueAccountSanctionInput {
  type: AccountSanctionType;
  reason: string;
  reportId?: number;
}

/**
 * Issues a standalone account sanction through the existing approved-moderator
 * endpoint. The current API does not accept a report id or an expiry date.
 */
export const issueAccountSanction = async (
  userId: string,
  input: IssueAccountSanctionInput
): Promise<AccountSanction> => {
  const response = await api.post<{ sanction: AccountSanction }>(
    `${USERS_BASE}/${encodeURIComponent(userId)}/account-sanctions`,
    input
  );

  return response.data.sanction;
};

/* ------------------------------ Venues ------------------------------ */

export type VenueSource = "student" | "admin";
export type VenueSourceFilter = VenueSource | "all";

export interface ModeratorVenue {
  id: string;
  name: string;
  generalArea: string | null;
  address: string;
  locationLink: string | null;
  source: VenueSource;
  createdByStudentId: string | null;
  createdByAdminId: string | null;
  createdByName?: string | null;
  createdAt: string;
  outingCount: number;
}

export interface ModeratorVenuePage {
  venues: ModeratorVenue[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export const listModeratorVenues = async (params: {
  source?: VenueSourceFilter;
  search?: string;
  page?: number;
}): Promise<ModeratorVenuePage> => {
  const response = await api.get<ModeratorVenuePage>(
    `${MODERATION_BASE}/venues`,
    {
      params: {
        ...(params.source && params.source !== "all"
          ? { source: params.source }
          : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        page: params.page ?? 1,
      },
    }
  );
  return response.data;
};

/* --------------------------- Announcements --------------------------- */

export type AnnouncementState =
  | "draft"
  | "published"
  | "closed"
  | "withdrawn"
  | "removed";
export type AnnouncementStateFilter = AnnouncementState | "all";

export interface ModeratorAnnouncement {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  category: string;
  lifecycleState: string;
  state: AnnouncementState;
  removed: boolean;
  removedAt: string | null;
  removedByUserId: string | null;
  publishStartAt: string;
  publishEndAt: string;
  createdAt: string;
}

export interface ModeratorAnnouncementDetail extends ModeratorAnnouncement {
  description: string;
  locationOrLink: string | null;
  registrationLink: string | null;
  offerDetails: string | null;
  promoCode: string | null;
  updatedAt: string;
  organization: { id: string; name: string; type: string };
  organizer: { id: string; fullName: string; email: string };
  removedBy: { id: string; fullName: string } | null;
  reportCount: number;
  savedCount: number;
}

export interface ModeratorAnnouncementPage {
  announcements: ModeratorAnnouncement[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export const listModeratorAnnouncements = async (params: {
  state?: AnnouncementStateFilter;
  search?: string;
  category?: string;
  page?: number;
}): Promise<ModeratorAnnouncementPage> => {
  const response = await api.get<ModeratorAnnouncementPage>(
    `${MODERATION_BASE}/announcements`,
    {
      params: {
        ...(params.state && params.state !== "all"
          ? { state: params.state }
          : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        ...(params.category?.trim() ? { category: params.category.trim() } : {}),
        page: params.page ?? 1,
      },
    }
  );
  return response.data;
};

export const getModeratorAnnouncement = async (
  id: string
): Promise<ModeratorAnnouncementDetail> => {
  const response = await api.get<{ announcement: ModeratorAnnouncementDetail }>(
    `${MODERATION_BASE}/announcements/${encodeURIComponent(id)}`
  );
  return response.data.announcement;
};

/* ------------------------------ Outings ------------------------------ */

export type ModeratorOutingState =
  | "open"
  | "cancelled"
  | "completed"
  | "removed";
export type ModeratorOutingStateFilter = ModeratorOutingState | "all";

export interface ModeratorOuting {
  id: string;
  title: string;
  status: string;
  state: ModeratorOutingState;
  startAt: string;
  endAt: string;
  capacity: number;
  participantCount: number;
  createdAt: string;
  removed: boolean;
  removedAt: string | null;
  removedByUserId: string | null;
  host: { id: string; fullName: string };
  venue: { id: string; name: string };
  interest: { id: string; name: string };
}

export interface ModeratorOutingDetail extends ModeratorOuting {
  description: string;
  imageUrl: string | null;
  budgetPerPerson: number | null;
  audienceGender: string;
  minAcademicYear: number | null;
  maxAcademicYear: number | null;
  updatedAt: string;
  host: {
    id: string;
    fullName: string;
    email: string;
    accountState: string;
  };
  venue: {
    id: string;
    name: string;
    generalArea: string | null;
    address: string;
    locationLink: string | null;
  };
  interest: { id: string; name: string; category: string | null };
  removalReason: string | null;
  removedBy: { id: string; fullName: string } | null;
  reportCount: number;
}

export interface ModeratorOutingPage {
  outings: ModeratorOuting[];
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
}

export const listModeratorOutings = async (params: {
  status?: ModeratorOutingStateFilter;
  search?: string;
  venueId?: string;
  interestId?: string;
  from?: string;
  to?: string;
  page?: number;
}): Promise<ModeratorOutingPage> => {
  const response = await api.get<ModeratorOutingPage>(
    `${MODERATION_BASE}/outings`,
    {
      params: {
        ...(params.status && params.status !== "all"
          ? { status: params.status }
          : {}),
        ...(params.search?.trim() ? { search: params.search.trim() } : {}),
        ...(params.venueId ? { venueId: params.venueId } : {}),
        ...(params.interestId ? { interestId: params.interestId } : {}),
        ...(params.from ? { from: params.from } : {}),
        ...(params.to ? { to: params.to } : {}),
        page: params.page ?? 1,
      },
    }
  );
  return response.data;
};

export const getModeratorOuting = async (
  id: string
): Promise<ModeratorOutingDetail> => {
  const response = await api.get<{ outing: ModeratorOutingDetail }>(
    `${MODERATION_BASE}/outings/${encodeURIComponent(id)}`
  );
  return response.data.outing;
};

export const removeModeratorOuting = async (
  id: string,
  reason: string
): Promise<void> => {
  await api.post(`${MODERATION_BASE}/outings/${encodeURIComponent(id)}/remove`, {
    reason,
  });
};

export const restoreModeratorOuting = async (id: string): Promise<void> => {
  await api.post(`${MODERATION_BASE}/outings/${encodeURIComponent(id)}/restore`);
};

export const removeModeratorAnnouncement = async (
  id: string,
  reason: string
): Promise<void> => {
  await api.post(
    `${MODERATION_BASE}/announcements/${encodeURIComponent(id)}/remove`,
    { reason }
  );
};

export const restoreModeratorAnnouncement = async (id: string): Promise<void> => {
  await api.post(
    `${MODERATION_BASE}/announcements/${encodeURIComponent(id)}/restore`
  );
};

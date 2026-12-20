
export interface Interest {
  id: string;
  name: string;
  icon?: string | null;
  category: string | null;
  isCustom: boolean;
}

export interface Venue {
  canEdit?: boolean;
  id: string;
  name: string;
  generalArea: string | null;
  address?: string;
  locationLink?: string | null;
}

export interface CreateVenuePayload {
  name: string;
  generalArea?: string;
  address: string;
  locationLink?: string;
}

export interface OutingFormData {
  title: string;
  description: string;
  image: File | null;
  imageUrl: string | null;
  interestId: string;
  venueId: string;
  startAt: string;
  endAt: string;
  budget: number | null;
  capacity: number | null;
  audience: string;
  academicYears: string[];
}

export type OutingStatus =
  | "open"
  | "closed"
  | "completed"
  | "cancelled";

export type AudienceGender = "all" | "female" | "male";

export interface CreateOutingPayload {
  title: string;
  description: string;
  imageUrl: string | null;
  interestId: number;
  venueId: number;
  startAt: string;
  endAt: string;
  capacity: number;
  budgetPerPerson: number | null;
  audienceGender: AudienceGender;
  minAcademicYear: number | null;
  maxAcademicYear: number | null;
}

export interface CreateOutingResponse {
  id: string;
  status: OutingStatus;
}

export interface OutingSummary {
  id: string;
  title: string;
  description: string;
  imageUrl: string | null;
  startAt: string;
  endAt: string;
  budgetPerPerson: string | null;
  capacity: number;
  approvedParticipants: number;
  availablePlaces: number;
  host: {
    id: string;
    name: string;
    profilePhotoUrl?: string | null;
  };
  interest: {
    id: string;
    name: string;
    category: string | null;
  };
  venue: {
    id: string;
    name: string;
    generalArea: string | null;
  };
  isSaved: boolean;
  reminderEnabled: boolean;
}

export interface RecommendedOutingsResponse {
  recommendations: Array<
    OutingSummary & {
      audienceGender: string;
      minAcademicYear: number | null;
      maxAcademicYear: number | null;
    }
  >;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface HostedOutingItem extends OutingSummary {
  status: OutingStatus;
  audienceGender: string;
  minAcademicYear: number | null;
  maxAcademicYear: number | null;
  pendingRequests: number;
}

export interface HostedOutingsResponse {
  outings: HostedOutingItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface ParticipatingOutingItem extends OutingSummary {
  status: OutingStatus;
  joinStatus: "pending" | "accepted" | "rejected";
  attendanceStatus: string;
}

export interface ParticipatingOutingsResponse {
  outings: ParticipatingOutingItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface HistoryOutingItem extends OutingSummary {
  status: OutingStatus;
  myRole: "host" | "participant";
  joinStatus: string | null;
  attendanceStatus: string | null;
}

export interface OutingHistoryResponse {
  outings: HistoryOutingItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export type DiscoverySort = "soonest" | "latest" | "budget_asc" | "budget_desc";

export interface DiscoverOutingsParams {
  search?: string;
  interestId?: string;
  category?: string;
  venueId?: string;
  area?: string;
  minBudget?: number;
  maxBudget?: number;
  freeOnly?: boolean;
  audience?: AudienceGender;
  availableOnly?: boolean;
  sort?: DiscoverySort;
  startDate?: string;
  endDate?: string;
  page?: number;
}

export interface DiscoverOutingItem extends OutingSummary {
  audienceGender: string;
  minAcademicYear: number | null;
  maxAcademicYear: number | null;
}

export interface DiscoverOutingsResponse {
  outings: DiscoverOutingItem[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export type JoinStatus = "pending" | "accepted" | "rejected";
export type ParticipationStatus = JoinStatus;

export interface OutingDetailResponse extends DiscoverOutingItem {
  status: OutingStatus;
  isHost?: boolean;
  myJoinStatus?: JoinStatus | null;
  participants: Array<{
    id: string | null;
    fullName: string;
    profilePhotoUrl?: string | null;
  }>;
  venue: {
    id: string;
    name: string;
    generalArea: string | null;
    address: string | null;
    locationLink: string | null;
  };
}

export interface SaveOutingResponse {
  outingId: string;
  saved: boolean;
  reminderEnabled: boolean;
}

export interface ParticipationActionResponse {
  outingId: string;
  joinStatus: JoinStatus;
}

export type AttendanceStatus = "attended" | "no_show" | "not_recorded";

export interface UpdateOutingPayload {
  title?: string;
  description?: string;
  imageUrl?: string | null;
  interestId?: number;
  venueId?: number;
  startAt?: string;
  endAt?: string;
  budgetPerPerson?: number | null;
  capacity?: number;
  audienceGender?: AudienceGender;
  minAcademicYear?: number | null;
  maxAcademicYear?: number | null;
}

export interface ParticipationRequestItem {
  studentId: string | null;
  fullName: string;
  profilePhotoUrl?: string | null;
  academicYear: number | null;
  gender: string | null;
  requestedAt: string;
  joinStatus: JoinStatus;
  attendanceStatus: AttendanceStatus;
  studentContactConsent: boolean;
  hostContactConsent: boolean;
  studentContact: string | null;
}

export interface ParticipationRequestsResponse {
  requests: ParticipationRequestItem[];
}

export interface SavedOutingItem extends OutingSummary {
  savedAt: string;
  reminderSentAt: string | null;
}

export interface SavedOutingsResponse {
  outings: SavedOutingItem[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface PublicStudentProfile {
  id: string;
  fullName: string;
  profilePhotoUrl?: string | null;
  academicYear: number;
  hostedOutingsCount: number;
  interests: Array<{
    id: string;
    name: string;
    icon?: string | null;
    category: string | null;
  }>;
}

export interface ReportOutingPayload {
  targetType: "outing";
  targetId: number;
  severity: "low" | "medium" | "high";
  reason: string;
}

export interface PublicOutingItem {
  title: string;
  imageUrl: string | null;
  startAt: string;
  budgetPerPerson: string | null;
  availablePlaces: number;
  host: {
    name: string;
  };
  interest: {
    name: string;
    category: string | null;
  };
  venue: {
    name: string;
    generalArea: string | null;
  };
}

export interface PublicOutingsResponse {
  outings: PublicOutingItem[];
}

export interface OwnParticipationResponse {
  outingId: string;
  requestedAt: string;
  joinStatus: ParticipationStatus;
  attendanceStatus: AttendanceStatus;
  studentContactConsent: boolean;
  hostContactConsent: boolean;
  hostContact: string | null;
}

export interface StudentContactConsentResponse {
  outingId: string;
  studentContactConsent: boolean;
  hostContactConsent: boolean;
  hostContact: string | null;
}

export interface HostContactConsentResponse {
  outingId: string;
  studentId: string;
  studentContactConsent: boolean;
  hostContactConsent: boolean;
  studentContact: string | null;
}

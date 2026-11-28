
export interface Interest {
  id: string;
  name: string;
  category: string | null;
  isCustom: boolean;
}

export interface Venue {
  id: string;
  name: string;
  generalArea: string;
  address: string;
  locationLink: string | null;
}

export interface CreateVenuePayload {
  name: string;
  generalArea: string;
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

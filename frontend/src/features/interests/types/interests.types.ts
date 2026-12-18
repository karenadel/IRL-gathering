export interface Interest {
  id: number;
  name: string;
  icon?: string | null;
  category: string | null;
  isCustom: boolean;
  isActive: boolean;
  canDelete: boolean;
}

export interface CreateCustomInterestPayload {
  name: string;
  category?: string;
}

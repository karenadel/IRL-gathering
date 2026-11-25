
import type { CurrentUser } from "../../auth/types/auth.types";
import type { Interest } from "../../interests/types/interests.types";

export interface StudentProfile {
  user: CurrentUser;
  gender: string | null;
  contact: string | null;
  budgetPreference: number | null;
  interests: Interest[];
}

import type { Gender, UserRole } from "../../auth/types/auth.types";

export interface OwnProfile {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  gender: Gender;
  contact: string;
  academicYear: number | null;
}

export type OwnProfileUpdate = Pick<
  OwnProfile,
  "fullName" | "gender" | "contact"
> & {
  academicYear?: number;
};

import api from "../../../api/client";
import ENDPOINTS from "../../../api/endpoints";
import type {
  AccountSanction,
  AccountSanctionType,
} from "../../admin/types/admin.types";

const USERS_BASE = ENDPOINTS.MODERATION.USERS;

export interface IssueAccountSanctionInput {
  type: AccountSanctionType;
  reason: string;
}

/**
 * Lists sanctions across every account. The moderation endpoint accepts an
 * optional `userId`; omitting it returns the platform-wide sanction feed that
 * approved moderators and administrators can already read.
 */
export const listModerationSanctions = async (
  status: "active" | "revoked" | "all" = "active"
): Promise<AccountSanction[]> => {
  const response = await api.get<{ sanctions: AccountSanction[] }>(
    ENDPOINTS.MODERATION.ACCOUNT_SANCTIONS,
    { params: { status } }
  );

  return response.data.sanctions;
};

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

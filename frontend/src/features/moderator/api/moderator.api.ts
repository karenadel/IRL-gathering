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

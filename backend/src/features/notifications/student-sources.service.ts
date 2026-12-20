import type { AuthContext } from "../auth/middleware";
import { listMyInvitations } from "../administration/staff-invitations.service";
import { listStudentQuests, listEarnedBadges } from "../quests/quests.service";
import { listMemoryNotifications } from "../memories/memories.service";
import { listParticipationNotifications } from "../participation/participation.service";
import { listCarpoolNotifications } from "../carpool/carpool.service";
import { listCancellationNotifications } from "./cancellations.service";

/** Share one authentication read for the student's background notification reads. */
export async function studentNotificationSources(auth: AuthContext) {
  const results = await Promise.allSettled([
    listMyInvitations(auth), listStudentQuests(auth), listEarnedBadges(auth),
    listMemoryNotifications(auth), listParticipationNotifications(auth),
    listCarpoolNotifications(auth.user.userId),
    listCancellationNotifications(auth),
  ]);
  const names = ["invitations", "quests", "badges", "memories", "joins", "carpool", "cancellations"] as const;
  return Object.fromEntries(results.map((result, index) => [names[index],
    result.status === "fulfilled" ? { status: "fulfilled", value: result.value } : { status: "rejected" },
  ]));
}

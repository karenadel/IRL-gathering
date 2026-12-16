import { prisma } from "../../config/prisma";

const DEFAULT_INTERESTS: ReadonlyArray<readonly [string, string]> = [
  ["Football", "Sports"],
  ["Basketball", "Sports"],
  ["Hiking", "Outdoors"],
  ["Photography", "Arts"],
  ["Board Games", "Social"],
  ["Coding", "Technology"],
  ["Music", "Arts"],
  ["Volunteering", "Community"],
  ["Food Tours", "Social"],
  ["Museums", "Culture"],
];

/**
 * Populates the default selectable interest catalog only when the Interest
 * table is completely empty, so fresh local setups work out of the box without
 * overwriting or duplicating administrator/student-managed interests.
 */
export async function ensureReferenceInterests(): Promise<void> {
  const count = await prisma.interest.count();
  if (count > 0) return;

  await prisma.interest.createMany({
    data: DEFAULT_INTERESTS.map(([interestName, interestCategory]) => ({
      interestName,
      interestCategory,
      isCustom: false,
    })),
  });
}

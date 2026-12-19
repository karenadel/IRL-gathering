import { prisma } from "../../config/prisma";

// Neighborhood-level coordinates, not governorate centroids. General-area
// names are matched explicitly so an unknown address never acquires a
// fabricated point on the map.
export const EGYPT_AREAS = [
  { id: "garden-city", name: "Garden City", latitude: 30.033, longitude: 31.232, aliases: ["garden city", "جاردن سيتي"] },
  { id: "manial", name: "Manial", latitude: 30.018, longitude: 31.225, aliases: ["manial", "المنيل"] },
  { id: "agouza", name: "Agouza", latitude: 30.052, longitude: 31.211, aliases: ["agouza", "العجوزة"] },
  { id: "shoubra", name: "Shoubra", latitude: 30.092, longitude: 31.244, aliases: ["shoubra", "shubra", "شبرا"] },
  { id: "old-cairo", name: "Old Cairo", latitude: 30.006, longitude: 31.231, aliases: ["old cairo", "coptic cairo", "مصر القديمة"] },
  { id: "hussein", name: "Al Hussein", latitude: 30.047, longitude: 31.263, aliases: ["hussein", "khan el khalili", "الحسين", "خان الخليلي"] },
  { id: "rehab", name: "El Rehab", latitude: 30.061, longitude: 31.494, aliases: ["rehab", "الرحاب"] },
  { id: "madinaty", name: "Madinaty", latitude: 30.096, longitude: 31.635, aliases: ["madinaty", "مدينتي"] },
  { id: "salah-salem", name: "Salah Salem", latitude: 30.038, longitude: 31.266, aliases: ["salah salem", "صلاح سالم", "al azhar park", "حديقة الازهر"] },
  { id: "giza-campus", name: "Cairo University", latitude: 30.027, longitude: 31.21, aliases: ["cairo university", "جامعة القاهرة"] },
  { id: "gleem", name: "Gleem", latitude: 31.243, longitude: 29.965, aliases: ["gleem", "جليم"] },
  { id: "sporting", name: "Sporting", latitude: 31.219, longitude: 29.941, aliases: ["sporting", "سبورتنج"] },
  { id: "bahary", name: "Bahary", latitude: 31.211, longitude: 29.884, aliases: ["bahary", "بحري", "anfu", "anfushi", "الانفوشي"] },
  { id: "miami", name: "Miami", latitude: 31.267, longitude: 29.991, aliases: ["miami", "ميامي"] },
  { id: "zamalek", name: "Zamalek", latitude: 30.064, longitude: 31.219, aliases: ["zamalek", "الزمالك"] },
  { id: "downtown", name: "Downtown Cairo", latitude: 30.049, longitude: 31.238, aliases: ["downtown", "وسط البلد", "وسط القاهرة", "tahrir", "التحرير"] },
  { id: "maadi", name: "Maadi", latitude: 29.962, longitude: 31.255, aliases: ["maadi", "المعادي"] },
  { id: "nasr-city", name: "Nasr City", latitude: 30.057, longitude: 31.33, aliases: ["nasr city", "مدينة نصر"] },
  { id: "heliopolis", name: "Heliopolis", latitude: 30.092, longitude: 31.327, aliases: ["heliopolis", "مصر الجديدة", "korba", "الكوربة"] },
  { id: "new-cairo", name: "New Cairo", latitude: 30.031, longitude: 31.473, aliases: ["new cairo", "التجمع", "التجمع الخامس", "fifth settlement"] },
  { id: "mokattam", name: "Mokattam", latitude: 30.014, longitude: 31.279, aliases: ["mokattam", "المقطم"] },
  { id: "shorouk", name: "El Shorouk", latitude: 30.13, longitude: 31.61, aliases: ["shorouk", "الشروق"] },
  { id: "abbasiya", name: "Abbasiya", latitude: 30.07, longitude: 31.276, aliases: ["abbasiya", "العباسية"] },
  { id: "cairo", name: "Cairo", latitude: 30.0444, longitude: 31.2357, aliases: ["cairo", "القاهرة"] },
  { id: "dokki", name: "Dokki", latitude: 30.039, longitude: 31.212, aliases: ["dokki", "الدقي"] },
  { id: "mohandessin", name: "Mohandessin", latitude: 30.058, longitude: 31.198, aliases: ["mohandessin", "المهندسين"] },
  { id: "haram", name: "El Haram", latitude: 29.995, longitude: 31.141, aliases: ["haram", "الهرم"] },
  { id: "october", name: "6th of October", latitude: 29.973, longitude: 30.944, aliases: ["6th of october", "6 october", "أكتوبر", "اكتوبر", "october"] },
  { id: "sheikh-zayed", name: "Sheikh Zayed", latitude: 30.02, longitude: 30.977, aliases: ["sheikh zayed", "الشيخ زايد"] },
  { id: "giza", name: "Giza", latitude: 30.013, longitude: 31.209, aliases: ["giza", "الجيزة"] },
  { id: "smouha", name: "Smouha", latitude: 31.215, longitude: 29.949, aliases: ["smouha", "سموحة"] },
  { id: "stanley", name: "Stanley", latitude: 31.23, longitude: 29.957, aliases: ["stanley", "ستانلي"] },
  { id: "sidi-gaber", name: "Sidi Gaber", latitude: 31.22, longitude: 29.937, aliases: ["sidi gaber", "سيدي جابر"] },
  { id: "montaza", name: "Montaza", latitude: 31.286, longitude: 30.016, aliases: ["montaza", "المنتزه"] },
  { id: "alexandria", name: "Alexandria", latitude: 31.2, longitude: 29.919, aliases: ["alexandria", "الإسكندرية", "الاسكندرية"] },
  { id: "mansoura", name: "Mansoura", latitude: 31.036, longitude: 31.381, aliases: ["mansoura", "المنصورة", "dakahlia", "الدقهلية"] },
  { id: "tanta", name: "Tanta", latitude: 30.787, longitude: 31, aliases: ["tanta", "طنطا", "gharbia", "الغربية"] },
  { id: "zagazig", name: "Zagazig", latitude: 30.588, longitude: 31.502, aliases: ["zagazig", "الزقازيق", "sharqia", "الشرقية"] },
  { id: "ismailia", name: "Ismailia", latitude: 30.597, longitude: 32.272, aliases: ["ismailia", "الإسماعيلية", "الاسماعيلية"] },
  { id: "port-said", name: "Port Said", latitude: 31.265, longitude: 32.302, aliases: ["port said", "بورسعيد"] },
  { id: "suez", name: "Suez", latitude: 29.967, longitude: 32.55, aliases: ["suez", "السويس"] },
  { id: "fayoum", name: "Fayoum", latitude: 29.308, longitude: 30.843, aliases: ["fayoum", "faiyum", "الفيوم"] },
  { id: "beni-suef", name: "Beni Suef", latitude: 29.074, longitude: 31.098, aliases: ["beni suef", "بني سويف"] },
  { id: "minya", name: "Minya", latitude: 28.11, longitude: 30.75, aliases: ["minya", "المنيا"] },
  { id: "assiut", name: "Assiut", latitude: 27.181, longitude: 31.184, aliases: ["assiut", "asyut", "أسيوط", "اسيوط"] },
  { id: "sohag", name: "Sohag", latitude: 26.557, longitude: 31.695, aliases: ["sohag", "سوهاج"] },
  { id: "qena", name: "Qena", latitude: 26.164, longitude: 32.727, aliases: ["qena", "قنا"] },
  { id: "luxor", name: "Luxor", latitude: 25.687, longitude: 32.64, aliases: ["luxor", "الأقصر", "الاقصر"] },
  { id: "aswan", name: "Aswan", latitude: 24.089, longitude: 32.9, aliases: ["aswan", "أسوان", "اسوان"] },
  { id: "hurghada", name: "Hurghada", latitude: 27.258, longitude: 33.812, aliases: ["hurghada", "الغردقة"] },
  { id: "sharm", name: "Sharm El Sheikh", latitude: 27.916, longitude: 34.33, aliases: ["sharm", "شرم الشيخ"] },
  { id: "dahab", name: "Dahab", latitude: 28.5, longitude: 34.513, aliases: ["dahab", "دهب"] },
  { id: "marsa-matruh", name: "Marsa Matruh", latitude: 31.354, longitude: 27.237, aliases: ["matruh", "matrouh", "مطروح"] },
  { id: "damietta", name: "Damietta", latitude: 31.417, longitude: 31.814, aliases: ["damietta", "دمياط"] },
] as const;

const normalize = (value: string) =>
  value.trim().toLocaleLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/\s+/g, " ");

export function egyptAreaFor(value: string | null): (typeof EGYPT_AREAS)[number] | null {
  if (!value) return null;
  const normalized = normalize(value);
  if (!normalized) return null;
  return EGYPT_AREAS.find((area) =>
    area.aliases.some((alias) => normalized === normalize(alias)),
  ) ?? EGYPT_AREAS.find((area) =>
    area.aliases.some((alias) => normalize(alias).length > 3 && normalized.includes(normalize(alias))),
  ) ?? null;
}

export async function createdOutingsHeatmap() {
  const grouped = await prisma.outing.groupBy({
    by: ["venueId"],
    // Removed outings and deleted hosts must not reappear on the public page.
    where: { removedAt: null, host: { user: { deletedAt: null } } },
    _count: { _all: true },
  });
  const venues = await prisma.venue.findMany({
    where: { venueId: { in: grouped.map((row) => row.venueId) } },
    select: { venueId: true, generalArea: true },
  });
  return aggregateOutingAreas(grouped, venues);
}

export function aggregateOutingAreas(
  grouped: { venueId: number; _count: { _all: number } }[],
  venues: { venueId: number; generalArea: string | null }[],
) {
  const byVenue = new Map(venues.map((venue) => [venue.venueId, venue.generalArea]));
  const counts = new Map<string, number>();
  let unmapped = 0;
  for (const row of grouped) {
    const area = egyptAreaFor(byVenue.get(row.venueId) ?? null);
    if (area) counts.set(area.id, (counts.get(area.id) ?? 0) + row._count._all);
    else unmapped += row._count._all;
  }
  return {
    areas: EGYPT_AREAS.filter((area) => counts.has(area.id))
      .map(({ id, name, latitude, longitude }) => ({
        id, name, latitude, longitude, count: counts.get(id)!,
      }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    mappedCount: [...counts.values()].reduce((sum, count) => sum + count, 0),
    unmappedCount: unmapped,
  };
}

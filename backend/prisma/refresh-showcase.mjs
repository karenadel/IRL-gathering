import { Client } from "pg";
import { people, stories, photo, landmarks, mapLink, plans, concerns } from "./showcase-content.mjs";

// One-time enrichment of the original showcase, never demo or bootstrap data.
// Use a dedicated URL so an unrelated local .env cannot select the target.
const connectionString = process.env.SHOWCASE_DATABASE_URL;
if (!connectionString) throw new Error("Missing SHOWCASE_DATABASE_URL");
const commit = process.env.SHOWCASE_APPLY === "refresh-fictional-data";
const db = new Client({ connectionString });
const query = (sql, params) => db.query(sql, params);
async function change(label, expected, sql, params) {
  const result = await query(sql, params);
  if (result.rowCount !== expected) throw new Error(`${label}: expected ${expected}, found ${result.rowCount}`);
  console.log(label, result.rowCount);
}
await db.connect();
try {
  await query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  const { rows: events } = await query(`
    SELECT o."outingId" AS id, o.title, o."hostStudentId" AS host
    FROM "Outing" o JOIN "User" u ON u."userId"=o."hostStudentId"
    WHERE o.title LIKE '[sample] %' AND u.email LIKE 'sample.%@accounts.irlg.invalid'
      AND o."removedAt" IS NULL AND o."imageUrl" IS NULL ORDER BY o."outingId"`);
  const titles = ["Sunset football match","Pickup basketball evening","Desert trail hike","Golden hour photo walk","Board game night","Intro to TypeScript workshop","Open mic acoustic night","Nile cleanup volunteering","Downtown food crawl","Islamic Cairo museum tour","Tennis doubles morning","Weekend hiking trip","Street photography jam","Catan tournament","Hack night","Jazz listening session","Community tutoring session","Koshary tasting tour","Coptic Museum visit","Five-a-side football","Garden nature walk","Film photography basics","Quiz night","Campus coding sprint"];
  if (events.length !== titles.length || events.some((row,i)=>row.title !== "[sample] "+titles[i]))
    throw new Error("Original showcase not found or already refreshed");

  await change("portraits",49,`UPDATE "User" u SET "profilePhotoUrl"=p.url,
    "fullName"=CASE WHEN u."fullName" LIKE 'Demo Organizer %' OR u."fullName" IN ('IRL Demo Explorer','IRL Demo Moderator')
      THEN p.name ELSE u."fullName" END
    FROM jsonb_to_recordset($1) p(email text, url text, name text)
    WHERE u.email=p.email AND u."deletedAt" IS NULL AND u."profilePhotoUrl" IS NULL`,[JSON.stringify(people)]);
  const venues = ["Cairo Stadium Park","Wadi Degla Protectorate","Zamalek Art Gallery","Rawabet Townhouse","Bibliotheca Alexandrina","Al Azhar Park","Cairo Festival City","Maadi Corniche","Orman Botanical Garden","Cairo University Library","Dokki Sports Centre","Heliopolis Community Hall","Nasr City Board Game Cafe","Garden City Reading Room","New Cairo Makerspace","Zamalek Pottery Studio","Downtown Culture Centre","Manial Riverside Park","Sheikh Zayed Cycling Hub","October Community Kitchen"];
  await change("meeting points",20,`UPDATE "Venue" v SET address=p.address,"locationLink"=p.url
    FROM jsonb_to_recordset($1) p(name text,address text,url text)
    WHERE v."venueName"=p.name AND v."createdByStudentId" IS NULL AND v.address LIKE 'Sample%' AND v."locationLink" IS NULL`,
    [JSON.stringify(venues.map((name,i)=>({name,address:"Meet at "+landmarks[i],url:mapLink(landmarks[i])}))) ]);

  // Do not reschedule any outing with a non-showcase participant or driver.
  const scenes = events.map(({id,host,title},i)=>{
    const [cover,frame,first,second,reply,answer,...reviews] = stories[i];
    return {id,host,title,cover:photo(cover),frame:frame == null ? null : photo(frame),
      first,second,reply,answer,reviews,plan:plans[i-16],hour:[14,17,9,18,9,15,18,12][i-16],budget:[0,100,90,70,50,120,40,0][i-16]};
  });
  await query(`CREATE TEMP TABLE scenes ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset($1)
    AS x(id int,host int,title text,cover text,frame text,first text,second text,reply text,answer text,reviews text[],plan text,hour int,budget int)`,[JSON.stringify(scenes)]);
  await query(`CREATE TEMP TABLE schedule ON COMMIT DROP AS
    SELECT s.id, (date_trunc('day',o."startAt" AT TIME ZONE 'Africa/Cairo') + s.hour * interval '1 hour')
      AT TIME ZONE 'Africa/Cairo' AS start
    FROM scenes s JOIN "Outing" o ON s.id=o."outingId"
    WHERE s.hour IS NOT NULL AND o.status='open' AND o."startAt">now()+interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM "Participation" p JOIN "User" u ON u."userId"=p."studentId"
      WHERE p."outingId"=s.id AND u.email NOT LIKE 'sample.%@accounts.irlg.invalid')
    AND NOT EXISTS (SELECT 1 FROM "CarpoolRide" r WHERE r."outingId"=s.id AND r."driverStudentId"<>s.host)
    AND NOT EXISTS (SELECT 1 FROM "SavedOuting" a JOIN "User" u ON u."userId"=a."studentId"
      WHERE a."outingId"=s.id AND u.email NOT LIKE 'sample.%@accounts.irlg.invalid')`);
  await query(`UPDATE "Outing" o SET "startAt"=t.start,"endAt"=t.start+interval '3 hours'
    FROM schedule t WHERE o."outingId"=t.id`);
  await query(`UPDATE "CarpoolRide" r SET "departureAt"=t.start-interval '45 minutes'
    FROM schedule t WHERE r."outingId"=t.id`);
  await change("outings",24,`UPDATE "Outing" o SET title=substr(s.title,10),"imageUrl"=s.cover,
    description=coalesce(s.plan,o.description),"budgetPerPerson"=coalesce(s.budget,o."budgetPerPerson")
    FROM scenes s WHERE o."outingId"=s.id`);
  await query(`INSERT INTO "StudentInterest" ("studentId","interestId")
    SELECT s.host,o."interestId" FROM scenes s JOIN "Outing" o ON o."outingId"=s.id ON CONFLICT DO NOTHING`);
  await change("memories",33,`UPDATE "Memory" m SET
    note=CASE WHEN u.email='sample.demo.student@accounts.irlg.invalid' THEN 'Our little walking group has a name now. Trail Mix, after the bag we finished before the first stop.'
      WHEN m."studentId"=s.host THEN s.first ELSE s.second END,
    "photoUrl"=CASE WHEN m."studentId"=s.host THEN s.frame END,
    "createdAt"=m."createdAt"+(m."memoryId"%47)*interval '1 minute'
    FROM scenes s,"User" u WHERE m."outingId"=s.id AND m."studentId"=u."userId"
      AND u.email LIKE 'sample.%@accounts.irlg.invalid' AND m."photoUrl" IS NULL
      AND (m.note LIKE 'Hosting [sample] %' OR m.note LIKE 'My favourite moment from [sample] %'
        OR m.note='A fun day exploring something new with the group.')`);
  await change("replies",32,`UPDATE "MemoryComment" c SET content=CASE WHEN m."studentId"=s.host THEN s.reply ELSE s.answer END
    FROM "Memory" m JOIN scenes s ON s.id=m."outingId","User" u
    WHERE c."memoryId"=m."memoryId" AND c."studentId"=u."userId" AND u.email LIKE 'sample.%@accounts.irlg.invalid'
      AND c.content='Thanks for sharing this memory!'`);
  await query(`INSERT INTO "MemoryReaction" ("memoryId","studentId","createdAt")
    SELECT m."memoryId",p."studentId",m."createdAt"+interval '75 minutes'
    FROM "Memory" m JOIN scenes s ON s.id=m."outingId" JOIN "Participation" p ON p."outingId"=s.id
    JOIN "User" u ON u."userId"=p."studentId" JOIN "User" author ON author."userId"=m."studentId"
    WHERE u.email LIKE 'sample.%@accounts.irlg.invalid' AND author.email LIKE 'sample.%@accounts.irlg.invalid'
    AND p."attendanceStatus"='attended' AND p."studentId"<>m."studentId" AND (m."memoryId"+p."studentId")%5<3
    ON CONFLICT DO NOTHING`);
  await change("reviews",50,`UPDATE "Review" r SET comment=CASE
    WHEN u.email='sample.demo.student@accounts.irlg.invalid' THEN CASE WHEN s.title LIKE '%trail%' THEN 'The group waited at every bend. I never felt rushed.' ELSE 'The hosts saved a seat for me at a beginner table.' END
    ELSE s.reviews[CASE r.rating WHEN 4 THEN 1 WHEN 5 THEN 3 ELSE 2 END] END
    FROM scenes s,"User" u WHERE r."outingId"=s.id AND r."studentId"=u."userId" AND u.email LIKE 'sample.%@accounts.irlg.invalid'
    AND (r.comment LIKE 'Good [sample] %' OR r.comment LIKE 'Enjoyed [sample] %')`);

  const announcements = (await query(`SELECT a."announcementId" AS id FROM "Announcement" a
    JOIN "User" u ON a."createdByOrganizerId"=u."userId"
    WHERE a.title LIKE '[sample] %' AND u.email LIKE 'sample.%@accounts.irlg.invalid'
    AND a."locationOrLink"='https://example.test/announcements' AND a."deletedAt" IS NULL ORDER BY 1`)).rows;
  const posters = [5,6,7,24,38,3,31,42,14,60,16,1,29,9,58,55,23,39,51,63];
  const places = [14,3,7,0,9,2,9,1,14,3,9,10,14,16,8,18,9,3,19,8];
  const clubs = [4,2,3,5,10,8,13,16,10,14,17,5,18,19,13,5,1,14,3,20];
  await change("community notices",20,`UPDATE "Announcement" a SET title=substr(a.title,10),"imageUrl"=p.url,
    "organizationId"=o."organizationId","createdByOrganizerId"=o."organizerId","locationOrLink"=p.place
    FROM jsonb_to_recordset($1) p(id int,url text,place text,email text)
    JOIN "User" u ON u.email=p.email JOIN "Organization" o ON o."organizerId"=u."userId"
    WHERE a."announcementId"=p.id`,[JSON.stringify(announcements.map(({id},i)=>({
      id,url:photo(posters[i]),place:landmarks[places[i]],email:people[24+clubs[i]].email
    })))]);
  await change("clubs",20,`UPDATE "Organization" o SET "organizationName"=substr(o."organizationName",10)
    FROM "User" u WHERE o."organizerId"=u."userId" AND u.email LIKE 'sample.%@accounts.irlg.invalid'
    AND o."organizationName" LIKE '[sample] %'`);
  await change("reports",20,`WITH original AS (
    SELECT "reportId",row_number() OVER (ORDER BY "reportId") AS n FROM "Report" r
    JOIN "User" u ON u."userId"=r."submittedByStudentId"
    WHERE u.email='sample.student01@accounts.irlg.invalid' AND r.reason LIKE '[sample] %')
    UPDATE "Report" r SET reason=($1::text[])[original.n]
    FROM original WHERE original."reportId"=r."reportId"`,[concerns]);
  await change("quests",20,`UPDATE "Quest" q SET "questName"=substr(q."questName",10)
    FROM "Badge" b WHERE q."badgeId"=b."badgeId" AND b."badgeName" LIKE '[sample] %'
    AND q."questName" LIKE '[sample] %' AND q.description LIKE '%during this quest to earn%'`);
  await change("badges",20,`UPDATE "Badge" b SET "badgeName"=substr(b."badgeName",10)
    FROM "Quest" q WHERE b."badgeId"=q."badgeId" AND b."badgeName" LIKE '[sample] %'
    AND q.description LIKE '%during this quest to earn%'`);
  const checks = (await query(`SELECT count(DISTINCT m.note) AS stories,count(m."photoUrl") AS photos,
      count(*) FILTER (WHERE m."createdAt"<o."endAt") AS early,
      (SELECT count(DISTINCT "profilePhotoUrl") FROM "User" WHERE email LIKE 'sample.%@accounts.irlg.invalid') AS portraits
      FROM "Memory" m JOIN scenes s ON m."outingId"=s.id JOIN "Outing" o ON o."outingId"=s.id`)).rows[0];
  console.log(checks);
  if (+checks.stories !== 33 || +checks.photos !== 13 || +checks.early || +checks.portraits !== 49)
    throw new Error("Story consistency check failed");
  await query(commit ? "COMMIT" : "ROLLBACK");
  console.log(commit ? "Showcase refreshed" : "Rehearsal rolled back");
} catch (error) {
  await query("ROLLBACK");
  console.error(error.code ? [error.code,error.constraint,error.position] : error.message);
  process.exitCode=1;
} finally {
  await db.end();
}

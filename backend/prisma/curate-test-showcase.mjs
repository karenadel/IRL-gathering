import "dotenv/config";
import { Client } from "pg";
import { people, stories, photo, landmarks, mapLink, plans, concerns } from "./showcase-content.mjs";

// The isolated presentation branch contains a dated dataset from an earlier seed.
// Exact namespace and count checks keep this one-time cleanup away from real accounts.
if (process.env.TEST_DATABASE_ISOLATED !== "yes" || !process.env.TEST_DATABASE_URL)
  throw new Error("Isolated test database required");
const commit = process.env.CURATE_APPLY === "curate-20261217";
const prefix = "[showcase-20261217] ";
const namespace = "showcase-20261217.";
const c = new Client({ connectionString: process.env.TEST_DATABASE_URL });
const q = (sql, params) => c.query(sql, params);
const count = async (label, expected, sql, params) => {
  const result = await q(sql, params);
  if (result.rowCount !== expected) throw new Error(`${label}: expected ${expected}, got ${result.rowCount}`);
  console.log(label, result.rowCount);
};
await c.connect();
try {
  await q("BEGIN");
  const events = (await q(`SELECT "outingId" id,title,"hostStudentId" host
    FROM "Outing" WHERE title LIKE $1 ORDER BY "outingId"`, [prefix + "%"])).rows;
  if (events.length !== 24) throw new Error("Expected original 24 dated outings");
  const accounts = (await q(`SELECT "userId",email,"fullName" FROM "User" WHERE email LIKE $1`,[namespace + "%"])).rows;
  if (accounts.length !== 50) throw new Error("Expected original 50 fictional accounts");
  const photoPeople = people.map(p => ({
    email: p.email.replace("sample.",namespace).replace("@accounts.irlg.invalid",
      p.email.includes("student") && !p.email.includes("moderator") ? "@eng-st.cu.edu.eg" : "@irlg.test"),
    url:p.url, name:p.name,
  }));
  // The namespace is already in email. Match by local part so domain changes
  // between student and staff accounts cannot select another user.
  const byKey = new Map(photoPeople.map(p=>[p.email.split("@")[0],p]));
  const portraitRows = accounts.filter(a=>byKey.has(a.email.split("@")[0]))
    .map(a=>({id:a.userId,url:byKey.get(a.email.split("@")[0]).url,
      name:a.fullName.startsWith("Demo ") || a.fullName.startsWith("IRL Demo")
        ? byKey.get(a.email.split("@")[0]).name:a.fullName}));
  if (portraitRows.length !== 49) throw new Error(`Portrait match: ${portraitRows.length}`);
  await count("portrait accounts",48,`UPDATE "User" u SET "profilePhotoUrl"=p.url,"fullName"=p.name
    FROM jsonb_to_recordset($1) p(id int,url text,name text)
    WHERE u."userId"=p.id AND u."deletedAt" IS NULL`,[JSON.stringify(portraitRows)]);
  await count("remaining fictional account",1,`UPDATE "User" SET "fullName"='Maha Farouk'
    WHERE email=$1 AND "fullName"='IRL Demo Administrator'`,[namespace+"demo.admin@irlg.test"]);
  const scenes=events.map((e,i)=>{const [cover,frame,first,second,reply,answer,...reviews]=stories[i];
    return {id:e.id,host:e.host,cover:photo(cover),frame:frame==null?null:photo(frame),
      first,second,reply,answer,reviews,plan:plans[i-16]??null};});
  await q(`CREATE TEMP TABLE scenes ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset($1)
    AS x(id int,host int,cover text,frame text,first text,second text,reply text,answer text,reviews text[],plan text)`,
    [JSON.stringify(scenes)]);
  await count("outing covers and titles",24,`UPDATE "Outing" o SET title=substr(o.title,length($1)+1),
    "imageUrl"=s.cover,description=coalesce(s.plan,regexp_replace(o.description,'\\[showcase-20261217\\] ','','g'))
    FROM scenes s WHERE o."outingId"=s.id AND o.title LIKE $1||'%'`,[prefix]);
  await count("memory captions",33,`UPDATE "Memory" m SET note=CASE
      WHEN u.email=$1 THEN 'Our walking group finally has a name. Trail Mix, after the bag we finished before the first stop.'
      WHEN m."studentId"=s.host THEN s.first ELSE s.second END,
      "photoUrl"=CASE WHEN m."studentId"=s.host THEN s.frame ELSE m."photoUrl" END
    FROM scenes s,"User" u WHERE m."outingId"=s.id AND m."studentId"=u."userId"
      AND u.email LIKE $2 AND (m.note LIKE 'Hosting [showcase-20261217] %'
        OR m.note LIKE 'My favourite moment from [showcase-20261217] %'
        OR m.note='A fun day exploring something new with the group.')`,
    [namespace+"demo.student@eng-st.cu.edu.eg",namespace+"%"]);
  await count("memory replies",32,`UPDATE "MemoryComment" mc SET content=CASE
      WHEN m."studentId"=s.host THEN s.reply ELSE s.answer END
    FROM "Memory" m JOIN scenes s ON m."outingId"=s.id
    WHERE mc."memoryId"=m."memoryId" AND mc.content='Thanks for sharing this memory!'`);
  await count("outing reviews",50,`UPDATE "Review" r SET comment=CASE
      WHEN u.email=$1 THEN 'The group waited for everyone, and I left with plans for next week.'
      ELSE s.reviews[CASE r.rating WHEN 4 THEN 1 WHEN 5 THEN 3 ELSE 2 END] END
    FROM scenes s,"User" u WHERE r."outingId"=s.id AND r."studentId"=u."userId"
      AND u.email LIKE $2 AND (r.comment LIKE 'Good [showcase-20261217] %'
        OR r.comment LIKE 'Enjoyed [showcase-20261217] %')`,
    [namespace+"demo.student@eng-st.cu.edu.eg",namespace+"%"]);
  const venues=(await q(`SELECT v."venueId" id,v."venueName" name FROM "Venue" v
    WHERE v.address LIKE 'Sample %' ORDER BY v."venueId"`)).rows;
  if(venues.length!==12) throw new Error(`Expected 12 placeholder venues, got ${venues.length}`);
  const venueLookups=new Map([
    ["Orman Botanical Garden",8],["Cairo University Library",9],["Dokki Sports Centre",10],
    ["Heliopolis Community Hall",11],["Nasr City Board Game Cafe",12],["Garden City Reading Room",13],
    ["New Cairo Makerspace",14],["Zamalek Pottery Studio",15],["Downtown Culture Centre",16],
    ["Manial Riverside Park",17],["Sheikh Zayed Cycling Hub",18],["October Community Kitchen",19]]);
  await count("venue meeting points",12,`UPDATE "Venue" v SET address=p.address,"locationLink"=p.url
    FROM jsonb_to_recordset($1) p(id int,address text,url text) WHERE v."venueId"=p.id`,
    [JSON.stringify(venues.map(v=>{const place=landmarks[venueLookups.get(v.name)];
      if(!place)throw new Error("Unknown venue "+v.name);
      return {id:v.id,address:"Meet at "+place,url:mapLink(place)};}))]);
  const firstVenues=["Cairo Stadium Park","Wadi Degla Protectorate","Zamalek Art Gallery",
    "Rawabet Townhouse","Bibliotheca Alexandrina","Al Azhar Park","Cairo Festival City","Maadi Corniche"];
  await count("other venue maps",8,`UPDATE "Venue" v SET "locationLink"=p.url
    FROM jsonb_to_recordset($1) p(name text,url text)
    WHERE v."venueName"=p.name AND v."locationLink" IS NULL`,
    [JSON.stringify(firstVenues.map((name,i)=>({name,url:mapLink(landmarks[i])})))]);
  const photos=[5,6,7,24,38,3,31,42,14,60,16,1,29,9,58,55,23,39,51,63];
  const announcements=(await q(`SELECT "announcementId" id,title FROM "Announcement"
    WHERE title LIKE $1 ORDER BY "announcementId"`,[prefix+"%"])).rows;
  if(announcements.length!==20)throw new Error("Expected 20 dated announcements");
  const noticeTitles=[
    "Build Your First Sensor","Open Mic Signups","Nile Cleanup Volunteers","Weekend Five-a-Side Teams",
    "Campus Code Review Circle","Photo Story Showcase","Green Campus Repair Day","Beginner Trail Walk",
    "Open Source Pairing Hour","Acoustic Jam Invitation","Community Tutoring Signup","Basketball Skills Clinic",
    "Robotics Mini Challenge","Museum Sketch Afternoon","Low-Waste Picnic Planning","Cycling Route Briefing",
    "TypeScript Study Sprint","Student Music Listening Club","Neighborhood Food Drive","Weekend Movement Meetup"];
  await count("announcement titles and images",20,`UPDATE "Announcement" a SET title=p.title,
    "imageUrl"=p.image,"locationOrLink"=p.place,
    description=CASE WHEN a.description LIKE 'Details for %' THEN p.description ELSE a.description END
    FROM jsonb_to_recordset($1) p(id int,title text,image text,place text,description text)
    WHERE a."announcementId"=p.id`,[JSON.stringify(announcements.map((a,i)=>({
      id:a.id,title:noticeTitles[i],image:photo(photos[i]),place:landmarks[i],
      description:plans[16+i%8]??"Meet other students for an afternoon of shared activities."})))]);
  await count("club names",20,`UPDATE "Organization" o SET "organizationName"=substr(o."organizationName",length($1)+1)
    WHERE o."organizationName" LIKE $1||'%'`,[prefix]);
  await count("report reasons",20,`WITH ordered AS (SELECT "reportId" id,row_number() OVER(ORDER BY "reportId") n
    FROM "Report" WHERE reason LIKE $1||'%')
    UPDATE "Report" r SET reason=($2::text[])[ordered.n] FROM ordered WHERE r."reportId"=ordered.id`,
    [prefix,concerns]);
  for(const [table,col] of [["Quest","questName"],["Badge","badgeName"]])
    await count(table+" names",20,`UPDATE "${table}" SET "${col}"=substr("${col}",length($1)+1)
      WHERE "${col}" LIKE $1||'%'`,[prefix]);
  const leftovers=(await q(`SELECT
    (SELECT count(*) FROM "Outing" WHERE title LIKE $1) outings,
    (SELECT count(*) FROM "Quest" WHERE "questName" LIKE $1) quests,
    (SELECT count(*) FROM "Announcement" WHERE title LIKE $1) announcements,
    (SELECT count(*) FROM "Memory" WHERE note LIKE '%showcase-20261217%') memories`,[prefix+"%"])).rows[0];
  if(Object.values(leftovers).some(Number))throw new Error("Visible dated labels remain");
  // The same isolated branch also holds the earlier unprefixed teaching seed.
  // Give those separate records their own titles and people instead of
  // presenting duplicate outings with identical names.
  const older=(await q(`SELECT o."outingId" id,o.title FROM "Outing" o
    JOIN "User" u ON u."userId"=o."hostStudentId"
    WHERE u.email ~ '^student[0-9]{2}@eng-st\\.cu\\.edu\\.eg$'
       OR u.email='demo.student@eng-st.cu.edu.eg'
    ORDER BY o."outingId"`)).rows;
  if(older.length!==24)throw new Error("Expected 24 older fictional outings");
  const alternate=[
    "Friday football at Cairo Stadium","After-class basketball in Dokki","Wadi Degla short trail",
    "Portrait practice at Al Azhar Park","Learn Catan over coffee","TypeScript pair programming",
    "Student open mic at Rawabet","Corniche cleanup morning","Downtown street food trail",
    "Patterns of Islamic Cairo","Friendly doubles in Dokki","Wadi Degla sunrise loop",
    "Three-frame Zamalek walk","Board games and new friends","Accessible code review night",
    "Jazz records and stories","Library peer tutoring","Koshary by the bowl",
    "Coptic Museum sketch visit","Five-a-side after lectures","Orman Garden sketch walk",
    "Film camera basics in Zamalek","Campus culture quiz","Build a little campus app"];
  await count("older outing covers",24,`UPDATE "Outing" o SET title=p.title,"imageUrl"=p.image
    FROM jsonb_to_recordset($1) p(id int,title text,image text) WHERE o."outingId"=p.id`,
    [JSON.stringify(older.map((o,i)=>({id:o.id,title:alternate[i],image:scenes[i].cover})))]);
  const olderPeople=people.map(p=>({
    key:p.email.replace("sample.","").split("@")[0],
    url:p.url,name:p.name,
  }));
  const oldAccounts=(await q(`SELECT "userId" id,email,"fullName" name,"deletedAt" FROM "User"
    WHERE email NOT LIKE $1 AND ("fullName" LIKE 'Demo Organizer %'
      OR "fullName" LIKE 'IRL Demo %' OR email ~ '^student[0-9]{2}@eng-st\\.cu\\.edu\\.eg$')`,
    [namespace+"%"])).rows;
  const updates=oldAccounts.map(a=>{const person=olderPeople.find(p=>a.email.startsWith(p.key+"@"));
    return {id:a.id,name:person?.name??(a.email.startsWith("demo.admin")?"Maha Farouk":"Nora Samy"),
      photo:person?.url??null};});
  await count("older people",oldAccounts.filter(a=>!a.deletedAt).length,`UPDATE "User" u SET
    "fullName"=CASE WHEN u."fullName" LIKE 'Demo %' OR u."fullName" LIKE 'IRL Demo %'
      THEN p.name ELSE u."fullName" END,
    "profilePhotoUrl"=coalesce(u."profilePhotoUrl",p.photo)
    FROM jsonb_to_recordset($1) p(id int,name text,photo text) WHERE u."userId"=p.id
      AND u."deletedAt" IS NULL`,[JSON.stringify(updates)]);
  await q(`UPDATE "Memory" m SET note=CASE WHEN m."studentId"=o."hostStudentId"
      THEN s.first ELSE s.second END,
      "photoUrl"=coalesce(m."photoUrl",CASE WHEN m."studentId"=o."hostStudentId" THEN s.frame END)
    FROM "Outing" o JOIN jsonb_to_recordset($1) s(id int,first text,second text,frame text)
      ON o."outingId"=s.id
    WHERE m."outingId"=o."outingId" AND (m.note LIKE 'Hosting % brought our group together.'
      OR m.note LIKE 'My favourite moment from %')`,
    [JSON.stringify(older.map((e,i)=>({id:e.id,first:stories[i][2],second:stories[i][3],
      frame:stories[i][1]==null?null:photo(stories[i][1])})))]);
  await q(`UPDATE "MemoryComment" SET content='I remember this moment. Please tag me in the next one!'
    WHERE content='Thanks for sharing this memory!'`);
  await q(`UPDATE "Review" r SET comment=p.comments[1+((r."studentId"+r.rating)%3)]
    FROM jsonb_to_recordset($1) p(id int,comments text[])
    WHERE r."outingId"=p.id AND (r.comment LIKE 'Good %would join again.'
      OR r.comment LIKE 'Enjoyed %and meeting new people.')`,
    [JSON.stringify(older.map((e,i)=>({id:e.id,comments:stories[i].slice(6,9)})))]);
  const generic=(await q(`SELECT "announcementId" id FROM "Announcement"
    WHERE title LIKE 'Announcement %' ORDER BY "announcementId"`)).rows;
  const alternateNotices=[
    "A Saturday Sensor Lab","Bring a Song to Open Mic","A Cleaner Nile Weekend",
    "Friday Football Signups","Students Review Students' Code","Three Photos, One Street",
    "Repair Your Old Gear","First Hike Route Briefing","Code Together on Campus",
    "Acoustic Hour at Rawabet","Tutor a First-Year Student","Get Back on the Court",
    "A Tiny Robot Race","Museum Sketch Meetup","Plan a Low-Waste Picnic",
    "Ride Safely Through Sheikh Zayed","Build with TypeScript","The Student Listening Room",
    "Share a Meal, Share a Story","Move at Your Own Pace"];
  await q(`UPDATE "Announcement" a SET title=p.title,"imageUrl"=coalesce(a."imageUrl",p.image),
    description=CASE WHEN a.description LIKE 'Details for %' THEN p.description ELSE a.description END
    FROM jsonb_to_recordset($1) p(id int,title text,image text,description text)
    WHERE a."announcementId"=p.id`,[JSON.stringify(generic.slice(0,20).map((x,i)=>({
      id:x.id,title:alternateNotices[i],image:photo(photos[i]),
      description:"Join the campus community for "+alternateNotices[i].toLowerCase()+"."})))]);
  const restNotices=(await q(`SELECT "announcementId" id FROM "Announcement"
    WHERE title LIKE 'Announcement %' ORDER BY "announcementId"`)).rows;
  const extraNotices=["Friday Maker Meetup","A Walk through Old Cairo","Music after Lectures",
    "Sketches from the Garden","The Friendly Football League"];
  if(restNotices.length!==5)throw new Error("Unexpected remaining generic notices");
  await count("remaining generic notices",5,`UPDATE "Announcement" a SET title=p.title,
    description=p.description,"imageUrl"=coalesce(a."imageUrl",p.image)
    FROM jsonb_to_recordset($1) p(id int,title text,description text,image text)
    WHERE a."announcementId"=p.id`,[JSON.stringify(restNotices.map((a,i)=>({
      id:a.id,title:extraNotices[i],description:"A welcoming campus gathering. Bring a friend or come on your own.",
      image:photo(photos[i])})))]);
  await count("generic report reasons",11,`WITH numbered AS (
    SELECT "reportId" id,row_number() OVER(ORDER BY "reportId") n FROM "Report"
    WHERE reason ~ '^Announcement [0-9]+:')
    UPDATE "Report" r SET reason=($1::text[])[numbered.n] FROM numbered
    WHERE r."reportId"=numbered.id`,[[
      "The registration page asks for a phone number before explaining who can see it.",
      "The poster shows an entry fee but no refund policy.",
      "The music event gives two different start times.",
      "The flyer should credit the student who made the artwork.",
      "The announcement's meeting point is too vague for newcomers.",
      "A signup link in the post goes to an expired form.",
      "The workshop lists equipment but does not say what beginners should bring.",
      "The accessibility information needs a step-free route.",
      "The volunteer shift ends after dark but the return plan is missing.",
      "A public comment reveals another student's contact number.",
      "The event says places are limited but does not explain how seats are assigned."
    ]]);
  await count("dated sanction reason",1,`UPDATE "AccountSanction"
    SET reason='The trail group separated without a headcount. A temporary suspension was recorded while the safety plan was reviewed.'
    WHERE reason='[showcase-20261217] Temporary suspension for unsafe behaviour'`);
  const fields=(await q(`SELECT table_name t,column_name k FROM information_schema.columns
    WHERE table_schema='public' AND data_type IN ('text','character varying')
      AND table_name NOT LIKE '_prisma%'`)).rows;
  const remaining=[];
  for(const {t,k} of fields){
    if(["email","contactEmail","locationLink","imageUrl","profilePhotoUrl","photoUrl","badgeImageUrl"].includes(k))continue;
    const result=await q(`SELECT count(*) n,min(left("${k}",90)) example FROM "${t}"
      WHERE "${k}" ~* '(showcase-20261217|\\[sample\\]|IRL Demo|Demo Organizer|Sample meetup|Sample garden|Sample library|Sample cooking|Details for |Announcement [0-9]+:)'`);
    if(+result.rows[0].n)remaining.push({table:t,field:k,...result.rows[0]});
  }
  console.log("Remaining visible markers",remaining);
  await q(commit?"COMMIT":"ROLLBACK");
  console.log(commit?"Curated dated dataset committed":"Rehearsal rolled back");
}catch(e){await q("ROLLBACK");console.error(e.message);process.exitCode=1}finally{await c.end()}

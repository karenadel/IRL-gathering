import "dotenv/config";
import { readFileSync } from "node:fs";
import { Client } from "pg";

const live = process.env.QUEST_TARGET === "production";
if (!live && process.env.TEST_DATABASE_ISOLATED !== "yes")
  throw new Error("Isolated test branch required for rehearsal");
const connectionString = live ? readFileSync(0,"utf8").trim() : process.env.TEST_DATABASE_URL;
if (!connectionString) throw new Error("Database URL required");
const apply = process.env.QUEST_APPLY === "clear-quest-guidance";
const names = [
  "First Adventure","Weekend Regular","Lead the Way","Give Back","Share a Moment",
  "Try Something New","Find Your Crew","Community Regular","Three Good Reviews","Two Good Reviews",
  "Remember Together","Two Conversations","Beyond the Familiar","Adventure Seeker",
  "Host Again","Trusted Reviewer","Share Three Moments","Conversation Starter",
  "Explore Four Interests","Lead Three Outings","Campus Legend",
];
const oldActions = {
  outings_attended:"Attend completed outings",
  outings_hosted:"Host completed outings",
  reviews_written:"Write helpful outing reviews",
  memories_shared:"Share Memories from distinct outings",
  comments_written:"Comment on distinct Memories",
  interests_explored:"Attend outings from distinct interests",
};
function words(n,one,many){return n===1?one:many}
function guidance(q) {
  const n=q.targetValue;
  const action={
    outings_attended:`Join ${n} ${words(n,"outing","outings")} and have your attendance marked “attended” after ${words(n,"it is","they are")} completed. Only outings that finish within this quest’s availability window count.`,
    outings_hosted:`Host ${n} ${words(n,"outing","outings")} that reach completed status within this quest’s availability window. Creating an outing alone does not count.`,
    reviews_written:`Write ${n} ${words(n,"review","reviews")} of outings you attended. Submit ${words(n,"it","them")} during this quest’s availability window.`,
    memories_shared:`Post ${n} ${words(n,"Memory","Memories")} from ${n} different completed ${words(n,"outing","outings")} during this quest’s availability window. Extra posts from the same outing count once.`,
    comments_written:`Comment on ${n} different ${words(n,"Memory","Memories")} during this quest’s availability window. Multiple comments on one Memory count once.`,
    interests_explored:`Attend completed outings from ${n} different ${words(n,"interest","interests")}. Your attendance must be marked “attended”, and each outing must finish within this quest’s availability window.`,
  }[q.questType];
  if(!action)throw new Error("Unknown quest type "+q.questType);
  return `${action} Once your progress reaches ${n}, claim ${q.rewardPoints} points${q.badgeName ? " and the "+q.badgeName+" badge" : ""} while the quest is active.`;
}
const c=new Client({connectionString});
await c.connect();
try {
  await c.query("BEGIN");
  const quests=(await c.query(`SELECT q."questId" id,q."questName" name,q.description,
    q."questType" type,q."targetValue" target,q."rewardPoints" reward,b."badgeName" badge
    FROM "Quest" q LEFT JOIN "Badge" b ON b."badgeId"=q."badgeId"
    WHERE q."questName"=ANY($1) ORDER BY q."questId"`,[names])).rows;
  const expected=live?20:40;
  if(quests.length!==expected)throw new Error(`Expected ${expected} seeded quests, found ${quests.length}`);
  const updates=quests.map(q=>{
    const current=q.description??"";
    if(current!==q.name && !current.startsWith((oldActions[q.type]??"unknown")+": reach "))
      throw new Error("Quest description changed independently: "+q.name);
    return {id:q.id,description:guidance({
      questType:q.type,targetValue:q.target,rewardPoints:q.reward,badgeName:q.badge,
    })};
  });
  const result=await c.query(`UPDATE "Quest" q SET description=p.description
    FROM jsonb_to_recordset($1) p(id int,description text) WHERE q."questId"=p.id`,
    [JSON.stringify(updates)]);
  if(result.rowCount!==expected)throw new Error("Quest write count mismatch");
  console.log("Updated descriptions",result.rowCount);
  console.log("Campus Legend",updates.find((u,i)=>quests[i].name==="Campus Legend")?.description);
  await c.query(apply?"COMMIT":"ROLLBACK");
  console.log(apply?"Descriptions saved":"Rehearsal rolled back");
}catch(e){await c.query("ROLLBACK");console.error(e.message);process.exitCode=1}
finally{await c.end()}

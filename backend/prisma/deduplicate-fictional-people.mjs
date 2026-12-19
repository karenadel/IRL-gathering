import "dotenv/config";
import { Client } from "pg";

if (process.env.TEST_DATABASE_ISOLATED !== "yes" || !process.env.TEST_DATABASE_URL)
  throw new Error("An isolated test database is required");
const commit = process.env.DEDUP_APPLY === "distinct-fictional-people";
const groups = [
  {
    prefix: "",
    students: [
      "Hana El Masry","Adham Samir","Rana Abdelrahman","Tarek Nasser",
      "Mona Youssef","Kareem Salah","Farah Ashraf","Seif Hossam",
      "Jana Rami","Bilal Hamdy","Nadine Fawzy","Omar El Sayed",
      "Heba Adel","Marwan Amin","Malak Hosny","Yehia Mostafa",
      "Dalia Khaled","Ziad Hany","Nada Mahmoud","Amir Raouf",
      "Laila Sherif","Youssef Emad","Salma Nabil","Hassan Farid",
    ],
    demoStudent: "Rima Tawfik",
    demoAdmin: "Dina El Gendy",
    demoModerator: "Nahla Samy",
    organizers: [
      "Nadia Farouk","Shereen Rashed","Mariam Fawzy","Reem Nader","Yara Adel",
      "Farida Hafez","Hoda Tarek","Aya Galal","Jasmine Fouad","Maha Kamal",
      "Lina Ashraf","Rania Omar","Sara Fathi","Dina Sami","Malak Amin",
      "Nour El Din","Hana Sobhy","Nada Salem","Salma Hani","Jana Rashad",
    ],
    moderators: ["Heba Younis","Mona Saeed","Omar Shaker"],
    portraitOffset: 0,
  },
  {
    prefix: "showcase-20261217.",
    students: [
      "Yasmin Hamza","Mahmoud Fathi","Mariam Ashraf","Ali Reda",
      "Hala El Sayed","Yassin Farouk","Amina Nader","Karim Dawood",
      "Nouran Tarek","Ayman Salah","Hend Mahmoud","Mostafa Raouf",
      "Judy Emad","Hussein Kamel","Samar Hossam","Fares Nabil",
      "Nora Abdelaziz","Amr Zaki","Rasha Younis","Omar Hafez",
      "Lamis Hamdy","Ahmed Lotfy","Dina Rashed","Seif Adel",
    ],
    demoStudent: "Nadine Lotfy",
    demoAdmin: "Maha Farouk",
    demoModerator: "Rana Samy",
    organizers: [
      "Nada Younis","Laila Farouk","Mariam Sami","Hana Abdelaziz","Rima Fawzy",
      "Sahar Kamal","Judy Nasser","Amina Rashed","Noha Hafez","Aya Saleh",
      "Nour El Gendy","Dalia Hamdy","Rana Fouad","Farida Nabil","Hend Sherif",
      "Salma Tarek","Jana Mahmoud","Maha Raouf","Yasmin Adel","Heba Hosny",
    ],
    moderators: ["Reem Salah","Mona Ashraf","Omar El Gendy"],
    portraitOffset: 50,
  },
];
const c=new Client({connectionString:process.env.TEST_DATABASE_URL});
await c.connect();
try {
  await c.query("BEGIN");
  const updates=[];
  for(const group of groups){
    const number=n=>String(n).padStart(2,"0");
    const entries=[
      ...group.students.map((name,i)=>({email:`${group.prefix}student${number(i+1)}@eng-st.cu.edu.eg`,
        name,portrait:i})),
      {email:`${group.prefix}demo.student@eng-st.cu.edu.eg`,name:group.demoStudent,portrait:24},
      ...group.organizers.map((name,i)=>({email:`${group.prefix}organizer${number(i+1)}@irlg.test`,
        name,portrait:25+i})),
      ...group.moderators.map((name,i)=>({email:`${group.prefix}moderator${number(i+1)}@irlg.test`,
        name,portrait:45+i})),
      {email:`${group.prefix}demo.moderator@irlg.test`,name:group.demoModerator,portrait:48},
      {email:`${group.prefix}demo.admin@irlg.test`,name:group.demoAdmin,portrait:49},
    ];
    const existing=(await c.query(`SELECT email,gender,"deletedAt" FROM "User" WHERE email LIKE $1`,
      [group.prefix ? group.prefix+"%" : "%"])).rows;
    for(const entry of entries){
      const user=existing.find(x=>x.email===entry.email);
      if(!user)throw new Error("Expected fictional account missing: "+entry.email);
      if(user.deletedAt)continue;
      // Use different hand-picked portrait indices for each fictional person.
      const index=(group.portraitOffset+entry.portrait)%100;
      const gender=user.gender==="male"?"men":"women";
      updates.push({email:entry.email,name:entry.name,
        photo:`https://randomuser.me/api/portraits/${gender}/${index}.jpg`});
    }
  }
  const names=updates.map(x=>x.name);
  if(new Set(names).size!==names.length)throw new Error("New fictional names are not unique");
  const existingNames=(await c.query(`SELECT "fullName" FROM "User" WHERE "deletedAt" IS NULL
    AND email NOT LIKE 'sample.%@accounts.irlg.invalid'
    AND email NOT LIKE 'showcase-20261217.%'
    AND email NOT LIKE 'student__@eng-st.cu.edu.eg'
    AND email NOT LIKE 'organizer__@irlg.test'
    AND email NOT LIKE 'moderator__@irlg.test'
    AND email NOT LIKE 'demo.%'`)).rows.map(x=>x.fullName);
  if(names.some(n=>existingNames.includes(n)))throw new Error("A fictional name matches an unrelated account");
  const result=await c.query(`UPDATE "User" u SET "fullName"=p.name,"profilePhotoUrl"=p.photo
    FROM jsonb_to_recordset($1) p(email text,name text,photo text)
    WHERE u.email=p.email AND u."deletedAt" IS NULL`,[JSON.stringify(updates)]);
  if(result.rowCount!==updates.length)throw new Error("Expected exact fictional account update count");
  const duplicate=(await c.query(`SELECT "fullName",count(*) n FROM "User"
    WHERE "deletedAt" IS NULL GROUP BY 1 HAVING count(*)>1
    ORDER BY n DESC,"fullName"`)).rows;
  console.log("Updated fictional people",result.rowCount);
  console.log("Remaining duplicate display names",duplicate);
  await c.query(commit?"COMMIT":"ROLLBACK");
  console.log(commit?"Distinct fictional people saved":"Rehearsal rolled back");
}catch(error){await c.query("ROLLBACK");console.error(error.message);process.exitCode=1}
finally{await c.end()}

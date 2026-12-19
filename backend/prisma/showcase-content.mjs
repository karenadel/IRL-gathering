// Unsplash activity photography and Random User demo portraits. No account data goes in URLs.
const photos = {
  0: "1574629810360-7efbbe195018",
  1: "1546519638-68e109498ffc",
  3: "1452587925148-ce544e77e70d",
  4: "1610890716171-6b1bb98ffd09",
  5: "1516321318423-f06f85e504b3",
  6: "1516280440614-37939bbacd81",
  7: "1618477461853-cf6ed80faba5",
  8: "1504674900247-0877df9cc836",
  9: "1572252009286-268acec5ca0a",
  10: "1595435934249-5df7ed86e1c0",
  12: "1502920917128-1aa500764cbd",
  14: "1517694712202-14dd9538aa97",
  15: "1415201364774-f6f0bb35f28f",
  16: "1523240795612-9a054b0db644",
  23: "1522071820081-009f0129c71c",
  24: "1551958219-acbc608c6377",
  25: "1519861531473-9200262188bf",
  28: "1606503153255-59d8b8b82176",
  29: "1555066931-4365d14bab8c",
  31: "1532996122724-e3c354a0b15b",
  32: "1555939594-58d7cb561ad1",
  34: "1622279457486-62dcc4a431d6",
  37: "1605142859862-978be7eba909",
  38: "1531482615713-2afd69097998",
  39: "1511379938547-c1f69419868d",
  42: "1473580044384-7ba9967e16a0",
  50: "1517248135467-4c7edcad34c4",
  51: "1488459716781-31db52582fe9",
  55: "1500534623283-312aade485b7",
  58: "1497250681960-ef046c08a56e",
  60: "1510915361894-db8b60106cb1",
  63: "1528605248644-14dd04022da1",
  64: "1517457373958-b7bdd4587205",
  69: "1519682337058-a94d519337bc",
};
export const photo = index => `https://images.unsplash.com/photo-${photos[index]}?w=1080&q=80`;
const portraits = ["women/44","men/32","women/47","men/11","women/25","men/22","women/68","men/52","women/26","men/36","women/21","men/12","women/49","men/75","women/45","men/79","women/63","men/19","women/65","men/54","women/79","men/86","women/24","men/4","women/90","women/1","men/48","women/5","women/7","women/9","women/10","women/11","women/12","women/14","women/15","women/16","women/17","women/18","women/19","women/20","women/22","women/23","women/27","women/28","women/29","women/31","women/32","men/33","women/34"];
const names = ["Nadia Fouad","Sherif Amin","Malak Sami","Lina Raouf","Habiba Zaki","Jana Amin","Hana Nasser","Reem Atef","Maya Samir","Amina Galal","Layla Mazen","Rania Hafez","Nada Taha","Yara Hisham","Salma Zaki","Dalia Fawzi","Mariam Kamel","Judy Ahmed","Yasmin Nader","Laila Hussein"];
export const people = portraits.map((face,i) => {
  const number = n => String(n).padStart(2,"0");
  const key = i < 24 ? "student"+number(i+1) : i === 24 ? "demo.student"
    : i < 45 ? "organizer"+number(i-24) : i === 48 ? "demo.moderator" : "moderator"+number(i-44);
  return { email: `sample.${key}@accounts.irlg.invalid`, url: `https://randomuser.me/api/portraits/${face}.jpg`,
    name: i === 24 ? "Nadine Lotfy" : i === 48 ? "Nora Samy" : names[i-25] };
});

// Public landmarks are rendezvous points, including for fictional clubs.
export const landmarks = [
  "Cairo International Stadium, Nasr City", "Wadi Degla Protectorate entrance, Maadi",
  "Zamalek Art Gallery, Brazil Street, Zamalek", "Rawabet Art Space, Hussein El Meamari, Downtown Cairo",
  "Bibliotheca Alexandrina, Corniche, Alexandria", "Al Azhar Park, Salah Salem Street, Cairo",
  "Cairo Festival City Mall, New Cairo", "Maadi Yacht Club, Corniche El Nile, Maadi",
  "Orman Botanical Garden, Giza", "Cairo University Central Library, Giza",
  "Shooting Club, Dokki", "Baron Empain Palace, Heliopolis",
  "City Stars Mall, Nasr City", "Four Seasons Nile Plaza, Garden City",
  "American University in Cairo, New Cairo", "Faculty of Fine Arts, Zamalek",
  "Talaat Harb Square, Downtown Cairo", "Manial Palace Museum, Manial",
  "Arkan Plaza, Sheikh Zayed City", "Mall of Arabia, 6th of October City",
];
export const mapLink = place => "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(place+", Egypt");

// Cover, host photo, host note, attendee note, replies, and three independent reviews.
export const stories = [
[0,24,"Two captains, one missing whistle and a last-minute equaliser. We’re calling it a draw until next week.","I volunteered for goal and somehow scored from the other end.","I still have the whistle in my bag 😅","That bounce deserves a replay.","Switching sides at sunset was a good call.","A spare ball would save us a few stops.","Loved the rotating captains."],
[1,25,"Our ten-minute warmup turned into a free throw contest. One of us hit seven in a row.","First pickup game since school. Finally got my layup back on the last run.","Eight next time, deal?","You called bank and everything!","Short games gave everyone court time.","Could use a second water break.","The warmup helped me settle in."],
[42,null,"We went quiet at the first bend in Wadi Degla. Hard to believe Maadi was just behind us.","Sand in both shoes, three new walking friends, and a very flat cheese sandwich.","Still thinking about that echo.","Packing the sandwiches in a box next time.","Good pace for a first desert walk.","An earlier start would help with the heat.","The buddy system worked well."],
[3,55,"One rule at Al Azhar Park today. Shoot into the light at least once. Here’s mine.","We waited twenty minutes for the lamps to come on and got our best shot facing the other way.","Save this one for the end-of-term wall!","The skyline did all the work.","The backlight prompt was useful.","I wanted more time for portraits.","Someone lent me a lens and showed me how to use it."],
[28,37,"The red team won on their first go. Teaching the rules clearly has consequences.","Came for one round. Stayed for three and missed my usual bus.","Next time we teach the expansion.","We saved you the green pieces.","Practice round made the rules click.","A quieter table would be nice.","Great mix of new and regular players."],
[5,29,"Everyone left with a working timetable filter. We even caught the Friday lab clash.","My first pull request was a typo fix. My second one made the day picker work.","Please share the starter files again!","That picker is going into my own project.","Loved building something we actually use.","Setup took half the first hour.","The pairing rotation was helpful."],
[6,60,"We had four songs on the signup sheet. By the end we’d played eleven, including two originals.","My hands shook through the first verse and then the whole front row started singing.","Still humming the last chorus.","You promised an encore next time.","The short slots made it less intimidating.","Could barely hear the vocals at the back.","The open signup was really welcoming."],
[7,31,"The most common thing we found by the river was bottle caps. Next round we’re bringing sieves.","My team rescued a perfectly good watering can. It lives on the studio balcony now.","I counted 84 just in our bag.","Please send a photo when the basil grows.","Clear sorting instructions.","More gloves in small sizes please.","Nice to see the bags collected before we left."],
[8,32,"Our Downtown tasting notes are mostly oil stains. The grilled skewers won by a single vote.","I was on bread duty and now have very strong opinions on which bakery to visit first.","The lemon made the difference.","Send the bakery pin please!","Splitting plates kept it affordable.","Would like one more meat-free stop.","Good route between the stalls."],
[9,null,"We spent longer looking at the geometry of one wooden door than the entire first room.","Found the same eight-pointed star in tile, carved stone and a brass lamp.","Bring your sketchbook on the next walk.","Four if you count the ceiling!","The pattern hunt made it memorable.","A map would have helped at the start.","The guide gave us time to look closely."],
[10,34,"Doubles morning in Dokki. Three pairs, a bucket of practice balls and one surprisingly good backhand.","Today I learned to say mine before both of us run for the same shot.","That last rally was 18 shots.","Our rackets survived at least.","Changing partners kept it friendly.","More beginner serves next time.","Loved the mini sets."],
[42,null,"This time at Wadi Degla we took the short loop backwards. Same rocks, completely different shadows.","We swapped dried dates for orange slices at the halfway stop. Best trade of the weekend.","Let’s draw both routes on one map.","I’ll bring twice as many oranges.","The short route suited our mixed group.","A second shade stop would help.","Glad we finished before midday."],
[12,3,"Three frames each in Zamalek. A balcony, a blue shutter and the shadow of a bike.","I forgot to charge my camera. A borrowed film roll changed the whole afternoon.","Let’s print them as a triptych.","Still waiting on those negatives!","The three-shot limit slowed me down in a good way.","More time for the critique please.","Loved comparing the same corner from six angles."],
[4,28,"Longest road changed hands three times. The quietest person at the table won with a port.","I spent an hour trading sheep for absolutely everything except the brick I needed.","That last port trade was genius.","You turned down my best offer!","The rules recap saved us a lot of arguments.","A visible round timer would help.","Really good bracket for newcomers."],
[14,38,"Our first fix shipped just before the tea arrived. A screen reader can finally announce the bus stop names.","I wrote a failing test and watched someone else turn it green. Pairing made sense tonight.","That tiny fix deserves its own demo.","We should swap keyboards next time.","The issues were small enough to finish.","Would love more design tasks.","Useful review from the accessibility team."],
[15,39,"We played the same standard twice, thirty years apart. Half the room changed their vote on the second listen.","I thought I was here for the saxophone. Left with a whole playlist of bass players.","Can we try live versus studio next?","Start with the third track from tonight.","Hearing both recordings back to back was brilliant.","Could use better speakers at the back.","The listening prompts were easy to follow."],
[16],[50],[9],[24],[58],[21],[63],[23],
];

export const plans = [
  "Bring one problem from your first-year maths sheet. We’ll work in pairs at the library, then swap solutions over tea. Bring paper and a pencil.",
  "Meet in Talaat Harb Square with room for two small bowls. We’ll compare the crispy onions, daqqa and chilli at two Downtown counters. Pay for your own bowls.",
  "Start at Talaat Harb Square and take the metro to Mar Girgis together. Pick a textile or carving to sketch at the Coptic Museum. Bring your student card.",
  "Bring light and dark shirts for two rotating squads. We’ll warm up, play ten-minute rounds and split the pitch fee. Meet by Cairo Stadium.",
  "A slow walk around Orman Garden with a pocket sketchbook. Find three leaf shapes, swap sketches and finish with a picnic. Bring water.",
  "One roll, twelve frames each. We’ll start in Zamalek with a quick exposure demo and walk the side streets. A phone is fine if you’re curious about composition.",
  "Three rounds in Heliopolis. Identify a Cairo landmark from a crop, guess the soundtrack, then tackle the campus trivia round. Solo players get matched on arrival.",
  "Build a tiny campus lost-and-found board in pairs. Bring a charged laptop. We need people to sketch, test and write copy as well as code.",
];

export const concerns = [
  "A reply under the team signup mocked a first-time player after she asked about the rules.",
  "I saw the same sensor workshop posted twice with different registration instructions.",
  "The group split near the trail entrance without a headcount. Two walkers were left waiting.",
  "The basketball listing doesn’t say whether the court has lights after sunset.",
  "Is there a step-free route from the meeting point to the cleanup station?",
  "The football signup asks for phone numbers in a public comment.",
  "The rules mention an entry fee but the game night description doesn’t say how much.",
  "The showcase instructions don’t say whether the photographer needs permission for portraits.",
  "The repair day notice invites people to bring batteries without explaining safe storage.",
  "The cleanup meeting point looks very close to moving traffic on the Corniche.",
  "The pairing invitation links to a repository that requires a private membership.",
  "The jam announcement says the room opens an hour after the first performance.",
  "The tennis listing doesn’t specify whether players can borrow a racket.",
  "The clinic signup mentions a deposit but gives no refund terms.",
  "The robotics challenge needs a note about who handles the soldering equipment.",
  "The Catan bracket asks teams to pay cash but does not mention a prize or a refund policy.",
  "Could the picnic notice list ingredients so students with allergies can plan ahead?",
  "The cycling briefing doesn’t say whether helmets are required.",
  "The tutoring notice asks volunteers to share phone numbers in an open group.",
  "The robotics poster shows a student project without crediting its team.",
];

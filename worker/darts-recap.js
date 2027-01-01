// The World Darts page's recap (4.47.0, src/app/210-darts-page.js): written by hand from the results and averages on Wikipedia's page
// and the PDC's own videos, each one checked to play inside Slate. It lives here, not in the page, so the app stays small.
// through = the last day it covers. ch = chapters: h heading, p text, v clips. m = what to watch, by match id (shown until it's over).
// A clip: [YouTube id, title, seconds]. days = every session's highlights, newest first: [id, day, part, seconds]
export const RECAP = {
  through: "2026-12-30",
  lead: "128 players started and eight are left. Only three of the top eight seeds got here: Luke Littler (1), Luke Humphries (4) and Ross Smith (7). Four of the eight have been world champion: Littler, Humphries, Gary Anderson and Rob Cross.",
  ch: [
    { h: "Littler wants three in a row", p: "He won it in 2025 and 2026 and has lost three sets in four matches. Scott Williams took the first set off him in the third round before Littler won 4-2. He then averaged 103.46 to beat Norway's Cor Dekker 4-1.",
      v: [["nfCqvK3bZ8E", "Littler vs Dekker, Joyce vs van Gerwen, Cross vs Greaves", 2507]] },
    { h: "Five big names are out", p: "Three went in the first round: James Wade (8) lost 3-0 to Beau Greaves, Jonny Clayton (5) lost 3-2 to Joe Hunt, and Gerwyn Price (3) lost 3-2 to Raymond Smith. In the third round Gian van Veen (2) led Daryl Gurney 3-1 and lost 4-3, and Michael van Gerwen (6) lost 4-2 to Ryan Joyce.",
      v: [["JL648CawelM", "Gurney's comeback against van Veen", 45], ["-XBYyN8iq2Q", "Joyce knocks out van Gerwen", 19]] },
    { h: "Beau Greaves made history", p: "She is the first woman to reach the last 16. She beat Wade 3-0, Gabriel Clemens 3-2 and Jack Drayton 4-2. Cross ended the run, 4-2, but only after she came back from 3-0 down to 3-2.",
      v: [["CbEGn88wB3M", "The night Greaves beat Wade", 2174], ["w5uFbA7_pwA", "Cross's 170 finish against Greaves", 22]] },
    { h: "One nine-darter so far", p: "Martin Schindler threw a perfect leg on December 27, the first by a German at this tournament. He beat Krzysztof Ratajski 4-2 that night with a 144 finish, then lost to Andrew Gilding in the last 16.",
      v: [["Ke8_jFjVLxk", "Schindler's nine-darter", 114], ["jjSP9GCMtjs", "The 144 that won the match", 31]] },
    { h: "Three of the last 16 went the distance", p: "All on Wednesday, all 4-3. Alan Soutar came from 3-1 down against Cam Crabtree. Gilding won his deciding set against Schindler 3-0. Joyce led Dave Chisnall 3-0, was pulled back to 3-3, and won the last set 5-3.",
      v: [["HsgZyp4qn08", "Soutar, Gilding and Anderson win", 2742], ["oqu05dTlwHs", "Smith, Humphries and Joyce win", 2571]] },
    { h: "Who is playing best", p: "Cross has the best average of anyone left, 103.48 against Greaves, when he won the first nine legs. Littler's 103.46 and Anderson's 103.23 are right behind. Anderson and Humphries have each lost one set in four matches.",
      v: [["TWb_jCr1usQ", "Anderson's 103.23 against Justin Hood", 1901]] }
  ],
  m: {
    q1: { p: "A first Worlds semi-final for whoever wins. Soutar is the only unseeded player left, and Joyce has the bigger scalp in van Gerwen. Leads haven't been safe: Soutar was 3-1 down in his last match, and Joyce let a 3-0 lead go in his.", v: ["-XBYyN8iq2Q", "Joyce knocks out van Gerwen", 19] },
    q2: { p: "Anderson, 56, has lost one set all tournament and won 12 legs in a row against Hood. Smith is in his first Worlds quarter-final and hit eleven 180s to beat Stephen Bunting. They met in the Hungarian Darts Trophy final on August 30, and Smith won 8-2.", v: ["u3ty1gNIDHk", "Smith vs Zonneveld, Humphries vs Edhouse", 2319] },
    q3: { p: "Humphries, the 2024 champion, has lost one set, to Jermaine Wattimena. Gilding is 56 and in his first Worlds quarter-final, and he just knocked out the world No. 8. They met twice in 2026 and won one each.", v: ["oqu05dTlwHs", "Humphries vs Wattimena and more", 2571] },
    q4: { p: "The only quarter-final between two world champions, and the two best averages of anyone left. Littler leads their recent meetings 6-1, including 4-2 in the last 16 here a year ago. Cross has lost two sets in four matches, Littler three.", v: ["w5uFbA7_pwA", "Cross's 170 finish against Greaves", 22] }
  },
  days: [
    ["oqu05dTlwHs", "2026-12-30", "Evening", 2571], ["HsgZyp4qn08", "2026-12-30", "Afternoon", 2742], ["nfCqvK3bZ8E", "2026-12-29", "Evening", 2507], ["C3m_zwiy6HI", "2026-12-29", "Afternoon", 2575],
    ["u3ty1gNIDHk", "2026-12-28", "Evening", 2319], ["TWb_jCr1usQ", "2026-12-28", "Afternoon", 1901], ["yHzvcIqhc7w", "2026-12-27", "Evening", 2339], ["l_M4NFWzHm8", "2026-12-27", "Afternoon", 2087],
    ["O8WZlTt11ps", "2026-12-23", "Afternoon", 2305], ["ZsznK8pqP2o", "2026-12-22", "Evening", 2257], ["FZKivakKmVM", "2026-12-20", "Afternoon", 1869], ["hAdYoi5AcgU", "2026-12-19", "Evening", 2408],
    ["5R4_06O466Y", "2026-12-16", "Afternoon", 1812], ["2kAATDK5Ukg", "2026-12-15", "Afternoon", 2391], ["CbEGn88wB3M", "2026-12-12", "Evening", 2174], ["6gTHvCcbyzE", "2026-12-12", "Afternoon", 1700]
  ]
};

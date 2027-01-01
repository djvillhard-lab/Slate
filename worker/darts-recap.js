// The World Championship recap on Explore's darts page (src/app/210-darts-page.js): written by hand from the results and averages on
// Wikipedia's page and the PDC's own videos, each one checked to play inside Slate. It lives here, not in the page, so the app stays small.
// 4.51.0 (DJ: "a more linear and with dates structure ... full match highlights unless there is a clip worth mentioning"): one entry a day.
// [Name] in the text = the page writes the name with its world ranking, "Beau Greaves (55)". Full names, spelled as in the results.
// through = the last day it covers. days: d date, r round, no first and last match number that day, p text, s sessions' highlights
// (every match of the session, in order: [YouTube id, part, seconds]), c single moments ([id, title, seconds]).
// m = what to watch, by match id, shown until the match starts; its v = [id, title, seconds, note]
const AFT = "Afternoon", EVE = "Evening", R1 = "First round", R2 = "Second round", R3 = "Third round";
export const RECAP = {
  through: "2026-12-30",
  lead: "128 players started and eight are left. Four of them have won it before: [Luke Littler] (the last two), [Luke Humphries] in 2024, [Rob Cross] in 2018 and [Gary Anderson] in 2015 and 2016.",
  days: [
    { d: "2026-12-11", r: R1, no: [1, 4], p: "[Luke Littler] opened his title defense by beating [Christian Kist] 3-0 with a 102.10 average. [Max Hopp] needed all five sets to get past [Greg Ritchie].", s: [["0tvdzshMxLQ", EVE, 1682]] },
    { d: "2026-12-12", r: R1, no: [5, 12], p: "[Beau Greaves] stunned [James Wade] 3-0. [Jack Drayton] knocked out [Cameron Menzies] 3-0.", s: [["6gTHvCcbyzE", AFT, 1700], ["CbEGn88wB3M", EVE, 2174]] },
    { d: "2026-12-13", r: R1, no: [13, 20], p: "[Cor Dekker] beat [Chris Dobey] 3-2, Norway's first win at this tournament. [Gary Anderson] and [Andrew Gilding] both won 3-0.", s: [["zk0zYDpbdOw", AFT, 1697], ["iD4i0yR7MhY", EVE, 1688]] },
    { d: "2026-12-14", r: R1, no: [21, 24], p: "[Michael Smith] averaged 105.98 against [Brody Klinge], still the best of the tournament. [Rob Cross] won 3-0 and [Ross Smith] won 3-1.", s: [["bWBRHHX_BKk", EVE, 1593]] },
    { d: "2026-12-15", r: R1, no: [25, 32], p: "[Jonny Clayton] lost 3-2 to [Joe Hunt]. [Alan Soutar] and [Daryl Gurney] won 3-0. [Tom Sykes] averaged 100.30 and still lost to [Ryan Searle].", s: [["2kAATDK5Ukg", AFT, 2391], ["aVM4ijmkreo", EVE, 2472]] },
    { d: "2026-12-16", r: R1, no: [33, 40], p: "[Josh Rock] lost 3-1 to [Adam Gawlas]. [Rob Owen] averaged 104.01, and [Luke Humphries] won 3-0.", s: [["5R4_06O466Y", AFT, 1812], ["z1sNvC4cJzc", EVE, 1805]] },
    { d: "2026-12-17", r: R1, no: [41, 48], p: "[Gerwyn Price] was the biggest name out so far, losing 3-2 to [Raymond Smith] in the evening. [Stephen Bunting] and [Jermaine Wattimena] won 3-0.", s: [["TlfC7wF24T8", EVE, 2121]] },
    { d: "2026-12-18", r: R1, no: [49, 56], p: "[Henry Coates] averaged 99.17 to beat [Peter Wright] 3-1. [Ryan Joyce] got past [Leon Weber] in five sets. [Michael van Gerwen] won 3-0.", s: [["RCqMBe_jACg", AFT, 2582], ["ICnEGBARwgE", EVE, 1602]] },
    { d: "2026-12-19", r: R1, no: [57, 64], p: "[Nathan Aspinall] averaged 104.56 against [Jimmy van Schie]. [Nitin Kumar] beat [Mike De Decker] 3-2, and [Dave Chisnall] won 3-0.", s: [["kjK-39ruzBc", AFT, 1957], ["hAdYoi5AcgU", EVE, 2408]] },
    { d: "2026-12-20", r: R2, no: [65, 72], p: "[Beau Greaves] won again, 3-2 over [Gabriel Clemens]. [Luke Littler] beat [Adam Sevada] 3-0, and [Scott Williams] beat [Joe Cullen] 3-0.", s: [["FZKivakKmVM", AFT, 1869], ["aDiM9VQsirc", EVE, 1875]] },
    { d: "2026-12-21", r: R2, no: [73, 80], p: "[Callan Rydz] knocked out [Nathan Aspinall] 3-1. [Rob Cross], [Martin Schindler] and [Luke Humphries] all won 3-0.", s: [["N3refZBT8kM", AFT, 2129], ["Hvyt73-NM98", EVE, 2484]] },
    { d: "2026-12-22", r: R2, no: [81, 88], p: "[Gary Anderson] beat [Michael Smith] 3-0, eight days after Smith's 105.98. [Gian van Veen] averaged 103.64 to beat [Henry Coates] 3-0.", s: [["h7C_ExHZfFw", AFT, 2621], ["ZsznK8pqP2o", EVE, 2257]] },
    { d: "2026-12-23", r: R2, no: [89, 96], p: "[Alan Soutar] beat [Raymond Smith], who had knocked out Price, 3-2. [Max Hopp] averaged 100.64 to beat [Wessel Nijman] 3-0. [Ryan Joyce] won 3-0.", s: [["O8WZlTt11ps", AFT, 2305], ["4nafMiIuZJM", EVE, 1963]] },
    { d: "2026-12-27", r: R3, no: [97, 102], p: "[Martin Schindler] hit the tournament's only nine-darter so far, the first here by a German, and beat [Krzysztof Ratajski] 4-2 with a 144 finish. [Beau Greaves] beat [Jack Drayton] 4-2 to become the first woman in the last 16. [Luke Littler] lost the first set to [Scott Williams] and won 4-2.",
      c: [["Ke8_jFjVLxk", "Schindler's nine-darter", 114], ["jjSP9GCMtjs", "The 144 that won the match", 31]], s: [["l_M4NFWzHm8", AFT, 2087], ["yHzvcIqhc7w", EVE, 2339]] },
    { d: "2026-12-28", r: R3, no: [103, 108], p: "[Gian van Veen] led [Daryl Gurney] 3-1 and lost 4-3. [Gary Anderson] averaged 103.23 and won 12 legs in a row to beat [Justin Hood] 4-1. [Alan Soutar], [Andrew Gilding], [Ross Smith] and [Luke Humphries] also went through.",
      c: [["JL648CawelM", "Gurney's comeback", 45]], s: [["TWb_jCr1usQ", AFT, 1901], ["u3ty1gNIDHk", EVE, 2319]] },
    { d: "2026-12-29", r: "Third and fourth rounds", no: [109, 114], p: "[Ryan Joyce] knocked out [Michael van Gerwen] 4-2. Then the last 16 began. [Rob Cross] averaged 103.48, the best by anyone still in, and ended the run of [Beau Greaves] 4-2. He won the first nine legs, and she came back from 3-0 down to 3-2. [Luke Littler] averaged 103.46 to beat [Cor Dekker] 4-1.",
      c: [["w5uFbA7_pwA", "Cross's 170 finish", 22], ["-XBYyN8iq2Q", "Joyce beats van Gerwen", 19]], s: [["C3m_zwiy6HI", AFT, 2575], ["nfCqvK3bZ8E", EVE, 2507]] },
    { d: "2026-12-30", r: "Fourth round", no: [115, 120], p: "Three matches went to a deciding set. [Alan Soutar] came from 3-1 down to beat [Cam Crabtree]. [Andrew Gilding] beat [Martin Schindler], winning the last set 3-0. [Ryan Joyce] let a 3-0 lead slip against [Dave Chisnall] but won the last set 5-3. [Gary Anderson], [Ross Smith] and [Luke Humphries] won more easily.",
      s: [["HsgZyp4qn08", AFT, 2742], ["oqu05dTlwHs", EVE, 2571]] }
  ],
  m: {
    q1: { p: "Whoever wins reaches a first Worlds semi-final. Soutar is the only unseeded player left, and Joyce knocked out Michael van Gerwen. Leads haven't been safe: Soutar was 3-1 down in his last match, and Joyce let a 3-0 lead go in his.", v: [["HsgZyp4qn08", "Soutar vs Crabtree", 2742, "Dec 30 afternoon, match 1 of 3"], ["oqu05dTlwHs", "Joyce vs Chisnall", 2571, "Dec 30 evening, match 3 of 3"]] },
    q2: { p: "Anderson, 56, has lost one set all tournament. Smith is in his first Worlds quarter-final and hit eleven 180s in his last match. They met in the Hungarian Darts Trophy final on August 30, and Smith won 8-2.", v: [["HsgZyp4qn08", "Anderson vs Gurney", 2742, "Dec 30 afternoon, match 3 of 3"], ["oqu05dTlwHs", "Smith vs Bunting", 2571, "Dec 30 evening, match 1 of 3"]] },
    q3: { p: "Humphries, the 2024 champion, has lost one set in four matches. Gilding is 56 and in his first Worlds quarter-final, and he just knocked out the world No. 8. They met twice in 2026 and won one each.", v: [["oqu05dTlwHs", "Humphries vs Wattimena", 2571, "Dec 30 evening, match 2 of 3"], ["HsgZyp4qn08", "Gilding vs Schindler", 2742, "Dec 30 afternoon, match 2 of 3"]] },
    q4: { p: "The only quarter-final between two world champions, and the two best averages of anyone left. Littler leads their recent meetings 6-1, including 4-2 in the last 16 here a year ago. Cross has lost two sets in four matches, Littler three.", v: [["nfCqvK3bZ8E", "Cross vs Greaves, Littler vs Dekker", 2507, "Dec 29 evening, matches 2 and 3"]] }
  }
};

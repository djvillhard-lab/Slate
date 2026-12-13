  // ---- Team-color stripe on matchup cards (3.91.0, DJ: "I like the colors here [News game cards] and I want to incorporate that on
  // all matchup cards in the app") ----
  // A 4px edge on the card's left side, split in two: the top team's color on the top half, the bottom team's on the bottom half
  // (pairColors: readable on the theme, the home side switches when the two clash). The split is always halfway down
  // the card (3.91.1). Slate, All games, On TV, Worth a look, the matchup page
  // header and Betting lines cards.
  // 3.91.4 (DJ: Wales on top showed Portugal's color): the top half is the team listed on top. Soccer cards list the home
  // side first (sideOrder), everything else away first; a card that draws its own order passes it in
  function teamStripe(box, g, order) {
    if (!box || !g || g.custom) return;
    var pc = {}; try { pc = pairColors(g) || {}; } catch (e) {}
    if (!hexOk(pc.away) && !hexOk(pc.home)) return;
    var o = Array.isArray(order) ? order : sideOrder(g);
    box.classList.add("tstripe");
    box.style.setProperty("--ts-a", hexOk(pc[o[0]]) ? pc[o[0]] : "var(--hair)");
    box.style.setProperty("--ts-h", hexOk(pc[o[1]]) ? pc[o[1]] : "var(--hair)");
    // 3.244.0 (Designs: Marquee draws each team as a bar of its color): a bar color and a text color that read on it
    // (4.5 to 1), from the team's own color. Classic ignores these.
    [["a", o[0]], ["h", o[1]]].forEach(function (x) { var b = tsBar(pc[x[1]]); box.style.setProperty("--ts-" + x[0] + "b", b[0]); box.style.setProperty("--ts-" + x[0] + "t", b[1]); });
    // 3.91.1 (DJ: "always split 50-50… no matter the size of the card"): exactly half and half of the card's height
  }
  // one team's color the whole way down (a player's line in Betting lines)
  function teamStripe1(box, g, sd) {
    if (!box || !g || g.custom) return;
    var pc = {}; try { pc = pairColors(g) || {}; } catch (e) {}
    if (!hexOk(pc[sd])) return;
    box.classList.add("tstripe"); box.style.setProperty("--ts-a", pc[sd]); box.style.setProperty("--ts-h", pc[sd]);
  }
  // a team color as a bar on black: near-black is lifted so it still reads as a bar, and the bar is darkened until white
  // text passes 4.5 to 1 unless the color is light enough for black text
  function tsLum(h) { var c = [1, 3, 5].map(function (i) { var v = parseInt(h.substr(i, 2), 16) / 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  function tsMix(a, b, p) { return "#" + [1, 3, 5].map(function (i) { var x = parseInt(a.substr(i, 2), 16), y = parseInt(b.substr(i, 2), 16); return ("0" + Math.round(x + (y - x) * p).toString(16)).slice(-2); }).join(""); }
  function tsBar(col) {
    var c = String(col || "").replace(/^#?/, "#"); if (!/^#[0-9a-f]{6}$/i.test(c)) return ["#26262B", "#FFFFFF"];
    var L = tsLum(c);
    if (L < .012) c = tsMix(c, "#ffffff", .14);
    else if (L > .32) return [c, "#0A0A0A"];
    for (var n = 0; n < 20 && 1.05 / (tsLum(c) + .05) < 4.5; n++) c = tsMix(c, "#000000", .06);
    return [c, "#FFFFFF"];
  }

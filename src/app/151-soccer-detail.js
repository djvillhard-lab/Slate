  // ---------- Live feed: soccer detail (Jan 1, 2027, DJ: "Not pulling many match details for the live feed", then "Yes use that for soccer live feed") ----------
  // ESPN gives every shot a spot, and its core feed (041-espn-fast.js) has about 1,300 events a match where the commentary has about 110. This file reads
  // both for 147's cards: how far out a shot was, who saved or blocked it, one card per foul, and plays up to two minutes before the commentary has them.
  // Measured and checked on 105 finished matches: docs/pages/live-feed.md.
  // ESPN's spots run 0 to 100 toward the goal being attacked and 0 to 100 across (100 = the attacker's left). They are set by the painted lines, not by the
  // size of the ground, so distances are worked out from the nearest lines: the penalty spot comes out at 12 yards.
  function scSpot(p) {
    var x = p && p.fieldPositionX, y = p && p.fieldPositionY; if (typeof x !== "number" || typeof y !== "number" || x < 1 || x > 100 || y < 0 || y > 100) return null;
    var s = Math.abs(y - 50), up = x >= 83 ? (100 - x) * 16.5 / 17 : 16.5 + (83 - x) * 36 / 33, w = s < 4.8 ? s * 3.66 / 4.8 : s < 28.9 ? 3.66 + (s - 4.8) * 16.5 / 24.1 : 20.16 + (s - 28.9) * 13.84 / 21.1;
    return { x: x, y: y, yd: Math.max(1, Math.round(Math.sqrt(up * up + w * w) * 1.09361)) };
  }
  // ESPN's shot sentence in plain words, with the distance: "Right-footed from 24 yards, saved by Jordan Pickford, bottom left corner. Assisted by ...".
  // Everything ESPN said stays. "" = a sentence it can't take apart whole: ESPN's own is shown.
  function scSay(ty, tx, p) {
    if (!/^(goal|shot|penalty)/i.test(ty)) return "";
    var t = String(tx || "").replace(/^Goal!\s+.+? \d+, .+? \d+\.\s*/, "").replace(/^(Attempt|Penalty) (saved|missed|blocked)[.!]?\s*(Still .+? \d+, .+? \d+\.\s*)?/i, "").trim(), m, sp = scSpot(p), pen = /^penalty/i.test(ty);
    var how = function (h) { return /^h/i.test(h) ? "Header" : /^w/i.test(h) ? "Attempt" : /^r/i.test(h) ? "Right-footed" : "Left-footed"; }, yd = sp ? " from " + sp.yd + (sp.yd === 1 ? " yard" : " yards") : "";
    if (!t) return yd ? "From" + yd.slice(5) + "." : "";
    var end = "", a = /\s*Assisted by (.+?)\.?$/.exec(t); if (a) { end = " Assisted by " + a[1].replace(/ following a /, " after a ") + "."; t = t.slice(0, a.index); }
    t = t.replace(/\.$/, ""); var fol = / following a (.+)$/.exec(t); if (fol) { end = " After a " + fol[1] + "." + end; t = t.slice(0, fol.index); }
    var out = function (r) {
      r = r.replace(/^is saved/, "saved").trim(); var k;
      if ((k = /^saved(?: in the (.+?))?(?: by (.+?) \([^)]*\))?$/.exec(r))) return "saved" + (k[2] ? " by " + k[2] : "") + (k[1] ? ", " + k[1] : "");
      if ((k = /^is blocked(?: by (.+?)(?: \([^)]*\))?)?$/.exec(r))) return "blocked" + (k[1] ? " by " + k[1] : "");
      if ((k = /^(?:is close, but )?misses to the (left|right)$/.exec(r))) return (/close/.test(r) ? "just wide " : "wide ") + k[1];
      if ((k = /^(?:is close, but )?misses the (.+)$/.exec(r))) return (/close/.test(r) ? "just past the " : "past the ") + k[1];
      if ((k = /^is (?:close, but )?(?:just a bit )?(too high|high and wide to the (left|right))$/.exec(r))) return k[2] ? "high and wide " + k[2] : /close|just/.test(r) ? "just over the bar" : "over the bar";
      if ((k = /^to the (.+)$/.exec(r))) return "into the " + k[1];
      return null;
    };
    t = t.replace(/^(.+? \([^)]*\)) from a free kick with a (right|left) footed shot/i, "$1 $2 footed shot from a direct free kick");
    if (pen) {
      if ((m = /^.+? \([^)]*\) hits the (.+?) with a (right|left) footed shot$/i.exec(t))) return how(m[2]) + ", off the " + m[1] + "." + end;
      m = /^.+? \([^)]*\) (?:converts the penalty with a )?(right|left) footed shot ?(.*)$/i.exec(t); if (!m) return ""; var r0 = m[2] ? out(m[2]) : ""; return r0 === null ? "" : (how(m[1]) + (r0 ? ", " + r0 : "") + "." + end).replace(/centre/g, "center");
    }
    var hit = /^.+? \([^)]*\) hits the (.+?) with a (header|right footed shot|left footed shot)(?: from (.+))?$/i.exec(t);
    m = hit ? [0, hit[2], hit[3] ? "from " + hit[3] : ""] : /^.+? \([^)]*\) (header|right footed shot|left footed shot|with an attempt) ?(.*)$/i.exec(t); if (!m) return "";
    var rest = m[2], at = "", r = "", f = /^from (.+?)(?= (?:is|misses|to the (?:top|bottom|centre|high)) | from a direct|$)/.exec(rest); if (f) { at = f[1].trim(); r = rest.slice(f[0].length).trim(); } else r = rest;
    var fk = / ?from a direct free kick/.test(" " + at + " " + r) || /^a (direct )?free kick/.test(at); at = at.replace(/ ?(from )?a direct free kick/, "").replace(/^a free kick ?/, "").trim(); r = r.replace(/ ?from a direct free kick/, "").trim();
    var res = hit ? "off the " + hit[1] : r ? out(r) : ""; if (res === null) return "";
    // the spot in words adds something only when it says which side
    var q = at.replace(/^the /, ""), side = !q || /^(centre of the box|outside the box|very close range|long range|more than \d+ yards)$/.test(q) ? "" : /^(left|right) side of the (box|six yard box)$/.test(q) ? q.replace("six yard", "six-yard")
      : /^(?:a )?(difficult angle)?(?: and )?(long range|more than \d+ yards)? ?on the (left|right)( wing)?$/.test(q) ? (/difficult/.test(q) ? "difficult angle on the " : "on the ") + /(left|right)( wing)?$/.exec(q)[0] : null;
    if (side === null) return ""; if (!yd) { yd = at ? " from " + at : ""; side = ""; }
    return (how(m[1]) + (fk ? " free kick" : "") + yd + (side ? ", " + side : "") + (res ? ", " + res : "") + "." + end).replace(/centre/g, "center");
  }
  function scKeeper(tx) { var m = /\bsaved (?:in the .+? )?by (.+?) \(/.exec(tx || ""); return m ? m[1].trim() : ""; }
  // ESPN's sentences sometimes spell a goalkeeper another way than its lineup does ("Odysseas" and "Odisseas" Vlachodimos): the lineup's name, when only one keeper fits
  function scWho(nm, ix) {
    if (!nm || ix[scNorm(nm)]) return nm; var w = scNorm(nm).split(" "), gk = Object.keys(ix).filter(function (k) { return /^G/.test(ix[k].pos); });
    var hit = gk.filter(function (k) { var v = k.split(" "); return v[v.length - 1] === w[w.length - 1]; }); if (hit.length !== 1) hit = gk.filter(function (k) { return k.split(" ").some(function (x) { return x.length > 2 && w.indexOf(x) >= 0; }); });
    return hit.length === 1 ? ix[hit[0]].name : nm;
  }
  // ESPN's commentary has every foul twice, once for each player ("Foul by A." and "B wins a free kick on the left wing."). One card names both.
  // `evs` = the events after scFill, in order; the first of the two stays, with the other's words.
  function scOneFoul(evs) {
    var out = [], by = {}, nm = function (c) { return (((c.play || {}).participants || []).map(function (a) { return (a.athlete || {}).displayName || ""; })); };
    evs.forEach(function (c) {
      var p = c.play || {}, ty = String((p.type || {}).text || ""); if (!/^foul$/i.test(ty)) { out.push(c); return; }
      var won = /^(.+?) \([^)]*\) wins a free kick ?(.*?)\.?$/i.exec(c.text || ""), last = out[out.length - 1], id = p.id ? String(p.id) : "", tm = (c.time || {}).displayValue || "";
      var o = id ? by[id] : null; if (!o && last && last.foul && last.foul.tm === tm && (won ? last.foul.by && !last.foul.on : last.foul.on && !last.foul.by)) o = last;  // the other half, still a bare sentence or filed under another event
      if (!o) { o = Object.assign({}, c, { foul: { tm: tm, by: "", on: "", at: "", won: "" } }); out.push(o); if (id) by[id] = o; }
      var F = o.foul, ns = nm(c), m;
      if (won) { F.won = 1; F.on = won[1]; F.at = won[2]; } else if ((m = /^Foul by (.+?) \(/i.exec(c.text || ""))) { F.by = m[1]; o.byTeam = p.team; }
      if (p.id && ns.length > 1) { F.by = F.by || ns[0]; F.on = F.on || ns[1]; }
    });
    return out;
  }
  // What a card adds to 147's reading of an event: the sentence, and the players to show under it
  function scMore(c, rd, sum, ix) {
    var p = c.play || {}, m;
    if (c.foul) { var F = c.foul; rd.title = F.by ? "Foul by " + scLast(F.by) : "Foul on " + scLast(F.on); rd.emoji = "✋"; rd.say = F.on && F.by ? "Free kick to " + F.on + (F.at ? " " + F.at : "") + "." : F.at ? "Free kick " + F.at + "." : " "; return rd; }
    if (/^penalty conceded by /i.test(rd.tx)) { rd.emoji = "⚠️"; rd.title = "Penalty conceded" + (rd.names[0] ? ", " + scLast(rd.names[0]) : ""); rd.key = true; }
    if (/^deleted after review/i.test(rd.ty)) { var gl = /goal/i.test(rd.tx); rd.emoji = "📺"; rd.key = true; rd.title = (gl ? "Goal taken away" : /red card/i.test(rd.tx) ? "Red card taken away" : /yellow card/i.test(rd.tx) ? "Yellow card taken away" : "Taken back after review") + (rd.names[0] ? ", " + scLast(rd.names[0]) : ""); rd.names = rd.names.slice(0, 1); if (gl) rd.say = "Ruled out after a VAR review."; }
    if (/^retired/i.test(rd.ty) && rd.names[0]) { rd.emoji = "🩹"; rd.title = "Off injured, " + scLast(rd.names[0]); rd.key = true; }
    if (/^offside/i.test(rd.ty) && (m = /\. (.+?) is caught offside/i.exec(rd.tx))) { rd.title = "Offside, " + scLast(m[1]); rd.say = " "; }
    if (/^corner/i.test(rd.ty) && (m = /Conceded by (.+?)\.?$/i.exec(rd.tx))) rd.say = "Conceded by " + m[1] + ".";
    if (/^(goal|shot|penalty)/i.test(rd.ty) && !/own goal/i.test(rd.ty)) {
      rd.say = scSay(rd.ty, rd.tx, p); var k = scKeeper(rd.tx), b = k ? null : scBlock(sum, p);
      if (k) rd.by = { nm: scWho(k, ix || {}), role: "save" };
      else if (b) { rd.by = { nm: b.nm, role: b.save ? "save" : "block" }; if (rd.say) rd.say = b.save ? rd.say.replace(/\.$/, "") + ", saved by " + b.nm + "." : rd.say.replace(/, blocked\./, ", blocked by " + b.nm + "."); }
    }
    return rd;
  }
  // ---- ESPN's full feed ----
  // SCC[event id] = { n: how many events it has, by: { event id: event }, ids: in order }. Live: the newest page every look (8 KB). The whole match once, when a feed opens (about 76 KB).
  var SCC = {}, SC_ALL = {}, SC_PG = 100, SC_TX = /^(halftime|start |end |kickoff|var|deleted)/i, SC_TY = /^(goal$|goal - |own goal|penalty - |shot (on target|off target|blocked|hit woodwork)|yellow|red card|second yellow|substitution|foul$|handball|offside|corner awarded)/i;
  function scCoreAdd(ev, j) {
    if (!j || !j.items) return; var C = SCC[ev] || (SCC[ev] = { n: 0, by: {}, ids: [] }); C.n = Number(j.count) || C.n;
    j.items.map(fastNorm).forEach(function (p) { var id = String(p.id || ""); if (!id) return; if (!C.by[id]) C.ids.push(id); C.by[id] = p; });
  }
  function scCorePull(base, ev) {
    var C = SCC[ev], url = function (pg, l) { return base + "/plays?limit=" + (l || SC_PG) + "&page=" + pg; };
    // one read of the whole match at a time, tried once more if it fails: without it the page has cards but no slim lines, chart or See the goal
    if (!C || !C.all) { if (SC_ALL[ev]) return SC_ALL[ev]; var whole = function () { return fastGet(url(1, 1000)).then(function (j) { if (!j) return null; var pc = Number(j.pageCount) || 1; return pc > 1 ? fastGet(url(2, 1000)).then(function (k) { if (!k) return null; SCC[ev] = null; scCoreAdd(ev, j); scCoreAdd(ev, k); SCC[ev].all = 1; return SCC[ev]; }) : (SCC[ev] = null, scCoreAdd(ev, j), SCC[ev].all = 1, SCC[ev]); }); }, end = function (x) { delete SC_ALL[ev]; return x; }; return (SC_ALL[ev] = whole().then(function (x) { return x || whole(); }).then(end, function () { return end(null); })); }
    // ESPN fills an event in, or takes it back, for a couple of minutes after it happens: the newest 100 to 200 are read again and replaced each time
    var pg = Math.max(1, Math.ceil((C.n || 1) / SC_PG)), first = C.n % SC_PG < 60 && C.n % SC_PG > 0 ? Math.max(1, pg - 1) : pg;
    var get = []; for (var i = first; i <= pg; i++) get.push(fastGet(url(i)));
    return Promise.all(get).then(function (r) { if (r.some(function (x) { return !x; })) return C; var pc = Number(r[0].pageCount) || pg; return pc > pg ? fastGet(url(pg + 1)).then(function (k) { return k ? r.concat([k]) : null; }) : r; })
      .then(function (r) { if (!r || r === C) return C; C.ids.splice((first - 1) * SC_PG).forEach(function (id) { delete C.by[id]; }); r.forEach(function (j) { scCoreAdd(ev, j); }); return C; });
  }
  // who got in the way of a shot: ESPN files it as a "Save" by the other side straight after the shot, for a block as well as a keeper's save
  function scBlock(sum, p) {
    var C = SCC[String(((sum || {}).header || {}).id || "")], id = String((p || {}).id || ""), i = C && id && C.by[id] ? C.ids.indexOf(id) : -1; if (i < 0 || !/^shot (on target|blocked)/i.test(String((p.type || {}).text || ""))) return null;
    for (var k = i + 1; k < Math.min(C.ids.length, i + 5); k++) { var q = C.by[C.ids[k]], t = String((q.type || {}).text || ""); if (/^save$/i.test(t)) {
      if (String((q.team || {}).id || "") === String((C.by[id].team || {}).id || "") || Math.abs(((q.clock || {}).value || 0) - ((C.by[id].clock || {}).value || 0)) > 4) return null;
      var nm = scNames(sum)[String((((q.participants || [])[0] || {}).athlete || {}).id || "")]; return nm ? { nm: nm, save: /^shot on target/i.test(String((p.type || {}).text || "")) } : null; }
      if (/^(shot|goal|pass)/i.test(t)) return null; }
    return null;
  }
  function scNames(sum) { if (sum.scNm) return sum.scNm; var o = {}; (sum.rosters || []).forEach(function (r) { (r.roster || []).forEach(function (x) { var a = x.athlete || {}; if (a.id) o[String(a.id)] = a.displayName || a.fullName || ""; }); }); sum.scNm = o; return o; }
  // The full feed has an event 1 to 2 minutes before the commentary does (Leeds v Everton, Jan 1): first its kind, players and spot, then the sentence. Events newer
  // than the commentary's last one go in at once, written the way the commentary writes them. Each is replaced by the commentary's own when that comes.
  function scCoreMerge(sum, C) {
    var comp = ((sum.header || {}).competitions || [])[0], cm = sum.commentary; if (!C || !C.ids.length || !comp || !cm) return false;
    var have = {}, tail = {}, last = -1, bare = []; cm.forEach(function (c, i) { if (c.play && c.play.id) have[String(c.play.id)] = 1; else if (i >= cm.length - 12 && c.text) tail[c.text] = 1; });
    C.ids.forEach(function (id, i) { if (have[id]) last = i; }); if (last < 0 && Object.keys(have).length) return false;
    var nm = scNames(sum), T = {}, side = {}; (comp.competitors || []).forEach(function (k) { T[String((k.team || {}).id || "")] = k.team; side[k.homeAway] = k; });
    var H = side.home, A = side.away; if (!H || !A) return false; var tn = function (k) { return (k.team || {}).displayName || ""; }, n = 0, top = null;
    C.ids.slice(last + 1).forEach(function (id) {
      var p = C.by[id], ty = String((p.type || {}).text || ""), tx = String(p.text || ""), t = T[String((p.team || {}).id || "")]; if (!(SC_TY.test(ty) || tx && SC_TX.test(ty)) || have[id] || tail[tx]) return;
      var raw = !tx || / at \d+'(\+\d+')?$/.test(tx), ps = (p.participants || []).map(function (a) { var x = nm[String((a.athlete || {}).id || "")]; return x ? { athlete: { displayName: x } } : null; }).filter(Boolean), N = function (i) { return ps[i] ? ps[i].athlete.displayName : ""; }, by = N(0) + " (" + (t ? t.displayName : "") + ")";
      if (!t && !SC_TX.test(ty)) return; var goal = p.scoringPlay && !/shootout/i.test(ty) && Number((p.period || {}).number) < 5;
      if (raw) { if (SC_TX.test(ty)) return; if (/substitution/i.test(ty) ? ps.length < 2 : !/^(corner|offside)/i.test(ty) && !ps.length) return;
        tx = goal ? "Goal! " + tn(H) + " " + p.homeScore + ", " + tn(A) + " " + p.awayScore + "." : /^corner/i.test(ty) ? "Corner, " + t.displayName + "." : /^offside/i.test(ty) ? "Offside, " + t.displayName + "." : /^foul/i.test(ty) ? "Foul by " + by + "." : ""; }
      if (/^penalty - /i.test(ty) && Number((p.period || {}).number) >= 5) return;  // shootout kicks wait for the commentary
      cm.push({ sequence: "f" + id, time: p.clock || {}, text: tx, fast: 1, play: Object.assign({}, p, { team: t, participants: ps, text: tx }) }); n++; if (goal) top = p;
    });
    // the score goes with its goal: up at once, never back down (the summary does that when a goal is taken away)
    if (top && Number(top.homeScore) + Number(top.awayScore) > Number(H.score) + Number(A.score)) { H.score = String(top.homeScore); A.score = String(top.awayScore); }
    return n > 0;
  }
  // a finished match, or a feed without the full feed yet: read it once, for the blocks
  function scCoreOnce(g, sum) {
    var ev = String((sum.header || {}).id || ""), base = ev && fastBase(g.league, ev), C = SCC[ev]; if (!base || (C && (C.all || C.busy)) || scCoreOnce[ev]) return; scCoreOnce[ev] = 1;
    scCorePull(base, ev).then(function (x) { if (x && state.view === "feed" && state.feedId === g.id) renderFeed(true); });
  }
  // ---- the players' pictures: TheSportsDB's, the same ones as the lineup, asked only for players on the cards. No picture: the numbered jersey, as before ----
  var SC_FACE = {};
  function scFaceEl(g, sd, P) {
    var jer = fdJerseyOnly(g, sd, P); if (!P.name || !g[sd]) return jer;
    var w = el("span", "fd-face sc-face"); w.style.setProperty("--fc", badgeColor(g, sd) || "#2a3442"); w.setAttribute("aria-hidden", "true"); w.setAttribute("data-club", P.club || g[sd]); w.setAttribute("data-full", P.name); w.appendChild(jer);
    var src = (socPhotos[P.club || g[sd]] || {})[P.name]; if (src) scFacePut(w, src); return w;
  }
  function scFacePut(w, src) {
    if (w.querySelector("img") || SC_FACE[src] === 0) return; var box = el("span", "soc-ph"), im = document.createElement("img"); im.alt = ""; im.decoding = "async";
    var fit = function (f) { if (f && f.s) { im.className = "face"; im.style.width = im.style.height = (100 / f.s) + "%"; im.style.left = (-100 * f.x / f.s) + "%"; im.style.top = (-100 * f.y / f.s) + "%"; } w.classList.add("has"); };
    if (SC_FACE[src]) fit(SC_FACE[src]); else im.onload = function () { SC_FACE[src] = socFace(im) || {}; fit(SC_FACE[src]); };
    im.onerror = function () { SC_FACE[src] = 0; w.classList.remove("has"); box.remove(); };
    im.src = src; box.appendChild(im); w.appendChild(box);
  }
  function scFaces() {
    var root = $("feed-body"), by = {}; if (!root || state.view !== "feed") return;
    var put = function () { Array.prototype.forEach.call(document.querySelectorAll("#feed-body .sc-face[data-full]"), function (w) { var c = w.getAttribute("data-club"), n = w.getAttribute("data-full"), src = (socPhotos[c] || {})[n]; if (src) scFacePut(w, src); else if (by[c] ? by[c].indexOf(n) < 0 : (by[c] = [])) by[c].push(n); }); };
    put(); Object.keys(by).forEach(function (c) { socPhotoGet(c, by[c], "feed", put, scFaces); });
  }

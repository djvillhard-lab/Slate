  // ---- who fills in on the likely lineup (DJ, Jan 1, 2027: "Santos is suspended, so this obviously isn't a predicted lineup") ----
  // The likely lineup starts from the team's last XI. Anyone who can't play is taken out, and his spot goes to whoever really
  // started in that position in the team's last six matches, most recent counting most: first a player who wasn't in the XI,
  // else one in it who has played there, with his old spot filled the same way. Only then a near match (a holding midfielder
  // in central midfield, a winger for a wide midfielder), then the last match's bench: the squad's defender, midfielder or
  // forward with the most appearances this season. Nobody fits: the page says "Last lineup" instead.
  // Notes: docs/pages/soccer-lineups.md.
  // is he out of THIS match? A suspension or injury that ends on or before match day doesn't count
  function spOut(g, x) {
    var m = /^(\d+) ([A-Z][a-z]{2})/.exec(x.back || "");
    if (m) {
      var k = new Date(g.start), day = new Date(m[2] + " " + m[1] + ", " + k.getFullYear() + " 00:00:00 UTC"), d = (day - k) / 864e5;
      if (d > 180) day.setUTCFullYear(day.getUTCFullYear() - 1); else if (d < -180) day.setUTCFullYear(day.getUTCFullYear() + 1);
      if (day - k <= 0) return false;
    }
    return x.s === "susp" || x.s === "out" || (x.s === "doubt" && x.pct != null && x.pct <= 25);
  }
  // one match's starters as the lineup code draws them, each with the position he played (CB, LB, CM, CAM, ST...)
  function spSide(sum, tid) {
    var ro = ((sum && sum.rosters) || []).filter(function (x) { return String((x.team || {}).id) === String(tid); })[0], r = (ro && ro.roster) || [];
    var of = function (on) { return r.filter(function (p) { return !!p.starter === on; }).map(function (p) { var a = p.athlete || {}; return { full: String(a.displayName || ""), n: a.lastName || String(a.shortName || a.displayName || "").replace(/^[A-Z]\.\s*/, ""), id: String(a.id || ""), num: String(p.jersey || ""), p: (p.position || {}).abbreviation || "", fp: Number(p.formationPlace) || 0 }; }); }, xi = of(true);
    return xi.length === 11 ? { xi: xi, bench: of(false), form: ro.formation || "" } : null;
  }
  function spRoles(t) { var ln = socLines(t), m = {}; ln.forEach(function (l, i) { l.forEach(function (p, j) { if (p) m[p.id] = socSpotAb(ln, i, j); }); }); return m; }
  // the five matches before the last one, asked for only when someone has to be replaced
  function spMore(c, tid) {
    if (c.more) return c.more;
    c.more = { busy: true, l: [] };
    Promise.all((c.d.evs || []).map(function (id) { return rkFetch("https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=" + id).then(function (s) { return spSide(s, tid); }, function () { return null; }); })).then(function (l) {
      c.more = { busy: false, l: l.filter(Boolean) }; c.redraw();
    });
    return c.more;
  }
  // last: the last XI { xi, form }; older: earlier ones, newest first; out(player): can't play; risky(player): in doubt, so not picked to come in.
  // season: each player's squad position (G, D, M, F) and appearances, by id.
  // -> { xi, ins: [{ p, for }], moved: [{ p, to }] }, or null when a spot can't be filled from who has really played there
  function spPick(last, older, out, risky, season) {
    var hist = {}, all = [last].concat(older), near = { CDM: "CM", LWB: "LB", RWB: "RB", LW: "LM", RW: "RM" };
    all.forEach(function (t, k) { var r = spRoles(t); t.xi.forEach(function (p) {
      var h = hist[p.id] = hist[p.id] || { p: p, r: {} }, w = all.length - k, a = r[p.id]; h.r[a] = (h.r[a] || 0) + w * 10; var b = near[a] || a; h.r["~" + b] = (h.r["~" + b] || 0) + w; }); });
    var at = spRoles(last), spots = last.xi.map(function (p) { return { role: at[p.id], fp: p.fp, pos: p.p, was: p, now: out(p) ? null : p }; }), moved = {};
    var loose = false, fit = function (id, role) { return hist[id].r[role] || (loose && hist[id].r["~" + (near[role] || role)]) || 0; };
    var used = function (id) { return spots.some(function (s) { return s.now && s.now.id === id; }); };
    var fill = function (s, deep, skip) {
      var c = Object.keys(hist).filter(function (id) { return fit(id, s.role) && !used(id) && skip.indexOf(id) < 0 && !out(hist[id].p) && !risky(hist[id].p); }).sort(function (a, b) { return fit(b, s.role) - fit(a, s.role); });
      if (c.length) { s.now = hist[c[0]].p; return true; }
      if (deep > 1) return false;
      var mv = spots.filter(function (x) { return x !== s && x.now && x.role !== "GK" && x.role !== s.role && !moved[x.now.id] && hist[x.now.id] && (hist[x.now.id].r[s.role] || 0) > 0; }).sort(function (a, b) { return hist[b.now.id].r[s.role] - hist[a.now.id].r[s.role]; });
      return mv.some(function (x) {
        var y = x.now; x.now = null; s.now = y; moved[y.id] = s.role;
        if (fill(x, deep + 1, skip.concat(y.id))) return true;
        x.now = y; s.now = null; delete moved[y.id]; return false;
      });
    };
    var job = { GK: "G", CB: "D", LB: "D", RB: "D", LWB: "D", RWB: "D", CDM: "M", CM: "M", CAM: "MF", LM: "MF", RM: "MF", LW: "FM", RW: "FM", ST: "F" }, fromBench = false;
    var sub = function (s) {
      var S = season || {}, c = (last.bench || []).filter(function (p) { var v = S[p.id]; return v && v.pos && (job[s.role] || "").indexOf(v.pos) >= 0 && !used(p.id) && !hist[p.id] && !out(p) && !risky(p); }).sort(function (a, b) { return S[b.id].appearances - S[a.id].appearances; });
      if (!c.length) return false; s.now = c[0]; fromBench = true; return true;
    };
    var gone = spots.filter(function (s) { return !s.now; });
    if (!gone.every(function (s) { loose = false; if (fill(s, 0, [])) return true; loose = true; return fill(s, 0, []) || sub(s); })) return null;
    var was = {}; last.xi.forEach(function (p) { was[p.id] = 1; });
    return { bench: fromBench, xi: spots.map(function (s) { return Object.assign({}, s.now, { fp: s.fp, p: s.pos }); }), gone: gone.map(function (s) { return s.was; }),
      ins: spots.filter(function (s) { return !was[s.now.id]; }).map(function (s) { return s.now; }), moved: spots.filter(function (s) { return moved[s.now.id]; }).map(function (s) { return { p: s.now, to: s.role }; }) };
  }
  function spAnd(l) { return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l[l.length - 1]; }

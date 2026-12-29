// "Suggested for you" under the slate, with its thumbs and the Settings row about them. Hidden since 3.173.2 while DJ thinks it over.
// Moved out of the app on Dec 29, 2026 (Web 4.0.8) to make room for new features. Nothing here is loaded by the page.
// The app as it was just before: git show e241762:src/app/<file>. 
// Still in the app: what past thumbs taught (185-thumbs.js, used by Worth a look and Suggestions) and suggested rules on the Slate rules page.
// To bring it back: gameSuggestions and suggestionBlock go in 180-worth-a-look.js (suggestionBlock replaces the short one there),
// the thumbs functions in 185-thumbs.js, the Settings part in renderSettings (230-settings.js), and the row and styles below.
// 180-worth-a-look.js
  // coming up: the big games of the day the rules didn't pick, and the ones DJ's habits point to
  function gameSuggestions() {
    if (!ACT.loaded || isPastDay()) return [];
    var rec = actRecent(60), adds = uniq(rec.filter(function (e) { return e.a === "add"; })), opens = rec.filter(function (e) { return e.a === "open"; });
    var rems = uniq(rec.filter(function (e) { return e.a === "remove"; })), sk = suggestSkipped(), aff = leagueAffinity();
    var removed = {}; (state.lineup.removed || []).forEach(function (id) { removed[id] = 1; });
    var out = [], cx = { adds: adds, opens: opens, rems: rems, aff: aff };
    games().forEach(function (g) {
      if (g.custom || inLineup(g.id) || removed[g.id] || sk[state.date + "|" + g.id]) return;
      if (status(g).kind !== "upcoming") return;
      var rw = suggReasons(g, cx), why = rw.why, veto = rw.veto, nm = function (sd) { return short(g, sd); };
      if (veto || !why.length) return;
      why.sort(function (a, b) { return b.sc - a.sc; });
      // a league DJ watches a lot lifts its big games; late starts he usually drops sink
      var score = why[0].sc + (why[1] ? why[1].sc / 3 : 0) + Math.min(12, (aff[g.league] || 0));
      var late = hourCT(g.start) >= 21, nLate = rems.filter(function (e) { return e.league === g.league && hourCT(e.start) >= 21; }).length;
      if (late && nLate >= 3) score -= 10;
      if ((aff[g.league] || 0) <= 0 && why[0].tag === "Spotlight") return;
      // your thumbs: liked teams, leagues and kinds of games rise (at most +15), disliked ones sink (down to -40)
      var fa = fbAdj(g, why[0].tag); if (fa.veto) return;
      score += fa.adj;
      if (score < 45) return;
      // the best reason, plus the personal one (or the media one) when both kinds apply
      var mine = function (x) { return x.tag === "For you" || x.tag === "Your player"; }, other = why.filter(function (x) { return mine(x) !== mine(why[0]); })[0];
      var fw = fa.adj >= 6 && !other && !mine(why[0]) ? fbTopWords(fa.top) : "";
      var text = why[0].text + (other ? " · " + other.text : fw ? " · " + fw : "");
      out.push({ g: g, score: score, tag: why[0].tag, why: text });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    // some variety: at most two from one league while others qualify
    var pick = [], perLg = {};
    var nMax = 3;
    out.forEach(function (s2) { if (pick.length < nMax && (perLg[s2.g.league] || 0) < 2) { pick.push(s2); perLg[s2.g.league] = (perLg[s2.g.league] || 0) + 1; } });
    out.forEach(function (s2) { if (pick.length < nMax && pick.indexOf(s2) === -1) pick.push(s2); });
    return pick;
  }

  // Suggested for you under the slate is hidden while DJ thinks it over (DJ, Nov 26, 2026). The code stays; set to true to bring it back.
  var SUGG_SLATE_ON = false;
  function suggestionBlock(where) {
    if (where === "live") return walBlock();
    if (where === "slate" && !SUGG_SLATE_ON) return null;
    var gs = where === "slate" ? gameSuggestions() : [], rs = ruleSuggestions();
    if (!gs.length && !rs.length) return null;
    var w = el("div", "sugg" + (where === "live" ? " sugg-live" : ""));
    var h = el("div", "sec"); h.appendChild(el("h2", null, where === "live" ? "Worth a look right now" : where === "slate" ? "Suggested for you" : "Suggested rules")); w.appendChild(h);
    gs.forEach(function (s2) {
      var c = el("div", "sugg-g");
      var wy = el("div", "sugg-why"), lgl = el("span", "sugg-lg"); var lic = sportIcon(s2.g.league); if (lic) lgl.appendChild(lic); lgl.appendChild(document.createTextNode(info(s2.g).tag || ((LEAGUES[s2.g.league] || {}).name) || ""));
      var hd = el("div", "sugg-hd"); hd.appendChild(lgl); hd.appendChild(el("span", "sugg-tag" + (s2.live ? " live" : ""), s2.tag)); c.appendChild(hd);
      wy.appendChild(el("span", "sugg-tx", s2.why)); c.appendChild(wy);
      c.appendChild(gameRow(s2.g, "games"));
      var bt = el("div", "sugg-bt");
      // 👍 adds it to your slate and counts as a like; 👎 hides it and counts as a dislike (3.60.1)
      bt.appendChild(thumbPair(s2.g, "sugg", s2.tag)); c.appendChild(bt); w.appendChild(c);
    });
    rs.forEach(function (s2) {
      var c = el("div", "sugg-r");
      var tx = el("div", "sugg-rt"); tx.appendChild(el("b", null, s2.title)); var wy = el("span", "sugg-why"); wy.appendChild(icon("sparkle")); wy.appendChild(el("span", null, s2.why)); tx.appendChild(wy); c.appendChild(tx);
      var bt = el("div", "sugg-bt");
      var on = el("button", "sugg-on", "Turn on"); on.type = "button"; on.addEventListener("click", function () { setLg(s2.lg, s2.key, s2.v); toast("Rule on: " + s2.title.replace(/^Add /, "")); });
      var no = el("button", "sugg-x", "No thanks"); no.type = "button"; no.addEventListener("click", function () { ACT.log.push({ a: "skiprule", k: s2.lg + ":" + s2.key, t: new Date().toISOString() }); actSave(); keepScroll(render); });
      bt.appendChild(on); bt.appendChild(no); c.appendChild(bt); w.appendChild(c);
    });
    return w;
  }


// 185-thumbs.js
var FB_HALF = 45, FB_KEEP = 300;
// 185-thumbs.js
  function fbSave() {
    clearTimeout(FB.timer);
    FB.timer = setTimeout(function () {
      if (!db || !uid || !FB.loaded) return;
      var cut = Date.now() - 365 * 86400000;
      FB.list = FB.list.filter(function (e) { return Date.parse(e.t) > cut; }).slice(-FB_KEEP);
      db.collection("data/users/" + uid).doc("feedback").set({ v: 1, list: FB.list }).then(null, function () {});
    }, 1500);
  }
// 185-thumbs.js
  // this game's thumb today: 1, -1 or 0
  function fbGet(g) { var l = fbAll(); for (var i = l.length - 1; i >= 0; i--) if (l[i].id === g.id && l[i].d === state.date) return l[i].v; return 0; }
// 185-thumbs.js
  function fbSet(g, v, src, tag) {
    if (!g || g.custom || !uid) return;
    var keep = function (e) { return !(e.id === g.id && e.d === state.date); };
    FB.list = FB.list.filter(keep); FB.pending = FB.pending.filter(keep);
    if (v) {
      var e = { v: v, t: new Date().toISOString(), d: state.date, id: g.id, src: src, tag: tag || "", league: g.league, start: g.start, away: g.away, home: g.home,
        awayShort: short(g, "away"), homeShort: short(g, "home"), awayConf: g.awayConf || "", homeConf: g.homeConf || "",
        awayRank: Number(g.awayRank) || 0, homeRank: Number(g.homeRank) || 0, nat: natFor(g) ? 1 : 0 };
      (FB.loaded ? FB.list : FB.pending).push(e);
    }
    fbSave();
  }
// 185-thumbs.js
  function fbTopWords(t) {
    if (!t) return "";
    var k = t.key.split(":")[0];
    return k === "tm" ? "You gave " + t.label.replace(/ \(.*\)$/, "") + " a thumbs up" : k === "cf" ? "You like " + t.label.replace(/ \(.*\)$/, "") : "";
  }
// 185-thumbs.js
  var THUMB_D = "M7.5 10.5v9.5h-3v-9.5zM7.5 10.5l3.6-7c1.5 0 2.5 1.2 2.2 2.6l-.7 3.4h5.3c1.3 0 2.3 1.2 2 2.5l-1.5 6.5c-.2 1-1.1 1.5-2 1.5H7.5";
// 185-thumbs.js
  function thumbBtn(dir, on) {
    var b = el("button", "thumb thumb-" + (dir > 0 ? "up" : "down") + (on ? " on" : "")); b.type = "button";
    b.setAttribute("aria-label", dir > 0 ? "Thumbs up: add to slate, and more like this" : "Thumbs down: hide it, and fewer like this");
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.appendChild(svgIcon(THUMB_D, on)); return b;
  }
// 185-thumbs.js
  // 👍 adds it to your slate and counts as a like (3.60.1); 👎 hides it for today and counts as a dislike, with Undo.
  function thumbPair(g, src, tag, onDown) {
    var cur = fbGet(g), box = el("div", "thumbs"), up = thumbBtn(1, cur > 0), dn = thumbBtn(-1, cur < 0);
    up.addEventListener("click", function (e) {
      e.stopPropagation(); fbSet(g, 1, src, tag); logAct("accept", g, { why: tag });
      if (!inLineup(g.id)) toggle(g.id); else keepScroll(render);   // toggle says "Added to slate"; its ✓ on the slate takes it back off
    });
    dn.addEventListener("click", function (e) {
      e.stopPropagation(); var was = fbGet(g); fbSet(g, -1, src, tag); if (onDown) onDown();
      logAct("skip", g, { why: tag }); keepScroll(render);
      topUndo("Hidden. Fewer like this", function () {
        fbSet(g, was, src, tag);
        for (var i = ACT.log.length - 1; i >= 0; i--) { var a = ACT.log[i]; if (a.a === "skip" && a.id === g.id && a.d === state.date) { ACT.log.splice(i, 1); break; } }
        actSave(); keepScroll(render);
      });
    });
    box.appendChild(up); box.appendChild(dn); return box;
  }
// 185-thumbs.js
  // strongest first, the specific ones (a team) ahead of the broad ones (a league) at the same strength
  function fbRank(w, sign) {
    // only what actually moves suggestions: a team from about one thumb, a category once it's past its free thumbs
    return Object.keys(w).filter(function (k) { var e = fbBroad(k) ? fbEff(k, w[k].w) : (Math.abs(w[k].w) >= 0.75 ? w[k].w : 0); return sign > 0 ? e > 0 : e < 0; })
      .sort(function (a, b) { return sign * ((FB_COEF[b.split(":")[0]] || 2) * w[b].w - (FB_COEF[a.split(":")[0]] || 2) * w[a].w); });
  }
// 185-thumbs.js
  function fbSummary() {
    var n = fbAll().length; if (!n) return "Nothing yet. Rate games with the thumbs on Suggested for you.";
    var w = fbWeights(), more = fbRank(w, 1), less = fbRank(w, -1);
    return n + (n === 1 ? " game rated" : " games rated") + (more.length ? ". More: " + w[more[0]].label : "") + (less.length ? ". Fewer: " + w[less[0]].label : "");
  }
// 185-thumbs.js
  function fbSettings(box) {
    box.textContent = "";
    var w = fbWeights();
    box.appendChild(el("p", "fb-help", "Thumbs on Suggested for you teach Slate what you like (thumbs up also adds the game to your slate): the teams, the league, why it was picked, the start time, national TV and ranked matchups. Teams count from the first thumb. A whole league, conference or kind of game (like national TV) only shifts after three or more thumbs the same way, and only a little, so a few weak matchups don't shut out a kind of game. Older thumbs count less over time, and a game still needs its own reason to be suggested."));
    var list = function (title, keys) {
      if (!keys.length) return;
      var row = el("div", "fb-group"); row.appendChild(el("b", null, title));
      var chips = el("div", "fb-chips"); keys.slice(0, 8).forEach(function (k) { chips.appendChild(el("span", "fb-chip", w[k].label)); }); row.appendChild(chips); box.appendChild(row);
    };
    list("More of", fbRank(w, 1));
    list("Fewer of", fbRank(w, -1));
    if (!fbAll().length) { box.appendChild(el("p", "fb-help", "Nothing learned yet.")); return; }
    var reset = el("button", "fb-reset", "Start over"); reset.type = "button";
    reset.addEventListener("click", function () {
      var old = FB.list.slice(); FB.list = []; FB.pending = []; fbSave(); render();
      topUndo("Thumbs cleared", function () { FB.list = old; fbSave(); render(); });
    });
    box.appendChild(reset);
  }

// ---- renderSettings, 230-settings.js
    // what your thumbs on Suggested for you and Worth a look have taught (185-thumbs.js)
    var fs = $("fb-set"), fh = $("fb-head"); if (fh && fh.parentNode) fh.parentNode.style.display = SUGG_SLATE_ON ? "" : "none";  // thumbs only live on Suggested for you, hidden for now (3.135.0)
    if (fs && fh && SUGG_SLATE_ON) {
      $("fb-sum").textContent = fbSummary();
      fs.hidden = !state.fbOpen; fh.setAttribute("aria-expanded", state.fbOpen ? "true" : "false");
      if (!fh.dataset.on) { fh.dataset.on = "1"; fh.addEventListener("click", function () { state.fbOpen = !state.fbOpen; renderSettings(); }); }
      if (state.fbOpen) fbSettings(fs);
    }

/* ---- the Settings row, body.html, after The Athletic newsletters
    <div class="optrow nl-row-set">
      <button type="button" class="nl-head" id="fb-head" aria-expanded="false" aria-controls="fb-set"><span class="nl-hl"><b>Thumbs up and down</b><span id="fb-sum"></span></span><span class="nl-chev" aria-hidden="true"></span></button>
      <div class="wal-set fb-set" id="fb-set" hidden></div>
    </div>
---- styles
-- 070-ux-review-3.css --
.thumb { display: inline-flex; align-items: center; justify-content: center; min-width: calc(44px / var(--z, 1)); min-height: calc(44px / var(--z, 1)); padding: 0; border: 0; border-radius: 8px; background: none; color: var(--dim); font: inherit; cursor: pointer; }

-- 070-ux-review-3.css --
.thumb svg { width: 20px; height: 20px; }

-- 070-ux-review-3.css --
.thumb-down svg { transform: rotate(180deg); }

-- 070-ux-review-3.css --
.thumb.on { color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }

-- 070-ux-review-3.css --
.sugg-g .sugg-bt { justify-content: flex-end; }

-- 070-ux-review-3.css --
.sugg-g .sugg-bt .thumbs { margin-right: 4px; }

-- 070-ux-review-3.css --
html #fb-head { min-height: calc(44px / var(--z, 1)) !important; }

-- 070-ux-review-3.css --
.fb-help { margin: 4px 0 8px; color: var(--muted); font-size: 14px; line-height: 1.4; }

-- 070-ux-review-3.css --
.fb-group { padding: 8px 0; border-top: 1px solid var(--hair); }

-- 070-ux-review-3.css --
.fb-group b { display: block; margin-bottom: 8px; font-weight: 800; color: var(--ink); }

-- 070-ux-review-3.css --
.fb-chips { display: flex; flex-wrap: wrap; gap: 8px; }

-- 070-ux-review-3.css --
.fb-chip { padding: 4px 8px; border-radius: 4px; background: var(--raise); color: var(--ink); font-size: 13px; font-weight: 700; }

-- 070-ux-review-3.css --
.fb-reset { min-height: calc(44px / var(--z, 1)); margin-top: 8px; padding: 0 16px; border: 1px solid var(--line); border-radius: 8px; background: none; color: var(--ink); font: inherit; font-weight: 800; }

-- 070-ux-review-3.css --
.fb-set .fb-reset { display: block; }

-- 040-components.css --
.sugg-g { margin-bottom: 12px; }

-- 040-components.css --
.sugg-g { padding: 12px; border-radius: 12px; background: color-mix(in srgb, var(--accent) 6%, var(--card)); border: 1px solid var(--line); }

-- 040-components.css --
.sugg-g .sugg-why { margin: 0 2px 8px; align-items: baseline; font-size: 14px; color: var(--ink); line-height: 1.35; }

-- 040-components.css --
.sugg-g .sugg-why > .sugg-tag { flex: none; }

-- 040-components.css --
.sugg-g .sugg-why > .sugg-tx { flex: 1; min-width: 0; }

-- 040-components.css --
.sugg-g .g .add { display: none; }

-- 040-components.css --
.sugg-g .g { margin: 0; }

-- 040-components.css --
.sugg-g .sugg-bt { justify-content: flex-end; margin-top: 8px; gap: 8px; }

-- 040-components.css --
.sugg-hd { display: flex; align-items: center; gap: 8px; margin: 0 2px 4px; }

-- 040-components.css --
.sugg-g .sugg-on, .sugg-no { min-height: 36px; padding: 0 12px; border-radius: 8px; font: inherit; font-size: 14px; font-weight: 700; border: 0; }

-- 040-components.css --
.sugg-g .sugg-on { background: var(--raise); color: var(--accent); }

-- 040-components.css --
.sugg-live { margin-top: 4px; }
*/

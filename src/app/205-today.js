  // ===== Explore: cards about today (4.21.0) =====
  // DJ, Dec 30, 2026: "the explore page should include stuff about today specifically"; "Maybe have them expandable"; "Mix
  // them throughout the stories". newsdeep/today-<day> (scripts/today.py, 4 AM Central) holds the cards, words and all: this
  // draws any card in it, its best item first (a favorite team's before others), the rest on a tap.
  // 4.45.2: a player ESPN has no photo of gets the team's logo. (A missing photo came back as nothing on the next draw, which stopped
  // the page halfway: DJ's blank Explore.) And a card that can't be drawn is left out; the rest of the page still shows.
  function tdFace(s, f, t) {
    if (t && t.c1) s.style.setProperty("--c1", nlHex(t.c1));
    s.appendChild(nwImg("https://a.espncdn.com/i/headshots/" + f + ".png", "", function () { s.className = "td-f lg"; return t ? teamBadge(t) : el("span"); }));
  }
  function dvDaily(wrap, i) { try { dvDaily1(wrap, i); } catch (e) { console.error(e); } }
  function dvDaily1(wrap, i) {
    var p = "newsdeep/today-" + todayInHome(); nwSub(p); var c = ((nw.docs[p] || {}).cards || [])[i]; if (!c || !c.items || !c.items.length) return;
    var fav = c.items.filter(function (x) { return x.t && dvFav(x.t, x.lg); }), its = fav.concat(c.items.filter(function (x) { return fav.indexOf(x) < 0; })), a = its[0], key = "day-" + c.k, open = !!dv.open[key];
    var tm = function (x) { return x.t ? nwTeam(x.t, x.lg) : null; };
    var line = function (x) { return x.p + (x.at && x.v ? " Today: " + x.v + ", " + timeText(x.at).replace(" ", "\u00a0") + "." : ""); };
    var pic = function (x) { if (x.y) return el("strong", "td-y", x.y); var t = tm(x), s = el("span", "td-f"); if (/^[a-z]+\/\d+$/.test(x.f || "")) { tdFace(s, x.f.replace("/", "/players/full/"), t); } else if (t) { s.className += " lg"; s.appendChild(teamBadge(t)); } else return null; return s; };
    var row = function (x, top) {
      var r = el("div", "td-r"), m = el("div", "td-m"), f = pic(x); if (f) r.appendChild(f);
      m.appendChild(el(top ? "h4" : "b", null, (top && x.lh) || x.h)); m.appendChild(el("p", null, line(x))); r.appendChild(m);
      if (!top && x.n) { var n = el("span", "td-n"); n.appendChild(el("strong", null, x.n)); n.appendChild(el("em", null, x.u || "")); r.appendChild(n); }
      return r;
    };
    var t0 = tm(a), card = dvCard("td", t0 && t0.c1 ? nlHex(t0.c1) : ""); var hd = a.f || a.y; card.appendChild(dvHead(a.lg, hd && t0, hd && a.t ? dvShort(a.t) : "", c.kind, "gold")); card.appendChild(row(a, true));
    if (open) its.slice(1).forEach(function (x) { card.appendChild(row(x)); });
    if (its.length > 1) { var b = el("button", "dv-runm", open ? "Show less" : "Show " + (its.length - 1) + " more"); b.type = "button"; b.setAttribute("aria-expanded", open ? "true" : "false"); b.addEventListener("click", function () { dv.open[key] = !open; keepScroll(renderNews); }); card.appendChild(b); }
    wrap.appendChild(card);
  }

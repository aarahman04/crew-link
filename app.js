// CrewLink demo: hash-routed static SPA. State kept in localStorage (per browser only).
const KEY = "crewlink-demo-v3";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const now = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

let state = load();
function load() {
  try { return { profile: null, threads: [], posts: [], ...JSON.parse(localStorage.getItem(KEY)) }; }
  catch { return { profile: null, threads: [], posts: [] }; }
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} }

// ?demo=builder or ?demo=provider: open straight into a filled-in demo (for presentations).
const demo = new URLSearchParams(location.search).get("demo");
if (demo === "builder" || demo === "provider") {
  const b = demo === "builder";
  state.profile = b ? { role: demo, trades: ["Labourers", "Masons", "Bar Benders"], city: "Mumbai" } : { role: demo, trades: ["Electricians", "Plumbers"], city: "Hyderabad" };
  const other = b ? PROVIDERS[0] : PROJECTS[4];
  state.threads = [{
    id: "demo-" + demo, otherId: other.id, kind: b ? "p" : "j", name: b ? other.name : other.company, contact: b ? other.owner : "Site manager", city: other.city,
    status: "accepted", request: b ? { crew: { Labourers: 20, Masons: 10, "Bar Benders": 12 }, start: "1 Dec 2026" } : { crew: { Electricians: 15, Plumbers: 8 }, start: "1 Jan 2027" },
    messages: [
      { from: "system", text: `Work order sent for ${b ? 42 : 23} workers` },
      { from: "me", text: b ? "Namaste, we need a crew for our site in Thane. Can you mobilise by 1 December?" : "Namaste, we can supply experienced electricians and plumbers for the hospital block.", time: "10:02" },
      { from: "them", text: b ? "Yes, these workers are free from that date. Our supervisor can visit your site on Thursday." : "Good. Please share ID proofs and safety training details.", time: "10:05" },
      { from: "them", text: "Confirmed from our side.", time: "10:07" },
      { from: "system", text: b ? "Work order accepted. Pay the booking advance to lock the crew." : "Work order accepted. The builder will pay the booking advance." },
    ],
  }];
  save();
  history.replaceState(null, "", location.pathname + (location.hash || "#/find"));
}

const isBuilder = () => state.profile?.role === "builder";
const allProjects = () => [...state.posts, ...PROJECTS];
const total = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);
const tradeList = (obj, hl = []) => Object.entries(obj).map(([t, n]) => `<li class="${hl.includes(t) ? "hl" : ""}"><b>${n}</b> ${esc(t)}</li>`).join("");
const check = `<svg class="tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const verified = (v, label = "Verified") => (v ? `<span class="verified">${check}${label}</span>` : "");

// Match score: share of the viewer's trades the other side covers, plus same-city bonus.
function score(theirTrades, theirCity) {
  const p = state.profile;
  const hit = p.trades.filter((t) => theirTrades.includes(t)).length;
  return Math.min(100, Math.round((hit / p.trades.length) * 80 + (p.city === theirCity ? 20 : 0)));
}

// Booking advance = one day's wages for the whole crew, plus a 2% platform fee (min ₹199) and 18% GST on the fee.
function bill(crew) {
  const wages = Object.entries(crew).map(([t, n]) => ({ t, n, rate: RATES[t] || 900, sub: n * (RATES[t] || 900) }));
  const advance = wages.reduce((a, w) => a + w.sub, 0);
  const fee = Math.max(199, Math.round(advance * 0.02));
  const gst = Math.round(fee * 0.18);
  return { wages, advance, fee, gst, total: advance + fee + gst };
}

/* ---------- views ---------- */
function home() {
  const workers = PROVIDERS.reduce((a, p) => a + total(p.crew), 0);
  const free = PROVIDERS.filter((p) => p.available === "Immediately").concat(PROVIDERS.filter((p) => p.available !== "Immediately")).slice(0, 6);
  return `
  <section class="hero wrap">
    <div class="hero-copy">
      <h1>Find a crew for your site this week.</h1>
      <p class="lead">CrewLink puts builders in touch with labour contractors who have masons, bar benders, electricians and helpers ready to go. Tell us which side you're on.</p>
      <div class="roles">
        <button class="role" data-role="builder"><b>I'm a builder</b><span>I need workers on my site</span></button>
        <button class="role" data-role="provider"><b>I'm a contractor</b><span>I have a crew looking for work</span></button>
      </div>
      <p class="small muted">${PROVIDERS.length} contractors and ${workers.toLocaleString("en-IN")} workers across ${CITIES.length} cities. Free to use.</p>
    </div>
    <figure class="roll" aria-label="Crews free this week">
      <figcaption><span class="hand">Free this week</span><span class="muted small">${new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span></figcaption>
      <table>
        <thead><tr><th>Contractor</th><th>City</th><th class="num">Workers</th><th>From</th></tr></thead>
        <tbody>${free.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.city}</td><td class="num">${total(p.crew)}</td><td class="hand">${p.available === "Immediately" ? "today" : esc(p.available.replace("From ", ""))}</td></tr>`).join("")}</tbody>
      </table>
    </figure>
  </section>
  <section class="how wrap">
    <h2>How a booking works</h2>
    <ol class="steps">
      <li><b>Say what you need</b><span>Pick trades and your city. Contractors do the same for the crew they have.</span></li>
      <li><b>See who fits</b><span>Matches are ranked by how many of your trades they cover and whether they're local.</span></li>
      <li><b>Send a work order</b><span>Headcount for each trade and a start date, so both sides agree on the same numbers.</span></li>
      <li><b>Talk, then pay the advance</b><span>Settle details in chat. Paying one day's wages up front locks the crew.</span></li>
    </ol>
  </section>`;
}

function setup(role) {
  const b = role === "builder";
  const p = state.profile?.role === role ? state.profile : { trades: [], city: "" };
  return `<div class="wrap narrow page">
    <a class="back" href="#/">Back</a>
    <h1>${b ? "Which workers do you need?" : "Which workers do you have?"}</h1>
    <form id="setup">
      <fieldset><legend>Trades <span class="muted">(pick all that apply)</span></legend>
      <div class="picks" id="tradePick">${TRADES.map((t) => `<button type="button" class="pick ${p.trades.includes(t) ? "on" : ""}" data-pick="${esc(t)}" aria-pressed="${p.trades.includes(t)}">${esc(t)}</button>`).join("")}</div></fieldset>
      <fieldset><legend>City</legend>
      <div class="picks" id="cityPick">${CITIES.map((c) => `<button type="button" class="pick ${c === p.city ? "on" : ""}" data-city="${c}" aria-pressed="${c === p.city}">${c}</button>`).join("")}</div></fieldset>
      <button class="btn">Show matches</button>
    </form></div>`;
}

function listing() {
  const b = isBuilder();
  const items = (b ? PROVIDERS : allProjects()).map((x) => {
    const trades = Object.keys(b ? x.crew : x.needs);
    return { x, trades, s: score(trades, x.city) };
  }).sort((a, c) => c.s - a.s);
  const post = state.justPosted && b ? state.posts.find((p) => p.id === state.justPosted) : null;
  state.justPosted = null;
  return `<div class="wrap page">
    ${post ? `<p class="note">“${esc(post.title)}” is posted. Contractors who match it are listed below.</p>` : ""}
    <div class="list-head">
      <div><h1>${b ? "Contractors for your site" : "Sites that need your crew"}</h1>
      <p class="muted">${esc(state.profile.trades.join(", "))} in ${esc(state.profile.city)}. <a href="#/setup/${state.profile.role}">Change</a></p></div>
      <div class="filters">
        <input id="q" type="search" placeholder="Search by name, trade or city" aria-label="Search">
        <select id="fCity" aria-label="City"><option value="">All cities</option>${CITIES.map((c) => `<option>${c}</option>`).join("")}</select>
        <label class="toggle"><input type="checkbox" id="fVer"> Verified only</label>
      </div>
    </div>
    <ul class="rows" id="results">${items.map(({ x, trades, s }) => row(x, trades, s, b)).join("")}</ul>
  </div>`;
}

function row(x, trades, s, b) {
  const href = `#/${b ? "p" : "j"}/${x.id}`;
  return `<li class="row" data-search="${esc([b ? x.name : x.title, b ? "" : x.company, x.city, ...trades].join(" ").toLowerCase())}" data-city="${x.city}" data-ver="${x.verified}">
    <div class="who">
      <h3><a href="${href}" class="stretch">${esc(b ? x.name : x.title)}</a></h3>
      <p class="meta">${b ? `${x.city}, ${x.rating} ★ from ${x.jobs} jobs` : `${esc(x.company)}, ${x.city}`} ${verified(x.verified)}${x.mine ? ` <span class="new">new</span>` : ""}</p>
    </div>
    <ul class="trades">${tradeList(b ? x.crew : x.needs, state.profile.trades)}</ul>
    <div class="fit" title="${s}% match"><span class="fit-bar"><i style="width:${s}%"></i></span><b>${s}%</b> fit</div>
    <div class="when">${b ? `${total(x.crew)} workers<br><span class="muted">${esc(x.available)}</span>` : `${total(x.needs)} needed<br><span class="muted">from ${esc(x.start)}</span>`}</div>
    <button class="btn small" data-request="${x.id}">${b ? "Send work order" : "Offer crew"}</button>
  </li>`;
}

function crewTable(obj) {
  const max = Math.max(...Object.values(obj));
  return `<table class="tally">${Object.entries(obj).map(([t, n]) => `<tr><th>${esc(t)}</th><td class="bar"><i style="width:${(n / max) * 100}%"></i></td><td class="num">${n}</td></tr>`).join("")}
    <tr class="sum"><th>Total</th><td></td><td class="num">${total(obj)}</td></tr></table>`;
}

function provider(p) {
  return `<div class="wrap page"><a class="back" href="#/find">All matches</a><div class="detail">
    <article>
      <h1>${esc(p.name)}</h1>
      <p class="muted">Run by ${esc(p.owner)} since ${p.since}. ${verified(p.verified, "Documents verified")}</p>
      <p class="bio">${esc(p.bio)}</p>
      <h2>Workforce</h2>
      ${crewTable(p.crew)}
      <h2>What builders say <span class="muted">${p.rating} ★ from ${p.jobs} jobs</span></h2>
      ${p.reviews.map(([who, r, text]) => `<blockquote class="review"><p>${esc(text)}</p><cite>${esc(who)}, ${r}/5</cite></blockquote>`).join("")}
    </article>
    <aside class="side">
      <dl><dt>Based in</dt><dd>${p.city}</dd><dt>Day rates</dt><dd>${esc(p.rate)}</dd><dt>Free from</dt><dd>${esc(p.available)}</dd><dt>Usually replies</dt><dd>within 2 hours</dd></dl>
      <button class="btn wide" data-request="${p.id}">Send work order</button>
    </aside></div></div>`;
}

function project(j) {
  return `<div class="wrap page"><a class="back" href="#/find">All matches</a><div class="detail">
    <article>
      <h1>${esc(j.title)}</h1>
      <p class="muted">Posted by ${esc(j.company)}. ${verified(j.verified, "Verified builder")}</p>
      <p class="bio">${esc(j.desc)}</p>
      <h2>Crew needed</h2>
      ${crewTable(j.needs)}
    </article>
    <aside class="side">
      <dl><dt>City</dt><dd>${j.city}</dd><dt>Starts</dt><dd>${esc(j.start)}</dd><dt>Duration</dt><dd>${esc(j.duration)}</dd><dt>Pay</dt><dd>${esc(j.budget)}</dd></dl>
      <button class="btn wide" data-request="${j.id}">Offer my crew</button>
    </aside></div></div>`;
}

function postForm() {
  return `<div class="wrap narrow page">
    <a class="back" href="#/find">Back</a>
    <h1>Post a requirement</h1>
    <p class="muted">Contractors in your city will see it and can offer their crew.</p>
    <form id="post" class="slip">
      <label class="field">Project<input name="title" required placeholder="G+7 apartment, Andheri West"></label>
      <label class="field">Company<input name="company" required placeholder="Horizon Builders"></label>
      <div class="two">
        <label class="field">City<select name="city">${CITIES.map((c) => `<option ${c === state.profile.city ? "selected" : ""}>${c}</option>`).join("")}</select></label>
        <label class="field">Start date<input name="start" type="date" required value="2026-12-15"></label>
      </div>
      <fieldset><legend>Workers needed</legend>
      <div class="counts">${state.profile.trades.map((t) => `<label>${esc(t)}<input type="number" min="0" max="999" value="10" data-trade="${esc(t)}"></label>`).join("")}</div></fieldset>
      <label class="field">Pay per day<input name="budget" placeholder="₹800–1,500"></label>
      <button class="btn">Post requirement</button>
    </form></div>`;
}

// Short work-order number derived from the thread id, so it stays the same on every render.
const woNo = (id) => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9000, 7) + 1000;

function workOrder(t, compact) {
  const stamp = t.paid ? "Paid" : t.status === "accepted" ? "Accepted" : "";
  return `<div class="order ${compact ? "compact" : ""}">
    <div class="order-top"><span>Work order</span><span class="muted">No. ${woNo(t.id)}</span></div>
    <p>${Object.entries(t.request.crew).map(([k, n]) => `<span class="hand">${n}</span> ${esc(k)}`).join(", ")}, from <span class="hand">${esc(t.request.start)}</span></p>
    ${stamp ? `<span class="stamp ${t.paid ? "paid" : ""}" aria-label="${stamp}">${stamp}</span>` : `<span class="pending">Waiting for reply</span>`}
  </div>`;
}

function inbox(id) {
  if (!state.threads.length) return `<div class="wrap page"><h1>Chats</h1><div class="empty"><p>No conversations yet. Send a work order to a match and the chat starts here.</p><a class="btn" href="#/find">Browse matches</a></div></div>`;
  const t = state.threads.find((x) => x.id === id) || state.threads[0];
  const canPay = t.kind === "p" && t.status === "accepted" && !t.paid;
  return `<div class="wrap page"><h1 class="sr-only">Chats</h1>
  <div class="inbox ${id ? "open" : ""}">
    <nav class="threads" aria-label="Conversations">${state.threads.map((x) => `<a class="thread ${x.id === t.id ? "on" : ""}" href="#/inbox/${x.id}">
      <b>${esc(x.name)}</b><span class="state ${x.paid ? "paid" : x.status}">${x.paid ? "paid" : x.status}</span>
      <small>${esc(x.messages.at(-1).text)}</small></a>`).join("")}</nav>
    <section class="chat">
      <header class="chat-head"><a class="back-chat" href="#/inbox" aria-label="All chats">‹</a>
        <div class="grow"><b>${esc(t.name)}</b><div class="muted small">${esc(t.contact)}, ${esc(t.city)}</div></div>
        <a class="link" href="#/${t.kind}/${t.otherId}">Profile</a></header>
      <div class="chat-order">${workOrder(t, true)}${canPay ? `<a class="btn small" href="#/pay/${t.id}">Pay advance</a>` : t.paid ? `<a class="link" href="#/pay/${t.id}">Receipt</a>` : ""}</div>
      <div class="messages" id="msgs">${t.messages.map(msg).join("")}${t.typing ? `<div class="msg them typing" aria-label="typing"><i></i><i></i><i></i></div>` : ""}</div>
      <div class="quick">${["Share site address", "Send rate card", "Fix a site visit"].map((q) => `<button class="q" data-quick="${q}">${q}</button>`).join("")}</div>
      <form class="composer" id="composer" data-id="${t.id}"><input name="m" placeholder="Message" autocomplete="off" aria-label="Message"><button class="btn small">Send</button></form>
    </section>
  </div></div>`;
}
const msg = (m) => `<div class="msg ${m.from}">${esc(m.text)}${m.from !== "system" ? `<time>${m.time}</time>` : ""}</div>`;

function pay(id) {
  const t = state.threads.find((x) => x.id === id);
  if (!t) return inbox();
  const b = bill(t.request.crew);
  const lines = `${b.wages.map((w) => `<tr><td>${w.n} ${esc(w.t)} × ${inr(w.rate)}</td><td class="num">${inr(w.sub)}</td></tr>`).join("")}
    <tr><td>Platform fee (2%)</td><td class="num">${inr(b.fee)}</td></tr><tr><td>GST on fee (18%)</td><td class="num">${inr(b.gst)}</td></tr>
    <tr class="sum"><td>Total</td><td class="num">${inr(b.total)}</td></tr>`;
  if (t.paid) return `<div class="wrap narrow page"><a class="back" href="#/inbox/${t.id}">Back to chat</a>
    <div class="slip receipt">
      <span class="stamp paid big">Paid</span>
      <h1>Crew booked</h1>
      <p>${esc(t.name)} will send ${total(t.request.crew)} workers from ${esc(t.request.start)}.</p>
      <dl><dt>Booking ID</dt><dd>${esc(t.paid.ref)}</dd><dt>Paid with</dt><dd>${esc(t.paid.method)}</dd><dt>Date</dt><dd>${esc(t.paid.at)}</dd></dl>
      <table class="bill">${lines}</table>
      <p class="small muted">The advance is adjusted against the first week's wages. This is a demo: no money was moved.</p>
      <a class="btn" href="#/inbox/${t.id}">Back to chat</a>
    </div></div>`;
  return `<div class="wrap page"><a class="back" href="#/inbox/${t.id}">Back to chat</a>
    <h1>Pay booking advance</h1>
    <p class="muted">One day's wages for the crew, paid up front, locks the booking with ${esc(t.name)}.</p>
    <div class="pay">
      <div class="slip">${workOrder(t)}<table class="bill">${lines}</table></div>
      <form id="payForm" data-id="${t.id}" class="methods">
        <fieldset><legend>Pay with</legend>
        <label class="method"><input type="radio" name="m" value="UPI" checked><span><b>UPI</b><small>Scan with any UPI app</small></span></label>
        <div class="method-body" data-for="UPI">${qr()}<p class="small">crewlink@demoupi</p></div>
        <label class="method"><input type="radio" name="m" value="Card"><span><b>Debit or credit card</b><small>Demo card, no details needed</small></span></label>
        <label class="method"><input type="radio" name="m" value="Net banking"><span><b>Net banking</b><small>All major banks</small></span></label>
        </fieldset>
        <button class="btn wide" id="payBtn">Pay ${inr(b.total)}</button>
        <p class="small muted">Demo payment. No real money is charged.</p>
      </form>
    </div></div>`;
}

// Decorative QR-like grid for the demo UPI option (not a scannable code).
function qr() {
  let seed = 7, cells = "";
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) {
    const finder = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
    const on = finder ? (x % 14 === 0 || x % 14 === 6 || y % 14 === 0 || y % 14 === 6 || ((x % 14) > 1 && (x % 14) < 5 && (y % 14) > 1 && (y % 14) < 5)) : rnd() > 0.55;
    if (on) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg class="qr" viewBox="-1 -1 23 23" role="img" aria-label="UPI QR code (demo)">${cells}</svg>`;
}

/* ---------- request modal ---------- */
function openRequest(id) {
  const b = isBuilder();
  const other = b ? PROVIDERS.find((p) => p.id === id) : allProjects().find((j) => j.id === id);
  const theirs = b ? other.crew : other.needs;
  const shared = Object.keys(theirs).filter((t) => state.profile.trades.includes(t));
  const rows = (shared.length ? shared : Object.keys(theirs)).map((t) => `<label>${esc(t)} <small class="muted">${b ? "has" : "needs"} ${theirs[t]}</small><input type="number" min="0" max="${theirs[t]}" value="${Math.min(theirs[t], 10)}" data-trade="${esc(t)}"></label>`).join("");
  const m = $("#modal");
  m.innerHTML = `<form class="slip modal-box" id="reqForm" role="dialog" aria-modal="true" aria-labelledby="reqTitle">
    <div class="order-top"><span id="reqTitle">${b ? "Work order" : "Crew offer"}</span><span class="muted">to ${esc(b ? other.name : other.company)}</span></div>
    <fieldset><legend>Workers</legend><div class="counts">${rows}</div></fieldset>
    <label class="field">Start date<input name="start" type="date" required value="2026-12-01"></label>
    <label class="field">Note<textarea name="note" rows="3">${b ? `Namaste, we need a crew for our site in ${state.profile.city}. Can you mobilise by the start date?` : `Namaste, we can supply experienced workers for this project. Happy to share ID proofs and past work.`}</textarea></label>
    <div class="modal-actions"><button type="button" class="btn ghost small" data-close>Cancel</button><button class="btn small">${b ? "Send work order" : "Send offer"}</button></div>
  </form>`;
  m.hidden = false;
  requestAnimationFrame(() => m.classList.add("show"));
  $("input", m).focus();
  $("#reqForm").onsubmit = (e) => {
    e.preventDefault();
    const f = e.target, crew = {};
    $$("[data-trade]", f).forEach((i) => { if (+i.value > 0) crew[i.dataset.trade] = +i.value; });
    if (!Object.keys(crew).length) return toast("Add at least one worker");
    const t = {
      id: "t" + Date.now(), otherId: other.id, kind: b ? "p" : "j",
      name: b ? other.name : other.company, contact: b ? other.owner : "Site manager", city: other.city,
      status: "pending", request: { crew, start: new Date(f.start.value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) },
      messages: [{ from: "system", text: `${b ? "Work order" : "Offer"} sent for ${total(crew)} workers` }, { from: "me", text: f.note.value, time: now() }],
    };
    state.threads.unshift(t); save(); closeModal();
    toast(b ? "Work order sent" : "Offer sent");
    go("#/inbox/" + t.id);
    simulateReply(t.id);
  };
}
function closeModal() {
  const m = $("#modal");
  m.classList.remove("show");
  setTimeout(() => { m.hidden = true; m.innerHTML = ""; }, reduceMotion ? 0 : 180);
}

// Demo-only: fake the other side replying and accepting so the flow can be shown end-to-end.
async function simulateReply(id) {
  const th = () => state.threads.find((x) => x.id === id);
  const b = th().kind === "p";
  const lines = b ? ["Yes, these workers are free from that date. Our supervisor can visit your site this week."] : ["Your crew looks like a good fit. Can you share ID proofs and safety training details?"];
  for (const text of [...lines, null]) {
    await wait(1000); setTyping(id, true);
    await wait(1500); setTyping(id, false);
    if (text) th().messages.push({ from: "them", text, time: now() });
    else {
      th().status = "accepted";
      th().messages.push({ from: "them", text: "Confirmed from our side.", time: now() },
        { from: "system", text: b ? "Work order accepted. Pay the booking advance to lock the crew." : "Offer accepted. The builder will pay the booking advance." });
    }
    save(); refreshChat(id);
    if (!location.hash.includes(id)) toast(`New message from ${th().name}`);
  }
}
function setTyping(id, on) { const t = state.threads.find((x) => x.id === id); t.typing = on; refreshChat(id); }
// Update only the chat parts (not the whole page) so the composer keeps focus and typed text.
function refreshChat(id) {
  nav();
  if ($("#composer")?.dataset.id !== id) { if (location.hash === "#/inbox") render(); return; }
  const tmp = document.createElement("div"); tmp.innerHTML = inbox(id);
  for (const sel of [".threads", ".chat-order"]) $(sel).replaceWith($(sel, tmp));
  const msgs = $("#msgs"), key = (el) => el.className.replace(" seen", "") + el.textContent;
  const old = new Set([...msgs.children].map(key));
  msgs.innerHTML = $("#msgs", tmp).innerHTML;
  [...msgs.children].forEach((el) => { if (old.has(key(el))) el.classList.add("seen"); }); // only new bubbles animate
  msgs.scrollTo({ top: msgs.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
}

function toast(text) {
  const el = document.createElement("div"); el.className = "toast"; el.textContent = text; el.setAttribute("role", "status");
  document.body.append(el); setTimeout(() => el.classList.add("out"), 2300); setTimeout(() => el.remove(), 2700);
}

/* ---------- router ---------- */
function nav() {
  const r = location.hash, n = state.threads.length;
  $("#nav").innerHTML = state.profile
    ? `<a href="#/find" class="${r.startsWith("#/find") ? "on" : ""}">${isBuilder() ? "Find crews" : "Find sites"}</a>
       ${isBuilder() ? `<a href="#/post" class="${r === "#/post" ? "on" : ""}">Post a job</a>` : ""}
       <a href="#/inbox" class="${r.startsWith("#/inbox") || r.startsWith("#/pay") ? "on" : ""}">Chats${n ? ` <span class="count">${n}</span>` : ""}</a>
       <a href="#/" data-switch class="switch" title="Switch between builder and contractor">Switch role</a>`
    : `<a href="#/setup/builder">For builders</a><a href="#/setup/provider">For contractors</a>`;
}

function go(hash) { location.hash = hash; }

function render() {
  const [, route, id] = location.hash.split("/");
  if (route && route !== "setup" && !state.profile) return go("#/");
  const views = {
    setup: () => setup(id === "provider" ? "provider" : "builder"),
    find: listing,
    post: () => (isBuilder() ? postForm() : listing()),
    p: () => provider(PROVIDERS.find((x) => x.id === id) || PROVIDERS[0]),
    j: () => project(allProjects().find((x) => x.id === id) || PROJECTS[0]),
    inbox: () => inbox(id),
    pay: () => pay(id),
  };
  $("#app").innerHTML = (views[route] || home)();
  document.body.dataset.route = route || "home";
  nav();
  const msgs = $("#msgs"); if (msgs) { $$(".msg", msgs).forEach((el) => el.classList.add("seen")); msgs.scrollTop = msgs.scrollHeight; }
  window.scrollTo(0, 0);
}

/* ---------- events ---------- */
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-role],[data-pick],[data-city],[data-request],[data-close],[data-switch],[data-quick]");
  if (!el) return;
  const d = el.dataset;
  if (d.role) go("#/setup/" + d.role);
  else if (d.pick) { el.classList.toggle("on"); el.setAttribute("aria-pressed", el.classList.contains("on")); }
  else if (d.city && el.closest("#cityPick")) { $$("#cityPick .pick").forEach((c) => { c.classList.toggle("on", c === el); c.setAttribute("aria-pressed", c === el); }); }
  else if (d.request) { e.preventDefault(); openRequest(d.request); }
  else if ("close" in d) closeModal();
  else if ("switch" in d) { state.profile = null; save(); }
  else if (d.quick) { const i = $("#composer input"); i.value = d.quick; i.focus(); }
});
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });
document.addEventListener("change", (e) => {
  if (e.target.name === "m" && e.target.closest("#payForm")) $$(".method-body").forEach((b) => (b.hidden = b.dataset.for !== e.target.value));
});

document.addEventListener("submit", async (e) => {
  const f = e.target;
  if (f.id === "setup") {
    e.preventDefault();
    const trades = $$("#tradePick .on").map((b) => b.dataset.pick);
    const city = $("#cityPick .on")?.dataset.city;
    if (!trades.length) return toast("Pick at least one trade");
    if (!city) return toast("Pick your city");
    state.profile = { role: location.hash.split("/")[2] === "provider" ? "provider" : "builder", trades, city };
    save(); go("#/find");
  } else if (f.id === "post") {
    e.preventDefault();
    const needs = {};
    $$("[data-trade]", f).forEach((i) => { if (+i.value > 0) needs[i.dataset.trade] = +i.value; });
    if (!Object.keys(needs).length) return toast("Add at least one worker");
    const p = { id: "u" + Date.now(), mine: true, company: f.company.value.trim(), title: f.title.value.trim(), city: f.city.value, verified: false,
      start: new Date(f.start.value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), duration: "Not given", budget: f.budget.value.trim() || "To be discussed", needs, desc: "Posted on CrewLink." };
    state.posts.unshift(p); state.justPosted = p.id; save(); go("#/find");
  } else if (f.id === "composer") {
    e.preventDefault();
    const text = f.m.value.trim();
    if (!text) return;
    state.threads.find((x) => x.id === f.dataset.id).messages.push({ from: "me", text, time: now() });
    save(); f.m.value = ""; refreshChat(f.dataset.id);
  } else if (f.id === "payForm") {
    e.preventDefault();
    const t = state.threads.find((x) => x.id === f.dataset.id);
    const btn = $("#payBtn"); btn.disabled = true; btn.textContent = "Processing payment…";
    await wait(reduceMotion ? 200 : 1600);
    const b = bill(t.request.crew);
    t.paid = { ref: "CL-" + Date.now().toString(36).slice(-6).toUpperCase(), method: f.m.value, at: new Date().toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }), amount: b.total };
    t.messages.push({ from: "system", text: `Advance of ${inr(b.total)} paid. Booking ${t.paid.ref} confirmed.` });
    save(); render();
  }
});

document.addEventListener("input", (e) => {
  if (!["q", "fCity", "fVer"].includes(e.target.id)) return;
  const q = $("#q").value.toLowerCase().trim(), c = $("#fCity").value, v = $("#fVer").checked;
  let shown = 0;
  $$("#results .row").forEach((el) => {
    const ok = el.dataset.search.includes(q) && (!c || el.dataset.city === c) && (!v || el.dataset.ver === "true");
    el.hidden = !ok; shown += ok;
  });
  $("#results .empty")?.remove();
  if (!shown) $("#results").insertAdjacentHTML("beforeend", `<li class="empty">Nothing matches. Try another city or clear the search.</li>`);
});

window.addEventListener("hashchange", render);
render();

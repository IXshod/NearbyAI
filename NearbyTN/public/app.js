/* NearbyTN — chat-first client. Live map results, Groq answers, booking receipts. */

const EXAMPLES = {
  en: [
    "Padel club near La Marsa",
    "Nightclub open tonight in Tunis",
    "Running event this weekend",
    "Seafood restaurant within 5 km",
  ],
  fr: [
    "Club de padel près de La Marsa",
    "Boîte de nuit ouverte ce soir à Tunis",
    "Course à pied ce week-end",
    "Restaurant de poisson à 5 km",
  ],
  ar: [
    "نادي بادل قرب المرسى",
    "ملهى ليلي مفتوح الليلة في تونس",
    "سباق جري نهاية الأسبوع",
    "مطعم أسماك على 5 كلم",
  ],
};

const LOCALES = { en: "en-GB", fr: "fr-FR", ar: "ar-TN-u-nu-latn" };
const STORAGE = {
  chats: "nearbytn.chats.v2",
  lang: "nearbytn.lang",
  city: "nearbytn.city",
};

const state = {
  lang: localStorage.getItem(STORAGE.lang) || "en",
  meta: null,
  chats: [],
  activeId: null,
  city: localStorage.getItem(STORAGE.city) || "tunis_centre",
  location: null,
  googleKey: sessionStorage.getItem("nearbytn.googleKey") || "",
  placeIndex: new Map(),
  streaming: false,
  map: null,
  markers: null,
  markerById: new Map(),
  mapClosedByUser: false,
  booking: null,
};

const el = (id) => document.getElementById(id);
const strings = () => state.meta?.strings ?? {};

function s(key, vars) {
  let text = strings()[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
  ));
}

function num(value, options) {
  return new Intl.NumberFormat(LOCALES[state.lang], options ?? {}).format(value);
}

function rating(value) {
  return num(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function distance(km) {
  if (km === null || km === undefined || !Number.isFinite(km)) return "";
  if (km < 1) return state.lang === "ar" ? `${num(Math.round((km * 1000) / 10) * 10)} م` : `${num(Math.round((km * 1000) / 10) * 10)} m`;
  const digits = km < 10 ? 1 : 0;
  const value = num(km, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return state.lang === "ar" ? `${value} كم` : `${value} km`;
}

function dateText(iso) {
  return new Intl.DateTimeFormat(LOCALES[state.lang], {
    timeZone: "Africa/Tunis",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(iso));
}

function clockText(iso) {
  return new Intl.DateTimeFormat(LOCALES[state.lang], {
    timeZone: "Africa/Tunis",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

function listsText(iso) {
  return new Intl.DateTimeFormat(LOCALES[state.lang], { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

function fullDate(iso) {
  return new Intl.DateTimeFormat(LOCALES[state.lang], {
    timeZone: "Africa/Tunis",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

function mapsUrl(place) {
  return `https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lon}`;
}

/* ---------------- boot ---------------- */

async function loadMeta(lang) {
  const response = await fetch(`/api/meta?lang=${lang}`);
  if (!response.ok) throw new Error("meta failed");
  state.meta = await response.json();
  document.documentElement.lang = lang;
  document.documentElement.dir = state.meta.dir;
  document.title = `${s("app.title")} — ${s("app.tagline")}`;
  renderStatic();
}

function renderStatic() {
  el("app-title").textContent = s("app.title");
  el("app-tagline").textContent = s("app.tagline");
  el("new-chat-label").textContent = s("sidebar.new");
  el("chats-label").textContent = s("sidebar.chats");
  el("settings-label").textContent = s("sidebar.settings");
  el("google-key-label").textContent = s("sidebar.googleKey");
  el("google-key-hint").textContent = s("sidebar.googleKeyHint");
  el("google-key").value = state.googleKey;
  el("model-badge").textContent = state.meta.llmEnabled ? state.meta.llmModel : "no Groq key";
  el("area-label").textContent = s("chat.area");
  el("locate").textContent = state.location ? s("location.using") : s("location.use");
  el("location-status").textContent = "";
  el("map-toggle").textContent = s("map.show");
  el("map-title").textContent = s("map.panelTitle");
  el("map-hint").textContent = s("map.hint");
  el("map-close").setAttribute("aria-label", s("map.close"));
  el("sidebar-open").setAttribute("aria-label", s("sidebar.chats"));
  el("sidebar-close").setAttribute("aria-label", s("chat.close"));
  el("chat-input").placeholder = s("chat.placeholder");
  el("chat-input").setAttribute("aria-label", s("chat.placeholder"));
  el("send").setAttribute("aria-label", s("chat.send"));
  el("composer-note").textContent = s("footer.live");
  el("welcome-title").textContent = s("chat.welcomeTitle");
  el("welcome-body").textContent = s("chat.welcomeBody");
  el("welcome-live").textContent = s("footer.live");
  el("booking-title").textContent = s("booking.title");
  el("booking-name-label").textContent = s("booking.name");
  el("booking-phone-label").textContent = s("booking.phone");
  el("booking-people-label").textContent = s("booking.people");
  el("booking-note-label").textContent = s("booking.note");
  el("booking-submit").textContent = s("booking.request");
  el("booking-legal").textContent = s("receipt.legal");
  el("booking-close").setAttribute("aria-label", s("booking.close"));
  el("receipt-title").textContent = s("receipt.title");
  el("receipt-print").textContent = s("receipt.print");
  el("receipt-close").textContent = s("receipt.done");
  renderLangSwitch();
  renderCitySelect();
  renderSuggestions();
  renderChats();
  renderThread();
}

function renderLangSwitch() {
  const labels = { en: "EN", fr: "FR", ar: "AR" };
  el("lang-switch").innerHTML = Object.keys(labels)
    .map((lang) => `<button type="button" data-lang="${lang}" aria-pressed="${lang === state.lang}">${labels[lang]}</button>`)
    .join("");
}

function renderCitySelect() {
  const select = el("city-select");
  select.innerHTML = (state.meta?.cities ?? [])
    .map((city) => `<option value="${esc(city.key)}">${esc(city.label)}</option>`)
    .join("");
  select.value = state.city;
}

function renderSuggestions() {
  const list = EXAMPLES[state.lang] ?? EXAMPLES.en;
  el("suggestions").innerHTML = list
    .map((text) => `<button type="button" class="suggestion" data-suggestion="${esc(text)}">${esc(text)}</button>`)
    .join("");
}

/* ---------------- chats ---------------- */

function loadChats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE.chats) || "[]");
    if (Array.isArray(raw)) {
      state.chats = raw.filter((chat) => chat && typeof chat.id === "string" && Array.isArray(chat.messages));
    }
  } catch {
    state.chats = [];
  }
  const seen = new Map();
  for (const chat of state.chats) {
    for (const message of chat.messages) {
      for (const item of message.places ?? []) seen.set(item.place.id, item);
    }
  }
  state.placeIndex = seen;
  state.activeId = state.chats[0]?.id ?? null;
}

function saveChats() {
  try {
    localStorage.setItem(STORAGE.chats, JSON.stringify(state.chats.slice(0, 40)));
  } catch {
    /* Storage may be full or blocked. The chat still works for this session. */
  }
}

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function activeChat() {
  return state.chats.find((chat) => chat.id === state.activeId) ?? null;
}

function ensureChat() {
  const current = activeChat();
  if (current) return current;
  const chat = { id: uid(), title: s("chat.untitled"), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] };
  state.chats.unshift(chat);
  state.activeId = chat.id;
  saveChats();
  return chat;
}

function bump(chat) {
  chat.updatedAt = new Date().toISOString();
  state.chats = [chat, ...state.chats.filter((item) => item.id !== chat.id)];
  saveChats();
}

function truncate(text, length) {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean;
}

function newChat() {
  if (state.streaming) return;
  state.activeId = null;
  renderChats();
  renderThread();
  closeSidebar();
  el("chat-input").focus();
}

function openChat(id) {
  if (state.streaming) return;
  state.activeId = id;
  renderChats();
  renderThread();
  closeSidebar();
}

function deleteChat(id) {
  if (state.streaming) return;
  state.chats = state.chats.filter((chat) => chat.id !== id);
  if (state.activeId === id) state.activeId = state.chats[0]?.id ?? null;
  saveChats();
  renderChats();
  renderThread();
}

function renderChats() {
  const list = el("chat-list");
  if (!state.chats.length) {
    list.innerHTML = `<p class="side-empty">${esc(s("sidebar.empty"))}</p>`;
    return;
  }
  list.innerHTML = state.chats
    .map(
      (chat) => `
      <div class="chat-item ${chat.id === state.activeId ? "active" : ""}" role="button" tabindex="0" data-chat="${esc(chat.id)}">
        <span class="name">${esc(chat.title || s("chat.untitled"))}</span>
        <span class="when">${esc(listsText(chat.updatedAt))}</span>
        <button type="button" class="del" data-del="${esc(chat.id)}" aria-label="${esc(s("booking.close"))}">✕</button>
      </div>`,
    )
    .join("");
}

/* ---------------- thread ---------------- */

function renderThread() {
  const chat = activeChat();
  const thread = el("thread");
  const welcome = el("welcome");
  const hasMessages = Boolean(chat && chat.messages.length > 0);
  welcome.classList.toggle("hidden", hasMessages);

  if (!hasMessages) {
    thread.innerHTML = "";
    return;
  }

  thread.innerHTML = chat.messages.map(messageHtml).join("");
  scrollThread();
}

function messageHtml(message) {
  if (message.role === "user") {
    return `<div class="msg user"><div class="bubble">${esc(message.content)}</div></div>`;
  }

  const typing = message.pending && !message.content
    ? `<span class="typing" aria-hidden="true"><span></span><span></span><span></span></span>`
    : "";
  const caret = message.pending && message.content ? `<span class="caret" aria-hidden="true"></span>` : "";
  const error = message.error
    ? `<div class="msg-error">${esc(errorText(message.error))}<button type="button" class="btn ghost tiny" data-retry="${esc(message.id)}">${esc(s("chat.retry"))}</button></div>`
    : "";

  return `
    <div class="msg assistant">
      <span class="avatar" aria-hidden="true">N</span>
      <div class="msg-main">
        <div class="bubble"><span class="msg-text" data-msg-text="${esc(message.id)}">${esc(message.content || "")}</span>${typing}${caret}</div>
        ${resultsHtml(message)}
        ${error}
        ${message.mode ? `<div class="msg-foot"><span class="chip-live">${esc(modeLabel(message.mode))}</span><span>${esc(s("footer.live"))}</span></div>` : ""}
      </div>
    </div>`;
}

function modeLabel(mode) {
  if (mode === "google") return s("chat.liveGoogle");
  if (mode === "osm") return s("chat.liveOsm");
  return s("chat.demoData");
}

function errorText(code) {
  if (code === "nokey") return s("chat.errorKey");
  if (code === "http" || code === "network" || code === "empty") return s("chat.errorAi");
  return s("chat.errorServer");
}

function liveErrorText(code) {
  if (code === "nokey") return s("live.nokey");
  if (code === "key") return s("live.errorKey");
  if (code === "network") return s("live.errorNetwork");
  return s("live.errorQuota");
}

function resultsHtml(message) {
  const places = message.places ?? [];
  const events = message.events ?? [];
  if (!places.length && !events.length) {
    return message.liveError ? `<p class="warn">${esc(liveErrorText(message.liveError))}</p>` : "";
  }
  const cards = [...places.map(placeCard), ...events.map(eventCard)].join("");
  const warn = message.liveError ? `<p class="warn">${esc(liveErrorText(message.liveError))}</p>` : "";
  return `<div class="results">${cards}</div>${warn}`;
}

function statusText(status) {
  if (!status) return "";
  const hours = status.note?.[state.lang] ?? "";
  if (status.unknown) {
    return `<span class="muted">${esc(hours ? s("cards.hoursText", { hours }) : s("cards.hoursUnknown"))}</span>`;
  }
  if (status.open) {
    const until = status.closesAt ? ` · ${s("cards.closesAt", { time: status.closesAt })}` : "";
    return `<span class="open-badge">${esc(`${s("cards.open")}${until}`)}</span>`;
  }
  return `<span class="closed-badge">${esc(s("cards.closed"))}</span>`;
}

function ratingFacts(value, reviews) {
  if (!value) return `<span class="muted">${esc(s("cards.ratingNone"))}</span>`;
  return `<span class="star">★ ${esc(rating(value))}</span><span class="muted">${esc(
    reviews ? s("cards.reviews", { n: num(reviews) }) : "",
  )}</span>`;
}

function bookingActions(kind, id, name, booking) {
  const mode = booking?.mode === "website" && booking.url ? "website" : "inapp";
  if (mode === "website") {
    return `<a class="btn primary" href="${esc(booking.url)}" target="_blank" rel="noopener">${esc(
      s("cards.official"),
    )} ↗</a><p class="booking-note">${esc(s("cards.officialHint"))}</p>`;
  }
  return `<button type="button" class="btn primary" data-book-kind="${esc(kind)}" data-book-id="${esc(
    id,
  )}" data-book-name="${esc(name)}">${esc(s("cards.inApp"))}</button><p class="booking-note">${esc(
    s("cards.noWebsite"),
  )}</p>`;
}

function sourceBadge(source) {
  if (source === "google") return `<span class="badge live">${esc(s("chat.liveGoogle"))}</span>`;
  if (source === "osm") return `<span class="badge live">${esc(s("chat.liveOsm"))}</span>`;
  return `<span class="badge sample">${esc(s("chat.demoData"))}</span>`;
}

function placeCard(item) {
  const place = item.place;
  const name = place.name?.[state.lang] ?? place.name?.en ?? "";
  const category = (state.meta.categories ?? []).find((entry) => entry.key === place.category)?.label ?? place.category;
  const dist = distance(item.distanceKm);
  const actions = [
    bookingActions("place", place.id, name, item.booking),
    `<button type="button" class="btn ghost" data-focus-id="${esc(place.id)}">${esc(s("cards.map"))}</button>`,
    `<a class="btn ghost" href="${esc(mapsUrl(place))}" target="_blank" rel="noopener">${esc(s("cards.googleMaps"))} ↗</a>`,
  ];
  if (place.phone) actions.push(`<a class="btn ghost" href="tel:${esc(place.phone)}">☎ ${esc(place.phone)}</a>`);

  return `
    <article class="result" data-place="${esc(place.id)}">
      <div class="result-top">
        <span class="pill">${esc(category)}</span>
        ${sourceBadge(place.source)}
        ${dist ? `<span class="dist">${esc(dist)}</span>` : ""}
      </div>
      <h3>${esc(name)}</h3>
      <p class="addr">${esc(place.address?.[state.lang] ?? place.address?.en ?? "")}</p>
      <p class="facts">${ratingFacts(place.rating, place.reviews)} ${statusText(item.status)}</p>
      <div class="result-actions">${actions.join("")}</div>
    </article>`;
}

function eventCard(item) {
  const event = item.event;
  const title = event.title?.[state.lang] ?? event.title?.en ?? "";
  const category =
    (state.meta.eventCategories ?? []).find((entry) => entry.key === event.category)?.label ?? event.category;
  const venue = item.venue ? item.venue.name?.[state.lang] ?? item.venue.name?.en ?? "" : "";
  const when = `${dateText(item.occurrence.start)} · ${clockText(item.occurrence.start)}–${clockText(item.occurrence.end)}`;
  const price = event.price === 0 ? s("events.free") : `${num(event.price)} ${event.currency}`;
  const venuePlace = item.venue;
  const actions = [
    bookingActions("event", event.id, title, item.booking),
    venuePlace ? `<button type="button" class="btn ghost" data-focus-id="${esc(venuePlace.id)}">${esc(s("cards.map"))}</button>` : "",
    venuePlace
      ? `<a class="btn ghost" href="${esc(mapsUrl(venuePlace))}" target="_blank" rel="noopener">${esc(s("cards.googleMaps"))} ↗</a>`
      : "",
  ].filter(Boolean);

  return `
    <article class="result" data-event="${esc(event.id)}">
      <div class="result-top">
        <span class="pill event">${esc(category)}</span>
        <span class="badge sample">${esc(s("chat.sampleEvent"))}</span>
        <span class="dist">${esc(price)}</span>
      </div>
      <h3>${esc(title)}</h3>
      <p class="addr">${esc(when)}${venue ? ` · ${esc(s("events.at", { venue }))}` : ""}</p>
      <p class="facts">${ratingFacts(event.rating, event.reviews)}${
        item.distanceKm !== null ? ` <span class="muted">${esc(distance(item.distanceKm))}</span>` : ""
      }</p>
      <div class="result-actions">${actions.join("")}</div>
    </article>`;
}

/* ---------------- streaming ---------------- */

function scrollThread() {
  const wrap = document.querySelector(".thread-wrap");
  if (wrap) wrap.scrollTop = wrap.scrollHeight;
}

function setBusy(busy) {
  state.streaming = busy;
  el("send").disabled = busy;
}

function buildHistory(chat, beforeId) {
  return chat.messages
    .filter((message) => message.id !== beforeId && message.content)
    .slice(-10)
    .map((message) => ({ role: message.role, content: message.content }));
}

async function send(text) {
  if (state.streaming) return;
  const clean = String(text ?? "").trim();
  if (!clean) return;

  const chat = ensureChat();
  const userMessage = { id: uid(), role: "user", content: clean };
  chat.messages.push(userMessage);
  if (chat.messages.filter((message) => message.role === "user").length === 1) {
    chat.title = truncate(clean, 56);
  }

  const botMessage = { id: uid(), role: "assistant", content: "", pending: true, places: [], events: [] };
  chat.messages.push(botMessage);
  bump(chat);
  renderChats();
  renderThread();
  el("chat-input").value = "";
  el("chat-input").style.height = "auto";
  el("banner").classList.add("hidden");

  await streamInto(chat, botMessage, clean, buildHistory(chat, botMessage.id));
}

async function streamInto(chat, botMessage, query, history) {
  setBusy(true);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query,
        lang: state.lang,
        city: state.city,
        location: state.location,
        googleKey: state.googleKey,
        filters: {},
        history,
      }),
    });

    if (!response.ok || !response.body) throw new Error("chat failed");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let split;
      while ((split = buffer.indexOf("\n\n")) >= 0) {
        const chunk = buffer.slice(0, split);
        buffer = buffer.slice(split + 2);
        let event = "message";
        const dataLines = [];
        for (const line of chunk.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
        }
        if (!dataLines.length) continue;
        let data;
        try {
          data = JSON.parse(dataLines.join("\n"));
        } catch {
          continue;
        }
        handleEvent(chat, botMessage, event, data);
      }
    }
  } catch (error) {
    botMessage.error = "server";
  } finally {
    botMessage.pending = false;
    setBusy(false);

    if (botMessage.error && !botMessage.content) {
      // The error box is enough.
    }
    bump(chat);
    renderChats();
    if (state.activeId === chat.id) renderThread();
  }
}

function handleEvent(chat, botMessage, event, data) {
  if (event === "results") {
    botMessage.places = Array.isArray(data.places) ? data.places : [];
    botMessage.events = Array.isArray(data.events) ? data.events : [];
    botMessage.mode = data.mode ?? null;
    botMessage.liveError = data.liveError ?? null;
    for (const item of botMessage.places) state.placeIndex.set(item.place.id, item);
    if (state.activeId === chat.id) {
      renderThread();
      if (data.mode) setModeBadge(data.mode);
      if (botMessage.places.length || botMessage.events.length) openMap(false);
    }
    return;
  }

  if (event === "token") {
    const text = typeof data.text === "string" ? data.text : "";
    if (!text) return;
    botMessage.content += text;
    const node = document.querySelector(`[data-msg-text="${cssEscape(botMessage.id)}"]`);
    if (node) {
      node.textContent = botMessage.content;
      const bubble = node.parentElement;
      if (bubble) {
        bubble.querySelector(".typing")?.remove();
        if (!bubble.querySelector(".caret")) {
          const caret = document.createElement("span");
          caret.className = "caret";
          caret.setAttribute("aria-hidden", "true");
          bubble.appendChild(caret);
        }
      }
      scrollThread();
    }
    return;
  }

  if (event === "done") {
    if (typeof data.answer === "string" && data.answer.trim()) botMessage.content = data.answer;
    botMessage.pending = false;
    return;
  }

  if (event === "error") {
    botMessage.error = data.code === "nokey" ? "nokey" : data.code === "http" || data.code === "network" ? data.code : "server";
    botMessage.pending = false;
  }
}

function cssEscape(value) {
  return window.CSS?.escape ? CSS.escape(value) : String(value).replace(/["\\]/g, "\\$&");
}

function setModeBadge(mode) {
  const badge = el("mode-badge");
  badge.textContent = modeLabel(mode);
  badge.classList.toggle("live", mode !== "demo");
}

function retry(messageId) {
  if (state.streaming) return;
  const chat = activeChat();
  if (!chat) return;
  const index = chat.messages.findIndex((message) => message.id === messageId);
  if (index < 0) return;
  const bot = chat.messages[index];
  const user = [...chat.messages.slice(0, index)].reverse().find((message) => message.role === "user");
  if (!user) return;

  bot.content = "";
  bot.error = null;
  bot.pending = true;
  bot.places = [];
  bot.events = [];
  renderThread();
  streamInto(chat, bot, user.content, buildHistory(chat, bot.id));
}

/* ---------------- map ---------------- */

function ensureMap() {
  if (state.map || !window.L) return;
  const center = state.location ?? state.meta?.defaultCenter ?? { lat: 36.8065, lon: 10.1815 };
  state.map = window.L.map("map", { scrollWheelZoom: false }).setView([center.lat, center.lon], 12);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(state.map);
  state.markers = window.L.layerGroup().addTo(state.map);
}

function mapItems() {
  const chat = activeChat();
  const items = new Map();
  for (const message of chat?.messages ?? []) {
    for (const item of message.places ?? []) {
      const place = item.place;
      if (typeof place.lat === "number" && typeof place.lon === "number") items.set(place.id, item);
    }
    for (const item of message.events ?? []) {
      if (item.venue && typeof item.venue.lat === "number") {
        items.set(item.venue.id, { place: item.venue, distanceKm: item.distanceKm });
      }
    }
  }
  return [...items.values()];
}

function openMap(focus) {
  const pane = el("map-pane");
  const wasHidden = pane.classList.contains("hidden");
  if (wasHidden && focus === false && state.mapClosedByUser) return;
  if (wasHidden && focus === false && window.innerWidth < 1100) return;
  pane.classList.remove("hidden");
  ensureMap();
  if (!state.map) return;

  const items = mapItems();
  state.markers.clearLayers();
  state.markerById.clear();

  for (const item of items) {
    const place = item.place;
    const name = place.name?.[state.lang] ?? place.name?.en ?? "";
    const marker = window.L.marker([place.lat, place.lon]);
    marker.bindPopup(
      `<strong>${esc(name)}</strong><br />${esc(place.address?.[state.lang] ?? "")}${
        item.distanceKm !== null && item.distanceKm !== undefined ? `<br />${esc(distance(item.distanceKm))}` : ""
      }`,
    );
    state.markers.addLayer(marker);
    state.markerById.set(place.id, marker);
  }

  if (items.length > 0) {
    const bounds = window.L.latLngBounds(items.map((item) => [item.place.lat, item.place.lon]));
    state.map.fitBounds(bounds.pad(0.2), { maxZoom: 15 });
  }

  setTimeout(() => state.map && state.map.invalidateSize(), 80);
}

function focusPlace(id) {
  const item = state.placeIndex.get(id);
  if (!item) return;
  state.mapClosedByUser = false;
  openMap(true);
  if (!state.map) return;
  const marker = state.markerById.get(id);
  state.map.setView([item.place.lat, item.place.lon], 16);
  if (marker) marker.openPopup();
  setTimeout(() => state.map && state.map.invalidateSize(), 80);
}

function closeMap() {
  el("map-pane").classList.add("hidden");
  state.mapClosedByUser = true;
}

/* ---------------- booking ---------------- */

function openBooking(kind, id, name) {
  const form = el("booking-form");
  form.reset();
  el("booking-people").value = "1";
  el("booking-submit").disabled = false;
  el("booking-target").textContent = s("booking.target", { name });
  el("booking-error").classList.add("hidden");
  state.booking = { kind, id, name };
  el("booking-modal").classList.remove("hidden");
  el("booking-modal").setAttribute("aria-hidden", "false");
  el("booking-name").focus();
}

function closeBooking() {
  state.booking = null;
  el("booking-modal").classList.add("hidden");
  el("booking-modal").setAttribute("aria-hidden", "true");
}

function bookingErrorKey(code) {
  if (code === "name") return "booking.errorName";
  if (code === "phone") return "booking.errorPhone";
  if (code === "people") return "booking.errorPeople";
  return "booking.error";
}

async function submitBooking(event) {
  event.preventDefault();
  if (!state.booking) return;

  const error = el("booking-error");
  const button = el("booking-submit");
  error.classList.add("hidden");
  button.disabled = true;

  try {
    const response = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: state.booking.kind,
        targetId: state.booking.id,
        name: el("booking-name").value,
        phone: el("booking-phone").value,
        people: Number(el("booking-people").value || 1),
        note: el("booking-note").value,
        lang: state.lang,
        targetName: state.booking.name || "",
      }),
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      error.textContent = s(bookingErrorKey(data.error));
      error.classList.remove("hidden");
      button.disabled = false;
      return;
    }

    closeBooking();
    showReceipt(data.booking);
  } catch {
    error.textContent = s("booking.error");
    error.classList.remove("hidden");
    button.disabled = false;
  }
}

function showReceipt(booking) {
  const name = booking.targetName?.[state.lang] ?? booking.targetName?.en ?? "";
  const rows = [
    [s("receipt.status"), s("receipt.pendingStatus")],
    [s("receipt.date"), fullDate(booking.createdAt)],
    [s("receipt.name"), booking.name],
    [s("receipt.phone"), booking.phone],
    [s("receipt.people"), num(booking.people)],
  ];
  if (booking.note) rows.push([s("receipt.note"), booking.note]);

  el("receipt-body").innerHTML = `
    <p class="receipt-for">${esc(s("receipt.for"))}</p>
    <h3>${esc(name)}</h3>
    <div class="receipt-code">${esc(booking.code)}</div>
    <dl class="receipt-dl">
      ${rows.map(([key, value]) => `<dt>${esc(key)}</dt><dd>${esc(value)}</dd>`).join("")}
    </dl>
    <p class="receipt-note">${esc(s("receipt.pending"))} ${esc(s("receipt.saved"))}</p>
    <p class="receipt-legal">${esc(s("receipt.legal"))}</p>
  `;
  el("receipt-modal").classList.remove("hidden");
  el("receipt-modal").setAttribute("aria-hidden", "false");
  el("receipt-close").focus();
}

function closeReceipt() {
  el("receipt-modal").classList.add("hidden");
  el("receipt-modal").setAttribute("aria-hidden", "true");
}

/* ---------------- sidebar, language, location ---------------- */

function openSidebar() {
  el("sidebar").classList.add("open");
  el("scrim").classList.remove("hidden");
}

function closeSidebar() {
  el("sidebar").classList.remove("open");
  el("scrim").classList.add("hidden");
}

async function onLangChange(lang) {
  if (lang === state.lang) return;
  state.lang = lang;
  localStorage.setItem(STORAGE.lang, lang);
  try {
    await loadMeta(lang);
  } catch {
    el("banner").textContent = s("error.generic");
    el("banner").classList.remove("hidden");
  }
}

function attachEvents() {
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const del = target.closest("[data-del]");
    if (del) {
      event.stopPropagation();
      deleteChat(del.dataset.del);
      return;
    }

    const chatItem = target.closest("[data-chat]");
    if (chatItem) {
      openChat(chatItem.dataset.chat);
      return;
    }

    if (target.closest("#new-chat")) {
      newChat();
      return;
    }

    const suggestion = target.closest("[data-suggestion]");
    if (suggestion) {
      send(suggestion.dataset.suggestion);
      return;
    }

    const langButton = target.closest("[data-lang]");
    if (langButton) {
      onLangChange(langButton.dataset.lang);
      return;
    }

    const bookButton = target.closest("[data-book-kind]");
    if (bookButton) {
      openBooking(bookButton.dataset.bookKind, bookButton.dataset.bookId, bookButton.dataset.bookName);
      return;
    }

    const focus = target.closest("[data-focus-id]");
    if (focus) {
      focusPlace(focus.dataset.focusId);
      return;
    }

    const retryButton = target.closest("[data-retry]");
    if (retryButton) {
      retry(retryButton.dataset.retry);
      return;
    }

    if (target.closest("#map-toggle")) {
      state.mapClosedByUser = false;
      openMap(true);
      return;
    }
    if (target.closest("#map-close")) {
      closeMap();
      return;
    }

    if (target.closest("#sidebar-open")) {
      openSidebar();
      return;
    }
    if (target.closest("#sidebar-close") || target.closest("#scrim")) {
      closeSidebar();
      return;
    }

    if (target.closest("#booking-close")) {
      closeBooking();
      return;
    }
    if (target.closest("#receipt-close")) {
      closeReceipt();
      return;
    }
    if (target.closest("#receipt-print")) {
      window.print();
    }
  });

  el("booking-modal").addEventListener("click", (event) => {
    if (event.target === el("booking-modal")) closeBooking();
  });
  el("receipt-modal").addEventListener("click", (event) => {
    if (event.target === el("receipt-modal")) closeReceipt();
  });

  el("booking-form").addEventListener("submit", submitBooking);

  el("composer").addEventListener("submit", (event) => {
    event.preventDefault();
    send(el("chat-input").value);
  });

  el("chat-input").addEventListener("input", (event) => {
    const input = event.target;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 150)}px`;
  });

  el("chat-input").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      send(el("chat-input").value);
    }
  });

  el("city-select").addEventListener("change", (event) => {
    state.city = event.target.value;
    state.location = null;
    localStorage.setItem(STORAGE.city, state.city);
    el("locate").textContent = s("location.use");
    el("location-status").textContent = "";
  });

  el("locate").addEventListener("click", () => {
    if (!navigator.geolocation) {
      el("banner").textContent = s("location.denied");
      el("banner").classList.remove("hidden");
      return;
    }
    const status = el("location-status");
    status.textContent = s("location.detecting");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        state.location = { lat: position.coords.latitude, lon: position.coords.longitude };
        status.textContent = s("location.using");
        el("locate").textContent = s("location.using");
      },
      () => {
        status.textContent = s("location.denied");
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  });

  el("google-key").addEventListener("change", (event) => {
    state.googleKey = event.target.value.trim();
    sessionStorage.setItem("nearbytn.googleKey", state.googleKey);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!el("booking-modal").classList.contains("hidden")) {
      closeBooking();
      return;
    }
    if (!el("receipt-modal").classList.contains("hidden")) {
      closeReceipt();
      return;
    }
    if (!el("map-pane").classList.contains("hidden")) {
      closeMap();
      return;
    }
    closeSidebar();
  });
}

async function main() {
  loadChats();
  try {
    await loadMeta(state.lang);
    attachEvents();
    el("city-select").value = state.city;
    el("google-key").value = state.googleKey;
    renderChats();
    renderThread();
  } catch {
    el("banner").textContent = "NearbyTN could not start. Check the server.";
    el("banner").classList.remove("hidden");
  }
}

main();

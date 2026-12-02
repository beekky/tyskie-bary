// ============================================================================
// KONFIGURACJA (WKLEJ TUTAJ SWÓJ ADRES DARMOWEJ BAZY FIREBASE SPARK)
// ============================================================================
const CONFIG = {
  // Wklej swój adres URL z Firebase Realtime Database (bez ukośnika na końcu):
  FIREBASE_DB_URL: "https://tyskie-bary-default-rtdb.europe-west1.firebasedatabase.app",

  TYCHY_CENTER: [50.1235, 18.9885],
  DEFAULT_ZOOM: 13
};

// 6 kategorii oceniania (Drinki oraz Jedzenie są opcjonalne – wartość 0 nie obniża średniej)
const CATEGORIES = [
  { key: "cena",        label: "💰 Cena i opłacalność", short: "Cena",        optional: false },
  { key: "piwo",        label: "🍺 Piwo / wybór",       short: "Piwo",        optional: false },
  { key: "drinki",      label: "🍹 Drinki / Shoty",     short: "Drinki",      optional: true  },
  { key: "jedzenie",    label: "🍔 Jedzenie / przekąski", short: "Jedzenie",  optional: true  },
  { key: "lokalizacja", label: "📍 Lokalizacja",        short: "Lokalizacja", optional: false },
  { key: "klimat",      label: "🎶 Klimat i obsługa",   short: "Klimat",      optional: false }
];

const VENUE_TAGS = [
  { id: "ogrodek",     label: "☀️ Ogródek letni" },
  { id: "mecze",       label: "⚽ Mecze" },
  { id: "krafty",      label: "🍻 Krafty" },
  { id: "tanie_lane",  label: "💸 Tanie lane" },
  { id: "bilard",      label: "🎱 Bilard / rzutki" },
  { id: "jedzenie_22", label: "🍕 Jedzenie 22+" }
];

const STARTER_TYCHY_BARS = {
  bar_wielokran: {
    id: "bar_wielokran",
    name: "Wielokran",
    address: "pl. św. Anny 4 (Osiedle A)",
    lat: 50.1277,
    lng: 18.9792,
    tags: ["krafty", "ogrodek", "jedzenie_22"],
    addedBy: "Start"
  },
  bar_pod_browarem: {
    id: "bar_pod_browarem",
    name: "Pub Pod Browarem",
    address: "ul. Katowicka 9",
    lat: 50.1305,
    lng: 18.9908,
    tags: ["ogrodek"],
    addedBy: "Start"
  },
  bar_tichauer: {
    id: "bar_tichauer",
    name: "Tichauer (Browar Obywatelski)",
    address: "ul. Browarowa 7",
    lat: 50.1209,
    lng: 18.9721,
    tags: ["krafty", "ogrodek"],
    addedBy: "Start"
  },
  bar_pod_jesionem: {
    id: "bar_pod_jesionem",
    name: "Pub pod Jesionem",
    address: "ul. Katowicka 22",
    lat: 50.1315,
    lng: 18.9922,
    tags: ["ogrodek", "tanie_lane"],
    addedBy: "Start"
  },
  bar_tokarnia: {
    id: "bar_tokarnia",
    name: "Klub Muzyczny Tokarnia",
    address: "al. Niepodległości 32",
    lat: 50.1267,
    lng: 18.9842,
    tags: ["bilard", "mecze"],
    addedBy: "Start"
  },
  bar_dzika_plaza: {
    id: "bar_dzika_plaza",
    name: "Dzika Plaża Paprocany",
    address: "ul. Nad Jeziorem (Paprocany)",
    lat: 50.0942,
    lng: 18.9845,
    tags: ["ogrodek", "tanie_lane"],
    addedBy: "Start"
  }
};

// Filtry odrzucające bary mleczne, stołówki, kebaby, cukiernie i sieci fast-food podczas skanowania Tychów
const STRICT_PUB_RE =
  /\b(pub|browar|tichauer|piwiarni\w*|taproom|multitap|wielokran|chmiel\w*|kufel|craft|kraft\w*|shot|drink|cocktail\w*|koktajl\w*|tawern\w*|kręgielni\w*|kregielni\w*|bilard\w*|klub|club|irish|sports?\s+bar|winiarni\w*|plaża|plaza|przystań|przystan|restopub|gastropub|lounge)\b/i;

const REJECT_VENUE_NAME_RE =
  /\b(mleczn\w*|obiad\w*|domow\w*\s+kuchni\w*|kuchni\w*\s+domow\w*|jadłodajni\w*|jadlodajni\w*|stołówk\w*|stolowk\w*|kantyn\w*|szybkiej\s+obsługi|szybkiej\s+obslugi|kebab\w*|kebap\w*|gyros\w*|shoarm\w*|szawarm\w*|falafel\w*|cukierni\w*|piekarni\w*|lodziarni\w*|pączkarni\w*|paczkarni\w*|naleśnik\w*|nalesnik\w*|pierogarni\w*|herbaciarni\w*|kawiarenk\w*|przedszkol\w*|szkoln\w*|mcdonald\w*|kfc|burger\s+king|subway|max\s+premium|starbucks|costa\s+coffee|grycan|żabka|zabka|społem|spolem)\b/i;

const REJECT_CUISINE_RE =
  /\b(milk_bar|kebab|coffee_shop|cake|pastry|ice_cream|donut|bubble_tea|breakfast|pancake|soup|sandwich)\b/i;

const AVATARS = ["🍺", "🍻", "🥃", "🍹", "🥨", "🎯", "🎸", "🔥", "🦊", "😎"];

const STORAGE_KEYS = {
  DB_URL: "tychy_crew_db_url",
  SESSION: "tychy_crew_session_v5",
  LOCAL_ROOMS: "tychy_crew_local_rooms_v5"
};

// ============================================================================
// STAN APLIKACJI
// ============================================================================
let map;
let markersLayer;
let activeRoomId = "";
let currentUser = null;
let roomData = {
  meta: {},
  users: {},
  bars: {},
  ratings: {},
  wishlist: {},
  meetup: null
};

let activeTab = "bars";
let selectedBarId = null;
let activeTagFilters = new Set();
let pinPickMode = null;
let pendingCoords = null;
let movingBarId = null;
let syncIntervalId = null;
let scannedCandidates = [];

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  parseUrlHashParams();
  initMap();
  injectGoogleMapsEnhancements();
  ensureScannerModalExists();
  renderTagFilterChips();
  bindEvents();
  checkDbSetupUI();
  await tryRestoreSession();
});

function parseUrlHashParams() {
  if (!location.hash || location.hash.length < 2) return;
  const params = new URLSearchParams(location.hash.slice(1));
  const invitedRoom = params.get("room");
  const invitedDb = params.get("db");

  if (invitedDb && invitedDb.startsWith("https://")) {
    localStorage.setItem(STORAGE_KEYS.DB_URL, invitedDb);
  }
  if (invitedRoom && /^[a-f0-9]{64}$/i.test(invitedRoom)) {
    activeRoomId = invitedRoom.toLowerCase();
    document.getElementById("room-field-wrap").classList.add("hidden");
    document.getElementById("invite-room-info").classList.remove("hidden");
  }
}

function getEffectiveDbUrl() {
  const raw = (CONFIG.FIREBASE_DB_URL || localStorage.getItem(STORAGE_KEYS.DB_URL) || "").trim();
  return raw.replace(/\/+$/, "");
}

function isCloudMode() {
  return getEffectiveDbUrl().startsWith("https://");
}

function checkDbSetupUI() {
  const setupBox = document.getElementById("db-setup-box");
  const isLocalDemo = sessionStorage.getItem("tychy_demo_offline") === "1";
  if (!isCloudMode() && !isLocalDemo) {
    setupBox.classList.remove("hidden");
  } else {
    setupBox.classList.add("hidden");
  }
}

// ============================================================================
// ROZSZERZENIA: WKLEJANIE LINKÓW GOOGLE MAPS + SKANER 50+ BARÓW + IMPORT KML
// ============================================================================
function injectGoogleMapsEnhancements() {
  // 1. Pole wklejania linku z Google Maps wewnątrz modala "Dodaj bar"
  const barModalCard = document.querySelector("#bar-modal .modal-card");
  const geoRow = document.querySelector("#bar-modal .geo-row");
  if (barModalCard && geoRow && !document.getElementById("gmaps-paste-box")) {
    const pasteBox = document.createElement("div");
    pasteBox.id = "gmaps-paste-box";
    pasteBox.style.cssText = "display:flex; flex-direction:column; gap:5px; margin-bottom:4px;";
    pasteBox.innerHTML = `
      <label>🔗 Wklej link z paska przeglądarki Google Maps (bez API)</label>
      <input type="text" id="gmaps-url-input" placeholder="https://www.google.pl/maps/place/..." />
      <div id="gmaps-url-msg" class="small-text muted hidden"></div>
    `;
    barModalCard.insertBefore(pasteBox, geoRow);

    document.getElementById("gmaps-url-input").addEventListener("input", async (e) => {
      const val = e.target.value.trim();
      const msgEl = document.getElementById("gmaps-url-msg");
      if (!val) {
        msgEl.classList.add("hidden");
        return;
      }

      const parsed = parseGoogleMapsUrl(val);
      msgEl.classList.remove("hidden");

      if (parsed.isShortLink) {
        msgEl.style.color = "#fbbf24";
        msgEl.textContent = "⚠️ To skrócony link z telefonu – otwórz go w przeglądarce i skopiuj długi adres z paska na górze (zawiera @50.1...).";
        return;
      }

      if (!parsed.lat || !parsed.lng) {
        msgEl.style.color = "#fca5a5";
        msgEl.textContent = "Nie znaleziono współrzędnych w linku – skopiuj pełny adres URL po kliknięciu lokalu w Google Maps.";
        return;
      }

      pendingCoords = { lat: parsed.lat, lng: parsed.lng };
      map.flyTo([parsed.lat, parsed.lng], 17, { duration: 0.5 });

      const nameEl = document.getElementById("bar-name-input");
      const addrEl = document.getElementById("bar-address-input");
      if (parsed.name) nameEl.value = parsed.name;

      msgEl.style.color = "#34d399";
      msgEl.textContent = `✅ Wczytano z Google Maps (${parsed.lat.toFixed(4)}, ${parsed.lng.toFixed(4)})!`;

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${parsed.lat}&lon=${parsed.lng}&zoom=18&addressdetails=1`
        );
        if (res.ok) {
          const info = await res.json();
          const a = info.address || {};
          const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
          if (street) addrEl.value = street;
          else if (!addrEl.value) addrEl.value = "Tychy";
        }
      } catch (_) {
        if (!addrEl.value) addrEl.value = "Tychy";
      }
    });
  }

  // 2. Przycisk w banerze pozwalający od razu otworzyć formularz z linkiem Google bez klikania w mapę
  const pinBanner = document.getElementById("pin-banner");
  const cancelPinBtn = document.getElementById("cancel-pin-btn");
  if (pinBanner && cancelPinBtn && !document.getElementById("open-modal-direct-btn")) {
    const btnGroup = document.createElement("div");
    btnGroup.style.cssText = "display:flex; gap:6px; align-items:center;";
    const directBtn = document.createElement("button");
    directBtn.type = "button";
    directBtn.id = "open-modal-direct-btn";
    directBtn.className = "btn-primary small";
    directBtn.textContent = "🔗 Wklej link Google / Szukaj ulicy";
    directBtn.addEventListener("click", () => {
      setPinPickMode(null);
      pendingCoords = null;
      openBarModal(null, "");
    });

    pinBanner.insertBefore(btnGroup, cancelPinBtn);
    btnGroup.appendChild(directBtn);
    btnGroup.appendChild(cancelPinBtn);
  }

  // 3. Ukryty input do importu pliku KML / GeoJSON z Google Moje Mapy
  if (!document.getElementById("import-google-kml-input")) {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.id = "import-google-kml-input";
    fileInput.accept = ".kml,.json,.geojson";
    fileInput.className = "hidden";
    fileInput.addEventListener("change", handleGoogleKmlOrGeoJsonImport);
    document.body.appendChild(fileInput);
  }
}

function parseGoogleMapsUrl(url) {
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(url)) {
    return { isShortLink: true };
  }

  let lat = null;
  let lng = null;
  let name = "";

  // Najdokładniejsze współrzędne samej pinezki lokalu w Google Maps (!3dLAT!4dLNG)
  const exactPin = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (exactPin) {
    lat = Number(exactPin[1]);
    lng = Number(exactPin[2]);
  } else {
    const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const qMatch = url.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
    const hit = atMatch || qMatch;
    if (hit) {
      lat = Number(hit[1]);
      lng = Number(hit[2]);
    }
  }

  const placeMatch = url.match(/\/maps\/place\/([^/@?]+)/i);
  if (placeMatch && placeMatch[1]) {
    try {
      name = decodeURIComponent(placeMatch[1].replace(/\+/g, " ")).trim();
    } catch (_) {
      name = placeMatch[1].replace(/\+/g, " ").trim();
    }
  }

  return { lat, lng, name, isShortLink: false };
}

function ensureScannerModalExists() {
  if (document.getElementById("scanner-modal")) return;

  const modal = document.createElement("div");
  modal.id = "scanner-modal";
  modal.className = "modal-backdrop hidden";
  modal.innerHTML = `
    <div class="modal-card wide-modal" style="max-width:540px;">
      <h2>🔎 Kreator bazy lokali w Tychach</h2>
      <p id="scanner-status-text" class="muted small-text">
        Przeszukiwanie całych Tychów (bez barów mlecznych, stołówek i kebabów)...
      </p>

      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        <button type="button" id="scan-preset-all-btn" class="btn-secondary small">☑️ Puby + wieczorne pizzerie/gastro</button>
        <button type="button" id="scan-preset-pubs-btn" class="btn-secondary small">🍺 Tylko ścisłe puby/bary/kluby</button>
        <button type="button" id="scan-preset-none-btn" class="btn-secondary small">Odznacz wszystko</button>
      </div>

      <input type="search" id="scanner-filter-input" placeholder="Filtruj znalezione lokale po nazwie lub ulicy..." />

      <div id="scanner-results-list" class="checklist-box" style="max-height:310px;"></div>

      <div style="display:flex; justify-content:space-between; align-items:center;" class="small-text">
        <strong id="scanner-selected-count" style="color:var(--accent);">Zaznaczono: 0 lokali</strong>
        <button type="button" id="rescan-tychy-btn" class="btn-link">🔄 Skanuj ponownie</button>
      </div>

      <div class="modal-actions">
        <button type="button" id="close-scanner-modal-btn" class="btn-secondary">Zamknij</button>
        <button type="button" id="confirm-scanner-import-btn" class="btn-primary">💾 Dodaj zaznaczone do bazy ekipy</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  document.getElementById("close-scanner-modal-btn").addEventListener("click", () => {
    modal.classList.add("hidden");
  });

  document.getElementById("rescan-tychy-btn").addEventListener("click", () => {
    runTychyCityScan();
  });

  document.getElementById("scanner-filter-input").addEventListener("input", renderScannerCandidatesList);

  document.getElementById("scan-preset-all-btn").addEventListener("click", () => {
    scannedCandidates.forEach((c) => (c.selected = true));
    renderScannerCandidatesList();
  });

  document.getElementById("scan-preset-pubs-btn").addEventListener("click", () => {
    scannedCandidates.forEach((c) => (c.selected = c.group === "pub"));
    renderScannerCandidatesList();
  });

  document.getElementById("scan-preset-none-btn").addEventListener("click", () => {
    scannedCandidates.forEach((c) => (c.selected = false));
    renderScannerCandidatesList();
  });

  document.getElementById("confirm-scanner-import-btn").addEventListener("click", async () => {
    const chosen = scannedCandidates.filter((c) => c.selected);
    if (chosen.length === 0) {
      alert("Zaznacz przynajmniej jeden lokal na liście.");
      return;
    }

    const btn = document.getElementById("confirm-scanner-import-btn");
    btn.disabled = true;
    btn.textContent = "Zapisywanie w chmurze...";

    try {
      const patchObj = {};
      chosen.forEach((c) => {
        patchObj[c.id] = {
          id: c.id,
          name: c.name,
          address: c.address,
          lat: c.lat,
          lng: c.lng,
          tags: c.tags,
          addedBy: currentUser ? currentUser.name : "Skaner"
        };
      });

      await dbWritePath(activeRoomId, "bars", "PATCH", patchObj);
      modal.classList.add("hidden");
      await syncRoomFromCloud(false);
      switchSidebarTab("bars");
    } catch (err) {
      alert("Błąd zapisu do bazy: " + (err.message || err));
    } finally {
      btn.disabled = false;
      btn.textContent = "💾 Dodaj zaznaczone do bazy ekipy";
    }
  });
}

async function openTychyScannerModal() {
  document.getElementById("scanner-modal").classList.remove("hidden");
  document.getElementById("scanner-filter-input").value = "";
  await runTychyCityScan();
}

function closesBeforeEvening(openingHours) {
  if (!openingHours || openingHours.includes("24/7")) return false;
  const matches = [...openingHours.matchAll(/-\s*(\d{1,2}):(\d{2})/g)];
  if (matches.length === 0) return false;
  for (const m of matches) {
    const h = Number(m[1]);
    const min = Number(m[2]);
    if (h >= 19 || h <= 6 || (h === 18 && min > 30)) return false;
  }
  return true;
}

function isDuplicateOfExisting(name, lat, lng, existingList) {
  const norm = name.trim().toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, "");
  return existingList.some((b) => {
    const bNorm = (b.name || "").trim().toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, "");
    const distMeters = Math.hypot((b.lat - lat) * 111320, (b.lng - lng) * 71500);
    if (distMeters < 35 && norm === bNorm) return true;
    if (distMeters < 350 && norm && bNorm && (norm === bNorm || norm.includes(bNorm) || bNorm.includes(norm))) {
      return true;
    }
    return false;
  });
}

async function runTychyCityScan() {
  const statusEl = document.getElementById("scanner-status-text");
  const listEl = document.getElementById("scanner-results-list");
  statusEl.textContent = "⏳ Pobieranie wszystkich lokali w granicach Tychów...";
  listEl.innerHTML = `<p class="muted" style="padding:12px;">Łączenie z bazą mapową Tychów...</p>`;
  scannedCandidates = [];
  updateScannerCounter();

  const bbox = "50.072,18.920,50.175,19.085";
  const fastQuery = [
    "[out:json][timeout:25];(",
    `nwr["amenity"="pub"](${bbox});`,
    `nwr["amenity"="bar"](${bbox});`,
    `nwr["amenity"="biergarten"](${bbox});`,
    `nwr["amenity"="nightclub"](${bbox});`,
    `nwr["amenity"="music_venue"](${bbox});`,
    `nwr["craft"="brewery"](${bbox});`,
    `nwr["leisure"="bowling_alley"](${bbox});`,
    `nwr["leisure"="billiards"](${bbox});`,
    `nwr["amenity"="restaurant"](${bbox});`,
    `nwr["amenity"="cafe"](${bbox});`,
    ");out center qt;"
  ].join("");

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  let elements = null;
  for (const url of endpoints) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 18000);
      const res = await fetch(`${url}?data=${encodeURIComponent(fastQuery)}`, {
        method: "GET",
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const json = await res.json();
      if (json && Array.isArray(json.elements) && json.elements.length > 0) {
        elements = json.elements;
        break;
      }
    } catch (_) {
      // Przejdź do kolejnego serwera lustrzanego
    }
  }

  if (!elements) {
    statusEl.textContent = "⚠️ Serwery mapowe są chwilowo zajęte – kliknij „Skanuj ponownie” za kilka sekund.";
    listEl.innerHTML = `<p class="muted" style="padding:12px;">Nie udało się pobrać listy. Spróbuj ponownie.</p>`;
    return;
  }

  const existingBars = Object.values(roomData.bars || {});
  const seenInScan = new Set();
  const candidates = [];

  for (const el of elements) {
    const tags = el.tags;
    if (!tags) continue;

    const name = (tags.name || tags.brand || "").trim();
    if (!name) continue;

    // Odrzuć lokale bezalkoholowe, bary mleczne, stołówki, kebaby, cukiernie i dzienne jadłodajnie
    if (tags.alcohol === "no" || tags["drink:alcohol"] === "no" || tags.takeaway === "only") continue;
    if (tags.restaurant === "milk_bar" || tags.bar === "milk_bar") continue;

    const amenity = tags.amenity || "";
    const leisure = tags.leisure || "";
    const craft = tags.craft || "";
    const cuisine = tags.cuisine || "";

    const isExplicitPub =
      amenity === "pub" ||
      amenity === "biergarten" ||
      amenity === "nightclub" ||
      amenity === "music_venue" ||
      craft === "brewery" ||
      leisure === "bowling_alley" ||
      leisure === "billiards" ||
      tags.microbrewery === "yes" ||
      tags["drink:beer"] === "yes" ||
      tags["drink:craft_beer"] === "yes" ||
      tags.cocktails === "yes" ||
      tags.bar === "yes" ||
      STRICT_PUB_RE.test(name);

    if (!isExplicitPub) {
      if (REJECT_VENUE_NAME_RE.test(name)) continue;
      if (REJECT_CUISINE_RE.test(cuisine)) continue;
      if (closesBeforeEvening(tags.opening_hours)) continue;
      // Zwykłe kawiarnie przepuszczamy tylko wtedy, gdy mają jawnie oznaczony alkohol/bar
      if (amenity === "cafe" && tags.alcohol !== "yes") continue;
    }

    const lat = Number(el.lat ?? (el.center && el.center.lat));
    const lng = Number(el.lon ?? (el.center && el.center.lon));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const dedupKey = `${name.toLowerCase()}_${lat.toFixed(3)}_${lng.toFixed(3)}`;
    if (seenInScan.has(dedupKey)) continue;
    seenInScan.add(dedupKey);

    if (isDuplicateOfExisting(name, lat, lng, existingBars)) continue;

    const isPubGroup = isExplicitPub || amenity === "bar";
    const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
    const autoTags = [];
    if (tags.outdoor_seating === "yes" || amenity === "biergarten") autoTags.push("ogrodek");
    if (craft === "brewery" || tags.microbrewery === "yes" || tags["drink:craft_beer"] === "yes") autoTags.push("krafty");
    if (leisure === "bowling_alley" || leisure === "billiards" || tags.sport === "billiards") autoTags.push("bilard");

    let typeBadge = "Restauracja / Pizzeria";
    if (craft === "brewery" || tags.microbrewery === "yes") typeBadge = "Browar / Pub";
    else if (amenity === "pub" || amenity === "bar") typeBadge = "Pub / Bar";
    else if (amenity === "biergarten") typeBadge = "Ogródek piwny";
    else if (amenity === "nightclub" || amenity === "music_venue") typeBadge = "Klub";
    else if (leisure === "bowling_alley" || leisure === "billiards") typeBadge = "Kręgielnia / Bilard";

    candidates.push({
      id: `osm_${el.type}_${el.id}`,
      name,
      address: street || tags["addr:place"] || "Tychy",
      lat,
      lng,
      tags: autoTags,
      group: isPubGroup ? "pub" : "gastro",
      typeBadge,
      selected: true // Domyślnie zaznaczamy cały zestaw (puby + wieczorne pizzerie/gastropuby), Admin może odklikać
    });
  }

  candidates.sort((a, b) => {
    if (a.group !== b.group) return a.group === "pub" ? -1 : 1;
    return a.name.localeCompare(b.name, "pl");
  });

  scannedCandidates = candidates;
  const pubCount = candidates.filter((c) => c.group === "pub").length;
  const gastroCount = candidates.length - pubCount;

  statusEl.textContent = `Znaleziono ${candidates.length} nowych lokali w Tychach (${pubCount} pubów/barów/klubów oraz ${gastroCount} wieczornych pizzerii i lokali gastro). Odznacz miejsca, których nie chcesz dodawać:`;
  renderScannerCandidatesList();
}

function renderScannerCandidatesList() {
  const listEl = document.getElementById("scanner-results-list");
  const filterQ = document.getElementById("scanner-filter-input").value.trim().toLowerCase();

  const visible = scannedCandidates.filter(
    (c) => !filterQ || c.name.toLowerCase().includes(filterQ) || c.address.toLowerCase().includes(filterQ)
  );

  if (visible.length === 0) {
    listEl.innerHTML = `<p class="muted" style="padding:10px;">Brak nowych pozycji pasujących do filtra (wszystkie mogą być już dodane w bazie).</p>`;
    updateScannerCounter();
    return;
  }

  listEl.innerHTML = visible.map((c) => `
    <label class="tag-check" style="justify-content:space-between;">
      <div style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" data-cid="${escapeHtml(c.id)}" ${c.selected ? "checked" : ""} />
        <div>
          <strong>${c.group === "pub" ? "🍺" : "🍕"} ${escapeHtml(c.name)}</strong>
          <div class="muted small-text">${escapeHtml(c.typeBadge)} • ${escapeHtml(c.address)}</div>
        </div>
      </div>
    </label>
  `).join("");

  listEl.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () => {
      const target = scannedCandidates.find((x) => x.id === cb.dataset.cid);
      if (target) target.selected = cb.checked;
      updateScannerCounter();
    });
  });

  updateScannerCounter();
}

function updateScannerCounter() {
  const count = scannedCandidates.filter((c) => c.selected).length;
  const el = document.getElementById("scanner-selected-count");
  if (el) el.textContent = `Zaznaczono do dodania: ${count} lokali`;
}

// Import pliku .kml (z Google Moje Mapy) lub .geojson (z Zapisanych Miejsc Google)
function handleGoogleKmlOrGeoJsonImport(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const text = String(reader.result || "");
      const existingBars = Object.values(roomData.bars || {});
      const imported = {};
      let addedCount = 0;

      if (file.name.toLowerCase().endsWith(".kml") || text.includes("<kml")) {
        const xml = new DOMParser().parseFromString(text, "text/xml");
        const placemarks = Array.from(xml.getElementsByTagName("Placemark"));

        placemarks.forEach((pm, idx) => {
          const nameNode = pm.getElementsByTagName("name")[0];
          const coordNode = pm.getElementsByTagName("coordinates")[0];
          if (!nameNode || !coordNode) return;

          const name = nameNode.textContent.trim();
          const parts = coordNode.textContent.trim().split(/[\s,]+/);
          const lng = Number(parts[0]);
          const lat = Number(parts[1]);
          if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
          if (isDuplicateOfExisting(name, lat, lng, existingBars)) return;

          const id = `gmaps_${Date.now()}_${idx}`;
          imported[id] = {
            id,
            name,
            address: "Tychy (z Google Maps)",
            lat,
            lng,
            tags: [],
            addedBy: currentUser ? currentUser.name : "Google KML"
          };
          addedCount++;
        });
      } else {
        const json = JSON.parse(text);
        const features = json.features || [];
        features.forEach((f, idx) => {
          const coords = f.geometry && f.geometry.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return;
          const lng = Number(coords[0]);
          const lat = Number(coords[1]);
          const props = f.properties || {};
          const name = (
            props.name ||
            props.Title ||
            (props.location && props.location.name) ||
            ""
          ).trim();
          const address = (
            (props.location && props.location.address) ||
            props.address ||
            "Tychy"
          ).trim();

          if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
          if (isDuplicateOfExisting(name, lat, lng, existingBars)) return;

          const id = `gmaps_${Date.now()}_${idx}`;
          imported[id] = {
            id,
            name,
            address,
            lat,
            lng,
            tags: [],
            addedBy: currentUser ? currentUser.name : "Google GeoJSON"
          };
          addedCount++;
        });
      }

      if (addedCount === 0) {
        alert("Nie znaleziono nowych punktów w pliku (lub wszystkie są już na mapie).");
      } else {
        await dbWritePath(activeRoomId, "bars", "PATCH", imported);
        await syncRoomFromCloud(false);
        alert(`✅ Zaimportowano ${addedCount} lokali z pliku Google!`);
        switchSidebarTab("bars");
      }
    } catch (err) {
      alert("Nie udało się odczytać pliku KML/GeoJSON: " + (err.message || err));
    }
    e.target.value = "";
  };
  reader.readAsText(file);
}

// ============================================================================
// KRYPTOGRAFIA SHA-256
// ============================================================================
async function sha256Hex(text) {
  const normalized = String(text).trim();
  if (window.crypto && window.crypto.subtle) {
    const bytes = new TextEncoder().encode(normalized);
    const buf = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return pureJsSha256(normalized);
}

function pureJsSha256(ascii) {
  const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  const words = [];
  const utf8 = unescape(encodeURIComponent(ascii));
  const asciiBitLength = utf8.length * 8

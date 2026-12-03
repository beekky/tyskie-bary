// ============================================================================
// KONFIGURACJA (ADRES TWOJEJ BAZY FIREBASE WPISANY NA STAŁE)
// ============================================================================
const CONFIG = {
  FIREBASE_DB_URL: "https://tyskie-bary-default-rtdb.europe-west1.firebasedatabase.app",

  TYCHY_CENTER: [50.1235, 18.9885],
  DEFAULT_ZOOM: 13,

  MIN_BEER_PRICE: 5,
  MAX_BEER_PRICE: 60,
  CHECKIN_TTL_MS: 3 * 60 * 60 * 1000 // 3 godziny ważności statusu "Siedzę tu teraz!"
};

const DEFAULT_HUB_KEY = "_default_hub";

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

const DAYTIME_OR_FASTFOOD_RE =
  /\b(mleczn\w*|stołówk\w*|stolowk\w*|jadłodajni\w*|jadlodajni\w*|obiad\w*\s+domow\w*|kuchni\w*\s+domow\w*|kebab\w*|kebap\w*|gyros\w*|shoarm\w*|cukierni\w*|piekarni\w*|lodziarni\w*|kawiarni\w*|herbaciarni\w*|mcdonald\w*|kfc|burger\s+king|subway|max\s+premium|starbucks|costa\s+coffee|żabka|zabka|apteka|sklep|hotel\b)\b/i;

const DEFINITE_PUB_OVERRIDE_RE =
  /\b(pub|browar|piwiarni\w*|wielokran|multitap|taproom|drink\s*bar|shot\s*bar|koktajl\w*|cocktail\w*|winiarni\w*|klub\s+muzyczny|kręgielni\w*|kregielni\w*|bilard\w*)\b/i;

const STRICT_BAR_CAT_RE =
  /\b(pub|bar|browar|piwiarni\w*|wielokran|multitap|taproom|klub|kręgielni\w*|kregielni\w*|bilard\w*|koktajl\w*|cocktail\w*|winiarni\w*|ogródek|ogrodek)\b/i;

const AVATARS = ["🍺", "🍻", "🥃", "🍹", "🥨", "🎯", "🎸", "🔥", "🦊", "😎"];

const STORAGE_KEYS = {
  DB_URL: "tychy_crew_db_url",
  LAST_ROOM: "tychy_crew_last_room_id",
  SESSION: "tychy_crew_session_v5",
  LOCAL_ROOMS: "tychy_crew_local_rooms_v5",
  ADMIN_VAULT: "tychy_admin_codes_vault_v9",
  MAP_THEME: "tychy_map_theme_v10"
};

const memoryFallbackStorage = {};

function safeStorageGet(key) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : (memoryFallbackStorage[key] ?? null);
  } catch (_) {
    return memoryFallbackStorage[key] ?? null;
  }
}

function safeStorageSet(key, value) {
  memoryFallbackStorage[key] = String(value);
  try {
    localStorage.setItem(key, String(value));
  } catch (_) {}
}

function safeStorageRemove(key) {
  delete memoryFallbackStorage[key];
  try {
    localStorage.removeItem(key);
  } catch (_) {}
}

function saveCodeInAdminVault(roomId, userId, rawCode) {
  if (!roomId || !userId || !rawCode) return;
  try {
    const vault = JSON.parse(safeStorageGet(STORAGE_KEYS.ADMIN_VAULT) || "{}");
    if (!vault[roomId]) vault[roomId] = {};
    vault[roomId][userId] = cleanUserCode(rawCode);
    safeStorageSet(STORAGE_KEYS.ADMIN_VAULT, JSON.stringify(vault));
  } catch (_) {}
}

function getCodeFromAdminVault(roomId, userId) {
  try {
    const vault = JSON.parse(safeStorageGet(STORAGE_KEYS.ADMIN_VAULT) || "{}");
    return (vault[roomId] && vault[roomId][userId]) || "";
  } catch (_) {
    return "";
  }
}

function formatZl(num) {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `${Number(n.toFixed(2))} zł`;
}

// ============================================================================
// STAN APLIKACJI
// ============================================================================
let map;
let activeTileLayer = null;
let currentMapTheme = "dark";
let markersLayer;
let userGpsMarker = null;
let userCoords = null; // { lat, lng }

let runtimeDbUrl = "";
let activeRoomId = "";
let pendingInviteCode = "";
let pendingInviteToken = "";
let currentUser = null;
let roomData = {
  meta: {},
  users: {},
  bars: {},
  ratings: {},
  wishlist: {},
  checkins: {},
  meetup: null
};

let activeTab = "bars";
let selectedBarId = null;
let activeTagFilters = new Set();
let pinPickMode = null; // null | "new_bar" | "move_bar" | "manual_gps"
let pendingCoords = null;
let movingBarId = null;
let syncIntervalId = null;
let checkinTickerId = null;
let googleImportCandidates = [];

let mutationVersion = 0;
let crewShellRenderedForKey = "";

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  injectExtraStyles();
  parseInviteParamsFromUrl();
  initMap();
  injectSingleBarGooglePaste();
  buildGoogleImportModal();
  injectTopbarGoogleButton();
  renderTagFilterChips();
  bindEvents();
  checkDbSetupUI();

  // Zegar odświeżający pozostały czas aktywnych check-inów co 45 sekund
  checkinTickerId = setInterval(() => {
    if (currentUser && !document.hidden) {
      renderBarsTab();
      if (selectedBarId) openBarDetail(selectedBarId, false);
    }
  }, 45000);

  if (pendingInviteToken) {
    await executeInviteTokenLogin(pendingInviteToken);
  } else if (pendingInviteCode) {
    document.getElementById("login-code-input").value = pendingInviteCode;
    await executeCodeLogin(pendingInviteCode, true);
  } else {
    await tryRestoreSession();
  }
});

window.addEventListener("hashchange", async () => {
  parseInviteParamsFromUrl();
  checkDbSetupUI();
  if (pendingInviteToken) {
    await executeInviteTokenLogin(pendingInviteToken);
  } else if (pendingInviteCode) {
    document.getElementById("login-code-input").value = pendingInviteCode;
    await executeCodeLogin(pendingInviteCode, true);
  }
});

function injectExtraStyles() {
  const style = document.createElement("style");
  style.textContent = `
    .gmaps-dropzone {
      border: 2px dashed var(--accent);
      background: rgba(245, 158, 11, 0.07);
      border-radius: 10px;
      padding: 14px;
      text-align: center;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }
    .gmaps-dropzone:hover, .gmaps-dropzone:focus-within {
      background: rgba(245, 158, 11, 0.14);
      border-color: #fbbf24;
    }
    .bookmarklet-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--accent);
      color: #111 !important;
      font-weight: 800;
      font-size: 0.84rem;
      padding: 7px 14px;
      border-radius: 999px;
      text-decoration: none;
      cursor: grab;
      box-shadow: 0 3px 10px rgba(245, 158, 11, 0.35);
    }
    .quick-gmaps-links {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    .quick-gmaps-links a {
      background: var(--bg-dark);
      color: #fde68a;
      border: 1px solid var(--border);
      border-radius: 7px;
      padding: 5px 9px;
      font-size: 0.77rem;
      text-decoration: none;
    }
    .quick-gmaps-links a:hover {
      border-color: var(--accent);
    }
    .step-box {
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 0.83rem;
    }
    .success-toast {
      color: #34d399;
      font-size: 0.82rem;
      font-weight: 600;
    }
  `;
  document.head.appendChild(style);
}

function parseInviteParamsFromUrl() {
  const searchParams = new URLSearchParams(window.location.search || "");
  const hashRaw = window.location.hash && window.location.hash.length > 1
    ? window.location.hash.slice(1).replace(/^\?/, "")
    : "";
  const hashParams = new URLSearchParams(hashRaw);

  const invitedDb = (searchParams.get("db") || hashParams.get("db") || "").trim();
  const invitedRoom = (searchParams.get("room") || hashParams.get("room") || "").trim();
  const invitedCode = (searchParams.get("code") || hashParams.get("code") || "").trim();
  const invitedToken = (searchParams.get("inv") || hashParams.get("inv") || "").trim();

  if (invitedDb && /^https:\/\//i.test(invitedDb)) {
    runtimeDbUrl = invitedDb.replace(/\/+$/, "");
    safeStorageSet(STORAGE_KEYS.DB_URL, runtimeDbUrl);
  }

  if (invitedRoom && /^[a-f0-9]{64}$/i.test(invitedRoom)) {
    activeRoomId = invitedRoom.toLowerCase();
    safeStorageSet(STORAGE_KEYS.LAST_ROOM, activeRoomId);
    const pill = document.getElementById("invite-room-info");
    const roomWrap = document.getElementById("room-field-wrap");
    if (pill) pill.classList.remove("hidden");
    if (roomWrap) roomWrap.classList.add("hidden");
  } else {
    const rememberedRoom = safeStorageGet(STORAGE_KEYS.LAST_ROOM);
    if (rememberedRoom && /^[a-f0-9]{64}$/i.test(rememberedRoom)) {
      activeRoomId = rememberedRoom.toLowerCase();
    }
  }

  if (invitedCode) pendingInviteCode = cleanUserCode(invitedCode);
  if (invitedToken) pendingInviteToken = invitedToken.toLowerCase();
}

function cleanUserCode(raw) {
  return String(raw || "")
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, " ")
    .trim()
    .toUpperCase();
}

function getEffectiveDbUrl() {
  const raw = (CONFIG.FIREBASE_DB_URL || runtimeDbUrl || safeStorageGet(STORAGE_KEYS.DB_URL) || "").trim();
  return raw.replace(/\/+$/, "");
}

function isCloudMode() {
  return /^https:\/\//i.test(getEffectiveDbUrl());
}

function checkDbSetupUI() {
  const setupBox = document.getElementById("db-setup-box");
  if (!setupBox) return;
  const isLocalDemo = sessionStorage.getItem("tychy_demo_offline") === "1";
  if (!isCloudMode() && !isLocalDemo) {
    setupBox.classList.remove("hidden");
  } else {
    setupBox.classList.add("hidden");
  }
}

async function copyTextSafe(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed; left:-9999px; top:0;";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand("copy");
  } catch (_) {}
  ta.remove();
  return true;
}

// ============================================================================
// 1. CIEMNY / JASNY TRYB MAPY + KLASTRY + 2. DYSTANS PIESZY „BLISKO MNIE”
// ============================================================================
function initMap() {
  map = L.map("map").setView(CONFIG.TYCHY_CENTER, CONFIG.DEFAULT_ZOOM);

  const savedTheme = safeStorageGet(STORAGE_KEYS.MAP_THEME) || "dark";
  applyMapTheme(savedTheme === "light" ? "light" : "dark");

  if (typeof L.markerClusterGroup === "function") {
    markersLayer = L.markerClusterGroup({
      maxClusterRadius: 42,
      disableClusteringAtZoom: 17,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      iconCreateFunction: (cluster) => {
        const childMarkers = cluster.getAllChildMarkers();
        const hasLive = childMarkers.some((m) => Boolean(m.options && m.options.hasLiveCheckin));
        const count = cluster.getChildCount();
        const cls = hasLive ? "custom-cluster cluster-has-live" : "custom-cluster";
        const label = hasLive ? `🍻${count}` : `${count}`;
        return L.divIcon({
          html: `<div class="${cls}">${label}</div>`,
          className: "",
          iconSize: [38, 38],
          iconAnchor: [19, 19]
        });
      }
    });
  } else {
    markersLayer = L.layerGroup();
  }
  map.addLayer(markersLayer);

  map.on("click", async (e) => {
    if (!pinPickMode || !currentUser) return;

    if (pinPickMode === "manual_gps") {
      setPinPickMode(null);
      setUserCoords(e.latlng.lat, e.latlng.lng, true);
      return;
    }

    if (pinPickMode === "move_bar" && movingBarId) {
      if (roomData.bars[movingBarId]) {
        roomData.bars[movingBarId].lat = e.latlng.lat;
        roomData.bars[movingBarId].lng = e.latlng.lng;
      }
      setPinPickMode(null);
      renderEverything(false);
      await dbWritePath(activeRoomId, `bars/${movingBarId}`, "PATCH", {
        lat: e.latlng.lat,
        lng: e.latlng.lng
      });
      await syncRoomFromCloud(false);
      return;
    }

    if (pinPickMode === "new_bar") {
      pendingCoords = { lat: e.latlng.lat, lng: e.latlng.lng };
      setPinPickMode(null);
      openBarModal(null, "Odczytywanie ulicy...");

      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${e.latlng.lat}&lon=${e.latlng.lng}&zoom=18&addressdetails=1`
        );
        if (res.ok) {
          const info = await res.json();
          const nameInput = document.getElementById("bar-name-input");
          const addrInput = document.getElementById("bar-address-input");
          if (info.name && !nameInput.value) nameInput.value = info.name;
          const a = info.address || {};
          const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
          addrInput.value = street || "Tychy";
        }
      } catch (_) {
        document.getElementById("bar-address-input").value = "Tychy";
      }
    }
  });
}

function applyMapTheme(theme) {
  currentMapTheme = theme === "light" ? "light" : "dark";
  document.body.dataset.mapTheme = currentMapTheme;
  safeStorageSet(STORAGE_KEYS.MAP_THEME, currentMapTheme);

  if (activeTileLayer && map) {
    map.removeLayer(activeTileLayer);
  }

  if (currentMapTheme === "dark") {
    activeTileLayer = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      subdomains: "abcd",
      maxZoom: 20,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
    });
  } else {
    activeTileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
  }

  if (map) {
    activeTileLayer.addTo(map);
  }

  const themeBtn = document.getElementById("map-theme-btn");
  if (themeBtn) {
    themeBtn.textContent = currentMapTheme === "dark" ? "☀️ Jasna" : "🌙 Nocna";
    themeBtn.title = currentMapTheme === "dark"
      ? "Przełącz na jasną mapę dzienną"
      : "Przełącz na ciemną mapę nocną";
  }
}

function setUserCoords(lat, lng, autoSortNearest = true) {
  userCoords = { lat: Number(lat), lng: Number(lng) };

  const gpsIcon = L.divIcon({
    className: "",
    html: `<div class="user-gps-dot" title="Twoja pozycja"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });

  if (userGpsMarker) {
    userGpsMarker.setLatLng([userCoords.lat, userCoords.lng]);
  } else if (map) {
    userGpsMarker = L.marker([userCoords.lat, userCoords.lng], {
      icon: gpsIcon,
      zIndexOffset: 1500
    }).addTo(map).bindTooltip("📍 Tu jesteś teraz", { direction: "top", offset: [0, -8] });
  }

  const locBtn = document.getElementById("locate-btn");
  if (locBtn) locBtn.classList.add("active-gps");

  if (map) {
    map.flyTo([userCoords.lat, userCoords.lng], 15, { duration: 0.6 });
  }

  if (autoSortNearest) {
    const sortEl = document.getElementById("sort-select");
    if (sortEl) sortEl.value = "nearest";
  }

  renderEverything(false);
}

function requestUserLocation(autoSortNearest = true) {
  const locBtn = document.getElementById("locate-btn");
  if (!navigator.geolocation) {
    setPinPickMode("manual_gps", "📍 Twoja przeglądarka nie ma GPS – kliknij na mapie miejsce, w którym stoisz.");
    return;
  }

  if (locBtn) locBtn.textContent = "⏳ GPS...";

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      if (locBtn) locBtn.textContent = "📍 Blisko mnie";
      setUserCoords(pos.coords.latitude, pos.coords.longitude, autoSortNearest);
    },
    () => {
      if (locBtn) locBtn.textContent = "📍 Blisko mnie";
      setPinPickMode(
        "manual_gps",
        "📍 Odmowa dostępu do GPS – kliknij punkt na mapie Tychów, z którego liczyć dystans pieszy."
      );
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
  );
}

// Oblicza realistyczny dystans pieszy po ulicach (współczynnik 1.22x linii prostej, tempo 80 m/min)
function computeWalkingMetrics(barLat, barLng) {
  if (!userCoords) return null;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(barLat - userCoords.lat);
  const dLng = toRad(barLng - userCoords.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(userCoords.lat)) * Math.cos(toRad(barLat)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const straightMeters = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const walkMeters = Math.max(10, Math.round((straightMeters * 1.22) / 5) * 5);
  const walkMinutes = Math.max(1, Math.round(walkMeters / 80));

  const distText = walkMeters < 1000
    ? `${walkMeters} m`
    : `${(walkMeters / 1000).toFixed(1)} km`;

  return {
    meters: walkMeters,
    minutes: walkMinutes,
    label: `${distText} • ${walkMinutes} min pieszo`
  };
}

// ============================================================================
// 3. STATUS NA ŻYWO „SIEDZĘ TU TERAZ! 🍻” (CHECK-IN NA 3 GODZINY)
// ============================================================================
function formatRemainingCheckin(expiresAt) {
  const diffMs = Number(expiresAt) - Date.now();
  if (diffMs <= 0) return "wygasło";
  const totalMins = Math.ceil(diffMs / 60000);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

function getActiveCheckinsForBar(barId) {
  const now = Date.now();
  const barCheckins = (roomData.checkins && roomData.checkins[barId]) || {};
  const list = [];

  Object.entries(barCheckins).forEach(([uid, entry]) => {
    if (!entry || !entry.expiresAt || Number(entry.expiresAt) <= now) return;
    const member = roomData.users && roomData.users[uid];
    if (!member) return;
    list.push({
      userId: uid,
      userName: member.name || entry.userName || "Znajomy",
      userAvatar: member.avatar || entry.userAvatar || "🍻",
      startedAt: entry.startedAt || now,
      expiresAt: Number(entry.expiresAt),
      remainingLabel: formatRemainingCheckin(entry.expiresAt)
    });
  });

  return list.sort((a, b) => b.expiresAt - a.expiresAt);
}

async function checkInAtBar(barId) {
  if (!currentUser || !activeRoomId) return;
  const now = Date.now();
  const expiresAt = now + CONFIG.CHECKIN_TTL_MS;

  if (!roomData.checkins) roomData.checkins = {};

  // Jeśli użytkownik był zameldowany w innym pubie, przenieś go automatycznie do nowego miejsca
  const previousBarIds = Object.keys(roomData.checkins).filter(
    (otherId) => otherId !== barId && roomData.checkins[otherId] && roomData.checkins[otherId][currentUser.id]
  );

  for (const prevBarId of previousBarIds) {
    delete roomData.checkins[prevBarId][currentUser.id];
  }

  const payload = {
    userId: currentUser.id,
    userName: currentUser.name,
    userAvatar: currentUser.avatar || "🍺",
    startedAt: now,
    expiresAt
  };

  if (!roomData.checkins[barId]) roomData.checkins[barId] = {};
  roomData.checkins[barId][currentUser.id] = payload;

  // Natychmiastowe odświeżenie interfejsu (0 ms)
  renderEverything(false);

  for (const prevBarId of previousBarIds) {
    await dbWritePath(activeRoomId, `checkins/${prevBarId}/${currentUser.id}`, "DELETE");
  }
  await dbWritePath(activeRoomId, `checkins/${barId}/${currentUser.id}`, "PUT", payload);
  await syncRoomFromCloud(true);
}

async function checkOutFromBar(barId) {
  if (!currentUser || !activeRoomId) return;
  if (roomData.checkins && roomData.checkins[barId]) {
    delete roomData.checkins[barId][currentUser.id];
  }
  renderEverything(false);
  await dbWritePath(activeRoomId, `checkins/${barId}/${currentUser.id}`, "DELETE");
  await syncRoomFromCloud(true);
}

// ============================================================================
// KOMUNIKACJA Z BAZĄ FIREBASE (BEZ CACHE PRZEGLĄDARKI)
// ============================================================================
function normalizeRoomPayload(data) {
  if (!data || typeof data !== "object") return null;
  const usersObj = {};
  Object.entries(data.users || {}).forEach(([k, val]) => {
    if (val && typeof val === "object") {
      usersObj[k] = { ...val, id: val.id || k };
    }
  });
  return {
    meta: data.meta || {},
    users: usersObj,
    bars: data.bars || {},
    ratings: data.ratings || {},
    wishlist: data.wishlist || {},
    checkins: data.checkins || {},
    meetup: data.meetup || null
  };
}

async function dbReadRoom(roomId) {
  if (!roomId) return null;

  if (isCloudMode()) {
    const url = `${getEffectiveDbUrl()}/rooms/${roomId}.json?_t=${Date.now()}`;
    const res = await fetch(url, { method: "GET", cache: "no-store" });
    if (!res.ok) throw new Error(`Błąd bazy (${res.status}) – sprawdź Reguły Firebase`);
    const raw = await res.json();
    if (roomId === DEFAULT_HUB_KEY) return raw;
    return normalizeRoomPayload(raw);
  }

  const allLocal = JSON.parse(safeStorageGet(STORAGE_KEYS.LOCAL_ROOMS) || "{}");
  if (roomId === DEFAULT_HUB_KEY) return allLocal[DEFAULT_HUB_KEY] || null;
  return normalizeRoomPayload(allLocal[roomId] || null);
}

async function dbWritePath(roomId, subPath, method, payload) {
  mutationVersion++;

  if (isCloudMode()) {
    const cleanSub = subPath.replace(/^\/+/, "");
    const url = `${getEffectiveDbUrl()}/rooms/${roomId}${cleanSub ? "/" + cleanSub : ""}.json`;
    const opts = {
      method,
      cache: "no-store",
      headers: { "Content-Type": "application/json" }
    };
    if (method !== "DELETE") opts.body = JSON.stringify(payload);
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error(`Błąd zapisu (${res.status})`);
    return;
  }

  const allLocal = JSON.parse(safeStorageGet(STORAGE_KEYS.LOCAL_ROOMS) || "{}");
  if (!allLocal[roomId]) allLocal[roomId] = {};
  const parts = subPath.replace(/^\/+/, "").split("/").filter(Boolean);

  if (parts.length === 0) {
    allLocal[roomId] = payload;
  } else {
    let ref = allLocal[roomId];
    for (let i = 0; i < parts.length - 1; i++) {
      if (!ref[parts[i]] || typeof ref[parts[i]] !== "object") ref[parts[i]] = {};
      ref = ref[parts[i]];
    }
    const last = parts[parts.length - 1];
    if (method === "DELETE") {
      delete ref[last];
    } else if (method === "PATCH" && typeof payload === "object") {
      ref[last] = { ...(ref[last] || {}), ...payload };
    } else {
      ref[last] = payload;
    }
  }
  safeStorageSet(STORAGE_KEYS.LOCAL_ROOMS, JSON.stringify(allLocal));
}

async function registerDefaultHubRoom(roomId) {
  if (!roomId || roomId === DEFAULT_HUB_KEY) return;
  try {
    await dbWritePath(DEFAULT_HUB_KEY, "", "PUT", {
      roomId,
      updatedAt: new Date().toISOString()
    });
  } catch (_) {}
}

async function sanitizeLegacyPlaintextCodesInDb() {
  if (!currentUser || currentUser.role !== "admin" || !activeRoomId) return;
  for (const u of Object.values(roomData.users || {})) {
    const updates = {};
    let needsUpdate = false;

    if (!u.inviteToken && u.codeHash) {
      updates.inviteToken = (await sha256Hex("INV_" + u.codeHash)).slice(0, 32);
      u.inviteToken = updates.inviteToken;
      needsUpdate = true;
    }

    if (u.codePreview) {
      if (u.role !== "admin") {
        saveCodeInAdminVault(activeRoomId, u.id, u.codePreview);
      }
      delete u.codePreview;
      await dbWritePath(activeRoomId, `users/${u.id}/codePreview`, "DELETE");
    }

    if (needsUpdate) {
      await dbWritePath(activeRoomId, `users/${u.id}`, "PATCH", updates);
    }
  }
}

async function resolveRoomIdForLogin() {
  const manualSecretEl = document.getElementById("login-room-input");
  const manualSecret = manualSecretEl ? manualSecretEl.value.trim().toUpperCase() : "";

  if (manualSecret) {
    return await sha256Hex("ROOM_" + manualSecret);
  }
  if (activeRoomId && /^[a-f0-9]{64}$/i.test(activeRoomId)) {
    return activeRoomId;
  }

  const hub = await dbReadRoom(DEFAULT_HUB_KEY);
  if (hub && hub.roomId && /^[a-f0-9]{64}$/i.test(hub.roomId)) {
    activeRoomId = hub.roomId;
    safeStorageSet(STORAGE_KEYS.LAST_ROOM, activeRoomId);
    return activeRoomId;
  }
  return "";
}

async function syncRoomFromCloud(silent = false) {
  if (!activeRoomId || !currentUser) return;
  const versionBeforeFetch = mutationVersion;
  if (!silent) updateStatus("Synchronizacja...");

  try {
    const data = await dbReadRoom(activeRoomId);
    if (versionBeforeFetch !== mutationVersion) return;

    if (!data || !data.users || !data.users[currentUser.id]) {
      logoutUser("Twoje konto zostało usunięte lub zmieniono pokój.");
      return;
    }

    currentUser = data.users[currentUser.id];
    roomData = data;

    const modeIcon = isCloudMode() ? "☁️ Na żywo" : "💾 Offline";
    updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} lokali`);
    renderEverything(silent);
  } catch (err) {
    updateStatus("⚠️ Błąd połączenia");
    console.error(err);
  }
}

// ============================================================================
// LOGOWANIE KODEM, TOKENEM ZAPROSZENIA I OBSŁUGA SESJI
// ============================================================================
async function executeInviteTokenLogin(invToken) {
  const errEl = document.getElementById("login-error");
  errEl.classList.add("hidden");

  try {
    const roomIdToUse = await resolveRoomIdForLogin();
    if (!roomIdToUse) return;
    const data = await dbReadRoom(roomIdToUse);
    if (!data || !data.users) return;

    const matchedUser = Object.values(data.users).find(
      (u) => u.inviteToken && u.inviteToken.toLowerCase() === invToken.toLowerCase()
    );

    if (!matchedUser) {
      errEl.textContent = "Link zaproszenia wygasł lub kod został zmieniony przez Admina.";
      errEl.classList.remove("hidden");
      return;
    }

    activeRoomId = roomIdToUse;
    pendingInviteToken = "";
    cleanUrlAfterInviteLogin(activeRoomId);
    finishLogin(matchedUser, data);
  } catch (err) {
    errEl.textContent = err.message || "Błąd logowania z zaproszenia.";
    errEl.classList.remove("hidden");
  }
}

async function executeCodeLogin(rawCodeInput, isAutoInvite = false) {
  const errEl = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit-btn");
  errEl.classList.add("hidden");

  const cleanedCode = cleanUserCode(rawCodeInput);
  if (!cleanedCode) {
    errEl.textContent = "Wpisz swój kod dostępu.";
    errEl.classList.remove("hidden");
    return;
  }

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = isAutoInvite ? "Logowanie z zaproszenia..." : "Sprawdzanie kodu...";
  }

  try {
    const roomIdToUse = await resolveRoomIdForLogin();
    if (!roomIdToUse) {
      errEl.textContent = "Otwórz link zaproszenia od Admina lub kliknij „Wpisz ręcznie hasło pokoju”.";
      errEl.classList.remove("hidden");
      document.getElementById("room-field-wrap").classList.remove("hidden");
      return;
    }

    const data = await dbReadRoom(roomIdToUse);
    if (!data || !data.users || Object.keys(data.users).length === 0) {
      errEl.textContent = "Nie znaleziono pokoju ekipy w bazie danych.";
      errEl.classList.remove("hidden");
      return;
    }

    const inputCodeHash = await sha256Hex("PIN_" + cleanedCode);

    const matchedUser = Object.values(data.users).find((u) => {
      if (u.codeHash && u.codeHash === inputCodeHash) return true;
      if (u.codePreview && cleanUserCode(u.codePreview) === cleanedCode) return true;
      return false;
    });

    if (!matchedUser) {
      errEl.textContent = `Nieprawidłowy kod dostępu („${cleanedCode}”).`;
      errEl.classList.remove("hidden");
      return;
    }

    activeRoomId = roomIdToUse;
    pendingInviteCode = "";
    cleanUrlAfterInviteLogin(activeRoomId);
    finishLogin(matchedUser, data);
  } catch (err) {
    errEl.textContent = err.message || "Błąd połączenia z bazą danych Firebase.";
    errEl.classList.remove("hidden");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Wejdź do mapy";
    }
  }
}

function cleanUrlAfterInviteLogin(roomId) {
  try {
    const url = new URL(window.location.href);
    url.hash = "";
    url.searchParams.delete("code");
    url.searchParams.delete("inv");
    if (roomId) url.searchParams.set("room", roomId);
    if (!CONFIG.FIREBASE_DB_URL && isCloudMode()) {
      url.searchParams.set("db", getEffectiveDbUrl());
    }
    window.history.replaceState(null, "", url.pathname + url.search);
  } catch (_) {}
}

async function tryRestoreSession() {
  try {
    const saved = JSON.parse(safeStorageGet(STORAGE_KEYS.SESSION) || "null");
    if (!saved || !saved.roomId || !saved.userId) return;
    if (activeRoomId && activeRoomId !== saved.roomId) return;

    const data = await dbReadRoom(saved.roomId);
    if (data && data.users && data.users[saved.userId]) {
      const user = data.users[saved.userId];
      if (!saved.codeHash || user.codeHash === saved.codeHash) {
        activeRoomId = saved.roomId;
        finishLogin(user, data);
      }
    }
  } catch (_) {}
}

function finishLogin(user, initialRoomData) {
  currentUser = user;
  crewShellRenderedForKey = "";
  roomData = normalizeRoomPayload(initialRoomData) || {
    meta: {},
    users: { [user.id]: user },
    bars: {},
    ratings: {},
    wishlist: {},
    checkins: {},
    meetup: null
  };

  safeStorageSet(STORAGE_KEYS.LAST_ROOM, activeRoomId);
  safeStorageSet(
    STORAGE_KEYS.SESSION,
    JSON.stringify({ roomId: activeRoomId, userId: user.id, codeHash: user.codeHash || "" })
  );

  if (user.role === "admin") {
    registerDefaultHubRoom(activeRoomId);
    sanitizeLegacyPlaintextCodesInDb();
  }

  document.getElementById("current-user-badge").textContent = `${user.avatar || "🍺"} ${user.name}`;
  document.getElementById("auth-modal").classList.add("hidden");

  const modeIcon = isCloudMode() ? "☁️ Na żywo" : "💾 Offline";
  updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} lokali`);

  if (map) setTimeout(() => map.invalidateSize(), 150);
  renderEverything(false);

  if (syncIntervalId) clearInterval(syncIntervalId);
  syncIntervalId = setInterval(() => {
    if (!document.hidden) syncRoomFromCloud(true);
  }, 15000);
}

function logoutUser(msg = "") {
  safeStorageRemove(STORAGE_KEYS.SESSION);
  currentUser = null;
  selectedBarId = null;
  pinPickMode = null;
  crewShellRenderedForKey = "";

  if (syncIntervalId) clearInterval(syncIntervalId);

  const detailEl = document.getElementById("detail-view");
  const listEl = document.getElementById("list-view");
  const bannerEl = document.getElementById("pin-banner");
  if (detailEl) detailEl.classList.add("hidden");
  if (listEl) listEl.classList.remove("hidden");
  if (bannerEl) bannerEl.classList.add("hidden");
  switchSidebarTab("bars");

  document.getElementById("login-code-input").value = "";
  const errEl = document.getElementById("login-error");
  if (msg) {
    errEl.textContent = msg;
    errEl.classList.remove("hidden");
  } else {
    errEl.classList.add("hidden");
  }
  document.getElementById("auth-modal").classList.remove("hidden");
}

// ============================================================================
// IMPORT Z GOOGLE MAPS
// ============================================================================
function injectTopbarGoogleButton() {
  const actions = document.querySelector(".topbar-actions");
  const addBarBtn = document.getElementById("add-bar-btn");
  if (!actions || !addBarBtn || document.getElementById("open-gmaps-import-top-btn")) return;

  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "open-gmaps-import-top-btn";
  btn.className = "btn-secondary";
  btn.innerHTML = "📍 Import z Google";
  btn.title = "Zaimportuj hurtowo bary i restauracje prosto z Google Maps";
  btn.addEventListener("click", openGoogleImportModal);
  actions.insertBefore(btn, addBarBtn);
}

function createGoogleMapsCollectorHref() {
  const script = `(function(){
    if(!location.hostname.includes("google.")||!location.pathname.includes("/maps")){
      alert("Przeciągnij ten pomarańczowy przycisk myszką na górny pasek zakładek przeglądarki! Potem wejdź na kartę Google Maps i kliknij tę zakładkę.");
      return;
    }
    var prev=document.getElementById("tb-gmaps-collector");
    if(prev)prev.remove();
    var store=new Map();
    function parseCard(card,name){
      if(!card)return{addr:"Tychy",cat:""};
      var parts=[];
      var nodes=card.querySelectorAll("span,div");
      for(var i=0;i<nodes.length;i++){
        if(nodes[i].children.length===0){
          var t=(nodes[i].textContent||"").trim();
          if(t&&t!=="·"&&t!==name)parts.push(t);
        }
      }
      var cat="",addr="";
      for(var j=0;j<parts.length;j++){
        var p=parts[j];
        if(/^[0-5][,.][0-9]$/.test(p)||/^\\([0-9\\s]+\\)$/.test(p)||/zł|PLN/i.test(p)||/Otwarte|Zamknięte|Zamknięcie|Otwarcie|Całodobowo|Tymczasowo|[0-9]{1,2}:[0-9]{2}/i.test(p))continue;
        if(!cat&&p.length<30&&!/[0-9]/.test(p)&&/pub|bar|browar|restauracja|pizzeria|klub|kawiarnia|kręgielnia|bilard|ogródek|bistro|gospoda|karczma|winiarnia|sushi|burger|steak/i.test(p)){
          cat=p;continue;
        }
        if(!addr&&p.length>3&&p.length<55&&(/[0-9]/.test(p)||/^(ul\\.|al\\.|pl\\.|aleja|plac|os\\.|Nad Jeziorem)/i.test(p))&&!/km\\b|min\\b|opinii|gwiazd/i.test(p)){
          addr=p;
        }
      }
      return{addr:addr||"Tychy",cat:cat||""};
    }
    function scan(){
      var links=document.querySelectorAll('a[href*="/maps/place/"]');
      for(var i=0;i<links.length;i++){
        var a=links[i];
        var href=a.getAttribute("href")||"";
        var re=/!3d(-?[0-9]+\\.[0-9]+)!4d(-?[0-9]+\\.[0-9]+)/g;
        var m,last=null;
        while((m=re.exec(href))!==null){last=m;}
        if(!last)continue;
        var lat=parseFloat(last[1]),lng=parseFloat(last[2]);
        if(isNaN(lat)||isNaN(lng))continue;
        var name=(a.getAttribute("aria-label")||"").trim();
        if(!name){
          var pm=href.match(/\\/maps\\/place\\/([^/@?]+)/);
          if(pm)try{name=decodeURIComponent(pm[1].replace(/\\+/g," ")).trim();}catch(e){}
        }
        if(!name||name==="Wyniki")continue;
        var card=a.closest('[role="article"]')||a.parentElement;
        var info=parseCard(card,name);
        var key=name.toLowerCase()+"_"+lat.toFixed(4)+"_"+lng.toFixed(4);
        if(!store.has(key)){
          store.set(key,{name:name,address:info.addr,category:info.cat,lat:lat,lng:lng});
        }
      }
      renderStat();
    }
    var box=document.createElement("div");
    box.id="tb-gmaps-collector";
    box.style.cssText="position:fixed;top:16px;right:16px;z-index:2147483647;background:#181b22;color:#f3f4f6;border:2px solid #f59e0b;border-radius:12px;padding:14px;width:320px;font-family:system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,0.7);display:flex;flex-direction:column;gap:9px;";
    var top=document.createElement("div");
    top.style.cssText="display:flex;justify-content:space-between;align-items:center;font-weight:700;color:#f59e0b;font-size:14px;";
    var ttl=document.createElement("span");
    ttl.textContent="🍺 Zbieracz Tyskie Bary";
    var cls=document.createElement("button");
    cls.textContent="✕";
    cls.style.cssText="background:none;border:none;color:#9ca3af;cursor:pointer;font-size:16px;";
    var stat=document.createElement("div");
    stat.style.cssText="font-size:12.5px;line-height:1.4;color:#d1d5db;";
    var scrollBtn=document.createElement("button");
    scrollBtn.textContent="⏬ Auto-przewiń listę do końca";
    scrollBtn.style.cssText="background:#222733;color:#f3f4f6;border:1px solid #313847;border-radius:8px;padding:8px;cursor:pointer;font-weight:600;font-size:12.5px;";
    var copyBtn=document.createElement("button");
    copyBtn.style.cssText="background:#f59e0b;color:#111;border:none;border-radius:8px;padding:9px;cursor:pointer;font-weight:800;font-size:13px;";
    function renderStat(){
      stat.textContent="Zebrano już: "+store.size+" lokali. Możesz przewinąć listę lub wpisać kolejne hasło w Google Maps – licznik sam zbiera wszystko na bieżąco!";
      copyBtn.textContent="📋 Skopiuj zebrane ("+store.size+") do aplikacji";
    }
    var watchIv=setInterval(scan,1400);
    cls.onclick=function(){clearInterval(watchIv);box.remove();};
    scrollBtn.onclick=function(){
      var feed=document.querySelector('[role="feed"]');
      if(!feed){
        alert("Wpisz w wyszukiwarkę Google Maps np. „bary Tychy”, aby pojawiła się boczna lista lokali.");
        return;
      }
      scrollBtn.disabled=true;
      var steps=0;
      var siv=setInterval(function(){
        feed.scrollBy(0,950);
        scan();
        steps++;
        scrollBtn.textContent="⏳ Przewijanie... ("+store.size+" lokali)";
        if(steps>=16||(feed.scrollTop+feed.clientHeight>=feed.scrollHeight-10&&steps>4)){
          clearInterval(siv);
          scrollBtn.disabled=false;
          scrollBtn.textContent="⏬ Przewiń jeszcze niżej";
          scan();
        }
      },600);
    };
    copyBtn.onclick=function(){
      scan();
      var txt=JSON.stringify({source:"gmaps_collector",items:Array.from(store.values())});
      function done(){
        copyBtn.style.background="#10b981";
        copyBtn.textContent="✅ Skopiowano "+store.size+"! Wróć do apki i wciśnij Ctrl+V";
        setTimeout(function(){copyBtn.style.background="#f59e0b";renderStat();},3500);
      }
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(txt).then(done).catch(function(){fb(txt,done);});
      }else{fb(txt,done);}
    };
    function fb(t,cb){
      var ta=document.createElement("textarea");
      ta.value=t;ta.style.cssText="position:fixed;left:-9999px;";
      document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();cb();
    }
    top.appendChild(ttl);top.appendChild(cls);
    box.appendChild(top);box.appendChild(stat);box.appendChild(scrollBtn);box.appendChild(copyBtn);
    document.body.appendChild(box);
    scan();
  })();`;

  return "javascript:" + encodeURIComponent(script.replace(/\s+/g, " "));
}

function buildGoogleImportModal() {
  if (document.getElementById("google-import-modal")) return;

  const modal = document.createElement("div");
  modal.id = "google-import-modal";
  modal.className = "modal-backdrop hidden";
  modal.innerHTML = `
    <div class="modal-card wide-modal" style="max-width:580px;">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h2>📍 Import prosto z Google Maps</h2>
        <button type="button" id="close-gmaps-modal-top" class="btn-secondary small">✕</button>
      </div>

      <div class="step-box">
        <strong>Krok 1: Otwórz Google Maps na Tychach</strong>
        <div class="quick-gmaps-links">
          <a href="https://www.google.pl/maps/search/bary+i+puby+Tychy/@50.1235,18.9885,13z" target="_blank" rel="noopener">↗ Bary i puby Tychy</a>
          <a href="https://www.google.pl/maps/search/drink+bar+kluby+kr%C4%99gielnia+Tychy/@50.1235,18.9885,13z" target="_blank" rel="noopener">↗ Drink bary i kluby</a>
          <a href="https://www.google.pl/maps/search/restauracje+i+pizzerie+Tychy/@50.1235,18.9885,13z" target="_blank" rel="noopener">↗ Restauracje i pizzerie</a>
        </div>
      </div>

      <div class="step-box">
        <strong>Krok 2: Skopiuj listę lokali z Google Maps</strong>
        <p class="muted small-text">
          • <strong>Bez instalacji (myszką):</strong> Przewiń boczną listę wyników w Google Maps w dół, zaznacz ją myszką od góry do dołu i wciśnij <code>Ctrl + C</code>.<br/>
          • <strong>Automat 1-klik:</strong> Przeciągnij ten przycisk na pasek zakładek przeglądarki:
          <a id="gmaps-bookmarklet-link" class="bookmarklet-pill" title="Przeciągnij mnie na pasek zakładek!">🍺 Zbieracz Google Maps</a>
          i kliknij go na karcie Google Maps.
        </p>
      </div>

      <div id="gmaps-paste-zone" class="gmaps-dropzone" tabindex="0">
        <div style="font-size:1.35rem; margin-bottom:4px;">📋 Kliknij tutaj i wciśnij <strong>Ctrl + V</strong></div>
        <p class="muted small-text" style="margin-bottom:8px;">
          Możesz wkleić zaznaczoną listę z Google Maps, paczkę ze Zbieracza, pojedyncze linki lub wgrać plik <code>.kml</code>.
        </p>
        <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
          <button type="button" id="read-clipboard-btn" class="btn-primary small">📋 Wklej ze schowka jednym kliknięciem</button>
          <button type="button" id="upload-kml-btn" class="btn-secondary small">📁 Wgraj plik .KML / .GeoJSON</button>
        </div>
        <input type="file" id="gmaps-file-input" accept=".kml,.json,.geojson" class="hidden" />
      </div>

      <div id="gmaps-shortlink-helper" class="step-box hidden" style="border-color:var(--accent);">
        <strong style="color:#fbbf24;">📱 Wykryto skrócony link z telefonu (goo.gl)</strong>
        <p class="muted small-text">Wpisz nazwę tego lokalu w Tychach, aby automatycznie pobrać jego dokładną pinezkę:</p>
        <div style="display:flex; gap:6px;">
          <input type="text" id="gmaps-shortlink-name-input" placeholder="np. Pub pod Browarem" />
          <button type="button" id="gmaps-shortlink-resolve-btn" class="btn-primary small">Znajdź</button>
        </div>
      </div>

      <div id="gmaps-preview-section" class="hidden" style="display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
          <strong id="gmaps-preview-summary" style="color:var(--green); font-size:0.86rem;"></strong>
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button type="button" id="gm-sel-tychy-btn" class="btn-secondary small">☑️ Wszystkie w Tychach</button>
            <button type="button" id="gm-sel-bars-btn" class="btn-secondary small">🍺 Tylko puby/bary</button>
            <button type="button" id="gm-sel-none-btn" class="btn-secondary small">Odznacz</button>
          </div>
        </div>

        <input type="search" id="gmaps-preview-filter" placeholder="Szukaj na zaimportowanej liście..." />
        <div id="gmaps-preview-list" class="checklist-box" style="max-height:240px;"></div>
      </div>

      <div class="modal-actions">
        <button type="button" id="close-gmaps-modal-btn" class="btn-secondary">Zamknij</button>
        <button type="button" id="save-gmaps-import-btn" class="btn-primary hidden">💾 Dodaj zaznaczone do mapy</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const bmLink = document.getElementById("gmaps-bookmarklet-link");
  bmLink.href = createGoogleMapsCollectorHref();
  bmLink.addEventListener("click", (e) => {
    e.preventDefault();
    alert("Chwyć ten pomarańczowy przycisk lewym przyciskiem myszy i przeciągnij go na górny pasek zakładek przeglądarki (Ctrl+Shift+B pokazuje pasek). Następnie kliknij go na otwartej karcie Google Maps!");
  });

  const closeModal = () => modal.classList.add("hidden");
  document.getElementById("close-gmaps-modal-top").addEventListener("click", closeModal);
  document.getElementById("close-gmaps-modal-btn").addEventListener("click", closeModal);

  document.getElementById("gmaps-shortlink-resolve-btn").addEventListener("click", async () => {
    const q = document.getElementById("gmaps-shortlink-name-input").value.trim();
    if (!q) return;
    const found = await geocodeNameInTychy(q);
    if (found) {
      document.getElementById("gmaps-shortlink-helper").classList.add("hidden");
      ingestGoogleCandidates([found]);
    } else {
      alert("Nie znaleziono lokalu o tej nazwie w Tychach.");
    }
  });

  window.addEventListener("paste", async (e) => {
    if (modal.classList.contains("hidden")) return;
    const activeId = document.activeElement ? document.activeElement.id : "";
    if (activeId === "gmaps-preview-filter" || activeId === "gmaps-shortlink-name-input") return;
    e.preventDefault();
    const htmlData = e.clipboardData ? e.clipboardData.getData("text/html") : "";
    const textData = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    await processPastedGoogleData(htmlData, textData);
  });

  document.getElementById("read-clipboard-btn").addEventListener("click", async (e) => {
    e.stopPropagation();
    let htmlText = "";
    let plainText = "";

    try {
      if (navigator.clipboard && navigator.clipboard.read) {
        const clipItems = await navigator.clipboard.read();
        for (const item of clipItems) {
          if (item.types.includes("text/html")) {
            const blob = await item.getType("text/html");
            htmlText = await blob.text();
          }
          if (item.types.includes("text/plain")) {
            const blob = await item.getType("text/plain");
            plainText = await blob.text();
          }
        }
      } else if (navigator.clipboard && navigator.clipboard.readText) {
        plainText = await navigator.clipboard.readText();
      }
    } catch (_) {
      alert("Kliknij w ramkę i wciśnij na klawiaturze Ctrl + V.");
      return;
    }

    await processPastedGoogleData(htmlText, plainText);
  });

  document.getElementById("upload-kml-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("gmaps-file-input").click();
  });
  document.getElementById("gmaps-file-input").addEventListener("change", handleGoogleFileUpload);

  document.getElementById("gmaps-preview-filter").addEventListener("input", renderGooglePreviewList);

  document.getElementById("gm-sel-tychy-btn").addEventListener("click", () => {
    googleImportCandidates.forEach((c) => {
      c.selected = c.inTychy && !c.isFastFoodOrCafe;
    });
    renderGooglePreviewList();
  });

  document.getElementById("gm-sel-bars-btn").addEventListener("click", () => {
    googleImportCandidates.forEach((c) => {
      c.selected = c.inTychy && c.isStrictBar;
    });
    renderGooglePreviewList();
  });

  document.getElementById("gm-sel-none-btn").addEventListener("click", () => {
    googleImportCandidates.forEach((c) => (c.selected = false));
    renderGooglePreviewList();
  });

  document.getElementById("save-gmaps-import-btn").addEventListener("click", async () => {
    const selected = googleImportCandidates.filter((c) => c.selected);
    if (selected.length === 0) {
      alert("Zaznacz przynajmniej jeden lokal na liście.");
      return;
    }

    const saveBtn = document.getElementById("save-gmaps-import-btn");
    saveBtn.disabled = true;
    saveBtn.textContent = "Zapisywanie w bazie ekipy...";

    try {
      const patchPayload = {};
      selected.forEach((c) => {
        const barObj = {
          id: c.id,
          name: c.name,
          address: c.address || "Tychy",
          lat: c.lat,
          lng: c.lng,
          tags: c.tags || [],
          addedBy: currentUser ? currentUser.name : "Google Maps"
        };
        patchPayload[c.id] = barObj;
        roomData.bars[c.id] = barObj;
      });

      modal.classList.add("hidden");
      googleImportCandidates = [];
      renderEverything(false);
      await dbWritePath(activeRoomId, "bars", "PATCH", patchPayload);
      await syncRoomFromCloud(false);
      switchSidebarTab("bars");
    } catch (err) {
      alert("Błąd zapisu: " + (err.message || err));
    } finally {
      saveBtn.disabled = false;
    }
  });
}

function openGoogleImportModal() {
  googleImportCandidates = [];
  document.getElementById("gmaps-shortlink-helper").classList.add("hidden");
  document.getElementById("gmaps-preview-section").classList.add("hidden");
  document.getElementById("save-gmaps-import-btn").classList.add("hidden");
  document.getElementById("gmaps-preview-filter").value = "";
  document.getElementById("google-import-modal").classList.remove("hidden");
}

async function processPastedGoogleData(htmlText, plainText) {
  const rawItems = [];
  let sawBareShortLink = false;

  if (plainText && plainText.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(plainText.trim());
      if (parsed && parsed.source === "gmaps_collector" && Array.isArray(parsed.items)) {
        rawItems.push(...parsed.items);
      }
    } catch (_) {}
  }

  if (rawItems.length === 0 && htmlText && htmlText.includes("/maps/place/")) {
    const doc = new DOMParser().parseFromString(htmlText, "text/html");
    const links = Array.from(doc.querySelectorAll('a[href*="/maps/place/"]'));
    const matchedNames = new Set();

    links.forEach((a) => {
      const href = a.getAttribute("href") || "";
      const coords = extractCoordsFromGoogleUrl(href);
      if (!coords) return;

      let name = (a.getAttribute("aria-label") || "").trim();
      if (!name) name = extractNameFromGoogleUrl(href);
      if (!name || name === "Wyniki") return;

      const card = a.closest('[role="article"]') || a.parentElement;
      const meta = extractCardAddressAndCategory(card, name);

      matchedNames.add(name.toLowerCase());
      rawItems.push({
        name,
        address: meta.address,
        category: meta.category,
        lat: coords.lat,
        lng: coords.lng
      });
    });

    const headlines = Array.from(doc.querySelectorAll(".fontHeadlineSmall, .qBF1Pd"));
    for (const hl of headlines) {
      const hName = (hl.textContent || "").trim();
      if (hName && !matchedNames.has(hName.toLowerCase())) {
        const geocoded = await geocodeNameInTychy(hName);
        if (geocoded) {
          matchedNames.add(hName.toLowerCase());
          rawItems.push(geocoded);
        }
      }
    }
  }

  if (rawItems.length === 0 && plainText) {
    const lines = plainText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const urls = plainText.match(/https?:\/\/[^\s]+/g) || [];

    for (const u of urls) {
      const coords = extractCoordsFromGoogleUrl(u);
      const name = extractNameFromGoogleUrl(u);
      if (coords && name) {
        rawItems.push({ name, address: "Tychy", category: "", lat: coords.lat, lng: coords.lng });
      } else if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(u)) {
        const nonUrlLine = lines.find((l) => !l.startsWith("http"));
        if (nonUrlLine) {
          const geocoded = await geocodeNameInTychy(nonUrlLine);
          if (geocoded) rawItems.push(geocoded);
        } else {
          sawBareShortLink = true;
        }
      }
    }
  }

  if (rawItems.length === 0 && sawBareShortLink) {
    const helper = document.getElementById("gmaps-shortlink-helper");
    helper.classList.remove("hidden");
    document.getElementById("gmaps-shortlink-name-input").focus();
    return;
  }

  if (rawItems.length === 0) {
    alert(
      "Nie wykryto lokali z Google Maps w schowku.\n\n" +
      "Na stronie Google Maps zaznacz myszką boczną listę wyników (Ctrl+C) albo użyj przycisku „Zbieracz Google Maps”."
    );
    return;
  }

  document.getElementById("gmaps-shortlink-helper").classList.add("hidden");
  ingestGoogleCandidates(rawItems);
}

function extractCoordsFromGoogleUrl(url) {
  const re3d = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/g;
  let m;
  let last = null;
  while ((m = re3d.exec(url)) !== null) last = m;
  if (last) return { lat: Number(last[1]), lng: Number(last[2]) };

  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };

  const qMatch = url.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) return { lat: Number(qMatch[1]), lng: Number(qMatch[2]) };
  return null;
}

function extractNameFromGoogleUrl(url) {
  const m = url.match(/\/maps\/place\/([^/@?]+)/i);
  if (!m || !m[1]) return "";
  try {
    return decodeURIComponent(m[1].replace(/\+/g, " ")).trim();
  } catch (_) {
    return m[1].replace(/\+/g, " ").trim();
  }
}

function extractCardAddressAndCategory(cardEl, venueName) {
  if (!cardEl) return { address: "Tychy", category: "" };

  const leafTexts = [];
  cardEl.querySelectorAll("span, div").forEach((node) => {
    if (node.children.length === 0) {
      const t = (node.textContent || "").trim();
      if (t && t !== "·" && t !== venueName) leafTexts.push(t);
    }
  });

  let category = "";
  let address = "";

  for (const p of leafTexts) {
    if (
      /^[0-5][,.]\d$/.test(p) ||
      /^\([\d\s]+\)$/.test(p) ||
      /zł|PLN/i.test(p) ||
      /Otwarte|Zamknięte|Zamknięcie|Otwarcie|Całodobowo|Tymczasowo|\d{1,2}:\d{2}/i.test(p)
    ) {
      continue;
    }
    if (
      !category &&
      p.length < 30 &&
      !/\d/.test(p) &&
      /pub|bar|browar|restauracja|pizzeria|klub|kawiarnia|kręgielnia|bilard|ogródek|bistro|gospoda|karczma|winiarnia|sushi|burger/i.test(p)
    ) {
      category = p;
      continue;
    }
    if (
      !address &&
      p.length > 3 &&
      p.length < 55 &&
      (/\d/.test(p) || /^(ul\.|al\.|pl\.|aleja|plac|os\.|Nad Jeziorem)/i.test(p)) &&
      !/km\b|min\b|opinii|gwiazd/i.test(p)
    ) {
      address = p;
    }
  }

  return { address: address || "Tychy", category };
}

async function geocodeNameInTychy(queryText) {
  try {
    const clean = queryText.split("·")[0].trim();
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(clean + ", Tychy")}&limit=1&addressdetails=1`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const arr = await res.json();
    if (!arr || arr.length === 0) return null;
    const hit = arr[0];
    const a = hit.address || {};
    const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
    return {
      name: hit.name || clean,
      address: street || "Tychy",
      category: "",
      lat: Number(hit.lat),
      lng: Number(hit.lon)
    };
  } catch (_) {
    return null;
  }
}

function autoDetectVenueTags(name, category) {
  const combined = `${name} ${category}`.toLowerCase();
  const tags = [];
  if (/browar|kraft|craft|wielokran|piwiarni|multitap/.test(combined)) tags.push("krafty");
  if (/ogródek|ogrodek|plaża|plaza|biergarten/.test(combined)) tags.push("ogrodek");
  if (/kręgielni|kregielni|bilard|dart|rzutki/.test(combined)) tags.push("bilard");
  if (/sport/.test(combined)) tags.push("mecze");
  return tags;
}

function isDuplicateVenue(name, lat, lng, list) {
  const norm = (name || "").trim().toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, "");
  return list.some((b) => {
    const bNorm = (b.name || "").trim().toLowerCase().replace(/[^a-z0-9ąćęłńóśźż]/g, "");
    const distMeters = Math.hypot((b.lat - lat) * 111320, (b.lng - lng) * 71500);
    if (distMeters < 40 && norm === bNorm) return true;
    if (distMeters < 280 && norm && bNorm && norm === bNorm) return true;
    return false;
  });
}

function ingestGoogleCandidates(rawItems) {
  const existingBars = Object.values(roomData.bars || {});
  const mergedMap = new Map();

  googleImportCandidates.forEach((c) => mergedMap.set(c.id, c));
  let skippedExisting = 0;

  rawItems.forEach((item) => {
    const lat = Number(item.lat);
    const lng = Number(item.lng);
    const name = String(item.name || "").trim();
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return;

    if (isDuplicateVenue(name, lat, lng, existingBars)) {
      skippedExisting++;
      return;
    }

    const distKm = Math.hypot(
      (lat - CONFIG.TYCHY_CENTER[0]) * 111.32,
      (lng - CONFIG.TYCHY_CENTER[1]) * 71.5
    );
    const inTychy = distKm <= 9.5;

    const catText = String(item.category || "").trim();
    const fullCheck = `${name} ${catText}`;

    const isFastFoodOrCafe =
      DAYTIME_OR_FASTFOOD_RE.test(fullCheck) && !DEFINITE_PUB_OVERRIDE_RE.test(fullCheck);
    const isStrictBar = !isFastFoodOrCafe && STRICT_BAR_CAT_RE.test(fullCheck);

    const cleanSlug = name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14);
    const id = `gm_${cleanSlug}_${Math.round(lat * 10000)}_${Math.round(lng * 10000)}`;

    if (!mergedMap.has(id)) {
      mergedMap.set(id, {
        id,
        name,
        address: item.address || "Tychy",
        category: catText,
        lat,
        lng,
        tags: autoDetectVenueTags(name, catText),
        inTychy,
        isFastFoodOrCafe,
        isStrictBar,
        selected: inTychy && !isFastFoodOrCafe
      });
    }
  });

  googleImportCandidates = Array.from(mergedMap.values()).sort((a, b) => {
    if (a.selected !== b.selected) return a.selected ? -1 : 1;
    if (a.isStrictBar !== b.isStrictBar) return a.isStrictBar ? -1 : 1;
    return a.name.localeCompare(b.name, "pl");
  });

  document.getElementById("gmaps-preview-section").classList.remove("hidden");
  document.getElementById("save-gmaps-import-btn").classList.remove("hidden");

  const summaryEl = document.getElementById("gmaps-preview-summary");
  summaryEl.textContent =
    `✅ Wykryto ${googleImportCandidates.length} nowych miejsc z Google Maps` +
    (skippedExisting ? ` (pominięto ${skippedExisting} już będących na mapie)` : "");

  renderGooglePreviewList();
}

function renderGooglePreviewList() {
  const listEl = document.getElementById("gmaps-preview-list");
  const filterQ = document.getElementById("gmaps-preview-filter").value.trim().toLowerCase();

  const visible = googleImportCandidates.filter(
    (c) =>
      !filterQ ||
      c.name.toLowerCase().includes(filterQ) ||
      c.address.toLowerCase().includes(filterQ) ||
      c.category.toLowerCase().includes(filterQ)
  );

  const selectedCount = googleImportCandidates.filter((c) => c.selected).length;
  const saveBtn = document.getElementById("save-gmaps-import-btn");
  saveBtn.textContent = `💾 Dodaj zaznaczone (${selectedCount}) do mapy`;

  if (visible.length === 0) {
    listEl.innerHTML = `<p class="muted" style="padding:10px;">Brak pozycji pasujących do wyszukiwania.</p>`;
    return;
  }

  listEl.innerHTML = visible.map((c) => {
    const badges = [];
    if (c.category) badges.push(escapeHtml(c.category));
    if (!c.inTychy) badges.push("⚠️ Poza Tychami");
    else if (c.isFastFoodOrCafe) badges.push("🚫 Bar mleczny / Fast-food / Kawiarnia");

    return `
      <label class="tag-check" style="justify-content:space-between;">
        <div style="display:flex; align-items:center; gap:8px;">
          <input type="checkbox" data-gmid="${escapeHtml(c.id)}" ${c.selected ? "checked" : ""} />
          <div>
            <strong>${c.isStrictBar ? "🍺" : "🍽️"} ${escapeHtml(c.name)}</strong>
            <div class="muted small-text">
              ${badges.length ? badges.join(" • ") + " • " : ""}${escapeHtml(c.address)}
            </div>
          </div>
        </div>
      </label>
    `;
  }).join("");

  listEl.querySelectorAll("input[type='checkbox']").forEach((cb) => {
    cb.addEventListener("change", () => {
      const found = googleImportCandidates.find((x) => x.id === cb.dataset.gmid);
      if (found) found.selected = cb.checked;
      const newCount = googleImportCandidates.filter((x) => x.selected).length;
      saveBtn.textContent = `💾 Dodaj zaznaczone (${newCount}) do mapy`;
    });
  });
}

function handleGoogleFileUpload(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || "");
      const items = [];

      if (file.name.toLowerCase().endsWith(".kml") || text.includes("<kml")) {
        const xml = new DOMParser().parseFromString(text, "text/xml");
        Array.from(xml.getElementsByTagName("Placemark")).forEach((pm) => {
          const nameNode = pm.getElementsByTagName("name")[0];
          const coordNode = pm.getElementsByTagName("coordinates")[0];
          if (!nameNode || !coordNode) return;
          const parts = coordNode.textContent.trim().split(/[\s,]+/);
          items.push({
            name: nameNode.textContent.trim(),
            address: "Tychy",
            category: "",
            lng: Number(parts[0]),
            lat: Number(parts[1])
          });
        });
      } else {
        const json = JSON.parse(text);
        (json.features || []).forEach((f) => {
          const coords = f.geometry && f.geometry.coordinates;
          if (!Array.isArray(coords) || coords.length < 2) return;
          const props = f.properties || {};
          const name = (
            props.name ||
            props.Title ||
            (props.location && props.location.name) ||
            ""
          ).trim();
          const address = ((props.location && props.location.address) || props.address || "Tychy").trim();
          items.push({ name, address, category: "", lng: Number(coords[0]), lat: Number(coords[1]) });
        });
      }

      if (items.length === 0) {
        alert("Nie znaleziono punktów w wybranym pliku.");
      } else {
        ingestGoogleCandidates(items);
      }
    } catch (err) {
      alert("Błąd odczytu pliku: " + (err.message || err));
    }
    e.target.value = "";
  };
  reader.readAsText(file);
}

function injectSingleBarGooglePaste() {
  const barModalCard = document.querySelector("#bar-modal .modal-card");
  const geoRow = document.querySelector("#bar-modal .geo-row");
  if (!barModalCard || !geoRow || document.getElementById("single-gmaps-box")) return;

  const box = document.createElement("div");
  box.id = "single-gmaps-box";
  box.style.cssText = "display:flex; flex-direction:column; gap:5px; margin-bottom:4px;";
  box.innerHTML = `
    <label>🔗 Wklej link do lokalu z Google Maps (opcjonalnie)</label>
    <input type="text" id="single-gmaps-input" placeholder="https://www.google.pl/maps/place/..." />
    <div id="single-gmaps-msg" class="small-text muted hidden"></div>
  `;
  barModalCard.insertBefore(box, geoRow);

  document.getElementById("single-gmaps-input").addEventListener("input", async (e) => {
    const val = e.target.value.trim();
    const msgEl = document.getElementById("single-gmaps-msg");
    if (!val) {
      msgEl.classList.add("hidden");
      return;
    }

    msgEl.classList.remove("hidden");
    const coords = extractCoordsFromGoogleUrl(val);
    const name = extractNameFromGoogleUrl(val);

    if (!coords) {
      msgEl.style.color = "#fbbf24";
      msgEl.textContent = "Wpisz nazwę lokalu w polu poniżej i kliknij 🔍 Szukaj (skrócony link z telefonu nie zawiera współrzędnych).";
      return;
    }

    pendingCoords = coords;
    map.flyTo([coords.lat, coords.lng], 17, { duration: 0.5 });
    if (name) document.getElementById("bar-name-input").value = name;
    msgEl.style.color = "#34d399";
    msgEl.textContent = "✅ Pobrano nazwę i pinezkę z Google Maps!";

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${coords.lat}&lon=${coords.lng}&zoom=18&addressdetails=1`
      );
      if (res.ok) {
        const info = await res.json();
        const a = info.address || {};
        const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
        document.getElementById("bar-address-input").value = street || "Tychy";
      }
    } catch (_) {
      document.getElementById("bar-address-input").value = "Tychy";
    }
  });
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
  const asciiBitLength = utf8.length * 8;

  let hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let str = utf8 + "\x80";
  while ((str.length % 64) - 56) str += "\x00";
  for (let i = 0; i < str.length; i++) {
    const j = str.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0, 8);
    hash = hash.slice(0, 8);

    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const s0 = rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3);
        const s1 = rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      const a = hash[0], e = hash[4];
      const temp1 =
        (hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          w[i]) | 0;
      const temp2 =
        ((rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))) | 0;

      hash = [(temp1 + temp2) | 0].concat(hash);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  let result = "";
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

// ============================================================================
// ZDARZENIA INTERFEJSU
// ============================================================================
function setPinPickMode(mode, text = "") {
  pinPickMode = mode;
  const banner = document.getElementById("pin-banner");
  if (!mode) {
    banner.classList.add("hidden");
    document.getElementById("map").style.cursor = "";
    return;
  }
  document.getElementById("pin-banner-text").textContent =
    text || "🎯 Kliknij miejsce na mapie Tychów, aby postawić lokal.";
  banner.classList.remove("hidden");
  document.getElementById("map").style.cursor = "crosshair";
}

function bindEvents() {
  document.getElementById("save-db-url-btn").addEventListener("click", () => {
    const val = document.getElementById("db-url-input").value.trim();
    if (!/^https:\/\//i.test(val)) {
      alert("Wklej poprawny adres zaczynający się od https://");
      return;
    }
    runtimeDbUrl = val.replace(/\/+$/, "");
    safeStorageSet(STORAGE_KEYS.DB_URL, runtimeDbUrl);
    checkDbSetupUI();
  });

  document.getElementById("use-local-demo-btn").addEventListener("click", () => {
    sessionStorage.setItem("tychy_demo_offline", "1");
    checkDbSetupUI();
  });

  document.getElementById("switch-login-btn").addEventListener("click", () => {
    document.getElementById("switch-login-btn").classList.add("active");
    document.getElementById("switch-create-btn").classList.remove("active");
    document.getElementById("login-form").classList.remove("hidden");
    document.getElementById("create-room-form").classList.add("hidden");
  });

  document.getElementById("switch-create-btn").addEventListener("click", () => {
    document.getElementById("switch-create-btn").classList.add("active");
    document.getElementById("switch-login-btn").classList.remove("active");
    document.getElementById("create-room-form").classList.remove("hidden");
    document.getElementById("login-form").classList.add("hidden");
  });

  const toggleRoomBtn = document.getElementById("toggle-room-field-btn");
  if (toggleRoomBtn) {
    toggleRoomBtn.addEventListener("click", () => {
      document.getElementById("room-field-wrap").classList.toggle("hidden");
    });
  }

  document.getElementById("change-room-btn").addEventListener("click", () => {
    activeRoomId = "";
    safeStorageRemove(STORAGE_KEYS.LAST_ROOM);
    document.getElementById("invite-room-info").classList.add("hidden");
    document.getElementById("room-field-wrap").classList.remove("hidden");
  });

  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const rawCode = document.getElementById("login-code-input").value;
    await executeCodeLogin(rawCode, false);
  });

  document.getElementById("create-room-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("create-error");
    errEl.classList.add("hidden");

    try {
      const roomSecret = document.getElementById("create-room-input").value.trim().toUpperCase();
      const adminName = document.getElementById("create-admin-name").value.trim();
      const adminCode = cleanUserCode(document.getElementById("create-admin-code").value);

      const newRoomId = await sha256Hex("ROOM_" + roomSecret);
      const existing = await dbReadRoom(newRoomId);

      if (existing && existing.users && Object.keys(existing.users).length > 0) {
        errEl.textContent = "Pokój o tym haśle już istnieje! Przełącz na „Wejdź z kodem” lub wymyśl inne hasło.";
        errEl.classList.remove("hidden");
        return;
      }

      const adminId = "u_admin";
      const adminHash = await sha256Hex("PIN_" + adminCode);

      const adminUser = {
        id: adminId,
        name: adminName,
        avatar: "👑",
        role: "admin",
        codeHash: adminHash,
        inviteToken: (await sha256Hex("INV_" + adminHash)).slice(0, 32)
      };

      const initialPayload = {
        meta: {
          createdAt: new Date().toLocaleDateString("pl-PL"),
          createdBy: adminName
        },
        users: { [adminId]: adminUser },
        bars: JSON.parse(JSON.stringify(STARTER_TYCHY_BARS)),
        ratings: {},
        wishlist: {},
        checkins: {}
      };

      await dbWritePath(newRoomId, "", "PUT", initialPayload);
      activeRoomId = newRoomId;
      await registerDefaultHubRoom(newRoomId);
      finishLogin(adminUser, initialPayload);
      openGoogleImportModal();
    } catch (err) {
      errEl.textContent = err.message || "Nie udało się utworzyć bazy – sprawdź Reguły Firebase.";
      errEl.classList.remove("hidden");
    }
  });

  document.getElementById("logout-btn").addEventListener("click", () => logoutUser());
  document.getElementById("sync-btn").addEventListener("click", () => syncRoomFromCloud(false));

  // Przełącznik trybu nocnego / jasnego mapy
  const mapThemeBtn = document.getElementById("map-theme-btn");
  if (mapThemeBtn) {
    mapThemeBtn.addEventListener("click", () => {
      applyMapTheme(currentMapTheme === "dark" ? "light" : "dark");
    });
  }

  document.getElementById("mobile-view-btn").addEventListener("click", () => {
    const layout = document.getElementById("main-layout");
    const expanded = layout.classList.toggle("map-expanded");
    document.getElementById("mobile-view-btn").textContent = expanded ? "📋 Lista" : "🗺️ Pełna mapa";
    setTimeout(() => map.invalidateSize(), 200);
  });

  // Przycisk "Blisko mnie" (GPS + sortowanie po dystansie pieszym)
  document.getElementById("locate-btn").addEventListener("click", () => {
    requestUserLocation(true);
  });

  document.getElementById("add-bar-btn").addEventListener("click", () => {
    pendingCoords = null;
    openBarModal(null, "");
  });

  document.getElementById("cancel-pin-btn").addEventListener("click", () => setPinPickMode(null));

  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchSidebarTab(btn.dataset.tab));
  });

  document.getElementById("geo-search-btn").addEventListener("click", searchAddressInTychy);
  document.getElementById("cancel-bar-modal").addEventListener("click", () => {
    document.getElementById("bar-modal").classList.add("hidden");
  });
  document.getElementById("bar-form").addEventListener("submit", handleSaveBarForm);

  document.getElementById("cancel-meetup-modal").addEventListener("click", () => {
    document.getElementById("meetup-modal").classList.add("hidden");
  });
  document.getElementById("meetup-form").addEventListener("submit", handleCreateMeetup);

  document.getElementById("search-input").addEventListener("input", renderBarsTab);
  document.getElementById("filter-select").addEventListener("change", renderBarsTab);
  document.getElementById("sort-select").addEventListener("change", (e) => {
    if (e.target.value === "nearest" && !userCoords) {
      requestUserLocation(true);
      return;
    }
    renderBarsTab();
  });

  document.getElementById("import-backup-input").addEventListener("change", handleImportBackup);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && currentUser) syncRoomFromCloud(true);
  });
}

function switchSidebarTab(tabName) {
  activeTab = tabName;
  document.querySelectorAll(".nav-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tabName);
  });
  document.getElementById("tab-bars").classList.toggle("hidden", tabName !== "bars");
  document.getElementById("tab-meetup").classList.toggle("hidden", tabName !== "meetup");
  document.getElementById("tab-stats").classList.toggle("hidden", tabName !== "stats");
  document.getElementById("tab-crew").classList.toggle("hidden", tabName !== "crew");
}

// ============================================================================
// RĘCZNE DODAWANIE I EDYCJA POJEDYNCZEGO LOKALU
// ============================================================================
function openBarModal(existingBar = null, defaultAddr = "") {
  document.getElementById("bar-modal-title").textContent = existingBar
    ? "✏️ Edytuj lokal"
    : "➕ Dodaj pojedynczy lokal";
  document.getElementById("bar-edit-id").value = existingBar ? existingBar.id : "";
  document.getElementById("bar-name-input").value = existingBar ? existingBar.name : "";
  document.getElementById("bar-address-input").value = existingBar ? existingBar.address : defaultAddr;
  document.getElementById("geo-search-input").value = "";

  const singleGmapsInput = document.getElementById("single-gmaps-input");
  const singleGmapsMsg = document.getElementById("single-gmaps-msg");
  if (singleGmapsInput) singleGmapsInput.value = "";
  if (singleGmapsMsg) singleGmapsMsg.classList.add("hidden");

  if (existingBar) {
    pendingCoords = { lat: existingBar.lat, lng: existingBar.lng };
  }

  const activeSet = new Set(existingBar && existingBar.tags ? existingBar.tags : []);
  document.getElementById("bar-modal-tags").innerHTML = VENUE_TAGS.map((t) => `
    <label class="tag-check">
      <input type="checkbox" value="${t.id}" ${activeSet.has(t.id) ? "checked" : ""} />
      <span>${t.label}</span>
    </label>
  `).join("");

  if (!document.getElementById("pick-on-map-helper-btn")) {
    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.id = "pick-on-map-helper-btn";
    pickBtn.className = "btn-secondary small";
    pickBtn.textContent = "🎯 Wskaż na mapie";
    pickBtn.addEventListener("click", () => {
      document.getElementById("bar-modal").classList.add("hidden");
      setPinPickMode("new_bar", "🎯 Kliknij w wybrane miejsce na mapie Tychów.");
    });
    document.querySelector("#bar-modal .geo-row").appendChild(pickBtn);
  }

  document.getElementById("bar-modal").classList.remove("hidden");
}

async function searchAddressInTychy() {
  const q = document.getElementById("geo-search-input").value.trim();
  if (!q) return;
  const btn = document.getElementById("geo-search-btn");
  btn.textContent = "...";

  const hit = await geocodeNameInTychy(q);
  if (hit) {
    pendingCoords = { lat: hit.lat, lng: hit.lng };
    map.flyTo([hit.lat, hit.lng], 17, { duration: 0.5 });
    const nameEl = document.getElementById("bar-name-input");
    if (!nameEl.value) nameEl.value = hit.name;
    document.getElementById("bar-address-input").value = hit.address;
  } else {
    alert("Nie znaleziono – wklej wyżej link z Google Maps albo kliknij „🎯 Wskaż na mapie”.");
  }
  btn.textContent = "🔍 Szukaj";
}

async function handleSaveBarForm(e) {
  e.preventDefault();
  if (!pendingCoords) {
    const fallbackQuery =
      document.getElementById("bar-address-input").value.trim() ||
      document.getElementById("bar-name-input").value.trim();
    const autoGeo = await geocodeNameInTychy(fallbackQuery);
    if (autoGeo) {
      pendingCoords = { lat: autoGeo.lat, lng: autoGeo.lng };
    } else {
      alert("Wklej link z Google Maps lub kliknij przycisk „🎯 Wskaż na mapie”.");
      return;
    }
  }

  const editId = document.getElementById("bar-edit-id").value;
  const id = editId || "bar_" + Date.now();
  const prev = roomData.bars[id] || {};

  const selectedTags = Array.from(
    document.querySelectorAll("#bar-modal-tags input[type='checkbox']:checked")
  ).map((cb) => cb.value);

  const barPayload = {
    ...prev,
    id,
    name: document.getElementById("bar-name-input").value.trim(),
    address: document.getElementById("bar-address-input").value.trim(),
    lat: pendingCoords.lat,
    lng: pendingCoords.lng,
    tags: selectedTags,
    addedBy: prev.addedBy || currentUser.name
  };

  roomData.bars[id] = barPayload;
  document.getElementById("bar-modal").classList.add("hidden");
  renderEverything(false);
  switchSidebarTab("bars");
  openBarDetail(id, true);

  await dbWritePath(activeRoomId, `bars/${id}`, "PUT", barPayload);
  await syncRoomFromCloud(true);
}

// ============================================================================
// PRZELICZANIE DANYCH (OCENY + DYSTANS PIESZY + CHECK-INY NA ŻYWO)
// ============================================================================
function getEnrichedBars() {
  return Object.values(roomData.bars || {}).map((bar) => {
    const revMap = roomData.ratings[bar.id] || {};
    const reviews = Object.entries(revMap).map(([uid, r]) => ({
      ...r,
      userId: uid,
      userAvg: computeUserBarAverage(r)
    }));

    const catAvg = {};
    CATEGORIES.forEach((c) => {
      const vals = reviews.map((r) => Number(r[c.key] || 0)).filter((v) => v > 0);
      catAvg[c.key] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });

    const validUserAvgs = reviews.map((r) => r.userAvg).filter((v) => v > 0);
    const overall = validUserAvgs.length
      ? validUserAvgs.reduce((a, b) => a + b, 0) / validUserAvgs.length
      : 0;

    const spread = validUserAvgs.length >= 2
      ? Math.max(...validUserAvgs) - Math.min(...validUserAvgs)
      : 0;

    const wishMap = roomData.wishlist[bar.id] || {};
    const wishUserIds = Object.keys(wishMap).filter((uid) => wishMap[uid] && roomData.users[uid]);
    const wishNames = wishUserIds.map((uid) => roomData.users[uid].name);
    const iWantToGo = Boolean(currentUser && wishMap[currentUser.id]);

    const activeCheckins = getActiveCheckinsForBar(bar.id);
    const myCheckin = currentUser
      ? activeCheckins.find((c) => c.userId === currentUser.id) || null
      : null;

    const walk = computeWalkingMetrics(bar.lat, bar.lng);
    const numericPrice = bar.beerPrice ? Number(bar.beerPrice) : null;

    return {
      ...bar,
      tags: Array.isArray(bar.tags) ? bar.tags : [],
      reviews,
      stats: { overall, count: reviews.length, catAvg, spread },
      wishCount: wishUserIds.length,
      wishNames,
      iWantToGo,
      activeCheckins,
      myCheckin,
      walk,
      numericPrice: Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : null
    };
  });
}

function computeUserBarAverage(ratingObj) {
  if (!ratingObj) return 0;
  const vals = CATEGORIES.map((c) => Number(ratingObj[c.key] || 0)).filter((v) => v > 0);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

function renderTagFilterChips() {
  const wrap = document.getElementById("tag-filters");
  wrap.innerHTML = VENUE_TAGS.map((t) => `
    <button type="button" class="tag-chip ${activeTagFilters.has(t.id) ? "active" : ""}" data-tag="${t.id}">
      ${t.label}
    </button>
  `).join("");

  wrap.querySelectorAll(".tag-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const tag = chip.dataset.tag;
      if (activeTagFilters.has(tag)) activeTagFilters.delete(tag);
      else activeTagFilters.add(tag);
      renderTagFilterChips();
      renderBarsTab();
    });
  });
}

function renderEverything(isSilentSync = false) {
  renderBarsTab();
  renderMeetupTab();
  renderStatsTab();
  renderCrewTab();

  const hasActiveMeetup = Boolean(roomData.meetup && roomData.meetup.active);
  document.getElementById("meetup-badge").classList.toggle("hidden", !hasActiveMeetup);

  if (selectedBarId && !isSilentSync) {
    openBarDetail(selectedBarId, false);
  }
}

function getFilteredAndSortedBars() {
  const query = document.getElementById("search-input").value.trim().toLowerCase();
  const filterVal = document.getElementById("filter-select").value;
  const sortVal = document.getElementById("sort-select").value;

  const list = getEnrichedBars().filter((b) => {
    if (query && !b.name.toLowerCase().includes(query) && !b.address.toLowerCase().includes(query)) {
      return false;
    }
    if (filterVal === "live_now" && b.activeCheckins.length === 0) return false;
    if (filterVal === "rated" && b.stats.count === 0) return false;
    if (filterVal === "wishlist" && b.wishCount === 0) return false;
    if (filterVal === "unrated" && b.stats.count > 0) return false;

    for (const reqTag of activeTagFilters) {
      if (!b.tags.includes(reqTag)) return false;
    }
    return true;
  });

  list.sort((a, b) => {
    if (sortVal === "name") return a.name.localeCompare(b.name, "pl");
    if (sortVal === "nearest") {
      const dA = a.walk ? a.walk.meters : 999999;
      const dB = b.walk ? b.walk.meters : 999999;
      return dA - dB || b.stats.overall - a.stats.overall;
    }
    if (sortVal === "cheapest_beer") {
      const pA = a.numericPrice ?? 9999;
      const pB = b.numericPrice ?? 9999;
      return pA - pB || b.stats.overall - a.stats.overall;
    }
    if (sortVal === "wishlist_count") {
      return b.wishCount - a.wishCount || b.stats.overall - a.stats.overall;
    }
    if (sortVal === "overall") {
      return b.stats.overall - a.stats.overall || b.stats.count - a.stats.count;
    }
    return (b.stats.catAvg[sortVal] || 0) - (a.stats.catAvg[sortVal] || 0);
  });

  return list;
}

function renderBarsTab() {
  const allEnriched = getEnrichedBars();
  const bars = getFilteredAndSortedBars();
  const totalInDb = allEnriched.length;

  // Renderowanie pinezek i klastrów na mapie
  markersLayer.clearLayers();
  bars.forEach((bar) => {
    const hasLive = bar.activeCheckins.length > 0;
    let pinClass = "map-pin";
    let text = "🍺 ?";

    if (hasLive) {
      pinClass += " live-pin";
      const avatars = bar.activeCheckins.slice(0, 2).map((c) => c.userAvatar).join("");
      const scoreSuffix = bar.stats.count > 0 ? ` ${bar.stats.overall.toFixed(1)}` : "";
      text = `${avatars}${scoreSuffix}`;
    } else if (bar.stats.count > 0) {
      pinClass += bar.stats.overall >= 4.0 ? " rated-high" : " rated-mid";
      text = `🍺 ${bar.stats.overall.toFixed(1)}`;
    } else if (bar.wishCount > 0) {
      pinClass += " wish-pin";
      text = `📌 ${bar.wishCount}`;
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="${pinClass}">${text}</div>`,
      iconSize: [64, 26],
      iconAnchor: [32, 13]
    });

    const marker = L.marker([bar.lat, bar.lng], {
      icon,
      hasLiveCheckin: hasLive,
      zIndexOffset: hasLive ? 900 : 0
    });

    marker.on("click", () => {
      switchSidebarTab("bars");
      openBarDetail(bar.id, true);
    });

    const liveTip = hasLive
      ? ` — 🟢 Teraz: ${bar.activeCheckins.map((c) => c.userName).join(", ")}`
      : "";
    const walkTip = bar.walk ? ` (${bar.walk.label})` : "";
    marker.bindTooltip(`${escapeHtml(bar.name)}${escapeHtml(walkTip)}${escapeHtml(liveTip)}`, {
      direction: "top",
      offset: [0, -10]
    });

    markersLayer.addLayer(marker);
  });

  // Baner na żywo pokazujący wszystkich znajomych siedzących aktualnie na mieście
  const liveBarsAcrossCity = allEnriched.filter((b) => b.activeCheckins.length > 0);
  const liveBannerHtml = liveBarsAcrossCity.length > 0
    ? `
      <div class="live-now-banner">
        <strong style="color:#6ee7b7; font-size:0.83rem;">🍻 Teraz na mieście (${liveBarsAcrossCity.reduce((s, b) => s + b.activeCheckins.length, 0)} os.):</strong>
        ${liveBarsAcrossCity.map((b) => `
          <div class="live-now-item" data-jump-bar="${escapeHtml(b.id)}">
            <div>
              <strong>${escapeHtml(b.name)}</strong>
              <div class="muted small-text">
                ${b.activeCheckins.map((c) => `${escapeHtml(c.userAvatar)} ${escapeHtml(c.userName)} (${c.remainingLabel})`).join(", ")}
              </div>
            </div>
            <span class="live-pill">Pokaż ↗</span>
          </div>
        `).join("")}
      </div>
    `
    : "";

  const importCallout = totalInDb <= 20
    ? `
      <div class="card-box" style="border-color:var(--accent); background:rgba(245,158,11,0.08);">
        <strong>📍 Dodaj wszystkie ulubione miejsca prosto z Google Maps</strong>
        <p class="muted small-text">Zaznacz listę barów i restauracji w Google Maps (<code>Ctrl+C</code> → <code>Ctrl+V</code>) lub użyj Zbieracza 1-klik:</p>
        <button type="button" id="sidebar-gmaps-import-btn" class="btn-primary small full-width">📍 Otwórz szybki import z Google Maps</button>
      </div>
    `
    : "";

  const listEl = document.getElementById("bar-list");

  if (bars.length === 0) {
    listEl.innerHTML = `
      ${liveBannerHtml}
      ${importCallout}
      <div style="padding:14px; text-align:center;">
        <p class="muted" style="margin-bottom:10px;">Brak lokali spełniających wybrane filtry.</p>
        <button id="empty-gmaps-btn" class="btn-primary small">📍 Importuj z Google Maps</button>
      </div>
    `;
    bindListExtraButtons(listEl);
    document.getElementById("empty-gmaps-btn").addEventListener("click", openGoogleImportModal);
    return;
  }

  listEl.innerHTML = liveBannerHtml + importCallout + bars.map((bar) => {
    let badgeClass = "score-badge";
    let badgeText = "Nowy";

    if (bar.stats.count > 0) {
      badgeClass += bar.stats.overall >= 4.0 ? " high" : " mid";
      badgeText = `★ ${bar.stats.overall.toFixed(1)}`;
    } else if (bar.wishCount > 0) {
      badgeClass += " wish";
      badgeText = `📌 ${bar.wishCount}`;
    }

    const walkPart = bar.walk ? ` • <span class="walk-badge">🚶 ${escapeHtml(bar.walk.label)}</span>` : "";
    const pricePart = bar.numericPrice ? ` • 🍺 ${formatZl(bar.numericPrice)}` : "";
    const countPart = bar.stats.count ? ` • ${bar.stats.count} ocen` : "";
    const wishPart = bar.wishCount ? ` • 📌 ${bar.wishCount} chętnych` : "";

    const liveRow = bar.activeCheckins.length > 0
      ? `
        <div style="margin-top:5px;">
          <span class="live-pill">
            🟢 Teraz: ${bar.activeCheckins.map((c) => `${escapeHtml(c.userAvatar)} ${escapeHtml(c.userName)} (${c.remainingLabel})`).join(", ")}
          </span>
        </div>
      `
      : "";

    const tagBadges = bar.tags.map((tid) => {
      const found = VENUE_TAGS.find((t) => t.id === tid);
      return found ? `<span class="mini-tag">${found.label}</span>` : "";
    }).join("");

    return `
      <div class="bar-card ${bar.activeCheckins.length > 0 ? "has-live-checkin" : ""}" data-id="${escapeHtml(bar.id)}">
        <div>
          <h3>${escapeHtml(bar.name)}</h3>
          <div class="bar-meta">${escapeHtml(bar.address)}${walkPart}${pricePart}${countPart}${wishPart}</div>
          ${liveRow}
          ${tagBadges ? `<div class="mini-tags">${tagBadges}</div>` : ""}
        </div>
        <div class="${badgeClass}">${badgeText}</div>
      </div>
    `;
  }).join("");

  bindListExtraButtons(listEl);

  listEl.querySelectorAll(".bar-card").forEach((card) => {
    card.addEventListener("click", () => openBarDetail(card.dataset.id, true));
  });
}

function bindListExtraButtons(container) {
  const b1 = container.querySelector("#sidebar-gmaps-import-btn");
  if (b1) b1.addEventListener("click", openGoogleImportModal);

  container.querySelectorAll("[data-jump-bar]").forEach((row) => {
    row.addEventListener("click", () => openBarDetail(row.dataset.jumpBar, true));
  });
}

// ============================================================================
// SZCZEGÓŁY BARU (Z CHECK-INEM NA 3H, DYSTANSEM PIESZYM I ZAPISAMI 0 MS)
// ============================================================================
function openBarDetail(barId, flyTo = false) {
  const bar = getEnrichedBars().find((b) => b.id === barId);
  if (!bar || !currentUser) {
    selectedBarId = null;
    document.getElementById("detail-view").classList.add("hidden");
    document.getElementById("list-view").classList.remove("hidden");
    return;
  }

  selectedBarId = barId;
  if (flyTo) map.flyTo([bar.lat, bar.lng], 17, { duration: 0.5 });

  document.getElementById("list-view").classList.add("hidden");
  const detailEl = document.getElementById("detail-view");
  detailEl.classList.remove("hidden");

  const hasMyRating = Boolean(roomData.ratings[bar.id] && roomData.ratings[bar.id][currentUser.id]);
  const myExisting = (hasMyRating && roomData.ratings[bar.id][currentUser.id]) || {
    cena: 4,
    piwo: 4,
    drinki: 0,
    jedzenie: 0,
    lokalizacja: 4,
    klimat: 4,
    comment: ""
  };

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bar.name + " " + bar.address + " Tychy")}`;

  detailEl.innerHTML = `
    <div class="detail-top-actions">
      <button id="back-to-list-btn" class="btn-secondary">← Lista</button>
      <div style="display:flex; gap:5px; flex-wrap:wrap;">
        <button id="wish-btn" class="btn-secondary ${bar.iWantToGo ? "active-wish" : ""}">
          📌 ${bar.iWantToGo ? "Chcę iść ✓" : "Chcę tu iść"} (${bar.wishCount})
        </button>
        <button id="edit-bar-btn" class="btn-secondary" title="Edytuj nazwę, adres i tagi">✏️</button>
        <button id="move-bar-btn" class="btn-secondary" title="Przesuń pinezkę na mapie">📍</button>
        <button id="delete-bar-btn" class="btn-danger" title="Usuń lokal">🗑️</button>
      </div>
    </div>

    <div>
      <h2>${escapeHtml(bar.name)}</h2>
      <p class="muted">
        ${escapeHtml(bar.address)}
        ${bar.walk ? ` • <span class="walk-badge">🚶 ${escapeHtml(bar.walk.label)}</span>` : ""} •
        <a href="${gmapsUrl}" target="_blank" rel="noopener" style="color:var(--accent);">Nawiguj w Google Maps ↗</a>
      </p>
      ${bar.wishNames.length > 0 ? `<p class="muted small-text" style="margin-top:4px; color:#93c5fd;">📌 Chętni na wyjście: ${escapeHtml(bar.wishNames.join(", "))}</p>` : ""}
    </div>

    <!-- Moduł 3: Status na żywo "Siedzę tu teraz!" (Check-in na 3 godziny) -->
    <div class="checkin-box">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
        <div>
          <strong style="color:#6ee7b7;">🍻 Status na żywo w lokalu</strong>
          <div class="muted small-text">
            ${bar.activeCheckins.length > 0
              ? `Teraz na miejscu: <strong>${bar.activeCheckins.map((c) => `${escapeHtml(c.userAvatar)} ${escapeHtml(c.userName)} (jeszcze ${c.remainingLabel})`).join(", ")}</strong>`
              : "Nikt ze znajomych jeszcze się tu dziś nie zameldował."}
          </div>
        </div>
      </div>

      ${bar.myCheckin ? `
        <div style="display:flex; gap:6px;">
          <button type="button" id="extend-checkin-btn" class="btn-secondary full-width">🔄 Przedłuż do 3h</button>
          <button type="button" id="leave-checkin-btn" class="btn-danger full-width">🏃 Wychodzę z lokalu</button>
        </div>
      ` : `
        <button type="button" id="start-checkin-btn" class="btn-green full-width">🍻 Siedzę tu teraz! (Check-in na 3h)</button>
      `}
    </div>

    <div class="card-box">
      <span class="muted small-text">Cechy lokalu (kliknij, aby oznaczyć dla ekipy):</span>
      <div class="tag-chips-row" style="flex-wrap:wrap;">
        ${VENUE_TAGS.map((t) => `
          <button type="button" class="tag-chip toggle-venue-tag ${bar.tags.includes(t.id) ? "active" : ""}" data-tag="${t.id}">
            ${t.label}
          </button>
        `).join("")}
      </div>
    </div>

    <div class="price-banner">
      <div>
        <span>🍺 Cena 0,5 l lanego piwa: </span>
        <strong>
          ${bar.numericPrice
            ? `${formatZl(bar.numericPrice)} <span class="muted small-text">(${escapeHtml(bar.beerPriceBy || "ekipa")}, ${escapeHtml(bar.beerPriceDate || "")})</span>`
            : "Jeszcze nie wpisano"}
        </strong>
      </div>
      ${bar.numericPrice ? `<button type="button" id="clear-beer-price-btn" class="btn-danger small" title="Usuń błędną cenę piwa">✕ Wyczyść</button>` : ""}
    </div>

    <div class="card-box">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong>Średnia ekipy (${bar.stats.count} ocen)</strong>
        <strong style="color:var(--accent); font-size:1.15rem;">
          ${bar.stats.count ? `★ ${bar.stats.overall.toFixed(2)} / 5` : "Brak ocen"}
        </strong>
      </div>
      ${CATEGORIES.map((c) => {
        const val = bar.stats.catAvg[c.key];
        const pct = val ? Math.round((val / 5) * 100) : 0;
        return `
          <div class="cat-row">
            <div class="cat-row-top">
              <span>${c.label}</span>
              <strong>${val ? val.toFixed(1) : "—"}</strong>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
          </div>
        `;
      }).join("")}
    </div>

    <form id="rate-form" class="card-box">
      <strong>${hasMyRating ? "Edytuj swoją ocenę" : "Twoja ocena"} (${escapeHtml(currentUser.name)})</strong>
      ${CATEGORIES.map((c) => renderStarButtons(c, myExisting[c.key])).join("")}

      <div class="rate-field">
        <span>🍺 Zaktualizuj cenę 0,5 l lanego piwa (${CONFIG.MIN_BEER_PRICE}–${CONFIG.MAX_BEER_PRICE} zł, opcjonalnie)</span>
        <input
          type="number"
          step="0.5"
          min="${CONFIG.MIN_BEER_PRICE}"
          max="${CONFIG.MAX_BEER_PRICE}"
          id="rate-beer-price"
          placeholder="${bar.numericPrice ? "Obecnie: " + formatZl(bar.numericPrice) : "np. 14"}"
        />
        <div id="rate-price-error" class="error-msg hidden"></div>
      </div>

      <div class="rate-field">
        <span>💬 Komentarz dla znajomych (opcjonalnie)</span>
        <textarea id="rate-comment" rows="2" placeholder="np. Świetne krafty na kranie, dobre jedzenie po 22">${escapeHtml(myExisting.comment || "")}</textarea>
      </div>

      <button type="submit" id="rate-submit-btn" class="btn-primary full-width">Zapisz moją ocenę</button>
      ${hasMyRating ? `<button type="button" id="clear-rating-btn" class="btn-danger full-width">🗑️ Usuń moją ocenę lokalu</button>` : ""}
    </form>

    <div>
      <strong style="display:block; margin-bottom:8px;">Oceny poszczególnych osób (${bar.reviews.length})</strong>
      ${bar.reviews.length === 0
        ? `<p class="muted">Nikt z ekipy jeszcze nie ocenił tego miejsca.</p>`
        : bar.reviews.map((rev) => `
            <div class="review-card">
              <div class="review-top">
                <span>${escapeHtml(rev.userAvatar || "🍺")} ${escapeHtml(rev.userName)} (★ ${rev.userAvg.toFixed(1)})</span>
                <span class="muted small-text">${escapeHtml(rev.updatedAt || "")}</span>
              </div>
              <div class="review-tags">
                ${CATEGORIES.map((c) => `
                  <span>${c.short}: ${rev[c.key] ? rev[c.key] + "/5" : "—"}</span>
                `).join("")}
              </div>
              ${rev.comment ? `<p>${escapeHtml(rev.comment)}</p>` : ""}
            </div>
          `).join("")
      }
    </div>
  `;

  document.getElementById("back-to-list-btn").addEventListener("click", () => {
    selectedBarId = null;
    detailEl.classList.add("hidden");
    document.getElementById("list-view").classList.remove("hidden");
  });

  // Przyciski Check-inu na żywo
  const startCheckinBtn = document.getElementById("start-checkin-btn");
  if (startCheckinBtn) {
    startCheckinBtn.addEventListener("click", () => checkInAtBar(bar.id));
  }
  const extendCheckinBtn = document.getElementById("extend-checkin-btn");
  if (extendCheckinBtn) {
    extendCheckinBtn.addEventListener("click", () => checkInAtBar(bar.id));
  }
  const leaveCheckinBtn = document.getElementById("leave-checkin-btn");
  if (leaveCheckinBtn) {
    leaveCheckinBtn.addEventListener("click", () => checkOutFromBar(bar.id));
  }

  document.getElementById("wish-btn").addEventListener("click", async () => {
    if (!roomData.wishlist[bar.id]) roomData.wishlist[bar.id] = {};
    if (bar.iWantToGo) {
      delete roomData.wishlist[bar.id][currentUser.id];
      renderEverything(false);
      await dbWritePath(activeRoomId, `wishlist/${bar.id}/${currentUser.id}`, "DELETE");
    } else {
      roomData.wishlist[bar.id][currentUser.id] = true;
      renderEverything(false);
      await dbWritePath(activeRoomId, `wishlist/${bar.id}/${currentUser.id}`, "PUT", true);
    }
    await syncRoomFromCloud(true);
  });

  detailEl.querySelectorAll(".toggle-venue-tag").forEach((chip) => {
    chip.addEventListener("click", async () => {
      const tid = chip.dataset.tag;
      const nextTags = bar.tags.includes(tid)
        ? bar.tags.filter((x) => x !== tid)
        : [...bar.tags, tid];
      if (roomData.bars[bar.id]) roomData.bars[bar.id].tags = nextTags;
      renderEverything(false);
      await dbWritePath(activeRoomId, `bars/${bar.id}/tags`, "PUT", nextTags);
      await syncRoomFromCloud(true);
    });
  });

  document.getElementById("edit-bar-btn").addEventListener("click", () => openBarModal(bar));

  document.getElementById("move-bar-btn").addEventListener("click", () => {
    movingBarId = bar.id;
    setPinPickMode("move_bar", `📍 Kliknij nowe miejsce na mapie dla lokalu „${bar.name}”.`);
  });

  document.getElementById("delete-bar-btn").addEventListener("click", async () => {
    if (!confirm(`Usunąć lokal „${bar.name}” wraz z jego ocenami?`)) return;
    delete roomData.bars[bar.id];
    delete roomData.ratings[bar.id];
    delete roomData.wishlist[bar.id];
    if (roomData.checkins) delete roomData.checkins[bar.id];
    selectedBarId = null;
    renderEverything(false);
    await dbWritePath(activeRoomId, `bars/${bar.id}`, "DELETE");
    await dbWritePath(activeRoomId, `ratings/${bar.id}`, "DELETE");
    await dbWritePath(activeRoomId, `wishlist/${bar.id}`, "DELETE");
    await dbWritePath(activeRoomId, `checkins/${bar.id}`, "DELETE");
    await syncRoomFromCloud(true);
  });

  const clearPriceBtn = document.getElementById("clear-beer-price-btn");
  if (clearPriceBtn) {
    clearPriceBtn.addEventListener("click", async () => {
      if (!confirm("Wyczyścić wpisaną cenę piwa w tym lokalu?")) return;
      if (roomData.bars[bar.id]) {
        delete roomData.bars[bar.id].beerPrice;
        delete roomData.bars[bar.id].beerPriceBy;
        delete roomData.bars[bar.id].beerPriceDate;
        renderEverything(false);
        await dbWritePath(activeRoomId, `bars/${bar.id}`, "PUT", roomData.bars[bar.id]);
      }
      await syncRoomFromCloud(true);
    });
  }

  const clearRatingBtn = document.getElementById("clear-rating-btn");
  if (clearRatingBtn) {
    clearRatingBtn.addEventListener("click", async () => {
      if (!confirm("Usunąć Twoją ocenę tego lokalu?")) return;
      if (roomData.ratings[bar.id]) {
        delete roomData.ratings[bar.id][currentUser.id];
      }
      renderEverything(false);
      await dbWritePath(activeRoomId, `ratings/${bar.id}/${currentUser.id}`, "DELETE");
      await syncRoomFromCloud(true);
    });
  }

  detailEl.querySelectorAll(".star-buttons").forEach((group) => {
    group.querySelectorAll(".star-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        group.querySelectorAll(".star-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        group.dataset.value = btn.dataset.val;
      });
    });
  });

  // Natychmiastowy zapis oceny w pamięci (0 ms) + synchronizacja w tle z Firebase
  document.getElementById("rate-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const priceErrEl = document.getElementById("rate-price-error");
    priceErrEl.classList.add("hidden");

    const newPriceRaw = document.getElementById("rate-beer-price").value.trim();
    let validatedPrice = null;

    if (newPriceRaw !== "") {
      const numVal = Number(newPriceRaw);
      if (!Number.isFinite(numVal) || numVal < CONFIG.MIN_BEER_PRICE || numVal > CONFIG.MAX_BEER_PRICE) {
        priceErrEl.textContent = `Cena piwa musi mieścić się w przedziale od ${CONFIG.MIN_BEER_PRICE} do ${CONFIG.MAX_BEER_PRICE} zł.`;
        priceErrEl.classList.remove("hidden");
        return;
      }
      validatedPrice = Number(numVal.toFixed(2));
    }

    const today = new Date().toLocaleDateString("pl-PL");

    const ratingPayload = {
      userName: currentUser.name,
      userAvatar: currentUser.avatar || "🍺",
      comment: document.getElementById("rate-comment").value.trim(),
      updatedAt: today
    };

    CATEGORIES.forEach((c) => {
      const group = detailEl.querySelector(`.star-buttons[data-cat="${c.key}"]`);
      ratingPayload[c.key] = Number(group.dataset.value || 0);
    });

    if (!roomData.ratings[bar.id]) roomData.ratings[bar.id] = {};
    roomData.ratings[bar.id][currentUser.id] = ratingPayload;

    let pricePatch = null;
    if (validatedPrice !== null) {
      pricePatch = {
        beerPrice: validatedPrice,
        beerPriceBy: currentUser.name,
        beerPriceDate: today
      };
      if (roomData.bars[bar.id]) Object.assign(roomData.bars[bar.id], pricePatch);
    }

    if (bar.iWantToGo && roomData.wishlist[bar.id]) {
      delete roomData.wishlist[bar.id][currentUser.id];
    }

    // Odśwież kartę i średnią natychmiast w 0 ms (przycisk usuwania oceny pojawia się od razu)
    renderEverything(false);

    await dbWritePath(activeRoomId, `ratings/${bar.id}/${currentUser.id}`, "PUT", ratingPayload);
    if (pricePatch) {
      await dbWritePath(activeRoomId, `bars/${bar.id}`, "PATCH", pricePatch);
    }
    if (bar.iWantToGo) {
      await dbWritePath(activeRoomId, `wishlist/${bar.id}/${currentUser.id}`, "DELETE");
    }
    await syncRoomFromCloud(true);
  });
}

function renderStarButtons(cat, currentVal) {
  const val = Number(currentVal ?? (cat.optional ? 0 : 4));
  const options = cat.optional ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];

  return `
    <div class="rate-field">
      <span>${cat.label}</span>
      <div class="star-buttons" data-cat="${cat.key}" data-value="${val}">
        ${options.map((n) => `
          <button type="button" class="star-btn ${val === n ? "active" : ""}" data-val="${n}">
            ${n === 0 ? "Pomijam" : n + " ★"}
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

// ============================================================================
// ZAKŁADKA 2: USTAWKA
// ============================================================================
function renderMeetupTab() {
  const wrap = document.getElementById("meetup-content");
  const m = roomData.meetup;

  if (!m || !m.active) {
    wrap.innerHTML = `
      <div class="card-box" style="text-align:center; padding:22px 14px;">
        <div style="font-size:2.2rem;">🍻</div>
        <h3>Brak aktywnej ustawki</h3>
        <p class="muted">Zaproponuj znajomym wyjście na miasto – wybierz 2–4 lokale w Tychach i zróbcie szybkie głosowanie.</p>
        <button id="open-new-meetup-btn" class="btn-primary">➕ Zorganizuj ustawkę</button>
      </div>
    `;
    document.getElementById("open-new-meetup-btn").addEventListener("click", openMeetupModal);
    return;
  }

  const votes = m.votes || {};
  const rsvp = m.rsvp || {};
  const myVote = currentUser ? votes[currentUser.id] : null;
  const myRsvp = currentUser ? rsvp[currentUser.id] : null;

  const goingNames = [];
  const maybeNames = [];
  const outNames = [];

  Object.entries(rsvp).forEach(([uid, status]) => {
    const u = roomData.users[uid];
    if (!u) return;
    const uName = `${u.avatar || "🍺"} ${u.name}`;
    if (status === "in") goingNames.push(uName);
    else if (status === "maybe") maybeNames.push(uName);
    else if (status === "out") outNames.push(uName);
  });

  const activeVoteEntries = Object.entries(votes).filter(([uid]) => Boolean(roomData.users[uid]));
  const totalVotes = activeVoteEntries.length || 1;
  const canClose = currentUser && (currentUser.role === "admin" || currentUser.name === m.createdBy);

  wrap.innerHTML = `
    <div class="card-box">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
        <div>
          <span class="muted small-text">Zorganizował(a): ${escapeHtml(m.createdBy)}</span>
          <h3>🍻 ${escapeHtml(m.title)}</h3>
          <p style="color:var(--accent); font-weight:600; margin-top:2px;">🕒 ${escapeHtml(m.when)}</p>
        </div>
        ${canClose ? `<button id="end-meetup-btn" class="btn-danger small">Zakończ</button>` : ""}
      </div>

      <strong class="small-text" style="margin-top:6px;">Twoja obecność:</strong>
      <div class="rsvp-grid">
        <button class="rsvp-btn ${myRsvp === "in" ? "selected" : ""}" data-rsvp="in">✅ Wpadam</button>
        <button class="rsvp-btn ${myRsvp === "maybe" ? "selected" : ""}" data-rsvp="maybe">🤔 Może</button>
        <button class="rsvp-btn ${myRsvp === "out" ? "selected" : ""}" data-rsvp="out">❌ Odpadam</button>
      </div>

      <div class="muted small-text">
        <div><strong>Wpadają (${goingNames.length}):</strong> ${goingNames.length ? escapeHtml(goingNames.join(", ")) : "czekamy na deklaracje"}</div>
        ${maybeNames.length ? `<div><strong>Wahają się:</strong> ${escapeHtml(maybeNames.join(", "))}</div>` : ""}
        ${outNames.length ? `<div><strong>Odpadają:</strong> ${escapeHtml(outNames.join(", "))}</div>` : ""}
      </div>
    </div>

    <div class="card-box">
      <strong>Głosowanie na lokal (kliknij swojego faworyta):</strong>
      ${(m.barIds || []).map((bid) => {
        const bar = roomData.bars[bid];
        if (!bar) return "";
        const voters = activeVoteEntries
          .filter(([, vBarId]) => vBarId === bid)
          .map(([uid]) => roomData.users[uid].name);
        const pct = Math.round((voters.length / totalVotes) * 100);

        return `
          <div class="vote-option ${myVote === bid ? "voted" : ""}" data-bar="${escapeHtml(bid)}">
            <div style="display:flex; justify-content:space-between;">
              <strong>${escapeHtml(bar.name)}</strong>
              <strong>${voters.length} gł.</strong>
            </div>
            <span class="muted small-text">${escapeHtml(bar.address)}</span>
            <div class="progress-track">
              <div class="progress-fill" style="width:${voters.length ? pct : 0}%"></div>
            </div>
            ${voters.length ? `<span class="muted small-text">Głosują: ${escapeHtml(voters.join(", "))}</span>` : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;

  wrap.querySelectorAll(".rsvp-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await dbWritePath(activeRoomId, `meetup/rsvp/${currentUser.id}`, "PUT", btn.dataset.rsvp);
      await syncRoomFromCloud(false);
    });
  });

  wrap.querySelectorAll(".vote-option").forEach((opt) => {
    opt.addEventListener("click", async () => {
      await dbWritePath(activeRoomId, `meetup/votes/${currentUser.id}`, "PUT", opt.dataset.bar);
      await syncRoomFromCloud(false);
    });
  });

  const endBtn = document.getElementById("end-meetup-btn");
  if (endBtn) {
    endBtn.addEventListener("click", async () => {
      if (!confirm("Zakończyć bieżącą ustawkę?")) return;
      roomData.meetup = null;
      renderEverything(false);
      await dbWritePath(activeRoomId, "meetup", "DELETE");
      await syncRoomFromCloud(true);
    });
  }
}

function openMeetupModal() {
  const bars = Object.values(roomData.bars || {}).sort((a, b) => a.name.localeCompare(b.name, "pl"));
  document.getElementById("meetup-title-input").value = "";
  document.getElementById("meetup-time-input").value = "";

  document.getElementById("meetup-bars-picker").innerHTML = bars.map((b) => `
    <label class="tag-check">
      <input type="checkbox" value="${escapeHtml(b.id)}" />
      <span><strong>${escapeHtml(b.name)}</strong> – ${escapeHtml(b.address)}</span>
    </label>
  `).join("");

  document.getElementById("meetup-modal").classList.remove("hidden");
}

async function handleCreateMeetup(e) {
  e.preventDefault();
  const checked = Array.from(
    document.querySelectorAll("#meetup-bars-picker input[type='checkbox']:checked")
  ).map((cb) => cb.value);

  if (checked.length < 2) {
    alert("Zaznacz przynajmniej 2 lokale do głosowania.");
    return;
  }

  const payload = {
    active: true,
    title: document.getElementById("meetup-title-input").value.trim(),
    when: document.getElementById("meetup-time-input").value.trim(),
    createdBy: currentUser.name,
    barIds: checked,
    rsvp: { [currentUser.id]: "in" },
    votes: {}
  };

  roomData.meetup = payload;
  document.getElementById("meetup-modal").classList.add("hidden");
  renderEverything(false);
  await dbWritePath(activeRoomId, "meetup", "PUT", payload);
  await syncRoomFromCloud(true);
}

// ============================================================================
// ZAKŁADKA 3: STATYSTYKI EKIPY
// ============================================================================
function renderStatsTab() {
  const wrap = document.getElementById("stats-content");
  const bars = getEnrichedBars();
  const ratedBars = bars.filter((b) => b.stats.count > 0);

  const top5 = [...ratedBars]
    .sort((a, b) => b.stats.overall - a.stats.overall || b.stats.count - a.stats.count)
    .slice(0, 5);

  const controversial = [...ratedBars]
    .filter((b) => b.stats.count >= 2 && b.stats.spread > 0)
    .sort((a, b) => b.stats.spread - a.stats.spread)[0];

  const cheapest3 = bars
    .filter((b) => b.numericPrice !== null)
    .sort((a, b) => a.numericPrice - b.numericPrice)
    .slice(0, 3);

  const userStats = Object.values(roomData.users || {}).map((u) => {
    const givenAvgs = [];
    Object.values(roomData.ratings || {}).forEach((barRevs) => {
      if (barRevs && barRevs[u.id]) {
        const avg = computeUserBarAverage(barRevs[u.id]);
        if (avg > 0) givenAvgs.push(avg);
      }
    });
    const meanGiven = givenAvgs.length
      ? givenAvgs.reduce((a, b) => a + b, 0) / givenAvgs.length
      : 0;
    return { ...u, count: givenAvgs.length, meanGiven };
  }).sort((a, b) => b.count - a.count || b.meanGiven - a.meanGiven);

  const activeCritics = userStats.filter((u) => u.count >= 2);
  const strictestId = activeCritics.length
    ? [...activeCritics].sort((a, b) => a.meanGiven - b.meanGiven)[0].id
    : null;
  const generousId = activeCritics.length
    ? [...activeCritics].sort((a, b) => b.meanGiven - a.meanGiven)[0].id
    : null;
  const topExplorerId = userStats[0] && userStats[0].count > 0 ? userStats[0].id : null;

  wrap.innerHTML = `
    <div class="card-box">
      <h3>🏆 Top 5 lokali w Tychach</h3>
      ${top5.length === 0
        ? `<p class="muted">Wystawcie pierwsze oceny, aby odblokować ranking lokali.</p>`
        : top5.map((b, idx) => `
            <div class="member-row">
              <span><strong>#${idx + 1} ${escapeHtml(b.name)}</strong> <span class="muted small-text">(${b.stats.count} ocen)</span></span>
              <strong style="color:var(--accent);">★ ${b.stats.overall.toFixed(2)}</strong>
            </div>
          `).join("")
      }
    </div>

    <div class="card-box">
      <h3>⚡ Najbardziej kontrowersyjny lokal</h3>
      ${!controversial
        ? `<p class="muted">Potrzeba co najmniej 2 różnych ocen jednego miejsca, aby policzyć rozstrzał zdań.</p>`
        : (() => {
            const sortedRevs = [...controversial.reviews].sort((a, b) => b.userAvg - a.userAvg);
            const fan = sortedRevs[0];
            const hater = sortedRevs[sortedRevs.length - 1];
            return `
              <div>
                <strong>${escapeHtml(controversial.name)}</strong>
                <p class="muted small-text" style="margin-top:3px;">
                  Różnica ocen aż <strong>${controversial.stats.spread.toFixed(1)} ★</strong>!
                  Najwyżej: <strong>${escapeHtml(fan.userName)} (${fan.userAvg.toFixed(1)} ★)</strong> vs
                  Najniżej: <strong>${escapeHtml(hater.userName)} (${hater.userAvg.toFixed(1)} ★)</strong>.
                </p>
              </div>
            `;
          })()
      }
    </div>

    <div class="card-box">
      <h3>💸 Najtańsze lane 0,5 l w Tychach</h3>
      ${cheapest3.length === 0
        ? `<p class="muted">Wpiszcie ceny piwa podczas oceniania barów.</p>`
        : cheapest3.map((b) => `
            <div class="member-row">
              <span>${escapeHtml(b.name)}</span>
              <strong style="color:var(--green);">${formatZl(b.numericPrice)}</strong>
            </div>
          `).join("")
      }
    </div>

    <div class="card-box">
      <h3>🍻 Ranking aktywności ekipy</h3>
      ${userStats.map((u) => {
        const badges = [];
        if (u.id === topExplorerId) badges.push("👑 Król Szlaku");
        if (u.id === strictestId && strictestId !== generousId) badges.push("🧐 Surowy Krytyk");
        if (u.id === generousId && strictestId !== generousId) badges.push("😍 Dobry Wujek");

        return `
          <div class="member-row">
            <div>
              <strong>${escapeHtml(u.avatar || "🍺")} ${escapeHtml(u.name)}</strong>
              ${badges.length ? `<div class="muted small-text" style="color:var(--accent);">${badges.join(" • ")}</div>` : ""}
            </div>
            <div style="text-align:right;" class="small-text">
              <div><strong>${u.count}</strong> ocen</div>
              <div class="muted">${u.count ? "śr. " + u.meanGiven.toFixed(1) + " ★" : "brak"}</div>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

// ============================================================================
// ZAKŁADKA 4: EKIPA I PANEL ADMINA
// ============================================================================
function buildInviteUrl(userCode = "", inviteToken = "") {
  const url = new URL(window.location.href);
  url.hash = "";
  url.search = "";
  if (activeRoomId) {
    url.searchParams.set("room", activeRoomId);
  }
  if (userCode) {
    url.searchParams.set("code", cleanUserCode(userCode));
  } else if (inviteToken) {
    url.searchParams.set("inv", inviteToken);
  }
  if (!CONFIG.FIREBASE_DB_URL && isCloudMode()) {
    url.searchParams.set("db", getEffectiveDbUrl());
  }
  return url.toString();
}

async function removeMemberFromCrew(uid) {
  delete roomData.users[uid];
  await dbWritePath(activeRoomId, `users/${uid}`, "DELETE");

  for (const barId of Object.keys(roomData.wishlist || {})) {
    if (roomData.wishlist[barId] && roomData.wishlist[barId][uid]) {
      delete roomData.wishlist[barId][uid];
      await dbWritePath(activeRoomId, `wishlist/${barId}/${uid}`, "DELETE");
    }
  }

  for (const barId of Object.keys(roomData.checkins || {})) {
    if (roomData.checkins[barId] && roomData.checkins[barId][uid]) {
      delete roomData.checkins[barId][uid];
      await dbWritePath(activeRoomId, `checkins/${barId}/${uid}`, "DELETE");
    }
  }

  if (roomData.meetup) {
    if (roomData.meetup.votes && roomData.meetup.votes[uid]) {
      delete roomData.meetup.votes[uid];
      await dbWritePath(activeRoomId, `meetup/votes/${uid}`, "DELETE");
    }
    if (roomData.meetup.rsvp && roomData.meetup.rsvp[uid]) {
      delete roomData.meetup.rsvp[uid];
      await dbWritePath(activeRoomId, `meetup/rsvp/${uid}`, "DELETE");
    }
  }
}

function renderCrewTab() {
  if (!currentUser) return;

  const wrap = document.getElementById("crew-content");
  const isAdmin = currentUser.role === "admin";
  const shellKey = `${activeRoomId}_${currentUser.id}_${currentUser.role}`;

  if (crewShellRenderedForKey !== shellKey || !document.getElementById("crew-members-list")) {
    crewShellRenderedForKey = shellKey;

    wrap.innerHTML = `
      <div class="card-box" style="border-color:var(--accent);">
        <h3>📍 Hurtowy import z Google Maps</h3>
        <p class="muted small-text">
          Przerzuć bary, puby i restauracje bezpośrednio z wyszukiwarki Google Maps (<code>Ctrl+C</code> → <code>Ctrl+V</code> lub Zbieraczem 1-klik).
        </p>
        <button type="button" id="crew-gmaps-import-btn" class="btn-primary full-width">📍 Otwórz import z Google Maps</button>
      </div>

      ${isAdmin ? `
        <form id="add-friend-form" class="card-box">
          <h3>➕ Dodaj znajomego</h3>
          <label class="small-text muted">Imię / Ksywka</label>
          <input type="text" id="friend-name-input" placeholder="np. Marek" autocomplete="off" required />

          <label class="small-text muted">Indywidualny kod logowania dla tej osoby</label>
          <input type="text" id="friend-code-input" placeholder="np. MAREK77" autocomplete="off" required />

          <label class="small-text muted">Ikona obok imienia</label>
          <select id="friend-avatar-select">
            ${AVATARS.map((av) => `<option value="${av}">${av}</option>`).join("")}
          </select>

          <div id="add-friend-feedback" class="hidden"></div>
          <button type="submit" id="add-friend-submit-btn" class="btn-primary full-width">Utwórz konto znajomego</button>
        </form>
      ` : ""}

      <div class="card-box">
        <h3 id="crew-members-heading">👥 Członkowie ekipy</h3>
        <p class="muted small-text">
          ${isAdmin
            ? "Kody są szyfrowane w chmurze. Wyślij znajomemu zaproszenie lub zmień jego kod przyciskiem 🔑."
            : "Lista osób mających dostęp do Waszej wspólnej mapy Tychów."}
        </p>
        <div id="crew-members-list" style="display:flex; flex-direction:column; gap:7px;"></div>
      </div>

      ${isAdmin ? `
        <div class="card-box">
          <h3>🛡️ Kopia zapasowa Admina</h3>
          <p class="muted small-text">Pobierz pełną kopię wszystkich barów, ocen i kont do pliku JSON.</p>
          <div style="display:flex; gap:8px;">
            <button type="button" id="export-backup-btn" class="btn-secondary full-width">⬇️ Pobierz kopię</button>
            <button type="button" id="import-backup-btn" class="btn-secondary full-width">⬆️ Wgraj kopię</button>
          </div>
        </div>
      ` : `
        <div class="card-box">
          <h3>🔗 Link do naszej mapy</h3>
          <p class="muted small-text">Możesz dodać tę stronę do ekranu głównego telefonu jak zwykłą aplikację.</p>
          <button type="button" id="copy-raw-link-btn" class="btn-secondary full-width">📋 Kopiuj adres pokoju</button>
        </div>
      `}
    `;

    document.getElementById("crew-gmaps-import-btn").addEventListener("click", openGoogleImportModal);

    if (!isAdmin) {
      const copyBtn = document.getElementById("copy-raw-link-btn");
      if (copyBtn) {
        copyBtn.addEventListener("click", async () => {
          await copyTextSafe(buildInviteUrl(""));
          copyBtn.textContent = "✅ Skopiowano link!";
        });
      }
    } else {
      document.getElementById("add-friend-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const nameEl = document.getElementById("friend-name-input");
        const codeEl = document.getElementById("friend-code-input");
        const avatarEl = document.getElementById("friend-avatar-select");
        const submitBtn = document.getElementById("add-friend-submit-btn");
        const feedbackEl = document.getElementById("add-friend-feedback");

        const name = nameEl.value.trim();
        const rawCode = cleanUserCode(codeEl.value);
        const avatar = avatarEl.value;
        if (!name || !rawCode) return;

        submitBtn.disabled = true;
        submitBtn.textContent = "Zapisywanie w bazie...";
        feedbackEl.classList.add("hidden");

        try {
          const codeHash = await sha256Hex("PIN_" + rawCode);
          const duplicate = Object.values(roomData.users || {}).find((u) => u.codeHash === codeHash);
          if (duplicate) {
            feedbackEl.className = "error-msg";
            feedbackEl.textContent = `Ten kod ma już użytkownik ${duplicate.name}. Wymyśl inny kod.`;
            feedbackEl.classList.remove("hidden");
            return;
          }

          const uid = "u_" + Date.now();
          const inviteToken = (await sha256Hex("INV_" + codeHash)).slice(0, 32);

          const newMember = {
            id: uid,
            name,
            avatar,
            role: "member",
            codeHash,
            inviteToken
          };

          saveCodeInAdminVault(activeRoomId, uid, rawCode);
          roomData.users[uid] = newMember;
          renderCrewMembersListOnly();

          await dbWritePath(activeRoomId, `users/${uid}`, "PUT", newMember);
          await registerDefaultHubRoom(activeRoomId);

          nameEl.value = "";
          codeEl.value = "";
          feedbackEl.className = "success-toast";
          feedbackEl.textContent = `✅ Dodano użytkownika ${name}! Kliknij przy nim „📋 Zaproszenie”.`;
          feedbackEl.classList.remove("hidden");

          await syncRoomFromCloud(false);
        } catch (err) {
          feedbackEl.className = "error-msg";
          feedbackEl.textContent = "Błąd zapisu użytkownika: " + (err.message || err);
          feedbackEl.classList.remove("hidden");
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = "Utwórz konto znajomego";
        }
      });

      document.getElementById("export-backup-btn").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(roomData, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `tyskie-bary-ekipa-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
      });

      document.getElementById("import-backup-btn").addEventListener("click", () => {
        document.getElementById("import-backup-input").click();
      });
    }
  }

  renderCrewMembersListOnly();
}

function renderCrewMembersListOnly() {
  const listEl = document.getElementById("crew-members-list");
  const headingEl = document.getElementById("crew-members-heading");
  if (!listEl || !currentUser) return;

  const isAdmin = currentUser.role === "admin";
  const members = Object.values(roomData.users || {}).sort((a, b) => {
    if (a.role !== b.role) return a.role === "admin" ? -1 : 1;
    return (a.name || "").localeCompare(b.name || "", "pl");
  });

  if (headingEl) {
    headingEl.textContent = `👥 Członkowie ekipy (${members.length})`;
  }

  listEl.innerHTML = members.map((m) => {
    const vaultCode = isAdmin && m.role !== "admin" ? getCodeFromAdminVault(activeRoomId, m.id) : "";

    return `
      <div class="member-row" style="flex-wrap:wrap;">
        <div>
          <strong>${escapeHtml(m.avatar || "🍺")} ${escapeHtml(m.name)}</strong>
          ${m.role === "admin" ? `<span class="mini-tag">Admin</span>` : ""}
          ${vaultCode ? `<div class="muted small-text">Kod: <code>${escapeHtml(vaultCode)}</code></div>` : ""}
        </div>
        ${isAdmin && m.id !== currentUser.id ? `
          <div style="display:flex; gap:5px; flex-wrap:wrap;">
            <button type="button" class="btn-secondary small copy-invite-btn" data-uid="${escapeHtml(m.id)}" data-name="${escapeHtml(m.name)}">📋 Zaproszenie</button>
            <button type="button" class="btn-secondary small copy-direct-link-btn" data-uid="${escapeHtml(m.id)}" title="Kopiuj sam link logujący 1 kliknięciem">🔗 Link</button>
            <button type="button" class="btn-secondary small reset-code-btn" data-uid="${escapeHtml(m.id)}" title="Ustaw nowy kod logowania">🔑</button>
            <button type="button" class="btn-danger small remove-member-btn" data-uid="${escapeHtml(m.id)}">Usuń</button>
          </div>
        ` : ""}
      </div>
    `;
  }).join("");

  if (!isAdmin) return;

  listEl.querySelectorAll(".copy-invite-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const m = roomData.users[btn.dataset.uid];
      if (!m) return;
      const vaultCode = getCodeFromAdminVault(activeRoomId, m.id);
      const personalUrl = vaultCode
        ? buildInviteUrl(vaultCode, "")
        : buildInviteUrl("", m.inviteToken || "");
      const codeLine = vaultCode ? `\nTwój kod zapasowy: ${vaultCode}` : "";
      const msg =
        `Hej ${m.name}! Wbijaj na naszą mapę Tyskich Barów 🍻\n` +
        `Kliknij swój link (zaloguje Cię automatycznie):\n${personalUrl}${codeLine}`;
      await copyTextSafe(msg);
      btn.textContent = "✅ Skopiowano!";
      setTimeout(() => (btn.textContent = "📋 Zaproszenie"), 2200);
    });
  });

  listEl.querySelectorAll(".copy-direct-link-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const m = roomData.users[btn.dataset.uid];
      if (!m) return;
      const vaultCode = getCodeFromAdminVault(activeRoomId, m.id);
      const personalUrl = vaultCode
        ? buildInviteUrl(vaultCode, "")
        : buildInviteUrl("", m.inviteToken || "");
      await copyTextSafe(personalUrl);
      btn.textContent = "✅ Link!";
      setTimeout(() => (btn.textContent = "🔗 Link"), 2200);
    });
  });

  listEl.querySelectorAll(".reset-code-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const m = roomData.users[btn.dataset.uid];
      if (!m) return;
      const newRaw = prompt(`Wpisz nowy kod logowania dla użytkownika „${m.name}”:`);
      if (!newRaw) return;
      const cleaned = cleanUserCode(newRaw);
      if (!cleaned) return;

      const newHash = await sha256Hex("PIN_" + cleaned);
      const newToken = (await sha256Hex("INV_" + newHash)).slice(0, 32);
      saveCodeInAdminVault(activeRoomId, m.id, cleaned);
      m.codeHash = newHash;
      m.inviteToken = newToken;
      await dbWritePath(activeRoomId, `users/${m.id}`, "PATCH", {
        codeHash: newHash,
        inviteToken: newToken
      });
      renderCrewMembersListOnly();
    });
  });

  listEl.querySelectorAll(".remove-member-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.dataset.uid;
      const target = roomData.users[uid];
      if (!target || !confirm(`Odebrać dostęp użytkownikowi „${target.name}”? (Jego oceny barów zostaną zachowane, a „Chcę tu iść” usunięte).`)) return;
      await removeMemberFromCrew(uid);
      renderEverything(false);
      await syncRoomFromCloud(false);
    });
  });
}

function handleImportBackup(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.users || !parsed.bars) throw new Error("Brak wymaganych pól");
      if (!confirm("Zastąpić obecną bazę ekipy plikiem z kopii zapasowej?")) return;
      await dbWritePath(activeRoomId, "", "PUT", parsed);
      await syncRoomFromCloud(false);
      alert("Kopia bazy została wgrana.");
    } catch (_) {
      alert("Nieprawidłowy plik kopii zapasowej JSON.");
    }
    e.target.value = "";
  };
  reader.readAsText(file);
}

// ============================================================================
// FUNKCJE POMOCNICZE
// ============================================================================
function updateStatus(text) {
  document.getElementById("sync-status").textContent = text;
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

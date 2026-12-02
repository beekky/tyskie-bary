// ============================================================================
// KONFIGURACJA (WKLEJ TUTAJ SWÓJ ADRES DARMOWEJ BAZY FIREBASE SPARK)
// ============================================================================
const CONFIG = {
  // Wklej adres URL bazy Firebase Realtime Database (plan Spark – 0 zł, bez karty),
  // np. "https://tyskie-bary-default-rtdb.europe-west1.firebasedatabase.app"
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

// Praktyczne znaczniki lokali do szybkiego filtrowania
const VENUE_TAGS = [
  { id: "ogrodek",     label: "☀️ Ogródek letni" },
  { id: "mecze",       label: "⚽ Mecze" },
  { id: "krafty",      label: "🍻 Krafty" },
  { id: "tanie_lane",  label: "💸 Tanie lane" },
  { id: "bilard",      label: "🎱 Bilard / rzutki" },
  { id: "jedzenie_22", label: "🍕 Jedzenie 22+" }
];

// Czysta lista prawdziwych barów i pubów w Tychach ładowana przy zakładaniu nowej ekipy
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
let pinPickMode = null; // null | "new_bar" | "move_bar"
let pendingCoords = null;
let movingBarId = null;
let syncIntervalId = null;

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  parseUrlHashParams();
  initMap();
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
// KRYPTOGRAFIA SHA-256 (DZIAŁA NA HTTPS ORAZ LOKALNIE Z PLIKU)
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
// KOMUNIKACJA Z BAZĄ (FIREBASE REST LUB PAMIĘĆ LOKALNA W TRYBIE TESTOWYM)
// ============================================================================
async function dbReadRoom(roomId) {
  if (isCloudMode()) {
    const res = await fetch(`${getEffectiveDbUrl()}/rooms/${roomId}.json`);
    if (!res.ok) throw new Error(`Błąd bazy (${res.status}) – sprawdź Reguły Firebase`);
    return await res.json();
  }
  const allLocal = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCAL_ROOMS) || "{}");
  return allLocal[roomId] || null;
}

async function dbWritePath(roomId, subPath, method, payload) {
  if (isCloudMode()) {
    const cleanSub = subPath.replace(/^\/+/, "");
    const url = `${getEffectiveDbUrl()}/rooms/${roomId}/${cleanSub}.json`;
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (method !== "DELETE") opts.body = JSON.stringify(payload);
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error(`Błąd zapisu (${res.status})`);
    return;
  }

  // Zapis w lokalnym trybie testowym offline
  const allLocal = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCAL_ROOMS) || "{}");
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
  localStorage.setItem(STORAGE_KEYS.LOCAL_ROOMS, JSON.stringify(allLocal));
}

async function syncRoomFromCloud(silent = false) {
  if (!activeRoomId || !currentUser) return;
  if (!silent) updateStatus("Synchronizacja...");

  try {
    const data = await dbReadRoom(activeRoomId);
    if (!data || !data.users || !data.users[currentUser.id]) {
      logoutUser("Twoje konto nie istnieje już w tej ekipie.");
      return;
    }

    currentUser = data.users[currentUser.id];
    roomData = {
      meta: data.meta || {},
      users: data.users || {},
      bars: data.bars || {},
      ratings: data.ratings || {},
      wishlist: data.wishlist || {},
      meetup: data.meetup || null
    };

    const modeIcon = isCloudMode() ? "☁️ Na żywo" : "💾 Offline";
    updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} barów`);
    renderEverything();
  } catch (err) {
    updateStatus("⚠️ Błąd połączenia");
    console.error(err);
  }
}

// ============================================================================
// LOGOWANIE I TWORZENIE POKOJU EKIPY
// ============================================================================
async function tryRestoreSession() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || "null");
    if (!saved || !saved.roomId || !saved.userId) return;

    // Jeśli kliknięto link zaproszenia do innej ekipy, nie nadpisuj go starą sesją
    if (activeRoomId && activeRoomId !== saved.roomId) return;

    const data = await dbReadRoom(saved.roomId);
    if (data && data.users && data.users[saved.userId]) {
      const user = data.users[saved.userId];
      if (user.codeHash === saved.codeHash) {
        activeRoomId = saved.roomId;
        finishLogin(user, data);
      }
    }
  } catch (_) {
    // Pozostań na ekranie logowania
  }
}

function finishLogin(user, initialRoomData) {
  currentUser = user;
  roomData = {
    meta: initialRoomData.meta || {},
    users: initialRoomData.users || {},
    bars: initialRoomData.bars || {},
    ratings: initialRoomData.ratings || {},
    wishlist: initialRoomData.wishlist || {},
    meetup: initialRoomData.meetup || null
  };

  localStorage.setItem(
    STORAGE_KEYS.SESSION,
    JSON.stringify({ roomId: activeRoomId, userId: user.id, codeHash: user.codeHash })
  );

  document.getElementById("current-user-badge").textContent = `${user.avatar || "🍺"} ${user.name}`;
  document.getElementById("auth-modal").classList.add("hidden");

  const modeIcon = isCloudMode() ? "☁️ Na żywo" : "💾 Offline";
  updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} barów`);

  if (map) setTimeout(() => map.invalidateSize(), 150);
  renderEverything();

  if (syncIntervalId) clearInterval(syncIntervalId);
  syncIntervalId = setInterval(() => {
    if (!document.hidden) syncRoomFromCloud(true);
  }, 15000);
}

function logoutUser(msg = "") {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  currentUser = null;
  if (syncIntervalId) clearInterval(syncIntervalId);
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
// MAPA I INTERAKCJE
// ============================================================================
function initMap() {
  map = L.map("map").setView(CONFIG.TYCHY_CENTER, CONFIG.DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);

  map.on("click", async (e) => {
    if (!pinPickMode || !currentUser) return;

    if (pinPickMode === "move_bar" && movingBarId && currentUser.role === "admin") {
      await dbWritePath(activeRoomId, `bars/${movingBarId}`, "PATCH", {
        lat: e.latlng.lat,
        lng: e.latlng.lng
      });
      setPinPickMode(null);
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

function setPinPickMode(mode, text = "") {
  pinPickMode = mode;
  const banner = document.getElementById("pin-banner");
  if (!mode) {
    banner.classList.add("hidden");
    document.getElementById("map").style.cursor = "";
    return;
  }
  document.getElementById("pin-banner-text").textContent =
    text || "🎯 Kliknij miejsce na mapie Tychów, aby wskazać lokal.";
  banner.classList.remove("hidden");
  document.getElementById("map").style.cursor = "crosshair";
}

function bindEvents() {
  // Zapis URL bazy Firebase z okna startowego
  document.getElementById("save-db-url-btn").addEventListener("click", () => {
    const val = document.getElementById("db-url-input").value.trim();
    if (!val.startsWith("https://")) {
      alert("Wklej poprawny adres zaczynający się od https://");
      return;
    }
    localStorage.setItem(STORAGE_KEYS.DB_URL, val);
    checkDbSetupUI();
  });

  document.getElementById("use-local-demo-btn").addEventListener("click", () => {
    sessionStorage.setItem("tychy_demo_offline", "1");
    checkDbSetupUI();
  });

  // Przełączanie zakładek logowania / rejestracji ekipy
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

  document.getElementById("change-room-btn").addEventListener("click", () => {
    activeRoomId = "";
    history.replaceState(null, "", location.pathname);
    document.getElementById("invite-room-info").classList.add("hidden");
    document.getElementById("room-field-wrap").classList.remove("hidden");
  });

  // Logowanie kodem
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.classList.add("hidden");

    try {
      let roomIdToUse = activeRoomId;
      if (!roomIdToUse) {
        const roomSecret = document.getElementById("login-room-input").value.trim().toUpperCase();
        if (!roomSecret) {
          errEl.textContent = "Wpisz wspólne hasło ekipy (lub otwórz link zaproszenia od Admina).";
          errEl.classList.remove("hidden");
          return;
        }
        roomIdToUse = await sha256Hex("ROOM_" + roomSecret);
      }

      const rawCode = document.getElementById("login-code-input").value.trim().toUpperCase();
      const inputCodeHash = await sha256Hex("PIN_" + rawCode);

      const data = await dbReadRoom(roomIdToUse);
      if (!data || !data.users) {
        errEl.textContent = "Nie znaleziono tej ekipy. Jeśli startujesz pierwszy raz, wybierz „Załóż nową ekipę”.";
        errEl.classList.remove("hidden");
        return;
      }

      const matchedUser = Object.values(data.users).find((u) => u.codeHash === inputCodeHash);
      if (!matchedUser) {
        errEl.textContent = "Nieprawidłowy indywidualny kod dostępu.";
        errEl.classList.remove("hidden");
        return;
      }

      activeRoomId = roomIdToUse;
      finishLogin(matchedUser, data);
    } catch (err) {
      errEl.textContent = err.message || "Błąd połączenia z bazą danych.";
      errEl.classList.remove("hidden");
    }
  });

  // Zakładanie nowej ekipy (pierwsze uruchomienie przez Admina)
  document.getElementById("create-room-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("create-error");
    errEl.classList.add("hidden");

    try {
      const roomSecret = document.getElementById("create-room-input").value.trim().toUpperCase();
      const adminName = document.getElementById("create-admin-name").value.trim();
      const adminCode = document.getElementById("create-admin-code").value.trim().toUpperCase();

      const newRoomId = await sha256Hex("ROOM_" + roomSecret);
      const existing = await dbReadRoom(newRoomId);

      if (existing && existing.users) {
        errEl.textContent = "Pokój o tym haśle już istnieje! Przełącz na „Wejdź z kodem” lub wymyśl inne hasło.";
        errEl.classList.remove("hidden");
        return;
      }

      const adminId = "u_admin";
      const adminUser = {
        id: adminId,
        name: adminName,
        avatar: "👑",
        role: "admin",
        codePreview: adminCode,
        codeHash: await sha256Hex("PIN_" + adminCode)
      };

      const initialPayload = {
        meta: {
          createdAt: new Date().toLocaleDateString("pl-PL"),
          createdBy: adminName
        },
        users: { [adminId]: adminUser },
        bars: STARTER_TYCHY_BARS,
        ratings: {},
        wishlist: {}
      };

      await dbWritePath(newRoomId, "", "PUT", initialPayload);
      activeRoomId = newRoomId;
      finishLogin(adminUser, initialPayload);
      switchSidebarTab("crew");
    } catch (err) {
      errEl.textContent = err.message || "Nie udało się utworzyć bazy – sprawdź adres URL i Reguły Firebase.";
      errEl.classList.remove("hidden");
    }
  });

  // Górny pasek narzędzi
  document.getElementById("logout-btn").addEventListener("click", () => logoutUser());
  document.getElementById("sync-btn").addEventListener("click", () => syncRoomFromCloud(false));

  document.getElementById("mobile-view-btn").addEventListener("click", () => {
    const layout = document.getElementById("main-layout");
    const expanded = layout.classList.toggle("map-expanded");
    document.getElementById("mobile-view-btn").textContent = expanded ? "📋 Lista" : "🗺️ Pełna mapa";
    setTimeout(() => map.invalidateSize(), 200);
  });

  document.getElementById("locate-btn").addEventListener("click", () => {
    map.locate({ setView: true, maxZoom: 16 });
  });

  map.on("locationfound", (e) => {
    L.circleMarker(e.latlng, {
      radius: 8,
      color: "#3b82f6",
      fillColor: "#60a5fa",
      fillOpacity: 0.9
    }).addTo(map).bindPopup("Twoja pozycja").openPopup();
  });

  document.getElementById("add-bar-btn").addEventListener("click", () => {
    if (pinPickMode === "new_bar") {
      setPinPickMode(null);
    } else {
      setPinPickMode("new_bar", "🎯 Kliknij miejsce na mapie Tychów (lub kliknij ponownie Anuluj).");
    }
  });

  document.getElementById("cancel-pin-btn").addEventListener("click", () => setPinPickMode(null));

  // Zakładki boczne
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchSidebarTab(btn.dataset.tab));
  });

  // Wyszukiwarka adresu wewnątrz modala dodawania baru
  document.getElementById("geo-search-btn").addEventListener("click", searchAddressInTychy);
  document.getElementById("cancel-bar-modal").addEventListener("click", () => {
    document.getElementById("bar-modal").classList.add("hidden");
  });
  document.getElementById("bar-form").addEventListener("submit", handleSaveBarForm);

  // Modal ustawki
  document.getElementById("cancel-meetup-modal").addEventListener("click", () => {
    document.getElementById("meetup-modal").classList.add("hidden");
  });
  document.getElementById("meetup-form").addEventListener("submit", handleCreateMeetup);

  // Filtry listy barów
  document.getElementById("search-input").addEventListener("input", renderBarsTab);
  document.getElementById("filter-select").addEventListener("change", renderBarsTab);
  document.getElementById("sort-select").addEventListener("change", renderBarsTab);

  // Import kopii zapasowej (Admin)
  document.getElementById("import-backup-input").addEventListener("change", handleImportBackup);

  // Automatyczne odświeżenie po powrocie do karty w telefonie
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
// DODAWANIE I EDYCJA LOKALU
// ============================================================================
function openBarModal(existingBar = null, defaultAddr = "") {
  document.getElementById("bar-modal-title").textContent = existingBar
    ? "✏️ Edytuj lokal"
    : "➕ Dodaj bar w Tychach";
  document.getElementById("bar-edit-id").value = existingBar ? existingBar.id : "";
  document.getElementById("bar-name-input").value = existingBar ? existingBar.name : "";
  document.getElementById("bar-address-input").value = existingBar ? existingBar.address : defaultAddr;
  document.getElementById("geo-search-input").value = "";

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

  document.getElementById("bar-modal").classList.remove("hidden");
}

async function searchAddressInTychy() {
  const q = document.getElementById("geo-search-input").value.trim();
  if (!q) return;
  const btn = document.getElementById("geo-search-btn");
  btn.textContent = "...";

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q + ", Tychy")}&limit=1&addressdetails=1`;
    const res = await fetch(url);
    const items = res.ok ? await res.json() : [];
    if (items.length > 0) {
      const hit = items[0];
      pendingCoords = { lat: Number(hit.lat), lng: Number(hit.lon) };
      map.flyTo([pendingCoords.lat, pendingCoords.lng], 17, { duration: 0.5 });

      const nameEl = document.getElementById("bar-name-input");
      const addrEl = document.getElementById("bar-address-input");
      if (hit.name && !nameEl.value) nameEl.value = hit.name;
      const a = hit.address || {};
      const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
      if (street) addrEl.value = street;
    } else {
      alert("Nie znaleziono takiego adresu w Tychach – kliknij miejsce bezpośrednio na mapie.");
    }
  } catch (_) {
    alert("Błąd wyszukiwarki adresów.");
  }
  btn.textContent = "🔍 Szukaj";
}

async function handleSaveBarForm(e) {
  e.preventDefault();
  if (!pendingCoords) {
    alert("Wyszukaj adres powyżej albo kliknij lokalizację na mapie.");
    return;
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

  await dbWritePath(activeRoomId, `bars/${id}`, "PUT", barPayload);
  document.getElementById("bar-modal").classList.add("hidden");
  await syncRoomFromCloud(false);
  switchSidebarTab("bars");
  openBarDetail(id, true);
}

// ============================================================================
// PRZELICZANIE DANYCH I RENDEROWANIE WSZYSTKICH WIDOKÓW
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

    const numericPrice = bar.beerPrice ? Number(bar.beerPrice) : null;

    return {
      ...bar,
      tags: Array.isArray(bar.tags) ? bar.tags : [],
      reviews,
      stats: { overall, count: reviews.length, catAvg, spread },
      wishCount: wishUserIds.length,
      wishNames,
      iWantToGo,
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

function renderEverything() {
  renderBarsTab();
  renderMeetupTab();
  renderStatsTab();
  renderCrewTab();

  const hasActiveMeetup = Boolean(roomData.meetup && roomData.meetup.active);
  document.getElementById("meetup-badge").classList.toggle("hidden", !hasActiveMeetup);

  if (selectedBarId) {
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
  const bars = getFilteredAndSortedBars();

  // Znaczniki na mapie
  markersLayer.clearLayers();
  bars.forEach((bar) => {
    let pinClass = "map-pin";
    let text = "🍺 ?";

    if (bar.stats.count > 0) {
      pinClass += bar.stats.overall >= 4.0 ? " rated-high" : " rated-mid";
      text = `🍺 ${bar.stats.overall.toFixed(1)}`;
    } else if (bar.wishCount > 0) {
      pinClass += " wish-pin";
      text = `📌 ${bar.wishCount}`;
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="${pinClass}">${text}</div>`,
      iconSize: [60, 26],
      iconAnchor: [30, 13]
    });

    const marker = L.marker([bar.lat, bar.lng], { icon });
    marker.on("click", () => {
      switchSidebarTab("bars");
      openBarDetail(bar.id, true);
    });
    marker.bindTooltip(escapeHtml(bar.name), { direction: "top", offset: [0, -10] });
    markersLayer.addLayer(marker);
  });

  // Karty barów na liście
  const listEl = document.getElementById("bar-list");
  if (bars.length === 0) {
    listEl.innerHTML = `
      <div style="padding:14px; text-align:center;">
        <p class="muted" style="margin-bottom:10px;">Brak barów spełniających wybrane filtry.</p>
        <button id="empty-new-bar-btn" class="btn-primary small">➕ Dodaj nowy bar na mapie</button>
      </div>
    `;
    document.getElementById("empty-new-bar-btn").addEventListener("click", () => setPinPickMode("new_bar"));
    return;
  }

  listEl.innerHTML = bars.map((bar) => {
    let badgeClass = "score-badge";
    let badgeText = "Nowy";

    if (bar.stats.count > 0) {
      badgeClass += bar.stats.overall >= 4.0 ? " high" : " mid";
      badgeText = `★ ${bar.stats.overall.toFixed(1)}`;
    } else if (bar.wishCount > 0) {
      badgeClass += " wish";
      badgeText = `📌 ${bar.wishCount}`;
    }

    const pricePart = bar.numericPrice ? ` • 🍺 ${bar.numericPrice.toFixed(2).replace(".00", "")} zł` : "";
    const countPart = bar.stats.count ? ` • ${bar.stats.count} ocen` : "";
    const wishPart = bar.wishCount ? ` • 📌 ${bar.wishCount} chętnych` : "";

    const tagBadges = bar.tags.map((tid) => {
      const found = VENUE_TAGS.find((t) => t.id === tid);
      return found ? `<span class="mini-tag">${found.label}</span>` : "";
    }).join("");

    return `
      <div class="bar-card" data-id="${escapeHtml(bar.id)}">
        <div>
          <h3>${escapeHtml(bar.name)}</h3>
          <div class="bar-meta">${escapeHtml(bar.address)}${pricePart}${countPart}${wishPart}</div>
          ${tagBadges ? `<div class="mini-tags">${tagBadges}</div>` : ""}
        </div>
        <div class="${badgeClass}">${badgeText}</div>
      </div>
    `;
  }).join("");

  listEl.querySelectorAll(".bar-card").forEach((card) => {
    card.addEventListener("click", () => openBarDetail(card.dataset.id, true));
  });
}

// ============================================================================
// SZCZEGÓŁY BARU, OCENIANIE I TAGI
// ============================================================================
function openBarDetail(barId, flyTo = false) {
  const bar = getEnrichedBars().find((b) => b.id === barId);
  if (!bar) {
    selectedBarId = null;
    document.getElementById("detail-view").classList.add("hidden");
    document.getElementById("list-view").classList.remove("hidden");
    return;
  }

  selectedBarId = barId;
  if (flyTo) map.flyTo([bar.lat, bar.lng], 16, { duration: 0.5 });

  document.getElementById("list-view").classList.add("hidden");
  const detailEl = document.getElementById("detail-view");
  detailEl.classList.remove("hidden");

  const isAdmin = currentUser && currentUser.role === "admin";
  const myExisting = (currentUser && roomData.ratings[bar.id] && roomData.ratings[bar.id][currentUser.id]) || {
    cena: 4,
    piwo: 4,
    drinki: 0,
    jedzenie: 0,
    lokalizacja: 4,
    klimat: 4,
    comment: ""
  };

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${bar.lat},${bar.lng}`;

  detailEl.innerHTML = `
    <div class="detail-top-actions">
      <button id="back-to-list-btn" class="btn-secondary">← Lista</button>
      <div style="display:flex; gap:5px; flex-wrap:wrap;">
        <button id="wish-btn" class="btn-secondary ${bar.iWantToGo ? "active-wish" : ""}">
          📌 ${bar.iWantToGo ? "Chcę iść ✓" : "Chcę tu iść"} (${bar.wishCount})
        </button>
        ${isAdmin ? `
          <button id="edit-bar-btn" class="btn-secondary" title="Edytuj nazwę, adres i tagi">✏️</button>
          <button id="move-bar-btn" class="btn-secondary" title="Przesuń pinezkę na mapie">📍</button>
          <button id="delete-bar-btn" class="btn-danger" title="Usuń lokal">🗑️</button>
        ` : ""}
      </div>
    </div>

    <div>
      <h2>${escapeHtml(bar.name)}</h2>
      <p class="muted">
        ${escapeHtml(bar.address)} •
        <a href="${gmapsUrl}" target="_blank" rel="noopener" style="color:var(--accent);">Nawiguj w Google Maps ↗</a>
      </p>
      ${bar.wishNames.length > 0 ? `<p class="muted small-text" style="margin-top:4px; color:#93c5fd;">📌 Chętni na wyjście: ${escapeHtml(bar.wishNames.join(", "))}</p>` : ""}
    </div>

    <!-- Szybkie przełączanie cech (tagów) lokalu przez ekipę -->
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

    <!-- Cena kufla 0,5 l -->
    <div class="price-banner">
      <span>🍺 Cena 0,5 l lanego piwa:</span>
      <strong>
        ${bar.numericPrice
          ? `${bar.numericPrice.toFixed(2).replace(".00", "")} zł <span class="muted small-text">(${escapeHtml(bar.beerPriceBy || "ekipa")}, ${escapeHtml(bar.beerPriceDate || "")})</span>`
          : " Jeszcze nie wpisano"}
      </strong>
    </div>

    <!-- Średnia ekipy w 6 kategoriach -->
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

    <!-- Formularz oceny zalogowanego znajomego -->
    <form id="rate-form" class="card-box">
      <strong>Twoja ocena (${escapeHtml(currentUser.name)})</strong>
      ${CATEGORIES.map((c) => renderStarButtons(c, myExisting[c.key])).join("")}

      <div class="rate-field">
        <span>🍺 Zaktualizuj cenę 0,5 l lanego piwa w zł (opcjonalnie)</span>
        <input type="number" step="0.5" min="0" id="rate-beer-price" placeholder="${bar.numericPrice ? "Obecnie: " + bar.numericPrice + " zł" : "np. 14"}" />
      </div>

      <div class="rate-field">
        <span>💬 Komentarz dla znajomych (opcjonalnie)</span>
        <textarea id="rate-comment" rows="2" placeholder="np. Świetne krafty na kranie, ale w piątek warto rezerwować stolik">${escapeHtml(myExisting.comment || "")}</textarea>
      </div>

      <button type="submit" class="btn-primary full-width">Zapisz moją ocenę</button>
    </form>

    <!-- Poszczególne oceny znajomych -->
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

  document.getElementById("wish-btn").addEventListener("click", async () => {
    if (bar.iWantToGo) {
      await dbWritePath(activeRoomId, `wishlist/${bar.id}/${currentUser.id}`, "DELETE");
    } else {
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
      await dbWritePath(activeRoomId, `bars/${bar.id}/tags`, "PUT", nextTags);
      await syncRoomFromCloud(true);
    });
  });

  if (isAdmin) {
    document.getElementById("edit-bar-btn").addEventListener("click", () => openBarModal(bar));
    document.getElementById("move-bar-btn").addEventListener("click", () => {
      movingBarId = bar.id;
      setPinPickMode("move_bar", `📍 Kliknij nowe miejsce na mapie dla lokalu „${bar.name}”.`);
    });
    document.getElementById("delete-bar-btn").addEventListener("click", async () => {
      if (!confirm(`Usunąć lokal „${bar.name}” wraz z jego ocenami?`)) return;
      await dbWritePath(activeRoomId, `bars/${bar.id}`, "DELETE");
      await dbWritePath(activeRoomId, `ratings/${bar.id}`, "DELETE");
      await dbWritePath(activeRoomId, `wishlist/${bar.id}`, "DELETE");
      selectedBarId = null;
      await syncRoomFromCloud(false);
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

  document.getElementById("rate-form").addEventListener("submit", async (e) => {
    e.preventDefault();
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

    await dbWritePath(activeRoomId, `ratings/${bar.id}/${currentUser.id}`, "PUT", ratingPayload);

    const newPriceRaw = document.getElementById("rate-beer-price").value.trim();
    if (newPriceRaw && Number(newPriceRaw) > 0) {
      await dbWritePath(activeRoomId, `bars/${bar.id}`, "PATCH", {
        beerPrice: Number(newPriceRaw),
        beerPriceBy: currentUser.name,
        beerPriceDate: today
      });
    }

    // Po ocenieniu zdejmij własny znacznik z listy „Chcę tu iść”
    if (bar.iWantToGo) {
      await dbWritePath(activeRoomId, `wishlist/${bar.id}/${currentUser.id}`, "DELETE");
    }

    await syncRoomFromCloud(false);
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
// ZAKŁADKA 2: USTAWKA „GDZIE DZIŚ IDZIEMY?”
// ============================================================================
function renderMeetupTab() {
  const wrap = document.getElementById("meetup-content");
  const m = roomData.meetup;

  if (!m || !m.active) {
    wrap.innerHTML = `
      <div class="card-box" style="text-align:center; padding:22px 14px;">
        <div style="font-size:2.2rem;">🍻</div>
        <h3>Brak aktywnej ustawki</h3>
        <p class="muted">Zaproponuj znajomym wyjście na miasto – wybierz 2–4 bary w Tychach i zróbcie szybkie głosowanie.</p>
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
    const uName = roomData.users[uid] ? `${roomData.users[uid].avatar || "🍺"} ${roomData.users[uid].name}` : null;
    if (!uName) return;
    if (status === "in") goingNames.push(uName);
    else if (status === "maybe") maybeNames.push(uName);
    else if (status === "out") outNames.push(uName);
  });

  const totalVotes = Object.keys(votes).length || 1;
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
        const voters = Object.entries(votes)
          .filter(([, vBarId]) => vBarId === bid)
          .map(([uid]) => (roomData.users[uid] ? roomData.users[uid].name : ""));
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
      await syncRoomFromCloud(true);
    });
  });

  wrap.querySelectorAll(".vote-option").forEach((opt) => {
    opt.addEventListener("click", async () => {
      await dbWritePath(activeRoomId, `meetup/votes/${currentUser.id}`, "PUT", opt.dataset.bar);
      await syncRoomFromCloud(true);
    });
  });

  const endBtn = document.getElementById("end-meetup-btn");
  if (endBtn) {
    endBtn.addEventListener("click", async () => {
      if (!confirm("Zakończyć bieżącą ustawkę?")) return;
      await dbWritePath(activeRoomId, "meetup", "DELETE");
      await syncRoomFromCloud(false);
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
    alert("Zaznacz przynajmniej 2 bary do głosowania.");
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

  await dbWritePath(activeRoomId, "meetup", "PUT", payload);
  document.getElementById("meetup-modal").classList.add("hidden");
  await syncRoomFromCloud(false);
}

// ============================================================================
// ZAKŁADKA 3: STATYSTYKI I RANKING EKIPY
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

  // Obliczanie statystyk znajomych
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
    return {
      ...u,
      count: givenAvgs.length,
      meanGiven
    };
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
    <!-- Top 5 barów -->
    <div class="card-box">
      <h3>🏆 Top 5 barów w Tychach</h3>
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

    <!-- Najbardziej kontrowersyjny lokal -->
    <div class="card-box">
      <h3>⚡ Najbardziej kontrowersyjny bar</h3>
      ${!controversial
        ? `<p class="muted">Potrzeba co najmniej 2 różnych ocen jednego baru, aby policzyć rozstrzał zdań.</p>`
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

    <!-- Najtańsze lane piwo -->
    <div class="card-box">
      <h3>💸 Najtańsze lane 0,5 l w Tychach</h3>
      ${cheapest3.length === 0
        ? `<p class="muted">Wpiszcie ceny piwa podczas oceniania barów.</p>`
        : cheapest3.map((b) => `
            <div class="member-row">
              <span>${escapeHtml(b.name)}</span>
              <strong style="color:var(--green);">${b.numericPrice.toFixed(2).replace(".00", "")} zł</strong>
            </div>
          `).join("")
      }
    </div>

    <!-- Ranking znajomych -->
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
// ZAKŁADKA 4: EKIPA I PANEL ADMINISTRATORA
// ============================================================================
function renderCrewTab() {
  const wrap = document.getElementById("crew-content");
  const isAdmin = currentUser && currentUser.role === "admin";
  const members = Object.values(roomData.users || {});

  const baseLink = buildInviteUrl();

  wrap.innerHTML = `
    <div class="card-box">
      <h3>👥 Członkowie ekipy (${members.length})</h3>
      <p class="muted small-text">
        ${isAdmin
          ? "Jako Administrator możesz tworzyć kody dla znajomych i kopiować gotowe zaproszenia."
          : "Lista osób mających dostęp do Waszej wspólnej mapy Tychów."}
      </p>

      ${members.map((m) => `
        <div class="member-row">
          <div>
            <strong>${escapeHtml(m.avatar || "🍺")} ${escapeHtml(m.name)}</strong>
            ${m.role === "admin" ? `<span class="mini-tag">Admin</span>` : ""}
            ${isAdmin && m.codePreview ? `<div class="muted small-text">Kod: <code>${escapeHtml(m.codePreview)}</code></div>` : ""}
          </div>
          ${isAdmin ? `
            <div style="display:flex; gap:5px;">
              ${m.codePreview ? `<button class="btn-secondary small copy-invite-btn" data-name="${escapeHtml(m.name)}" data-code="${escapeHtml(m.codePreview)}">📋 Zaproszenie</button>` : ""}
              ${m.id !== currentUser.id ? `<button class="btn-danger small remove-member-btn" data-uid="${escapeHtml(m.id)}">Usuń</button>` : ""}
            </div>
          ` : ""}
        </div>
      `).join("")}
    </div>

    ${isAdmin ? `
      <form id="add-friend-form" class="card-box">
        <h3>➕ Dodaj znajomego</h3>
        <label class="small-text muted">Imię / Ksywka</label>
        <input type="text" id="friend-name-input" placeholder="np. Marek" required />

        <label class="small-text muted">Indywidualny kod logowania dla tej osoby</label>
        <input type="text" id="friend-code-input" placeholder="np. MAREK77" required />

        <label class="small-text muted">Ikona obok imienia</label>
        <select id="friend-avatar-select">
          ${AVATARS.map((av) => `<option value="${av}">${av}</option>`).join("")}
        </select>

        <button type="submit" class="btn-primary full-width">Utwórz konto znajomego</button>
      </form>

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
        <p class="muted small-text">Możesz zapisać tę stronę na ekranie głównym telefonu w menu przeglądarki.</p>
        <button type="button" id="copy-raw-link-btn" class="btn-secondary full-width">📋 Kopiuj adres pokoju</button>
      </div>
    `}
  `;

  if (!isAdmin) {
    const copyBtn = document.getElementById("copy-raw-link-btn");
    if (copyBtn) {
      copyBtn.addEventListener("click", () => {
        navigator.clipboard.writeText(baseLink);
        copyBtn.textContent = "✅ Skopiowano link!";
      });
    }
    return;
  }

  wrap.querySelectorAll(".copy-invite-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const msg = `Hej ${btn.dataset.name}! Wbijaj na naszą mapę Tyskich Barów 🍻\nLink: ${baseLink}\nTwój kod logowania: ${btn.dataset.code}`;
      navigator.clipboard.writeText(msg);
      btn.textContent = "✅ Skopiowano!";
      setTimeout(() => (btn.textContent = "📋 Zaproszenie"), 2000);
    });
  });

  wrap.querySelectorAll(".remove-member-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const uid = btn.dataset.uid;
      const target = roomData.users[uid];
      if (!target || !confirm(`Odebrać dostęp użytkownikowi „${target.name}”?`)) return;
      await dbWritePath(activeRoomId, `users/${uid}`, "DELETE");
      await syncRoomFromCloud(false);
    });
  });

  document.getElementById("add-friend-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = document.getElementById("friend-name-input").value.trim();
    const rawCode = document.getElementById("friend-code-input").value.trim().toUpperCase();
    const avatar = document.getElementById("friend-avatar-select").value;
    const codeHash = await sha256Hex("PIN_" + rawCode);

    const duplicate = Object.values(roomData.users).find((u) => u.codeHash === codeHash);
    if (duplicate) {
      alert("Ten kod jest już przypisany do innej osoby – wymyśl inny.");
      return;
    }

    const uid = "u_" + Date.now();
    await dbWritePath(activeRoomId, `users/${uid}`, "PUT", {
      id: uid,
      name,
      avatar,
      role: "member",
      codePreview: rawCode,
      codeHash
    });

    await syncRoomFromCloud(false);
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

function buildInviteUrl() {
  const base = `${location.origin}${location.pathname}`;
  const extraDb = !CONFIG.FIREBASE_DB_URL && isCloudMode()
    ? `&db=${encodeURIComponent(getEffectiveDbUrl())}`
    : "";
  return `${base}#room=${activeRoomId}${extraDb}`;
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

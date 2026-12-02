// ============================================================================
// KONFIGURACJA PRYWATNA (WERSJA v4)
// ============================================================================
const APP_VERSION = "v4";

const CONFIG = {
  // Wpisz swój kod dostępu w cudzysłowie (lub użyj skrótu SHA-256 poniżej):
  ACCESS_CODE: "TYCHY1",
  ACCESS_CODE_SHA256: "",

  // Środek mapy – Tychy
  TYCHY_CENTER: [50.1245, 18.9900],
  DEFAULT_ZOOM: 13
};

const CATEGORIES = [
  { key: "cena",        label: "💰 Cena i opłacalność", optional: false },
  { key: "piwo",        label: "🍺 Dobre piwo / wybór", optional: false },
  { key: "jedzenie",    label: "🍔 Jedzenie / przekąski", optional: true },
  { key: "lokalizacja", label: "📍 Lokalizacja i dojazd", optional: false },
  { key: "klimat",      label: "🎶 Klimat i wystrój",   optional: false }
];

const STORAGE_KEYS = {
  SESSION: "tychy_solo_unlocked",
  OSM_CACHE: "tychy_solo_osm_v4",
  USER_DATA: "tychy_solo_userdata_v1"
};

// Słowa kluczowe potwierdzające prawdziwy pub / bar alkoholowy / browar
const EXPLICIT_PUB_NAME_RE =
  /\b(pub|browar|tichauer|piwiarni\w*|taproom|multitap|wielokran|chmiel\w*|kufel|craft|kraft\w*|shot\s*bar|drink\s*bar|cocktail\w*|koktajl\w*|tawern\w*|kręgielni\w*|kregielni\w*|bilard\w*|klub\s+muzyczny|music\s+club|irish|sports?\s+bar|winiarni\w*)\b/i;

// Czarna lista nazw jadłodajni, barów mlecznych, kebabów, stołówek i cukierni
const NON_BAR_NAME_RE =
  /\b(mleczn(?:y|ego|a|e|ym)|bar\s+mleczny|obiad\w*|domow\w*\s+kuchni\w*|kuchni\w*\s+domow\w*|stołówk\w*|stolowk\w*|kantyn\w*|szybkiej\s+obsługi|szybkiej\s+obslugi|kebab\w*|kebap\w*|gyros\w*|shoarm\w*|szawarm\w*|falafel\w*|chińsk\w*|chinsk\w*|chińczyk|wietnamsk\w*|azjatyck\w*|orientaln\w*|tajsk\w*|sushi|ramen|pierogarni\w*|naleśnikarni\w*|nalesnikarni\w*|lodziarni\w*|cukierni\w*|piekarni\w*|pączkarni\w*|paczkarni\w*|herbaciarni\w*|kawiarenk\w*|bar\s+szkolny|bar\s+uczniowski|mcdonald|kfc|burger\s+king|subway|max\s+premium|żabka|zabka)\b/i;

// Tagi kuchni w OSM oznaczające jadłodajnie bez charakteru barowego
const NON_BAR_CUISINE_RE =
  /\b(milk_bar|kebab|turkish|arab|chinese|vietnamese|asian|thai|sushi|japanese|pancake|coffee_shop|cake|pastry|ice_cream|breakfast|lunch|soup|sandwich|donut|bubble_tea)\b/i;

// ============================================================================
// STAN APLIKACJI
// ============================================================================
let map;
let markersLayer;
let isUnlocked = false;
let osmBars = [];
let osmLoadError = "";
let userData = {
  customBars: {},
  ratings: {},
  wishlist: {},
  hiddenBars: {},
  typeOverrides: {}
};
let selectedBarId = null;
let isAddingBarMode = false;
let pendingCoords = null;

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  setupFilterDropdown();
  injectSearchAddressHelper();
  initMap();
  bindEvents();
  restoreSession();
  loadAllData(false);
});

function setupFilterDropdown() {
  const filterSelect = document.getElementById("filter-select");
  if (!filterSelect) return;

  filterSelect.innerHTML = `
    <option value="bars_only" selected>🍺 Bary, puby, browary i kluby</option>
    <option value="all">🍺 Bary + 🍽️ Restauracje wieczorne</option>
    <option value="rated">⭐ Ocenione przeze mnie</option>
    <option value="wishlist">📌 Chcę odwiedzić</option>
    <option value="unrated">🆕 Jeszcze nieocenione bary</option>
    <option value="hidden">🚫 Ukryte przeze mnie</option>
  `;
}

function updateFilterCounts() {
  const filterSelect = document.getElementById("filter-select");
  if (!filterSelect) return;

  const allRaw = getMergedRawBars();
  const visible = allRaw.filter((b) => !b.isHidden);
  const barsOnlyCount = visible.filter((b) => b.effectiveType === "bar" || b.myRating || b.isWish).length;
  const allVisibleCount = visible.length;
  const ratedCount = visible.filter((b) => b.myRating).length;
  const wishCount = visible.filter((b) => b.isWish).length;
  const unratedBarsCount = visible.filter((b) => b.effectiveType === "bar" && !b.myRating).length;
  const hiddenCount = allRaw.filter((b) => b.isHidden).length;

  const labels = {
    bars_only: `🍺 Bary, puby i kluby (${barsOnlyCount})`,
    all: `🍺 Bary + 🍽️ Restauracje (${allVisibleCount})`,
    rated: `⭐ Ocenione przeze mnie (${ratedCount})`,
    wishlist: `📌 Chcę odwiedzić (${wishCount})`,
    unrated: `🆕 Nieocenione bary (${unratedBarsCount})`,
    hidden: `🚫 Ukryte lokale (${hiddenCount})`
  };

  Array.from(filterSelect.options).forEach((opt) => {
    if (labels[opt.value]) opt.textContent = labels[opt.value];
  });
}

// Dodaje w modalu "Dodaj bar" wyszukiwarkę po nazwie/ulicy bez ruszania index.html
function injectSearchAddressHelper() {
  const form = document.getElementById("add-bar-form");
  if (!form || document.getElementById("geo-lookup-row")) return;

  const wrapper = document.createElement("div");
  wrapper.id = "geo-lookup-row";
  wrapper.style.cssText = "display:flex; gap:6px; margin-bottom:4px;";
  wrapper.innerHTML = `
    <input type="text" id="geo-search-query" placeholder="Znajdź adres w Tychach (np. Jana Pawła II 10)" />
    <button type="button" id="geo-search-btn" class="btn-secondary" style="white-space:nowrap;">Szukaj</button>
  `;
  form.insertBefore(wrapper, form.firstChild);

  document.getElementById("geo-search-btn").addEventListener("click", async () => {
    const q = document.getElementById("geo-search-query").value.trim();
    if (!q) return;
    const btn = document.getElementById("geo-search-btn");
    btn.textContent = "...";

    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q + ", Tychy")}&limit=1&addressdetails=1`;
      const res = await fetch(url);
      const items = res.ok ? await res.json() : [];
      if (items && items.length > 0) {
        const hit = items[0];
        pendingCoords = { lat: Number(hit.lat), lng: Number(hit.lon) };
        map.flyTo([pendingCoords.lat, pendingCoords.lng], 17, { duration: 0.5 });

        const nameInput = document.getElementById("new-bar-name");
        const addrInput = document.getElementById("new-bar-address");
        if (hit.name && !nameInput.value) nameInput.value = hit.name;
        const a = hit.address || {};
        const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
        if (street) addrInput.value = street;
      } else {
        alert("Nie znaleziono tego adresu w Tychach – wskaż punkt kliknięciem na mapie.");
      }
    } catch (_) {
      alert("Błąd wyszukiwania adresu.");
    }
    btn.textContent = "Szukaj";
  });
}

function initMap() {
  map = L.map("map").setView(CONFIG.TYCHY_CENTER, CONFIG.DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);

  map.on("click", async (e) => {
    if (!isAddingBarMode || !isUnlocked) return;
    pendingCoords = e.latlng;
    toggleAddMode(false);

    const nameInput = document.getElementById("new-bar-name");
    const addrInput = document.getElementById("new-bar-address");
    nameInput.value = "";
    addrInput.value = "Odczytywanie ulicy...";
    document.getElementById("add-bar-modal").classList.remove("hidden");

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${e.latlng.lat}&lon=${e.latlng.lng}&zoom=18&addressdetails=1`
      );
      if (res.ok) {
        const info = await res.json();
        if (info.name && !NON_BAR_NAME_RE.test(info.name)) {
          nameInput.value = info.name;
        }
        const a = info.address || {};
        const street = [a.road || a.pedestrian, a.house_number].filter(Boolean).join(" ");
        addrInput.value = street || "Tychy";
      } else {
        addrInput.value = "";
      }
    } catch (_) {
      addrInput.value = "";
    }
  });
}

function bindEvents() {
  document.getElementById("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const inputVal = document.getElementById("pin-input").value.trim();
    const valid = await verifyAccessCode(inputVal);

    if (!valid) {
      document.getElementById("login-error").classList.remove("hidden");
      return;
    }

    document.getElementById("login-error").classList.add("hidden");
    sessionStorage.setItem(STORAGE_KEYS.SESSION, "1");
    unlockApp();
  });

  document.getElementById("logout-btn").addEventListener("click", () => {
    sessionStorage.removeItem(STORAGE_KEYS.SESSION);
    isUnlocked = false;
    document.getElementById("pin-input").value = "";
    document.getElementById("login-modal").classList.remove("hidden");
  });

  const openHashBtn = document.getElementById("open-hash-btn");
  if (openHashBtn) {
    openHashBtn.addEventListener("click", () => {
      document.getElementById("hash-pin-input").value = "";
      document.getElementById("hash-output").classList.add("hidden");
      document.getElementById("hash-modal").classList.remove("hidden");
    });

    document.getElementById("close-hash-modal").addEventListener("click", () => {
      document.getElementById("hash-modal").classList.add("hidden");
    });

    document.getElementById("hash-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const secret = document.getElementById("hash-pin-input").value.trim();
      const out = document.getElementById("hash-output");
      out.classList.remove("hidden");

      if (!window.crypto || !window.crypto.subtle) {
        out.value = "Otwórz stronę przez HTTPS (np. na GitHub Pages), aby wygenerować skrót SHA-256.";
        return;
      }

      const hash = await sha256Hex(secret);
      out.value = `ACCESS_CODE: "",\nACCESS_CODE_SHA256: "${hash}",`;
      out.select();
    });
  }

  document.getElementById("add-bar-btn").addEventListener("click", () => {
    toggleAddMode(!isAddingBarMode);
  });

  document.getElementById("cancel-mode-btn").addEventListener("click", () => {
    toggleAddMode(false);
  });

  document.getElementById("refresh-btn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEYS.OSM_CACHE);
    loadAllData(true);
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

  document.getElementById("export-btn").addEventListener("click", exportBackupJson);
  document.getElementById("import-btn").addEventListener("click", () => {
    document.getElementById("import-file-input").click();
  });
  document.getElementById("import-file-input").addEventListener("change", importBackupJson);

  document.getElementById("cancel-add-bar").addEventListener("click", () => {
    document.getElementById("add-bar-modal").classList.add("hidden");
  });

  document.getElementById("add-bar-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (!pendingCoords) {
      alert("Najpierw kliknij miejsce na mapie lub wyszukaj ulicę powyżej.");
      return;
    }

    const name = document.getElementById("new-bar-name").value.trim();
    const address = document.getElementById("new-bar-address").value.trim() || "Tychy";
    const id = "custom_" + Date.now();

    userData.customBars[id] = {
      id,
      name,
      address,
      lat: pendingCoords.lat,
      lng: pendingCoords.lng,
      venueType: "bar",
      categoryLabel: "Bar / Pub (własny)",
      isCustom: true
    };

    persistUserData();
    document.getElementById("add-bar-modal").classList.add("hidden");
    renderAll();
    openBarDetail(id, true);
  });

  document.getElementById("search-input").addEventListener("input", renderAll);
  document.getElementById("filter-select").addEventListener("change", renderAll);
  document.getElementById("sort-select").addEventListener("change", renderBarList);
}

// ============================================================================
// AUTORYZACJA KODEM
// ============================================================================
function restoreSession() {
  if (sessionStorage.getItem(STORAGE_KEYS.SESSION) === "1") {
    unlockApp();
  }
}

function unlockApp() {
  isUnlocked = true;
  document.getElementById("login-modal").classList.add("hidden");
  if (map) {
    setTimeout(() => map.invalidateSize(), 150);
  }
}

async function verifyAccessCode(input) {
  if (CONFIG.ACCESS_CODE_SHA256 && window.crypto && window.crypto.subtle) {
    const hashedInput = await sha256Hex(input);
    return hashedInput === CONFIG.ACCESS_CODE_SHA256.toLowerCase();
  }
  return input === CONFIG.ACCESS_CODE;
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toggleAddMode(active) {
  isAddingBarMode = active;
  document.getElementById("add-mode-banner").classList.toggle("hidden", !active);
  document.getElementById("map").style.cursor = active ? "crosshair" : "";
}

// ============================================================================
// POBIERANIE I KLASYFIKACJA LOKALI W TYCHACH (FILTR ANTY-BAR-MLECZNY)
// ============================================================================
async function loadAllData(forceOsmRefresh) {
  updateStatus(`${APP_VERSION} • Wczytywanie...`);

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_DATA) || "{}");
    userData = {
      customBars: saved.customBars || {},
      ratings: saved.ratings || {},
      wishlist: saved.wishlist || {},
      hiddenBars: saved.hiddenBars || {},
      typeOverrides: saved.typeOverrides || {}
    };
  } catch (_) {
    userData = { customBars: {}, ratings: {}, wishlist: {}, hiddenBars: {}, typeOverrides: {} };
  }

  const cachedOsm = localStorage.getItem(STORAGE_KEYS.OSM_CACHE);
  if (cachedOsm && !forceOsmRefresh) {
    try {
      osmBars = JSON.parse(cachedOsm);
    } catch (_) {
      osmBars = [];
    }
  }

  renderAll();

  if (osmBars.length === 0 || forceOsmRefresh) {
    updateStatus(`${APP_VERSION} • Pobieranie lokali z Tychów...`);
    await fetchTychyBarsFromOSM();
    renderAll();
  }

  refreshHeaderStats();
}

function persistUserData() {
  localStorage.setItem(STORAGE_KEYS.USER_DATA, JSON.stringify(userData));
  refreshHeaderStats();
}

function refreshHeaderStats() {
  const visibleBars = getMergedRawBars().filter((b) => !b.isHidden && (b.effectiveType === "bar" || b.myRating));
  const ratedCount = Object.keys(userData.ratings).filter((id) => !userData.hiddenBars[id]).length;

  if (osmBars.length === 0 && osmLoadError) {
    updateStatus(`${APP_VERSION} • ⚠️ Błąd sieci OSM – kliknij 🔄`);
    return;
  }
  updateStatus(`${APP_VERSION} • Oceniono: ${ratedCount} / ${visibleBars.length} barów`);
}

// Sprawdza, czy godziny otwarcia wskazują na dzienną jadłodajnię / stołówkę (zamknięcie <= 18:30)
function closesBeforeEvening(openingHours) {
  if (!openingHours || openingHours.includes("24/7")) return false;
  const matches = [...openingHours.matchAll(/-\s*(\d{1,2}):(\d{2})/g)];
  if (matches.length === 0) return false;

  for (const m of matches) {
    const hour = Number(m[1]);
    const min = Number(m[2]);
    // Zamknięcie o 19:00+ albo po północy (00:00 - 06:00) oznacza lokal wieczorny/nocny
    if (hour >= 19 || hour <= 6 || (hour === 18 && min > 30)) {
      return false;
    }
  }
  return true;
}

// Zwraca obiekt klasyfikacji lokalu lub null (jeśli to bar mleczny, stołówka, kebab, kawiarnia itp.)
function classifyOsmVenue(tags) {
  if (!tags) return null;

  const rawName = (tags.name || tags.brand || "").trim();
  if (!rawName) return null;

  // Jawnym lokalom bezalkoholowym i budkom wyłącznie na wynos dziękujemy od razu
  if (tags.alcohol === "no" || tags["drink:alcohol"] === "no" || tags.takeaway === "only") {
    return null;
  }
  if (tags.restaurant === "milk_bar" || tags.bar === "milk_bar" || tags.amenity === "fast_food") {
    return null;
  }

  const amenity = tags.amenity || "";
  const leisure = tags.leisure || "";
  const craft = tags.craft || "";
  const cuisine = tags.cuisine || "";

  // Czy lokal ma twardy sygnał prawdziwego pubu / browaru / klubu?
  const hasExplicitPubSignal =
    amenity === "pub" ||
    amenity === "biergarten" ||
    amenity === "nightclub" ||
    craft === "brewery" ||
    craft === "distillery" ||
    craft === "winery" ||
    tags.microbrewery === "yes" ||
    Boolean(tags.brewery) ||
    tags.real_ale === "yes" ||
    tags.cocktails === "yes" ||
    tags["drink:beer"] === "yes" ||
    tags["drink:craft_beer"] === "yes" ||
    EXPLICIT_PUB_NAME_RE.test(rawName);

  // Odrzucenie barów mlecznych, obiadów domowych, kebabów, sushi, cukierni i sieciówek
  if (!hasExplicitPubSignal) {
    if (NON_BAR_NAME_RE.test(rawName)) return null;
    if (NON_BAR_CUISINE_RE.test(cuisine)) return null;
    if (closesBeforeEvening(tags.opening_hours)) return null;
  }

  // Kategoria 1: Prawdziwe Bary, Puby, Browary, Ogródki, Kluby, Kręgielnie i Bilard
  if (
    hasExplicitPubSignal ||
    amenity === "bar" ||
    amenity === "music_venue" ||
    leisure === "bowling_alley" ||
    leisure === "billiards" ||
    leisure === "dance" ||
    tags.bar === "yes"
  ) {
    let categoryLabel = "Bar / Pub";
    if (craft === "brewery" || tags.microbrewery === "yes" || /browar/i.test(rawName)) {
      categoryLabel = "Browar / Pub";
    } else if (amenity === "biergarten") {
      categoryLabel = "Ogródek piwny";
    } else if (amenity === "nightclub" || leisure === "dance" || amenity === "music_venue") {
      categoryLabel = "Klub";
    } else if (leisure === "bowling_alley" || leisure === "billiards") {
      categoryLabel = "Kręgielnia / Bilard";
    }
    return { venueType: "bar", categoryLabel };
  }

  // Kategoria 2: Wieczorne restauracje / pizzerie oraz lokale plażowe z alkoholem
  if (amenity === "restaurant") {
    return { venueType: "gastro", categoryLabel: "Restauracja / Pizzeria" };
  }

  if (
    amenity === "cafe" &&
    (tags.alcohol === "yes" || /\b(plaża|plaza|przystań|przystan|lounge|chill)\b/i.test(rawName))
  ) {
    return { venueType: "gastro", categoryLabel: "Lokal / Cafe z barem" };
  }

  return null;
}

async function fetchTychyBarsFromOSM() {
  osmLoadError = "";

  // Zoptymalizowane zapytanie Overpass QL dla całych Tychów (z sortowaniem quadtile "qt")
  const overpassQuery = [
    "[out:json][timeout:25];(",
    'nwr["amenity"~"^(pub|bar|biergarten|nightclub|music_venue|restaurant|cafe)$"](50.075,18.925,50.172,19.075);',
    'nwr["craft"~"^(brewery|distillery|winery)$"](50.075,18.925,50.172,19.075);',
    'nwr["leisure"~"^(bowling_alley|billiards|dance)$"](50.075,18.925,50.172,19.075);',
    'nwr["microbrewery"="yes"](50.075,18.925,50.172,19.075);',
    ");out center qt;"
  ].join("");

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter"
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" },
        body: "data=" + encodeURIComponent(overpassQuery),
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) continue;
      const data = await res.json();
      if (!data || !Array.isArray(data.elements)) continue;

      const parsed = parseOverpassElements(data.elements);
      if (parsed.length > 0) {
        osmBars = parsed;
        localStorage.setItem(STORAGE_KEYS.OSM_CACHE, JSON.stringify(parsed));
        return;
      }
    } catch (err) {
      osmLoadError = String(err && err.message ? err.message : "Błąd połączenia");
    }
  }

  if (osmBars.length === 0 && !osmLoadError) {
    osmLoadError = "Serwery Overpass są chwilowo zajęte";
  }
}

function parseOverpassElements(elements) {
  const parsed = [];
  const seen = new Set();

  for (const el of elements) {
    const classification = classifyOsmVenue(el.tags);
    if (!classification) continue;

    const lat = Number(el.lat ?? (el.center && el.center.lat));
    const lng = Number(el.lon ?? (el.center && el.center.lon));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const name = (el.tags.name || el.tags.brand).trim();
    const key = `${name.toLowerCase()}_${lat.toFixed(3)}_${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const street = [el.tags["addr:street"], el.tags["addr:housenumber"]]
      .filter(Boolean)
      .join(" ");

    parsed.push({
      id: `osm_${el.type}_${el.id}`,
      name,
      address: street || el.tags["addr:place"] || "Tychy",
      lat,
      lng,
      venueType: classification.venueType,
      categoryLabel: classification.categoryLabel,
      isCustom: false
    });
  }

  return parsed;
}

// ============================================================================
// KOPIA ZAPASOWA (EKSPORT / IMPORT JSON)
// ============================================================================
function exportBackupJson() {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: "MojeTyskieBary",
    version: APP_VERSION,
    userData
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tyskie-bary-kopia-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importBackupJson(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const incoming = parsed.userData || parsed;
      userData = {
        customBars: incoming.customBars || {},
        ratings: incoming.ratings || {},
        wishlist: incoming.wishlist || {},
        hiddenBars: incoming.hiddenBars || {},
        typeOverrides: incoming.typeOverrides || {}
      };
      persistUserData();
      renderAll();
      alert("Kopia zapasowa została pomyślnie wgrana.");
    } catch (_) {
      alert("Nieprawidłowy plik kopii zapasowej JSON.");
    }
    e.target.value = "";
  };
  reader.readAsText(file);
}

// ============================================================================
// FILTROWANIE, ZNACZNIKI MAPY I LISTA
// ============================================================================
function getMergedRawBars() {
  const merged = [...osmBars, ...Object.values(userData.customBars)];
  return merged.map((bar) => {
    const myRating = userData.ratings[bar.id] || null;
    const isWish = Boolean(userData.wishlist[bar.id]);
    const isHidden = Boolean(userData.hiddenBars[bar.id]);
    const effectiveType = userData.typeOverrides[bar.id] || bar.venueType || "bar";
    const effectiveLabel = userData.typeOverrides[bar.id]
      ? (effectiveType === "bar" ? "Bar / Pub" : "Restauracja")
      : (bar.categoryLabel || (effectiveType === "bar" ? "Bar / Pub" : "Restauracja"));
    const overall = computeSingleOverall(myRating);

    return {
      ...bar,
      effectiveType,
      effectiveLabel,
      myRating,
      isWish,
      isHidden,
      overall
    };
  });
}

function getFilteredBars() {
  const query = document.getElementById("search-input").value.trim().toLowerCase();
  const filterVal = document.getElementById("filter-select").value;

  return getMergedRawBars().filter((b) => {
    if (filterVal === "hidden") {
      return b.isHidden && (!query || b.name.toLowerCase().includes(query) || b.address.toLowerCase().includes(query));
    }

    if (b.isHidden) return false;

    if (query && !b.name.toLowerCase().includes(query) && !b.address.toLowerCase().includes(query)) {
      return false;
    }
    if (filterVal === "bars_only" && b.effectiveType !== "bar" && !b.myRating && !b.isWish) {
      return false;
    }
    if (filterVal === "rated" && !b.myRating) return false;
    if (filterVal === "wishlist" && !b.isWish) return false;
    if (filterVal === "unrated" && (b.myRating || b.effectiveType !== "bar")) return false;
    return true;
  });
}

function computeSingleOverall(ratingObj) {
  if (!ratingObj) return 0;
  const vals = CATEGORIES
    .map((c) => Number(ratingObj[c.key] || 0))
    .filter((v) => v > 0);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

function renderAll() {
  updateFilterCounts();
  refreshHeaderStats();
  renderMarkers();
  renderBarList();
  if (selectedBarId) {
    openBarDetail(selectedBarId, false);
  }
}

function renderMarkers() {
  markersLayer.clearLayers();
  const bars = getFilteredBars();

  bars.forEach((bar) => {
    const emoji = bar.effectiveType === "bar" ? "🍺" : "🍽️";
    let pinClass = "map-pin";
    let label = `${emoji} ?`;

    if (bar.myRating) {
      pinClass += bar.overall >= 4.0 ? " rated-high" : " rated-mid";
      label = `${emoji} ${bar.overall.toFixed(1)}`;
    } else if (bar.isWish) {
      pinClass += " wish-pin";
      label = "📌 Cel";
    }

    const icon = L.divIcon({
      className: "",
      html: `<div class="${pinClass}">${label}</div>`,
      iconSize: [60, 26],
      iconAnchor: [30, 13]
    });

    const marker = L.marker([bar.lat, bar.lng], { icon });
    marker.on("click", () => openBarDetail(bar.id, true));
    marker.bindTooltip(`${escapeHtml(bar.name)} (${escapeHtml(bar.effectiveLabel)})`, {
      direction: "top",
      offset: [0, -10]
    });
    markersLayer.addLayer(marker);
  });
}

function renderBarList() {
  const sortVal = document.getElementById("sort-select").value;
  const bars = getFilteredBars();

  bars.sort((a, b) => {
    if (sortVal === "name") return a.name.localeCompare(b.name, "pl");
    if (sortVal === "overall") {
      return (
        b.overall - a.overall ||
        Number(b.isWish) - Number(a.isWish) ||
        Number(b.effectiveType === "bar") - Number(a.effectiveType === "bar")
      );
    }
    const valA = a.myRating ? Number(a.myRating[sortVal] || 0) : 0;
    const valB = b.myRating ? Number(b.myRating[sortVal] || 0) : 0;
    return valB - valA || b.overall - a.overall;
  });

  const listEl = document.getElementById("bar-list");
  if (bars.length === 0) {
    if (osmLoadError && osmBars.length === 0) {
      listEl.innerHTML = `<p class="muted" style="padding:12px;">Nie udało się pobrać danych z OpenStreetMap (${escapeHtml(osmLoadError)}). Kliknij przycisk <strong>🔄</strong> na górnym pasku.</p>`;
      return;
    }
    listEl.innerHTML = `
      <div style="padding:14px; display:flex; flex-direction:column; gap:10px;">
        <p class="muted">Brak lokali w tym widoku. Jeśli szukanego baru nie ma jeszcze w bazie OpenStreetMap (albo jest oznaczony jako restauracja), przełącz filtr wyżej lub dodaj go ręcznie:</p>
        <button id="empty-add-btn" class="btn-primary">➕ Wskaż i dodaj brakujący bar</button>
      </div>
    `;
    const btn = document.getElementById("empty-add-btn");
    if (btn) btn.addEventListener("click", () => toggleAddMode(true));
    return;
  }

  listEl.innerHTML = bars.map((bar) => {
    let badgeClass = "score-badge";
    let badgeText = bar.effectiveType === "bar" ? "🍺 Bar" : "🍽️ Gastro";

    if (bar.isHidden) {
      badgeText = "🚫 Ukryty";
    } else if (bar.myRating) {
      badgeClass += bar.overall >= 4.0 ? " high" : " mid";
      badgeText = `★ ${bar.overall.toFixed(1)}`;
    } else if (bar.isWish) {
      badgeClass += " wish";
      badgeText = "📌 Cel";
    }

    const priceInfo = bar.myRating && bar.myRating.beerPrice
      ? ` • 🍺 ${escapeHtml(bar.myRating.beerPrice)} zł`
      : "";

    return `
      <div class="bar-card" data-id="${escapeHtml(bar.id)}">
        <div>
          <h3>${escapeHtml(bar.name)}</h3>
          <div class="bar-meta">
            ${escapeHtml(bar.effectiveLabel)} • ${escapeHtml(bar.address)}${priceInfo}
          </div>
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
// SZCZEGÓŁY BARU I FORMULARZ PRYWATNEJ OCENY
// ============================================================================
function openBarDetail(barId, flyToMarker = false) {
  const bar = getMergedRawBars().find((b) => b.id === barId);
  if (!bar) {
    selectedBarId = null;
    document.getElementById("detail-view").classList.add("hidden");
    document.getElementById("list-view").classList.remove("hidden");
    return;
  }

  selectedBarId = barId;
  if (flyToMarker) {
    map.flyTo([bar.lat, bar.lng], 16, { duration: 0.6 });
  }

  document.getElementById("list-view").classList.add("hidden");
  const detailEl = document.getElementById("detail-view");
  detailEl.classList.remove("hidden");

  const current = bar.myRating || {
    cena: 4,
    piwo: 4,
    jedzenie: 0,
    lokalizacja: 4,
    klimat: 4,
    beerPrice: "",
    note: ""
  };

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${bar.lat},${bar.lng}`;

  detailEl.innerHTML = `
    <div class="detail-header">
      <div class="detail-top-actions">
        <button id="back-to-list" class="btn-secondary">← Lista</button>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button id="wishlist-toggle-btn" class="btn-secondary ${bar.isWish ? "active-wish" : ""}">
            ${bar.isWish ? "📌 Cel" : "📌 Chcę iść"}
          </button>
          <button id="toggle-type-btn" class="btn-secondary" title="Zmień klasyfikację lokalu">
            ${bar.effectiveType === "bar" ? "🍽️ To restauracja" : "🍺 Oznacz jako Bar/Pub"}
          </button>
          <button id="hide-bar-btn" class="btn-danger" title="Ukryj lokal na mapie (np. brak alkoholu / zamknięty)">
            ${bar.isHidden ? "♻️ Przywróć" : "🚫 To nie bar"}
          </button>
          ${bar.isCustom ? `<button id="delete-bar-btn" class="btn-danger" title="Usuń trwale własny wpis">🗑️</button>` : ""}
        </div>
      </div>
      <h2>${escapeHtml(bar.name)}</h2>
      <p class="muted">
        ${escapeHtml(bar.effectiveLabel)} • ${escapeHtml(bar.address)} •
        <a href="${gmapsUrl}" target="_blank" rel="noopener" style="color: var(--accent);">Google Maps ↗</a>
      </p>
    </div>

    ${bar.myRating ? `
      <div class="summary-box">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>Moja ocena (${escapeHtml(bar.myRating.updatedAt || "zapisano")})</strong>
          <strong style="color:var(--accent); font-size:1.15rem;">★ ${bar.overall.toFixed(2)} / 5</strong>
        </div>
        ${bar.myRating.beerPrice ? `<div class="muted">Zapisana cena piwa 0,5 l: <strong>${escapeHtml(bar.myRating.beerPrice)} zł</strong></div>` : ""}
        ${CATEGORIES.map((c) => {
          const val = Number(bar.myRating[c.key] || 0);
          const pct = val ? Math.round((val / 5) * 100) : 0;
          return `
            <div class="cat-row">
              <div class="cat-row-top">
                <span>${c.label}</span>
                <strong>${val ? val + " / 5" : "—"}</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${pct}%"></div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    ` : ""}

    <form id="rate-bar-form" class="rating-box">
      <strong>${bar.myRating ? "Edytuj swoją ocenę" : "Oceń ten lokal"}</strong>
      ${CATEGORIES.map((c) => renderStarSelector(c, current[c.key])).join("")}

      <div class="rate-field">
        <span>🍺 Cena za 0,5 l lanego piwa w zł (opcjonalnie)</span>
        <input
          type="number"
          step="0.5"
          min="0"
          id="beer-price-input"
          placeholder="np. 14"
          value="${escapeHtml(current.beerPrice || "")}"
        />
      </div>

      <div class="rate-field">
        <span>📝 Moja prywatna notatka</span>
        <textarea id="rate-note" rows="3" placeholder="np. Dobre Tyskie z tanka, ogródek latem, spokojnie w tygodniu">${escapeHtml(current.note || "")}</textarea>
      </div>

      <button type="submit" class="btn-primary full-width">Zapisz ocenę</button>
      ${bar.myRating ? `<button type="button" id="clear-rating-btn" class="btn-danger full-width">Usuń moją ocenę lokalu</button>` : ""}
    </form>
  `;

  document.getElementById("back-to-list").addEventListener("click", () => {
    selectedBarId = null;
    detailEl.classList.add("hidden");
    document.getElementById("list-view").classList.remove("hidden");
  });

  document.getElementById("wishlist-toggle-btn").addEventListener("click", () => {
    if (userData.wishlist[bar.id]) {
      delete userData.wishlist[bar.id];
    } else {
      userData.wishlist[bar.id] = true;
    }
    persistUserData();
    renderAll();
  });

  document.getElementById("toggle-type-btn").addEventListener("click", () => {
    userData.typeOverrides[bar.id] = bar.effectiveType === "bar" ? "gastro" : "bar";
    persistUserData();
    renderAll();
  });

  document.getElementById("hide-bar-btn").addEventListener("click", () => {
    if (userData.hiddenBars[bar.id]) {
      delete userData.hiddenBars[bar.id];
    } else {
      userData.hiddenBars[bar.id] = true;
      selectedBarId = null;
      detailEl.classList.add("hidden");
      document.getElementById("list-view").classList.remove("hidden");
    }
    persistUserData();
    renderAll();
  });

  if (bar.isCustom) {
    document.getElementById("delete-bar-btn").addEventListener("click", () => {
      if (!confirm(`Usunąć ręcznie dodany lokal „${bar.name}”?`)) return;
      delete userData.customBars[bar.id];
      delete userData.ratings[bar.id];
      delete userData.wishlist[bar.id];
      delete userData.hiddenBars[bar.id];
      selectedBarId = null;
      detailEl.classList.add("hidden");
      document.getElementById("list-view").classList.remove("hidden");
      persistUserData();
      renderAll();
    });
  }

  const clearBtn = document.getElementById("clear-rating-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      delete userData.ratings[bar.id];
      persistUserData();
      renderAll();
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

  document.getElementById("rate-bar-form").addEventListener("submit", (e) => {
    e.preventDefault();

    const payload = {
      beerPrice: document.getElementById("beer-price-input").value.trim(),
      note: document.getElementById("rate-note").value.trim(),
      updatedAt: new Date().toLocaleDateString("pl-PL")
    };

    CATEGORIES.forEach((c) => {
      const group = detailEl.querySelector(`.star-buttons[data-cat="${c.key}"]`);
      payload[c.key] = Number(group.dataset.value || 0);
    });

    userData.ratings[bar.id] = payload;
    delete userData.wishlist[bar.id];
    persistUserData();
    renderAll();
  });
}

function renderStarSelector(cat, currentVal) {
  const val = Number(currentVal ?? (cat.optional ? 0 : 4));
  const options = cat.optional ? [0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5];

  return `
    <div class="rate-field">
      <span>${cat.label}</span>
      <div class="star-buttons" data-cat="${cat.key}" data-value="${val}">
        ${options.map((num) => `
          <button type="button" class="star-btn ${val === num ? "active" : ""}" data-val="${num}">
            ${num === 0 ? "Brak" : num + " ★"}
          </button>
        `).join("")}
      </div>
    </div>
  `;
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

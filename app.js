// ============================================================================
// KONFIGURACJA PRYWATNA (WERSJA v3)
// ============================================================================
const APP_VERSION = "v3";

const CONFIG = {
  // Wpisz swój kod dostępu w cudzysłowie:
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
  OSM_CACHE: "tychy_solo_osm_v3",
  USER_DATA: "tychy_solo_userdata_v1"
};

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
  wishlist: {}
};
let selectedBarId = null;
let isAddingBarMode = false;
let pendingCoords = null;

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", () => {
  ensureExtraFilterOptions();
  initMap();
  bindEvents();
  restoreSession();
  loadAllData(false);
});

function ensureExtraFilterOptions() {
  const filterSelect = document.getElementById("filter-select");
  if (!filterSelect) return;

  const allOpt = filterSelect.querySelector('option[value="all"]');
  if (allOpt) {
    allOpt.textContent = "Wszystkie lokale (bary + gastro)";
  }

  if (!filterSelect.querySelector('option[value="bars_only"]')) {
    const barsOpt = document.createElement("option");
    barsOpt.value = "bars_only";
    barsOpt.textContent = "🍺 Tylko bary, puby i browary";
    if (allOpt && allOpt.nextSibling) {
      filterSelect.insertBefore(barsOpt, allOpt.nextSibling);
    } else {
      filterSelect.appendChild(barsOpt);
    }
  }
}

function initMap() {
  map = L.map("map").setView(CONFIG.TYCHY_CENTER, CONFIG.DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);

  // Kliknięcie na mapę w trybie "Dodaj bar" automatycznie pobiera nazwę i ulicę z punktu
  map.on("click", async (e) => {
    if (!isAddingBarMode || !isUnlocked) return;
    pendingCoords = e.latlng;
    toggleAddMode(false);

    const nameInput = document.getElementById("new-bar-name");
    const addrInput = document.getElementById("new-bar-address");
    nameInput.value = "";
    addrInput.value = "Odczytywanie adresu z mapy...";
    document.getElementById("add-bar-modal").classList.remove("hidden");

    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${e.latlng.lat}&lon=${e.latlng.lng}&zoom=18&addressdetails=1`
      );
      if (res.ok) {
        const info = await res.json();
        if (info.name && !nameInput.value) {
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
    if (!pendingCoords) return;

    const name = document.getElementById("new-bar-name").value.trim();
    const address = document.getElementById("new-bar-address").value.trim() || "Tychy (własny punkt)";
    const id = "custom_" + Date.now();

    userData.customBars[id] = {
      id,
      name,
      address,
      lat: pendingCoords.lat,
      lng: pendingCoords.lng,
      venueType: "bar",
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
// POBIERANIE LOKALI W TYCHACH (OVERPASS + ZAPASOWY NOMINATIM)
// ============================================================================
async function loadAllData(forceOsmRefresh) {
  updateStatus(`${APP_VERSION} • Wczytywanie...`);

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER_DATA) || "{}");
    userData = {
      customBars: saved.customBars || {},
      ratings: saved.ratings || {},
      wishlist: saved.wishlist || {}
    };
  } catch (_) {
    userData = { customBars: {}, ratings: {}, wishlist: {} };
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
    updateStatus(`${APP_VERSION} • Pobieranie lokali z mapy Tychów...`);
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
  const allCount = getAllBars().length;
  const ratedCount = Object.keys(userData.ratings).length;
  if (allCount === 0 && osmLoadError) {
    updateStatus(`${APP_VERSION} • ⚠️ Błąd sieci OSM – kliknij 🔄`);
    return;
  }
  updateStatus(`${APP_VERSION} • Oceniono: ${ratedCount} / ${allCount} lokali`);
}

async function fetchTychyBarsFromOSM() {
  osmLoadError = "";

  // Szybkie zapytanie indeksowe bez wyrażeń regularnych – granice całych Tychów
  const fastQuery = [
    "[out:json][timeout:25];(",
    'nwr["amenity"="pub"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"="bar"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"="biergarten"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"="nightclub"](50.080,18.930,50.168,19.060);',
    'nwr["craft"="brewery"](50.080,18.930,50.168,19.060);',
    'nwr["microbrewery"="yes"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"="restaurant"](50.080,18.930,50.168,19.060);',
    ");out center;"
  ].join("");

  const endpoints = [
    "https://overpass.private.coffee/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter"
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);

      const res = await fetch(`${url}?data=${encodeURIComponent(fastQuery)}`, {
        method: "GET",
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) continue;
      const data = await res.json();
      if (!data || !Array.isArray(data.elements) || data.elements.length === 0) continue;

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

  // Zapasowe źródło: Nominatim OpenStreetMap (gdy wszystkie serwery Overpass są niedostępne)
  const fallbackList = await fetchFallbackFromNominatim();
  if (fallbackList.length > 0) {
    osmBars = fallbackList;
    osmLoadError = "";
    localStorage.setItem(STORAGE_KEYS.OSM_CACHE, JSON.stringify(fallbackList));
    return;
  }

  if (osmBars.length === 0 && !osmLoadError) {
    osmLoadError = "Brak odpowiedzi z serwerów mapy";
  }
}

function parseOverpassElements(elements) {
  const parsed = [];
  const seen = new Set();

  for (const el of elements) {
    if (!el.tags) continue;
    const lat = Number(el.lat ?? (el.center && el.center.lat));
    const lng = Number(el.lon ?? (el.center && el.center.lon));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const amenity = el.tags.amenity || "";
    const isBarType =
      amenity === "pub" ||
      amenity === "bar" ||
      amenity === "biergarten" ||
      amenity === "nightclub" ||
      el.tags.craft === "brewery" ||
      el.tags.microbrewery === "yes" ||
      el.tags["drink:beer"] === "yes";

    const street = [el.tags["addr:street"], el.tags["addr:housenumber"]]
      .filter(Boolean)
      .join(" ");

    const typeLabel = amenity === "pub"
      ? "Pub"
      : amenity === "biergarten"
        ? "Ogródek piwny"
        : isBarType
          ? "Bar"
          : "Restauracja";

    const rawName = el.tags.name || el.tags.brand || el.tags.operator;
    const name = rawName || (isBarType ? `${typeLabel} (${street || "Tychy"})` : null);
    if (!name) continue;

    const key = `${name.toLowerCase()}_${lat.toFixed(3)}_${lng.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    parsed.push({
      id: `osm_${el.type}_${el.id}`,
      name,
      address: street || "Tychy",
      lat,
      lng,
      venueType: isBarType ? "bar" : "gastro",
      isCustom: false
    });
  }

  return parsed;
}

async function fetchFallbackFromNominatim() {
  const queries = ["pub Tychy", "bar Tychy", "browar Tychy", "piwiarnia Tychy", "restauracja Tychy"];
  const parsed = [];
  const seen = new Set();

  for (const q of queries) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&bounded=1&viewbox=18.92,50.17,19.07,50.08&limit=50&addressdetails=1`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const items = await res.json();

      for (const item of items || []) {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

        const name = item.name || (item.display_name ? item.display_name.split(",")[0] : "Lokal");
        const key = `${name.toLowerCase()}_${lat.toFixed(3)}_${lng.toFixed(3)}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const addr = item.address || {};
        const street = [addr.road || addr.pedestrian, addr.house_number].filter(Boolean).join(" ");
        const isGastro = q.startsWith("restauracja");

        parsed.push({
          id: `nom_${item.osm_type || "n"}_${item.osm_id}`,
          name,
          address: street || "Tychy",
          lat,
          lng,
          venueType: isGastro ? "gastro" : "bar",
          isCustom: false
        });
      }
    } catch (_) {
      // Przejdź do kolejnego hasła
    }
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
        wishlist: incoming.wishlist || {}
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
function getAllBars() {
  const merged = [...osmBars, ...Object.values(userData.customBars)];
  return merged.map((bar) => {
    const myRating = userData.ratings[bar.id] || null;
    const isWish = Boolean(userData.wishlist[bar.id]);
    const overall = computeSingleOverall(myRating);
    return { ...bar, myRating, isWish, overall };
  });
}

function getFilteredBars() {
  const query = document.getElementById("search-input").value.trim().toLowerCase();
  const filterVal = document.getElementById("filter-select").value;

  return getAllBars().filter((b) => {
    if (query && !b.name.toLowerCase().includes(query) && !b.address.toLowerCase().includes(query)) {
      return false;
    }
    if (filterVal === "bars_only" && b.venueType === "gastro" && !b.myRating && !b.isWish) {
      return false;
    }
    if (filterVal === "rated" && !b.myRating) return false;
    if (filterVal === "wishlist" && !b.isWish) return false;
    if (filterVal === "unrated" && b.myRating) return false;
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
    const emoji = bar.venueType === "gastro" ? "🍻" : "🍺";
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
    marker.bindTooltip(escapeHtml(bar.name), { direction: "top", offset: [0, -10] });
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
        Number(a.venueType === "gastro") - Number(b.venueType === "gastro")
      );
    }
    const valA = a.myRating ? Number(a.myRating[sortVal] || 0) : 0;
    const valB = b.myRating ? Number(b.myRating[sortVal] || 0) : 0;
    return valB - valA || b.overall - a.overall;
  });

  const listEl = document.getElementById("bar-list");
  if (bars.length === 0) {
    if (osmLoadError && getAllBars().length === 0) {
      listEl.innerHTML = `<p class="muted" style="padding:12px;">Nie udało się pobrać bazy OpenStreetMap (${escapeHtml(osmLoadError)}). Sprawdź, czy wtyczka typu AdBlock nie blokuje zapytań zewnętrznych, i kliknij <strong>🔄</strong> u góry.</p>`;
      return;
    }
    listEl.innerHTML = `<p class="muted" style="padding:12px;">Brak lokali spełniających wybrane filtry.</p>`;
    return;
  }

  listEl.innerHTML = bars.map((bar) => {
    let badgeClass = "score-badge";
    let badgeText = "Brak";

    if (bar.myRating) {
      badgeClass += bar.overall >= 4.0 ? " high" : " mid";
      badgeText = `★ ${bar.overall.toFixed(1)}`;
    } else if (bar.isWish) {
      badgeClass += " wish";
      badgeText = "📌 Cel";
    }

    const typeTag = bar.venueType === "gastro" ? "Gastro" : "Bar/Pub";
    const priceInfo = bar.myRating && bar.myRating.beerPrice
      ? ` • 🍺 ${escapeHtml(bar.myRating.beerPrice)} zł`
      : "";

    return `
      <div class="bar-card" data-id="${escapeHtml(bar.id)}">
        <div>
          <h3>${escapeHtml(bar.name)}</h3>
          <div class="bar-meta">
            ${typeTag} • ${escapeHtml(bar.address)}${priceInfo}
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
  const bar = getAllBars().find((b) => b.id === barId);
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
        <button id="back-to-list" class="btn-secondary">← Lista barów</button>
        <div style="display:flex; gap:6px;">
          <button id="wishlist-toggle-btn" class="btn-secondary ${bar.isWish ? "active-wish" : ""}">
            ${bar.isWish ? "📌 Na liście celów" : "📌 Chcę odwiedzić"}
          </button>
          ${bar.isCustom ? `<button id="delete-bar-btn" class="btn-danger" title="Usuń ten bar">🗑️</button>` : ""}
        </div>
      </div>
      <h2>${escapeHtml(bar.name)}</h2>
      <p class="muted">
        ${escapeHtml(bar.address)} •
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
        <textarea id="rate-note" rows="3" placeholder="np. Dobre Tyskie z tanka, spokojnie w tygodniu, płatność kartą bez problemu">${escapeHtml(current.note || "")}</textarea>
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

  if (bar.isCustom) {
    document.getElementById("delete-bar-btn").addEventListener("click", () => {
      if (!confirm(`Usunąć ręcznie dodany lokal „${bar.name}”?`)) return;
      delete userData.customBars[bar.id];
      delete userData.ratings[bar.id];
      delete userData.wishlist[bar.id];
      selectedBarId = null;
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

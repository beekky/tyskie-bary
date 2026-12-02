// ============================================================================
// KONFIGURACJA PRYWATNA
// ============================================================================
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
  OSM_CACHE: "tychy_solo_osm_v2",
  USER_DATA: "tychy_solo_userdata_v1"
};

// ============================================================================
// STAN APLIKACJI
// ============================================================================
let map;
let markersLayer;
let isUnlocked = false;
let osmBars = [];
let osmLoadError = false;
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
  initMap();
  bindEvents();
  restoreSession();
  loadAllData(false);
});

function initMap() {
  map = L.map("map").setView(CONFIG.TYCHY_CENTER, CONFIG.DEFAULT_ZOOM);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);

  map.on("click", (e) => {
    if (!isAddingBarMode || !isUnlocked) return;
    pendingCoords = e.latlng;
    toggleAddMode(false);
    document.getElementById("new-bar-name").value = "";
    document.getElementById("new-bar-address").value = "";
    document.getElementById("add-bar-modal").classList.remove("hidden");
  });
}

function bindEvents() {
  // Logowanie jednym kodem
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

  // Generator skrótu SHA-256 pod publicznego GitHuba
  document.getElementById("open-hash-btn").addEventListener("click", () => {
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

  // Pasek narzędzi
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

  // Eksport i import kopii zapasowej (.json)
  document.getElementById("export-btn").addEventListener("click", exportBackupJson);
  document.getElementById("import-btn").addEventListener("click", () => {
    document.getElementById("import-file-input").click();
  });
  document.getElementById("import-file-input").addEventListener("change", importBackupJson);

  // Dodawanie własnego baru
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
      isCustom: true
    };

    persistUserData();
    document.getElementById("add-bar-modal").classList.add("hidden");
    renderAll();
    openBarDetail(id, true);
  });

  // Wyszukiwarka i filtry
  document.getElementById("search-input").addEventListener("input", renderBarList);
  document.getElementById("filter-select").addEventListener("change", renderBarList);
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
// DANE LOKALNE + POBIERANIE BARÓW Z OPENSTREETMAP (TYCHY)
// ============================================================================
async function loadAllData(forceOsmRefresh) {
  updateStatus("Wczytywanie...");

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
    updateStatus("Pobieranie barów w Tychach...");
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
    updateStatus("⚠️ Błąd pobierania mapy – kliknij 🔄");
    return;
  }
  updateStatus(`Oceniono: ${ratedCount} / ${allCount} lokali`);
}

async function fetchTychyBarsFromOSM() {
  // Pobieranie pubów, barów, ogródków piwnych, klubów i browarów w granicach Tychów
  const compactQuery = [
    "[out:json][timeout:25];(",
    'nwr["amenity"~"^(bar|pub|biergarten|nightclub)$"](50.080,18.930,50.168,19.060);',
    'nwr["craft"="brewery"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"~"^(restaurant|cafe)$"]["microbrewery"="yes"](50.080,18.930,50.168,19.060);',
    'nwr["amenity"~"^(restaurant|cafe)$"]["drink:beer"="yes"](50.080,18.930,50.168,19.060);',
    ");out center;"
  ].join("");

  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter"
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);

      const res = await fetch(`${url}?data=${encodeURIComponent(compactQuery)}`, {
        method: "GET",
        signal: controller.signal
      });
      clearTimeout(timer);

      if (!res.ok) continue;
      const data = await res.json();

      const parsed = [];
      const seen = new Set();

      for (const el of data.elements || []) {
        if (!el.tags) continue;
        const lat = el.lat || (el.center && el.center.lat);
        const lng = el.lon || (el.center && el.center.lon);
        if (!lat || !lng) continue;

        const street = [el.tags["addr:street"], el.tags["addr:housenumber"]]
          .filter(Boolean)
          .join(" ");

        const fallbackType = el.tags.amenity === "pub"
          ? "Pub"
          : el.tags.amenity === "biergarten"
            ? "Ogródek piwny"
            : "Bar";

        const name = el.tags.name || el.tags.brand || (street ? `${fallbackType} (${street})` : null);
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
          isCustom: false
        });
      }

      if (parsed.length > 0) {
        osmBars = parsed;
        osmLoadError = false;
        localStorage.setItem(STORAGE_KEYS.OSM_CACHE, JSON.stringify(parsed));
        return;
      }
    } catch (_) {
      // Przejdź do kolejnego serwera zapasowego Overpass
    }
  }

  osmLoadError = osmBars.length === 0;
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
// PRZELICZANIE OCEN I RENDEROWANIE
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
  const bars = getAllBars();

  bars.forEach((bar) => {
    let pinClass = "map-pin";
    let label = "🍺 ?";

    if (bar.myRating) {
      pinClass += bar.overall >= 4.0 ? " rated-high" : " rated-mid";
      label = `🍺 ${bar.overall.toFixed(1)}`;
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
  const query = document.getElementById("search-input").value.trim().toLowerCase();
  const filterVal = document.getElementById("filter-select").value;
  const sortVal = document.getElementById("sort-select").value;

  const bars = getAllBars().filter((b) => {
    if (query && !b.name.toLowerCase().includes(query) && !b.address.toLowerCase().includes(query)) {
      return false;
    }
    if (filterVal === "rated" && !b.myRating) return false;
    if (filterVal === "wishlist" && !b.isWish) return false;
    if (filterVal === "unrated" && b.myRating) return false;
    return true;
  });

  bars.sort((a, b) => {
    if (sortVal === "name") return a.name.localeCompare(b.name, "pl");
    if (sortVal === "overall") return b.overall - a.overall || Number(b.isWish) - Number(a.isWish);
    const valA = a.myRating ? Number(a.myRating[sortVal] || 0) : 0;
    const valB = b.myRating ? Number(b.myRating[sortVal] || 0) : 0;
    return valB - valA || b.overall - a.overall;
  });

  const listEl = document.getElementById("bar-list");
  if (bars.length === 0) {
    if (osmLoadError && getAllBars().length === 0) {
      listEl.innerHTML = `<p class="muted" style="padding:12px;">Serwer OpenStreetMap jest chwilowo przeciążony. Kliknij przycisk <strong>🔄</strong> na górnym pasku, aby ponowić pobieranie, lub dodaj lokal ręcznie przyciskiem <strong>➕ Dodaj bar</strong>.</p>`;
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

    const priceInfo = bar.myRating && bar.myRating.beerPrice
      ? ` • 🍺 ${escapeHtml(bar.myRating.beerPrice)} zł`
      : "";

    return `
      <div class="bar-card" data-id="${escapeHtml(bar.id)}">
        <div>
          <h3>${escapeHtml(bar.name)}</h3>
          <div class="bar-meta">
            ${escapeHtml(bar.address)}${priceInfo}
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

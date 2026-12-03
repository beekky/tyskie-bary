// ============================================================================
// MODUŁ CZĘŚĆ 2 (v11): KOŁO FORTUNY + TYSKI PUB CRAWL + ŚCIĄGAWKA BAROWA
// ============================================================================
(function initPartyToolsV11() {
  // Stan Koła Fortuny
  let wheelTags = new Set();
  let wheelSlices = [];
  let wheelAngle = 0;
  let wheelSpinning = false;
  let lastWheelWinner = null;

  // Stan generatora Tyski Pub Crawl
  let crawlDraftIds = [];
  let crawlLockFirst = false;
  let crawlStartFromGps = false;
  let crawlShowOnMap = true;
  let crawlBuilderOpen = false;
  let crawlSearchQuery = "";
  let crawlMapLayer = null;

  // Zabezpieczenie edycji ściągawki przed odświeżeniem w tle
  let openCheatsheetEditorBarId = null;
  let cheatsheetDraft = { promo: "", protip: "", codes: "" };

  const WHEEL_COLORS = [
    "#b45309", "#1e3a8a", "#065f46", "#374151",
    "#92400e", "#1e40af", "#047857", "#4b5563",
    "#78350f", "#1d4ed8", "#0f766e", "#334155"
  ];

  // ==========================================================================
  // STYLE CSS DLA NOWYCH NARZĘDZI
  // ==========================================================================
  function injectPartyStyles() {
    const st = document.createElement("style");
    st.textContent = `
      .nav-tabs {
        grid-template-columns: repeat(5, 1fr) !important;
      }
      .nav-tab {
        font-size: 0.76rem !important;
        padding: 10px 2px !important;
      }

      /* Koło Fortuny */
      .wheel-stage {
        position: relative;
        width: 286px;
        height: 286px;
        margin: 4px auto;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .wheel-pointer {
        position: absolute;
        top: -8px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 5;
        font-size: 1.5rem;
        color: #fbbf24;
        filter: drop-shadow(0 3px 4px rgba(0, 0, 0, 0.85));
        pointer-events: none;
      }
      #fortune-wheel-canvas {
        width: 276px;
        height: 276px;
        border-radius: 50%;
        box-shadow: 0 8px 26px rgba(0, 0, 0, 0.75), 0 0 0 3px #f59e0b;
      }
      .wheel-winner-card {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(16, 185, 129, 0.16));
        border: 1px solid #f59e0b;
        border-radius: 11px;
        padding: 12px;
        text-align: center;
        display: flex;
        flex-direction: column;
        gap: 7px;
        animation: popWinner 0.28s ease-out;
      }
      @keyframes popWinner {
        0% { transform: scale(0.92); opacity: 0.3; }
        100% { transform: scale(1); opacity: 1; }
      }

      /* Przypięta ściągawka barowa */
      .cheatsheet-box {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.11), rgba(34, 39, 51, 0.96));
        border: 1px solid rgba(245, 158, 11, 0.42);
        border-radius: 10px;
        padding: 11px 12px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }
      .cheatsheet-row {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.83rem;
        background: rgba(15, 17, 21, 0.55);
        padding: 6px 9px;
        border-radius: 7px;
      }
      .promo-mini-badge {
        font-size: 0.7rem;
        background: rgba(245, 158, 11, 0.18);
        color: #fde68a;
        border: 1px solid rgba(245, 158, 11, 0.4);
        padding: 1px 6px;
        border-radius: 4px;
        font-weight: 600;
      }

      /* Tyski Pub Crawl (Szlak Piwny) */
      .crawl-stop-card {
        background: var(--bg-dark);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 9px 10px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      .crawl-stop-card.current-stage {
        border-color: var(--green);
        background: rgba(16, 185, 129, 0.13);
      }
      .crawl-num {
        width: 26px;
        height: 26px;
        border-radius: 50%;
        background: var(--accent);
        color: #111;
        font-weight: 800;
        font-size: 0.82rem;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .crawl-stop-card.current-stage .crawl-num {
        background: var(--green);
        color: #052e16;
      }
      .crawl-leg-connector {
        margin-left: 20px;
        padding: 3px 0 3px 12px;
        border-left: 2px dashed rgba(245, 158, 11, 0.55);
        font-size: 0.76rem;
        color: #93c5fd;
      }
      .crawl-map-badge {
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: #f59e0b;
        color: #111;
        border: 2px solid #fff;
        font-weight: 900;
        font-size: 0.76rem;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 3px 8px rgba(0, 0, 0, 0.8);
      }
      .crawl-map-badge.stage-active {
        background: #10b981;
        color: #052e16;
        transform: scale(1.15);
      }
    `;
    document.head.appendChild(st);
  }

  // ==========================================================================
  // POMOCNIKI ODLEGŁOŚCI I OPTYMALIZACJI TRASY (TSP DLA PUB CRAWL)
  // ==========================================================================
  function calcWalkBetween(lat1, lng1, lat2, lng2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const straight = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const meters = Math.max(10, Math.round((straight * 1.22) / 5) * 5);
    const minutes = Math.max(1, Math.round(meters / 80));
    const distText = meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`;
    return { meters, minutes, text: `${distText} • ${minutes} min pieszo` };
  }

  // Wylicza matematycznie najkrótszą kolejność spaceru (dokładna permutacja dla <= 7 przystanków)
  function optimizeStopsOrder(barIds, lockFirstStop, startGpsCoords) {
    const validBars = barIds.map((id) => roomData.bars[id]).filter(Boolean);
    if (validBars.length <= 2) {
      if (validBars.length === 2 && !lockFirstStop && startGpsCoords) {
        const d0 = calcWalkBetween(startGpsCoords.lat, startGpsCoords.lng, validBars[0].lat, validBars[0].lng).meters;
        const d1 = calcWalkBetween(startGpsCoords.lat, startGpsCoords.lng, validBars[1].lat, validBars[1].lng).meters;
        return d1 < d0 ? [validBars[1].id, validBars[0].id] : [validBars[0].id, validBars[1].id];
      }
      return validBars.map((b) => b.id);
    }

    const totalCost = (arr) => {
      let sum = 0;
      if (startGpsCoords) {
        sum += calcWalkBetween(startGpsCoords.lat, startGpsCoords.lng, arr[0].lat, arr[0].lng).meters;
      }
      for (let i = 0; i < arr.length - 1; i++) {
        sum += calcWalkBetween(arr[i].lat, arr[i].lng, arr[i + 1].lat, arr[i + 1].lng).meters;
      }
      return sum;
    };

    if (validBars.length <= 7) {
      let bestOrder = validBars.slice();
      let bestScore = totalCost(bestOrder);

      const permute = (items, startIdx) => {
        if (startIdx === items.length - 1) {
          const score = totalCost(items);
          if (score < bestScore) {
            bestScore = score;
            bestOrder = items.slice();
          }
          return;
        }
        for (let i = startIdx; i < items.length; i++) {
          [items[startIdx], items[i]] = [items[i], items[startIdx]];
          permute(items, startIdx + 1);
          [items[startIdx], items[i]] = [items[i], items[startIdx]];
        }
      };

      permute(validBars.slice(), lockFirstStop ? 1 : 0);
      return bestOrder.map((b) => b.id);
    }

    // Zachłanny Nearest-Neighbor dla >7 punktów
    const remaining = validBars.slice();
    const ordered = [];
    if (lockFirstStop) {
      ordered.push(remaining.shift());
    } else if (startGpsCoords) {
      remaining.sort(
        (a, b) =>
          calcWalkBetween(startGpsCoords.lat, startGpsCoords.lng, a.lat, a.lng).meters -
          calcWalkBetween(startGpsCoords.lat, startGpsCoords.lng, b.lat, b.lng).meters
      );
      ordered.push(remaining.shift());
    } else {
      ordered.push(remaining.shift());
    }

    while (remaining.length > 0) {
      const prev = ordered[ordered.length - 1];
      let bestIdx = 0;
      let bestDist = Infinity;
      remaining.forEach((cand, idx) => {
        const d = calcWalkBetween(prev.lat, prev.lng, cand.lat, cand.lng).meters;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      ordered.push(remaining.splice(bestIdx, 1)[0]);
    }
    return ordered.map((b) => b.id);
  }

  // ==========================================================================
  // 4. KOŁO FORTUNY – MODAL, FILTRY I FIZYKA LOSOWANIA NA CANVASIE
  // ==========================================================================
  function buildWheelModal() {
    if (document.getElementById("wheel-modal")) return;

    const modal = document.createElement("div");
    modal.id = "wheel-modal";
    modal.className = "modal-backdrop hidden";
    modal.innerHTML = `
      <div class="modal-card wide-modal" style="max-width:460px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h2>🎲 Koło Fortuny – Gdzie idziemy?</h2>
          <button type="button" id="close-wheel-btn" class="btn-secondary small">✕</button>
        </div>

        <div class="filter-row">
          <select id="wheel-pool-select">
            <option value="all">Wszystkie lokale w Tychach</option>
            <option value="wishlist">📌 Tylko „Chcemy przetestować”</option>
            <option value="unrated">🆕 Tylko nieocenione (nowe)</option>
            <option value="top">⭐ Pewniaki (średnia 4.0+)</option>
            <option value="meetup">🍻 Propozycje z aktywnej Ustawki</option>
          </select>
          <label class="tag-check" style="margin:0; justify-content:center;">
            <input type="checkbox" id="wheel-near-only-cb" />
            <span>🚶 Max 15 min pieszo</span>
          </label>
        </div>

        <div id="wheel-tag-chips" class="tag-chips-row"></div>

        <div style="display:flex; justify-content:space-between; align-items:center;" class="small-text muted">
          <span id="wheel-pool-count">W puli losowania: 0 lokali</span>
          <button type="button" id="wheel-reshuffle-btn" class="btn-link">🔀 Przetasuj tarczę</button>
        </div>

        <div class="wheel-stage">
          <div class="wheel-pointer">▼</div>
          <canvas id="fortune-wheel-canvas" width="552" height="552"></canvas>
        </div>

        <div id="wheel-winner-box" class="wheel-winner-card hidden"></div>

        <button type="button" id="spin-wheel-btn" class="btn-primary full-width" style="padding:10px; font-size:0.98rem;">
          🎰 Zakręć Kołem Fortuny!
        </button>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("close-wheel-btn").addEventListener("click", () => {
      if (!wheelSpinning) modal.classList.add("hidden");
    });

    document.getElementById("wheel-pool-select").addEventListener("change", refreshWheelPoolAndRedraw);
    document.getElementById("wheel-near-only-cb").addEventListener("change", (e) => {
      if (e.target.checked && !userCoords) {
        requestUserLocation(false);
      }
      refreshWheelPoolAndRedraw();
    });

    document.getElementById("wheel-reshuffle-btn").addEventListener("click", () => {
      if (!wheelSpinning) refreshWheelPoolAndRedraw();
    });

    document.getElementById("spin-wheel-btn").addEventListener("click", spinFortuneWheel);
  }

  function openWheelModal(presetSource = "all") {
    buildWheelModal();
    lastWheelWinner = null;
    document.getElementById("wheel-winner-box").classList.add("hidden");

    const poolSelect = document.getElementById("wheel-pool-select");
    const meetupOpt = poolSelect.querySelector('option[value="meetup"]');
    const hasMeetup = Boolean(roomData.meetup && roomData.meetup.active && (roomData.meetup.barIds || []).length > 0);
    if (meetupOpt) meetupOpt.disabled = !hasMeetup;

    poolSelect.value = presetSource === "meetup" && hasMeetup ? "meetup" : presetSource;
    renderWheelTagChips();
    refreshWheelPoolAndRedraw();
    document.getElementById("wheel-modal").classList.remove("hidden");
  }

  function renderWheelTagChips() {
    const wrap = document.getElementById("wheel-tag-chips");
    if (!wrap) return;
    wrap.innerHTML = VENUE_TAGS.map((t) => `
      <button type="button" class="tag-chip ${wheelTags.has(t.id) ? "active" : ""}" data-wtag="${t.id}">
        ${t.label}
      </button>
    `).join("");

    wrap.querySelectorAll(".tag-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        if (wheelSpinning) return;
        const tid = chip.dataset.wtag;
        if (wheelTags.has(tid)) wheelTags.delete(tid);
        else wheelTags.add(tid);
        renderWheelTagChips();
        refreshWheelPoolAndRedraw();
      });
    });
  }

  function getFilteredWheelPool() {
    const mode = document.getElementById("wheel-pool-select").value;
    const nearOnly = document.getElementById("wheel-near-only-cb").checked;
    const meetupIds = new Set((roomData.meetup && roomData.meetup.barIds) || []);

    return getEnrichedBars().filter((b) => {
      if (mode === "wishlist" && b.wishCount === 0) return false;
      if (mode === "unrated" && b.stats.count > 0) return false;
      if (mode === "top" && (b.stats.count === 0 || b.stats.overall < 4.0)) return false;
      if (mode === "meetup" && !meetupIds.has(b.id)) return false;

      if (nearOnly && userCoords && (!b.walk || b.walk.minutes > 15)) return false;

      for (const reqTag of wheelTags) {
        if (!b.tags.includes(reqTag)) return false;
      }
      return true;
    });
  }

  function sampleUpTo12(pool, mandatoryWinner = null) {
    if (pool.length <= 12) return pool.slice();
    const copy = pool.filter((b) => !mandatoryWinner || b.id !== mandatoryWinner.id);
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    const picked = copy.slice(0, mandatoryWinner ? 11 : 12);
    if (mandatoryWinner) picked.push(mandatoryWinner);
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }
    return picked;
  }

  function refreshWheelPoolAndRedraw() {
    const pool = getFilteredWheelPool();
    const countEl = document.getElementById("wheel-pool-count");
    const spinBtn = document.getElementById("spin-wheel-btn");

    if (countEl) {
      countEl.textContent =
        pool.length > 12
          ? `W puli losowania: ${pool.length} lokali (12 losowych na tarczy)`
          : `W puli losowania: ${pool.length} lokali`;
    }
    if (spinBtn) spinBtn.disabled = pool.length === 0 || wheelSpinning;

    wheelSlices = sampleUpTo12(pool, null);
    drawWheelCanvas(wheelAngle);
  }

  function drawWheelCanvas(rotationRad) {
    const canvas = document.getElementById("fortune-wheel-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    const cx = W / 2;
    const cy = H / 2;
    const radius = cx - 8;

    ctx.clearRect(0, 0, W, H);

    if (wheelSlices.length === 0) {
      ctx.fillStyle = "#181b22";
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9ca3af";
      ctx.font = "bold 24px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Brak barów dla filtrów", cx, cy);
      return;
    }

    const n = wheelSlices.length;
    const sliceAngle = (Math.PI * 2) / n;

    for (let i = 0; i < n; i++) {
      const start = rotationRad + i * sliceAngle;
      const end = start + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#0f1115";
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + sliceAngle / 2);
      ctx.textAlign = "right";
      ctx.fillStyle = "#f9fafb";
      ctx.font = "bold 21px system-ui, sans-serif";
      const label = wheelSlices[i].name.length > 17
        ? wheelSlices[i].name.slice(0, 16) + "…"
        : wheelSlices[i].name;
      ctx.fillText(label, radius - 18, 7);
      ctx.restore();
    }

    // Środek koła
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fillStyle = "#111318";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f59e0b";
    ctx.stroke();

    ctx.font = "34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🍺", cx, cy + 2);
  }

  function spinFortuneWheel() {
    if (wheelSpinning) return;
    const pool = getFilteredWheelPool();
    if (pool.length === 0) return;

    wheelSpinning = true;
    document.getElementById("wheel-winner-box").classList.add("hidden");
    const spinBtn = document.getElementById("spin-wheel-btn");
    spinBtn.disabled = true;
    spinBtn.textContent = "🎰 Losowanie trwa...";

    // Równomierne wylosowanie zwycięzcy z całej przefiltrowanej puli
    const winner = pool[Math.floor(Math.random() * pool.length)];
    wheelSlices = sampleUpTo12(pool, winner);
    const winIdx = wheelSlices.findIndex((b) => b.id === winner.id);

    const n = wheelSlices.length;
    const sliceAngle = (Math.PI * 2) / n;
    const jitter = (Math.random() - 0.5) * 0.55;
    const pointerAngle = -Math.PI / 2; // Strzałka na godzinie 12:00

    const desiredEndMod = pointerAngle - (winIdx + 0.5 + jitter) * sliceAngle;
    const delta =
      (((desiredEndMod - (wheelAngle % (Math.PI * 2))) % (Math.PI * 2)) + Math.PI * 2) %
      (Math.PI * 2);

    const startAngle = wheelAngle;
    const totalSpin = 6 * Math.PI * 2 + delta;
    const duration = 3400;
    const t0 = performance.now();

    function frame(now) {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 4); // Płynne hamowanie quartic-out
      wheelAngle = startAngle + totalSpin * eased;
      drawWheelCanvas(wheelAngle);

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        wheelSpinning = false;
        lastWheelWinner = winner;
        spinBtn.disabled = false;
        spinBtn.textContent = "🔄 Zakręć jeszcze raz!";
        showWheelWinner(winner);
      }
    }

    requestAnimationFrame(frame);
  }

  function showWheelWinner(bar) {
    const box = document.getElementById("wheel-winner-box");
    const ratingStr = bar.stats.count > 0 ? `★ ${bar.stats.overall.toFixed(1)}` : "Nowe miejsce";
    const priceStr = bar.numericPrice ? ` • 🍺 ${formatZl(bar.numericPrice)}` : "";
    const walkStr = bar.walk ? ` • 🚶 ${bar.walk.label}` : "";

    box.innerHTML = `
      <div class="small-text" style="color:#fde68a; font-weight:700;">🎯 WYLOSOWANO NA DZIŚ:</div>
      <h3 style="font-size:1.2rem;">🍻 ${escapeHtml(bar.name)}</h3>
      <div class="muted small-text">${escapeHtml(bar.address)} • ${ratingStr}${priceStr}${escapeHtml(walkStr)}</div>
      <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:4px;">
        <button type="button" id="wheel-go-bar-btn" class="btn-primary small" style="flex:1;">📍 Pokaż na mapie</button>
        <button type="button" id="wheel-copy-result-btn" class="btn-secondary small" style="flex:1;">📋 Kopiuj na czat</button>
      </div>
    `;
    box.classList.remove("hidden");

    document.getElementById("wheel-go-bar-btn").addEventListener("click", () => {
      document.getElementById("wheel-modal").classList.add("hidden");
      switchSidebarTab("bars");
      openBarDetail(bar.id, true);
    });

    document.getElementById("wheel-copy-result-btn").addEventListener("click", async (e) => {
      const msg = `🎲 Koło Fortuny Tyskich Barów przemówiło! Idziemy do: ${bar.name} (${bar.address}) 🍻`;
      await copyTextSafe(msg);
      e.target.textContent = "✅ Skopiowano!";
    });
  }

  // ==========================================================================
  // 5. GENERATOR TRASY „TYSKI PUB CRAWL” (SZLAK PIWNY)
  // ==========================================================================
  function ensureCrawlLayer() {
    if (!crawlMapLayer && typeof L !== "undefined" && map) {
      crawlMapLayer = L.layerGroup().addTo(map);
    }
  }

  function clearCrawlMapLayer() {
    if (crawlMapLayer) crawlMapLayer.clearLayers();
  }

  function getActiveSharedCrawl() {
    const c = roomData && roomData.meta && roomData.meta.pubCrawl;
    if (!c || !c.active || !Array.isArray(c.barIds)) return null;
    const existingIds = c.barIds.filter((id) => Boolean(roomData.bars && roomData.bars[id]));
    if (existingIds.length < 2) return null;
    return { ...c, barIds: existingIds };
  }

  function drawCrawlRouteOnMap(stopIds, activeStopIdx = -1, fitView = false) {
    ensureCrawlLayer();
    if (!crawlMapLayer) return;
    crawlMapLayer.clearLayers();

    if (!crawlShowOnMap || !Array.isArray(stopIds) || stopIds.length < 2) return;

    const bars = stopIds.map((id) => roomData.bars[id]).filter(Boolean);
    if (bars.length < 2) return;

    const latlngs = [];
    if (crawlStartFromGps && userCoords && crawlBuilderOpen) {
      latlngs.push([userCoords.lat, userCoords.lng]);
    }
    bars.forEach((b) => latlngs.push([b.lat, b.lng]));

    // Poświata pod linią trasy
    L.polyline(latlngs, {
      color: "#f59e0b",
      weight: 9,
      opacity: 0.22,
      lineCap: "round"
    }).addTo(crawlMapLayer);

    // Główna linia przerywana Szlaku Piwnego
    L.polyline(latlngs, {
      color: "#fbbf24",
      weight: 4,
      dashArray: "8, 8",
      opacity: 0.95
    }).addTo(crawlMapLayer);

    // Ponumerowane znaczniki etapów (1, 2, 3...) nad pinezkami barów
    bars.forEach((bar, idx) => {
      const isCurrent = idx === activeStopIdx;
      const badgeIcon = L.divIcon({
        className: "",
        html: `<div class="crawl-map-badge ${isCurrent ? "stage-active" : ""}">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 34]
      });

      const m = L.marker([bar.lat, bar.lng], {
        icon: badgeIcon,
        zIndexOffset: 1200
      });
      m.on("click", () => {
        switchSidebarTab("bars");
        openBarDetail(bar.id, true);
      });
      m.bindTooltip(`Etap #${idx + 1}: ${escapeHtml(bar.name)}`, { direction: "top", offset: [0, -34] });
      crawlMapLayer.addLayer(m);
    });

    if (fitView && map) {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [48, 48], maxZoom: 16 });
    }
  }

  function buildGoogleMapsMultiStopUrl(stopIds, includeUserGpsStart) {
    const bars = stopIds.map((id) => roomData.bars[id]).filter(Boolean);
    if (bars.length < 2) return "#";

    const origin = includeUserGpsStart && userCoords
      ? `${userCoords.lat},${userCoords.lng}`
      : `${bars[0].lat},${bars[0].lng}`;
    const destination = `${bars[bars.length - 1].lat},${bars[bars.length - 1].lng}`;

    const midBars = includeUserGpsStart && userCoords
      ? bars.slice(0, -1)
      : bars.slice(1, -1);

    const waypointsParam = midBars.length > 0
      ? `&waypoints=${encodeURIComponent(midBars.map((b) => `${b.lat},${b.lng}`).join("|"))}`
      : "";

    return `https://www.google.com/maps/dir/?api=1&travelmode=walking&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}${waypointsParam}`;
  }

  function computeRouteBreakdown(stopIds, includeUserGpsStart) {
    const bars = stopIds.map((id) => roomData.bars[id]).filter(Boolean);
    const legs = [];
    let totalMeters = 0;
    let totalMinutes = 0;

    if (includeUserGpsStart && userCoords && bars.length > 0) {
      const firstLeg = calcWalkBetween(userCoords.lat, userCoords.lng, bars[0].lat, bars[0].lng);
      totalMeters += firstLeg.meters;
      totalMinutes += firstLeg.minutes;
      legs.push({ fromStartGps: true, toBarId: bars[0].id, ...firstLeg });
    }

    for (let i = 0; i < bars.length - 1; i++) {
      const leg = calcWalkBetween(bars[i].lat, bars[i].lng, bars[i + 1].lat, bars[i + 1].lng);
      totalMeters += leg.meters;
      totalMinutes += leg.minutes;
      legs.push({ fromBarId: bars[i].id, toBarId: bars[i + 1].id, ...leg });
    }

    const totalDistLabel = totalMeters < 1000
      ? `${totalMeters} m`
      : `${(totalMeters / 1000).toFixed(2)} km`;

    return { bars, legs, totalMeters, totalMinutes, totalDistLabel };
  }

  function renderCrawlTab() {
    const wrap = document.getElementById("crawl-content");
    if (!wrap || !currentUser) return;

    const sharedCrawl = getActiveSharedCrawl();
    const badgeEl = document.getElementById("crawl-badge");
    if (badgeEl) badgeEl.classList.toggle("hidden", !sharedCrawl);

    // Widok 1: Aktywny wspólny Szlak Ekipy (gdy nie jesteśmy w trybie edycji)
    if (sharedCrawl && !crawlBuilderOpen) {
      const activeIdx = Number.isInteger(sharedCrawl.currentStopIdx) ? sharedCrawl.currentStopIdx : 0;
      const route = computeRouteBreakdown(sharedCrawl.barIds, false);
      const gmapsRouteUrl = buildGoogleMapsMultiStopUrl(sharedCrawl.barIds, Boolean(userCoords));

      drawCrawlRouteOnMap(sharedCrawl.barIds, activeIdx, false);

      wrap.innerHTML = `
        <div class="card-box" style="border-color:var(--accent);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
            <div>
              <span class="muted small-text">Utworzył(a): ${escapeHtml(sharedCrawl.createdBy || "Ekipa")}</span>
              <h3>🗺️ ${escapeHtml(sharedCrawl.title || "Tyski Pub Crawl")}</h3>
              <div class="muted small-text" style="color:#fde68a; margin-top:2px;">
                🍺 ${route.bars.length} przystanki • 🚶 Łącznie ${route.totalDistLabel} (~${route.totalMinutes} min marszu)
              </div>
            </div>
            <button type="button" id="crawl-toggle-map-btn" class="btn-secondary small">
              ${crawlShowOnMap ? "👁️ Ukryj linię" : "👁️ Pokaż linię"}
            </button>
          </div>

          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <a href="${gmapsRouteUrl}" target="_blank" rel="noopener" class="btn-primary small" style="flex:1; text-align:center; text-decoration:none;">
              🗺️ Nawiguj całą trasę w Google Maps ↗
            </a>
            <button type="button" id="crawl-copy-plan-btn" class="btn-secondary small">📋 Kopiuj plan</button>
          </div>
        </div>

        <div class="card-box">
          <strong>Kolejność przystanków (kliknij „Tu jesteśmy”, aby oznaczyć etap):</strong>
          <div>
            ${route.bars.map((bar, idx) => {
              const nextLeg = route.legs.find((l) => l.fromBarId === bar.id);
              const isCurrent = idx === activeIdx;
              return `
                <div class="crawl-stop-card ${isCurrent ? "current-stage" : ""}">
                  <div style="display:flex; align-items:center; gap:9px; cursor:pointer;" data-open-stop="${escapeHtml(bar.id)}">
                    <span class="crawl-num">${idx + 1}</span>
                    <div>
                      <strong>${escapeHtml(bar.name)}</strong>
                      <div class="muted small-text">${escapeHtml(bar.address)}</div>
                    </div>
                  </div>
                  <button type="button" class="btn-secondary small set-crawl-stage-btn" data-stage="${idx}">
                    ${isCurrent ? "🍻 Tu jesteśmy!" : "Oznacz etap"}
                  </button>
                </div>
                ${nextLeg ? `<div class="crawl-leg-connector">↓ 🚶 ${escapeHtml(nextLeg.text)}</div>` : ""}
              `;
            }).join("")}
          </div>
        </div>

        <div style="display:flex; gap:8px;">
          <button type="button" id="edit-shared-crawl-btn" class="btn-secondary full-width">✏️ Zmień trasę</button>
          <button type="button" id="end-shared-crawl-btn" class="btn-danger full-width">🗑️ Zakończ szlak</button>
        </div>
      `;

      document.getElementById("crawl-toggle-map-btn").addEventListener("click", () => {
        crawlShowOnMap = !crawlShowOnMap;
        renderCrawlTab();
      });

      document.getElementById("crawl-copy-plan-btn").addEventListener("click", async (e) => {
        const stepsTxt = route.bars.map((b, i) => `${i + 1}. ${b.name} (${b.address})`).join("\n");
        const txt = `🗺️ ${sharedCrawl.title || "Tyski Pub Crawl"} (${route.totalDistLabel}, ~${route.totalMinutes} min spaceru):\n${stepsTxt}`;
        await copyTextSafe(txt);
        e.target.textContent = "✅ Skopiowano!";
      });

      wrap.querySelectorAll("[data-open-stop]").forEach((el) => {
        el.addEventListener("click", () => {
          switchSidebarTab("bars");
          openBarDetail(el.dataset.openStop, true);
        });
      });

      wrap.querySelectorAll(".set-crawl-stage-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const idx = Number(btn.dataset.stage);
          const bar = route.bars[idx];
          roomData.meta.pubCrawl.currentStopIdx = idx;
          renderCrawlTab();
          await dbWritePath(activeRoomId, "meta/pubCrawl/currentStopIdx", "PUT", idx);
          if (bar && typeof checkInAtBar === "function") {
            await checkInAtBar(bar.id);
          } else {
            await syncRoomFromCloud(true);
          }
        });
      });

      document.getElementById("edit-shared-crawl-btn").addEventListener("click", () => {
        crawlDraftIds = sharedCrawl.barIds.slice();
        crawlBuilderOpen = true;
        renderCrawlTab();
      });

      document.getElementById("end-shared-crawl-btn").addEventListener("click", async () => {
        if (!confirm("Zakończyć wspólny Szlak Piwny?")) return;
        delete roomData.meta.pubCrawl;
        crawlDraftIds = [];
        crawlBuilderOpen = false;
        clearCrawlMapLayer();
        renderEverything(false);
        await dbWritePath(activeRoomId, "meta/pubCrawl", "DELETE");
        await syncRoomFromCloud(true);
      });

      return;
    }

    // Widok 2: Kreator nowego Szlaku Piwnego (Tyski Pub Crawl)
    crawlDraftIds = crawlDraftIds.filter((id) => Boolean(roomData.bars && roomData.bars[id]));
    const allBars = getEnrichedBars().sort((a, b) => a.name.localeCompare(b.name, "pl"));
    const filteredPicker = allBars.filter(
      (b) =>
        !crawlSearchQuery ||
        b.name.toLowerCase().includes(crawlSearchQuery) ||
        b.address.toLowerCase().includes(crawlSearchQuery)
    );

    const route = computeRouteBreakdown(crawlDraftIds, crawlStartFromGps);
    if (crawlDraftIds.length >= 2) {
      drawCrawlRouteOnMap(crawlDraftIds, -1, false);
    } else {
      clearCrawlMapLayer();
    }

    const gmapsPreviewUrl = crawlDraftIds.length >= 2
      ? buildGoogleMapsMultiStopUrl(crawlDraftIds, crawlStartFromGps)
      : "#";

    wrap.innerHTML = `
      <div class="card-box">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h3>🗺️ Kreator Tyski Pub Crawl</h3>
          ${sharedCrawl ? `<button type="button" id="cancel-crawl-edit-btn" class="btn-secondary small">Anuluj</button>` : ""}
        </div>
        <p class="muted small-text">
          Wybierz od 2 do 6 pubów na wieczorny rajd – aplikacja sama ułoży najkrótszą trasę pieszą i narysuje ją na mapie.
        </p>

        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          <button type="button" id="auto-crawl-top-btn" class="btn-secondary small" style="flex:1;">⚡ Auto: Top 4 bary</button>
          <button type="button" id="auto-crawl-random-btn" class="btn-secondary small" style="flex:1;">🎲 Auto: Losowe 4 bary</button>
        </div>

        <input type="search" id="crawl-picker-search" placeholder="Szukaj lokalu do dodania na szlak..." value="${escapeHtml(crawlSearchQuery)}" />

        <div class="checklist-box" style="max-height:175px;">
          ${filteredPicker.map((b) => {
            const checked = crawlDraftIds.includes(b.id);
            const scoreTxt = b.stats.count > 0 ? `★ ${b.stats.overall.toFixed(1)}` : "Nowy";
            return `
              <label class="tag-check" style="justify-content:space-between;">
                <div style="display:flex; align-items:center; gap:7px;">
                  <input type="checkbox" class="crawl-bar-cb" value="${escapeHtml(b.id)}" ${checked ? "checked" : ""} />
                  <span><strong>${escapeHtml(b.name)}</strong> <span class="muted small-text">(${escapeHtml(b.address)})</span></span>
                </div>
                <span class="small-text" style="color:var(--accent); font-weight:700;">${scoreTxt}</span>
              </label>
            `;
          }).join("")}
        </div>
      </div>

      ${crawlDraftIds.length > 0 ? `
        <div class="card-box" style="border-color:var(--accent);">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
            <strong>Wybrane przystanki (${crawlDraftIds.length}/6)</strong>
            <button type="button" id="optimize-crawl-btn" class="btn-primary small" ${crawlDraftIds.length < 2 ? "disabled" : ""}>
              🧭 Ułóż najkrótszą trasę
            </button>
          </div>

          <div style="display:flex; gap:10px; flex-wrap:wrap;" class="small-text muted">
            <label style="display:flex; align-items:center; gap:5px; cursor:pointer;">
              <input type="checkbox" id="crawl-lock-first-cb" style="width:auto;" ${crawlLockFirst ? "checked" : ""} />
              <span>🔒 Zablokuj 1. lokal jako start</span>
            </label>
            ${userCoords ? `
              <label style="display:flex; align-items:center; gap:5px; cursor:pointer;">
                <input type="checkbox" id="crawl-start-gps-cb" style="width:auto;" ${crawlStartFromGps ? "checked" : ""} />
                <span>📍 Licz dojście z mojego GPS</span>
              </label>
            ` : ""}
          </div>

          ${crawlDraftIds.length >= 2 ? `
            <div class="price-banner">
              <span>🚶 Łączny spacer między pubami:</span>
              <strong>${route.totalDistLabel} (~${route.totalMinutes} min)</strong>
            </div>
          ` : `<p class="muted small-text">Zaznacz jeszcze przynajmniej 1 lokal, aby wyznaczyć szlak.</p>`}

          <div>
            ${route.bars.map((bar, idx) => {
              const startLeg = idx === 0 ? route.legs.find((l) => l.fromStartGps) : null;
              const nextLeg = route.legs.find((l) => l.fromBarId === bar.id);
              return `
                ${startLeg ? `<div class="crawl-leg-connector">📍 Z Twojej pozycji: 🚶 ${escapeHtml(startLeg.text)}</div>` : ""}
                <div class="crawl-stop-card">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="crawl-num">${idx + 1}</span>
                    <div>
                      <strong>${escapeHtml(bar.name)}</strong>
                      <div class="muted small-text">${escapeHtml(bar.address)}</div>
                    </div>
                  </div>
                  <div style="display:flex; gap:4px;">
                    <button type="button" class="btn-secondary small move-stop-up" data-idx="${idx}" ${idx === 0 ? "disabled" : ""}>↑</button>
                    <button type="button" class="btn-secondary small move-stop-down" data-idx="${idx}" ${idx === route.bars.length - 1 ? "disabled" : ""}>↓</button>
                  </div>
                </div>
                ${nextLeg ? `<div class="crawl-leg-connector">↓ 🚶 ${escapeHtml(nextLeg.text)}</div>` : ""}
              `;
            }).join("")}
          </div>

          ${crawlDraftIds.length >= 2 ? `
            <input type="text" id="crawl-title-input" placeholder="Nazwa trasy (np. Piątkowy Szlak Tyski)" value="${escapeHtml((sharedCrawl && sharedCrawl.title) || "Tyski Szlak Piwny")}" />
            <div style="display:flex; gap:6px; flex-wrap:wrap;">
              <button type="button" id="publish-crawl-btn" class="btn-green full-width">☁️ Zapisz i udostępnij Szlak ekipie</button>
              <a href="${gmapsPreviewUrl}" target="_blank" rel="noopener" class="btn-secondary full-width" style="text-align:center; text-decoration:none;">
                🗺️ Podgląd trasy pieszej w Google Maps ↗
              </a>
            </div>
          ` : ""}
        </div>
      ` : ""}
    `;

    const cancelEditBtn = document.getElementById("cancel-crawl-edit-btn");
    if (cancelEditBtn) {
      cancelEditBtn.addEventListener("click", () => {
        crawlBuilderOpen = false;
        renderCrawlTab();
      });
    }

    const searchEl = document.getElementById("crawl-picker-search");
    searchEl.addEventListener("input", (e) => {
      crawlSearchQuery = e.target.value.trim().toLowerCase();
      renderCrawlTab();
      const restored = document.getElementById("crawl-picker-search");
      if (restored) {
        restored.focus();
        restored.setSelectionRange(restored.value.length, restored.value.length);
      }
    });

    document.getElementById("auto-crawl-top-btn").addEventListener("click", () => {
      const sorted = getEnrichedBars()
        .sort((a, b) => b.stats.overall - a.stats.overall || b.wishCount - a.wishCount)
        .slice(0, Math.min(4, allBars.length));
      crawlDraftIds = optimizeStopsOrder(sorted.map((b) => b.id), false, userCoords);
      drawCrawlRouteOnMap(crawlDraftIds, -1, true);
      renderCrawlTab();
    });

    document.getElementById("auto-crawl-random-btn").addEventListener("click", () => {
      const pool = getEnrichedBars().slice();
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const picked = pool.slice(0, Math.min(4, pool.length)).map((b) => b.id);
      crawlDraftIds = optimizeStopsOrder(picked, false, userCoords);
      drawCrawlRouteOnMap(crawlDraftIds, -1, true);
      renderCrawlTab();
    });

    wrap.querySelectorAll(".crawl-bar-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        const id = cb.value;
        if (cb.checked) {
          if (crawlDraftIds.length >= 6) {
            cb.checked = false;
            alert("Szlak Piwny może zawierać maksymalnie 6 przystanków, żeby trasa była czytelna.");
            return;
          }
          crawlDraftIds.push(id);
        } else {
          crawlDraftIds = crawlDraftIds.filter((x) => x !== id);
        }
        if (crawlDraftIds.length >= 2) {
          drawCrawlRouteOnMap(crawlDraftIds, -1, true);
        }
        renderCrawlTab();
      });
    });

    const lockCb = document.getElementById("crawl-lock-first-cb");
    if (lockCb) {
      lockCb.addEventListener("change", (e) => {
        crawlLockFirst = e.target.checked;
      });
    }

    const gpsCb = document.getElementById("crawl-start-gps-cb");
    if (gpsCb) {
      gpsCb.addEventListener("change", (e) => {
        crawlStartFromGps = e.target.checked;
        renderCrawlTab();
      });
    }

    const optBtn = document.getElementById("optimize-crawl-btn");
    if (optBtn) {
      optBtn.addEventListener("click", () => {
        crawlDraftIds = optimizeStopsOrder(
          crawlDraftIds,
          crawlLockFirst,
          crawlStartFromGps ? userCoords : null
        );
        drawCrawlRouteOnMap(crawlDraftIds, -1, true);
        renderCrawlTab();
      });
    }

    wrap.querySelectorAll(".move-stop-up").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.idx);
        if (i > 0) {
          [crawlDraftIds[i - 1], crawlDraftIds[i]] = [crawlDraftIds[i], crawlDraftIds[i - 1]];
          renderCrawlTab();
        }
      });
    });

    wrap.querySelectorAll(".move-stop-down").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = Number(btn.dataset.idx);
        if (i < crawlDraftIds.length - 1) {
          [crawlDraftIds[i + 1], crawlDraftIds[i]] = [crawlDraftIds[i], crawlDraftIds[i + 1]];
          renderCrawlTab();
        }
      });
    });

    const pubBtn = document.getElementById("publish-crawl-btn");
    if (pubBtn) {
      pubBtn.addEventListener("click", async () => {
        const titleVal = (document.getElementById("crawl-title-input").value || "").trim() || "Tyski Pub Crawl";
        const payload = {
          active: true,
          title: titleVal,
          barIds: crawlDraftIds.slice(),
          currentStopIdx: 0,
          createdBy: currentUser.name,
          createdAt: new Date().toLocaleDateString("pl-PL")
        };

        if (!roomData.meta) roomData.meta = {};
        roomData.meta.pubCrawl = payload;
        crawlBuilderOpen = false;
        crawlShowOnMap = true;
        drawCrawlRouteOnMap(payload.barIds, 0, true);
        renderEverything(false);

        await dbWritePath(activeRoomId, "meta/pubCrawl", "PUT", payload);
        await syncRoomFromCloud(true);
      });
    }
  }

  // ==========================================================================
  // 6. PRZYPIĘTA ŚCIĄGAWKA BAROWA (PRO-TIPY, HAPPY HOURS, WI-FI / KOD WC)
  // ==========================================================================
  function renderBarCheatsheetSection(barId) {
    const detailEl = document.getElementById("detail-view");
    if (!detailEl || detailEl.classList.contains("hidden") || !currentUser) return;
    const rawBar = roomData.bars && roomData.bars[barId];
    if (!rawBar) return;

    const existingBox = document.getElementById("bar-cheatsheet-box");
    if (existingBox) existingBox.remove();

    const cs = rawBar.cheatsheet || {};
    const hasAnyInfo = Boolean((cs.promo && cs.promo.trim()) || (cs.protip && cs.protip.trim()) || (cs.codes && cs.codes.trim()));
    const isEditing = openCheatsheetEditorBarId === barId;

    const container = document.createElement("div");
    container.id = "bar-cheatsheet-box";
    container.className = "cheatsheet-box";

    if (isEditing) {
      container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="color:#fde68a;">📌 Edytuj ściągawkę barową</strong>
          <button type="button" id="cancel-cs-btn" class="btn-secondary small">Anuluj</button>
        </div>

        <label class="small-text muted">🍻 Happy Hours / Promocje</label>
        <input type="text" id="cs-promo-input" placeholder="np. Do 18:00 lane 10 zł, wtorek drugi kufel -50%" value="${escapeHtml(cheatsheetDraft.promo)}" />

        <label class="small-text muted">💡 Pro-tip ekipy (co brać / czego unikać)</label>
        <input type="text" id="cs-protip-input" placeholder="np. Brać pizzę do piwa, rezerwować dół w piątki" value="${escapeHtml(cheatsheetDraft.protip)}" />

        <label class="small-text muted">🔑 Hasło Wi-Fi / Kod do WC / Płatność</label>
        <input type="text" id="cs-codes-input" placeholder="np. WC: 2580#, Wi-Fi: chmiel123" value="${escapeHtml(cheatsheetDraft.codes)}" />

        <div style="display:flex; gap:6px; margin-top:4px;">
          <button type="button" id="save-cs-btn" class="btn-primary full-width">💾 Zapisz ściągawkę</button>
          ${hasAnyInfo ? `<button type="button" id="clear-cs-btn" class="btn-danger small" title="Wyczyść ściągawkę">🗑️</button>` : ""}
        </div>
      `;
    } else if (hasAnyInfo) {
      container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="color:#fde68a; font-size:0.86rem;">📌 Przypięta ściągawka ekipy</strong>
          <button type="button" id="edit-cs-btn" class="btn-secondary small">✏️ Edytuj</button>
        </div>

        ${cs.promo ? `
          <div class="cheatsheet-row">
            <div><strong style="color:var(--accent);">🍻 Promo / Happy Hours:</strong> ${escapeHtml(cs.promo)}</div>
          </div>
        ` : ""}

        ${cs.protip ? `
          <div class="cheatsheet-row">
            <div><strong style="color:#93c5fd;">💡 Pro-tip:</strong> ${escapeHtml(cs.protip)}</div>
          </div>
        ` : ""}

        ${cs.codes ? `
          <div class="cheatsheet-row">
            <div><strong style="color:#6ee7b7;">🔑 Wi-Fi / WC:</strong> <code id="cs-codes-val">${escapeHtml(cs.codes)}</code></div>
            <button type="button" id="copy-cs-codes-btn" class="btn-secondary small">📋 Kopiuj</button>
          </div>
        ` : ""}

        ${cs.updatedBy ? `<div class="muted" style="font-size:0.72rem; text-align:right;">Aktualizacja: ${escapeHtml(cs.updatedBy)} (${escapeHtml(cs.updatedAt || "")})</div>` : ""}
      `;
    } else {
      container.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span class="muted small-text">📌 Ściągawka (Happy Hours, Wi-Fi, kod do WC, pro-tipy)</span>
          <button type="button" id="add-cs-btn" class="btn-secondary small">➕ Dodaj info</button>
        </div>
      `;
    }

    // Wstaw ściągawkę tuż pod boksem Check-inu na żywo
    const checkinBox = detailEl.querySelector(".checkin-box");
    if (checkinBox && checkinBox.nextSibling) {
      detailEl.insertBefore(container, checkinBox.nextSibling);
    } else {
      detailEl.insertBefore(container, detailEl.firstChild);
    }

    // Zdarzenia formularza i przycisków ściągawki
    const openEditor = () => {
      openCheatsheetEditorBarId = barId;
      cheatsheetDraft = {
        promo: cs.promo || "",
        protip: cs.protip || "",
        codes: cs.codes || ""
      };
      renderBarCheatsheetSection(barId);
    };

    const addBtn = container.querySelector("#add-cs-btn");
    if (addBtn) addBtn.addEventListener("click", openEditor);

    const editBtn = container.querySelector("#edit-cs-btn");
    if (editBtn) editBtn.addEventListener("click", openEditor);

    const copyCodesBtn = container.querySelector("#copy-cs-codes-btn");
    if (copyCodesBtn) {
      copyCodesBtn.addEventListener("click", async () => {
        await copyTextSafe(cs.codes);
        copyCodesBtn.textContent = "✅";
        setTimeout(() => (copyCodesBtn.textContent = "📋 Kopiuj"), 1800);
      });
    }

    if (isEditing) {
      const promoIn = container.querySelector("#cs-promo-input");
      const protipIn = container.querySelector("#cs-protip-input");
      const codesIn = container.querySelector("#cs-codes-input");

      [
        [promoIn, "promo"],
        [protipIn, "protip"],
        [codesIn, "codes"]
      ].forEach(([inputEl, key]) => {
        inputEl.addEventListener("input", () => {
          cheatsheetDraft[key] = inputEl.value;
        });
      });

      container.querySelector("#cancel-cs-btn").addEventListener("click", () => {
        openCheatsheetEditorBarId = null;
        renderBarCheatsheetSection(barId);
      });

      container.querySelector("#save-cs-btn").addEventListener("click", async () => {
        const payload = {
          promo: promoIn.value.trim(),
          protip: protipIn.value.trim(),
          codes: codesIn.value.trim(),
          updatedBy: currentUser.name,
          updatedAt: new Date().toLocaleDateString("pl-PL")
        };

        openCheatsheetEditorBarId = null;
        rawBar.cheatsheet = payload;
        renderEverything(false);

        await dbWritePath(activeRoomId, `bars/${barId}/cheatsheet`, "PUT", payload);
        await syncRoomFromCloud(true);
      });

      const clearCsBtn = container.querySelector("#clear-cs-btn");
      if (clearCsBtn) {
        clearCsBtn.addEventListener("click", async () => {
          if (!confirm("Wyczyścić przypiętą ściągawkę w tym lokalu?")) return;
          openCheatsheetEditorBarId = null;
          delete rawBar.cheatsheet;
          renderEverything(false);
          await dbWritePath(activeRoomId, `bars/${barId}/cheatsheet`, "DELETE");
          await syncRoomFromCloud(true);
        });
      }
    }
  }

  // Dodaje mini-odznakę "🏷️ Promo" na kartach barów na głównej liście
  function decorateBarListCardsWithCheatsheet() {
    const cards = document.querySelectorAll("#bar-list .bar-card");
    cards.forEach((card) => {
      const bid = card.dataset.id;
      const bar = roomData && roomData.bars && roomData.bars[bid];
      if (!bar || !bar.cheatsheet || !bar.cheatsheet.promo) return;
      if (card.querySelector(".promo-mini-badge")) return;

      let tagsWrap = card.querySelector(".mini-tags");
      if (!tagsWrap) {
        tagsWrap = document.createElement("div");
        tagsWrap.className = "mini-tags";
        card.firstElementChild.appendChild(tagsWrap);
      }
      const badge = document.createElement("span");
      badge.className = "promo-mini-badge";
      badge.title = bar.cheatsheet.promo;
      badge.textContent = `🏷️ ${bar.cheatsheet.promo.slice(0, 26)}${bar.cheatsheet.promo.length > 26 ? "…" : ""}`;
      tagsWrap.insertBefore(badge, tagsWrap.firstChild);
    });
  }

  // Dodaje przycisk "Rozstrzygnij Kołem Fortuny" wewnątrz aktywnej Ustawki
  function decorateMeetupWithTiebreaker() {
    const m = roomData && roomData.meetup;
    if (!m || !m.active) return;
    const meetupWrap = document.getElementById("meetup-content");
    if (!meetupWrap || meetupWrap.querySelector("#meetup-wheel-tie-btn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "meetup-wheel-tie-btn";
    btn.className = "btn-secondary full-width";
    btn.innerHTML = "🎲 Remis lub brak decyzji? Wylosuj z propozycji Ustawki!";
    btn.addEventListener("click", () => openWheelModal("meetup"));
    meetupWrap.appendChild(btn);
  }

  // ==========================================================================
  // PODPIĘCIE POD RDZEŃ APLIKACJI (APP.JS v10)
  // ==========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    injectPartyStyles();
    buildWheelModal();

    const wheelTopBtn = document.getElementById("wheel-top-btn");
    if (wheelTopBtn) {
      wheelTopBtn.addEventListener("click", () => openWheelModal("all"));
    }

    // Rozszerzenie przełączania zakładek o nową zakładkę "🗺️ Szlak"
    const origSwitchTab = window.switchSidebarTab;
    if (typeof origSwitchTab === "function") {
      window.switchSidebarTab = function (tabName) {
        origSwitchTab(tabName);
        const crawlSec = document.getElementById("tab-crawl");
        if (crawlSec) crawlSec.classList.toggle("hidden", tabName !== "crawl");
        if (tabName === "crawl") renderCrawlTab();
      };
    }

    // Rozszerzenie karty szczegółów baru o przypiętą ściągawkę
    const origOpenBarDetail = window.openBarDetail;
    if (typeof origOpenBarDetail === "function") {
      window.openBarDetail = function (barId, flyTo = false) {
        origOpenBarDetail(barId, flyTo);
        renderBarCheatsheetSection(barId);
      };
    }

    // Rozszerzenie listy barów o plakietki Happy Hours / Promo
    const origRenderBarsTab = window.renderBarsTab;
    if (typeof origRenderBarsTab === "function") {
      window.renderBarsTab = function () {
        origRenderBarsTab();
        decorateBarListCardsWithCheatsheet();
      };
    }

    // Rozszerzenie Ustawki o przycisk losowania przy remisie
    const origRenderMeetup = window.renderMeetupTab;
    if (typeof origRenderMeetup === "function") {
      window.renderMeetupTab = function () {
        origRenderMeetup();
        decorateMeetupWithTiebreaker();
      };
    }

    // Rozszerzenie pełnego renderowania o Szlak Piwny i rysowanie aktywnej trasy na mapie
    const origRenderEverything = window.renderEverything;
    if (typeof origRenderEverything === "function") {
      window.renderEverything = function (isSilentSync = false) {
        origRenderEverything(isSilentSync);
        decorateBarListCardsWithCheatsheet();
        decorateMeetupWithTiebreaker();

        const sharedCrawl = getActiveSharedCrawl();
        const badgeEl = document.getElementById("crawl-badge");
        if (badgeEl) badgeEl.classList.toggle("hidden", !sharedCrawl);

        if (activeTab === "crawl") {
          renderCrawlTab();
        } else if (sharedCrawl && crawlShowOnMap) {
          const idx = Number.isInteger(sharedCrawl.currentStopIdx) ? sharedCrawl.currentStopIdx : 0;
          drawCrawlRouteOnMap(sharedCrawl.barIds, idx, false);
        } else if (!sharedCrawl && !crawlBuilderOpen) {
          clearCrawlMapLayer();
        }
      };
    }

    // Czyszczenie warstwy szlaku i modali przy wylogowaniu
    const origLogout = window.logoutUser;
    if (typeof origLogout === "function") {
      window.logoutUser = function (msg = "") {
        clearCrawlMapLayer();
        openCheatsheetEditorBarId = null;
        const wModal = document.getElementById("wheel-modal");
        if (wModal) wModal.classList.add("hidden");
        origLogout(msg);
      };
    }

    // Odświeżenie początkowe, jeśli sesja wczytała się przed załadowaniem modułu
    if (typeof currentUser !== "undefined" && currentUser) {
      window.renderEverything(false);
    }
  });

  // Eksport pomocniczy pod przyszły audyt QA Bot v3
  window.__partyToolsV11 = {
    openWheelModal,
    spinFortuneWheel,
    optimizeStopsOrder,
    renderCrawlTab,
    renderBarCheatsheetSection
  };
})();

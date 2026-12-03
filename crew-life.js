// ============================================================================
// MODUŁ CZĘŚĆ 3 (v12): PODBÓJ TYCHÓW + ODZNAKI + CO NOWEGO + ZDJĘCIA (<45 KB)
// ============================================================================
(function initCrewLifeV12() {
  const MAX_PHOTOS_PER_BAR = 3;
  const MAX_PHOTO_BYTES = 46 * 1024; // Gwarancja lekkiego zapisu (~30-45 KB) w darmowym Firebase
  const MAX_ACTIVITY_ITEMS = 35;
  const LAST_SEEN_ACTIVITY_KEY = "tychy_last_seen_activity_v12";

  let activeLightbox = null; // { barId, photoId }
  let pendingPhotoCaptionDraft = {};

  // ==========================================================================
  // STYLE CSS DLA MODUŁU CZĘŚĆ 3
  // ==========================================================================
  function injectCrewLifeStyles() {
    const st = document.createElement("style");
    st.textContent = `
      .unread-count {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 18px;
        height: 18px;
        padding: 0 5px;
        border-radius: 999px;
        background: #ef4444;
        color: #fff;
        font-size: 0.7rem;
        font-weight: 800;
        margin-left: 3px;
      }

      /* Pasek Podboju Tychów */
      .conquest-card {
        background: linear-gradient(135deg, rgba(245, 158, 11, 0.17), rgba(16, 185, 129, 0.12));
        border: 1px solid rgba(245, 158, 11, 0.5);
        border-radius: 12px;
        padding: 13px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }
      .conquest-track {
        height: 12px;
        background: #0b0d11;
        border: 1px solid var(--border);
        border-radius: 999px;
        overflow: hidden;
      }
      .conquest-fill {
        height: 100%;
        background: linear-gradient(90deg, #f59e0b, #10b981);
        border-radius: 999px;
        transition: width 0.4s ease-out;
      }
      .conquest-counters {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        text-align: center;
      }
      .conquest-stat-pill {
        background: rgba(15, 17, 21, 0.7);
        border: 1px solid var(--border);
        border-radius: 8px;
        padding: 6px 4px;
        font-size: 0.75rem;
      }

      /* Odznaki graczy */
      .gamification-badges {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        margin-top: 4px;
      }
      .g-badge {
        font-size: 0.7rem;
        font-weight: 700;
        background: rgba(245, 158, 11, 0.14);
        color: #fde68a;
        border: 1px solid rgba(245, 158, 11, 0.35);
        padding: 2px 6px;
        border-radius: 999px;
        white-space: nowrap;
      }

      /* Tablica Co nowego w ekipie */
      .activity-item {
        background: var(--bg-dark);
        border: 1px solid var(--border);
        border-radius: 9px;
        padding: 9px 11px;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        font-size: 0.82rem;
        transition: border-color 0.15s;
      }
      .activity-item.clickable {
        cursor: pointer;
      }
      .activity-item.clickable:hover {
        border-color: var(--accent);
      }

      /* Galeria zdjęć w karcie baru */
      .photos-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 7px;
      }
      .photo-thumb-wrap {
        position: relative;
        aspect-ratio: 4 / 3;
        border-radius: 8px;
        overflow: hidden;
        border: 1px solid var(--border);
        cursor: pointer;
        background: #0b0d11;
      }
      .photo-thumb-wrap:hover {
        border-color: var(--accent);
      }
      .photo-thumb-wrap img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .photo-thumb-caption {
        position: absolute;
        inset: auto 0 0 0;
        background: linear-gradient(transparent, rgba(0, 0, 0, 0.88));
        color: #f3f4f6;
        font-size: 0.66rem;
        padding: 10px 5px 3px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .photo-mini-badge {
        font-size: 0.7rem;
        background: rgba(59, 130, 246, 0.16);
        color: #bfdbfe;
        border: 1px solid rgba(59, 130, 246, 0.4);
        padding: 1px 6px;
        border-radius: 4px;
        font-weight: 600;
      }
      .lightbox-img {
        width: 100%;
        max-height: 64vh;
        object-fit: contain;
        border-radius: 10px;
        background: #090b0e;
        border: 1px solid var(--border);
      }
    `;
    document.head.appendChild(st);
  }

  // ==========================================================================
  // 9. KOMPRESOR ZDJĘĆ W PRZEGLĄDARCE (<45 KB) + GALERIA I LIGHTBOX
  // ==========================================================================
  function estimateBase64Bytes(dataUrl) {
    const idx = dataUrl.indexOf(",");
    const b64 = idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl;
    return Math.round((b64.length * 3) / 4);
  }

  function loadFileAsImage(fileOrBlob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Nie udało się odczytać pliku zdjęcia."));
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Wybrany plik nie jest prawidłowym obrazem."));
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrBlob);
    });
  }

  // Przyjmuje File, Blob, HTMLImageElement lub HTMLCanvasElement i zwraca lekki JPEG DataURL (<45 KB)
  async function compressImageSource(source) {
    let drawable = source;
    if (source instanceof Blob) {
      drawable = await loadFileAsImage(source);
    }

    const srcW = Number(drawable.naturalWidth || drawable.width || 800);
    const srcH = Number(drawable.naturalHeight || drawable.height || 600);
    if (!srcW || !srcH) throw new Error("Nieprawidłowe wymiary obrazu.");

    const scaleSteps = [720, 580, 460];
    const qualitySteps = [0.68, 0.54, 0.42];
    let bestDataUrl = "";

    for (const maxDim of scaleSteps) {
      const ratio = Math.min(1, maxDim / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * ratio));
      const targetH = Math.max(1, Math.round(srcH * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");

      // Ciemne tło pod ewentualne przezroczyste pliki PNG
      ctx.fillStyle = "#111318";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(drawable, 0, 0, targetW, targetH);

      for (const q of qualitySteps) {
        bestDataUrl = canvas.toDataURL("image/jpeg", q);
        if (estimateBase64Bytes(bestDataUrl) <= MAX_PHOTO_BYTES) {
          return bestDataUrl;
        }
      }
    }

    return bestDataUrl;
  }

  function getBarPhotosList(bar) {
    if (!bar || !bar.photos || typeof bar.photos !== "object") return [];
    return Object.values(bar.photos)
      .filter((p) => p && typeof p.dataUrl === "string" && p.dataUrl.startsWith("data:image/"))
      .sort((a, b) => (b.ts || 0) - (a.ts || 0));
  }

  async function addCompressedPhotoToBar(barId, dataUrl, captionText = "") {
    if (!currentUser || !activeRoomId) throw new Error("Brak zalogowanego użytkownika.");
    const bar = roomData.bars && roomData.bars[barId];
    if (!bar) throw new Error("Nie znaleziono lokalu.");

    const currentPhotos = getBarPhotosList(bar);
    if (currentPhotos.length >= MAX_PHOTOS_PER_BAR) {
      throw new Error(`Lokal ma już maksymalną liczbę zdjęć (${MAX_PHOTOS_PER_BAR}). Usuń starsze zdjęcie.`);
    }

    if (estimateBase64Bytes(dataUrl) > 65 * 1024) {
      throw new Error("Zdjęcie przekracza bezpieczny rozmiar bazy.");
    }

    const photoId = "ph_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5);
    const now = Date.now();
    const photoObj = {
      id: photoId,
      dataUrl,
      caption: String(captionText || "").trim().slice(0, 70),
      author: currentUser.name,
      authorAvatar: currentUser.avatar || "📸",
      createdAt: new Date(now).toLocaleDateString("pl-PL"),
      ts: now
    };

    if (!bar.photos || typeof bar.photos !== "object") bar.photos = {};
    bar.photos[photoId] = photoObj;

    renderEverything(false);
    await dbWritePath(activeRoomId, `bars/${barId}/photos/${photoId}`, "PUT", photoObj);
    await syncRoomFromCloud(true);
    return photoObj;
  }

  async function deletePhotoFromBar(barId, photoId) {
    if (!currentUser || !activeRoomId) return;
    const bar = roomData.bars && roomData.bars[barId];
    if (bar && bar.photos) {
      delete bar.photos[photoId];
    }
    const lbModal = document.getElementById("photo-lightbox-modal");
    if (lbModal) lbModal.classList.add("hidden");

    renderEverything(false);
    await dbWritePath(activeRoomId, `bars/${barId}/photos/${photoId}`, "DELETE");
    await syncRoomFromCloud(true);
  }

  function buildPhotoLightboxModal() {
    if (document.getElementById("photo-lightbox-modal")) return;

    const modal = document.createElement("div");
    modal.id = "photo-lightbox-modal";
    modal.className = "modal-backdrop hidden";
    modal.innerHTML = `
      <div class="modal-card wide-modal" style="max-width:540px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <strong id="lb-bar-title" style="color:var(--accent);">📸 Zdjęcie z lokalu</strong>
          <button type="button" id="close-lb-btn" class="btn-secondary small">✕</button>
        </div>

        <img id="lb-image" class="lightbox-img" alt="Zdjęcie z lokalu" />

        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div>
            <div id="lb-caption" style="font-weight:700; font-size:0.9rem;"></div>
            <div id="lb-meta" class="muted small-text"></div>
          </div>
          <button type="button" id="delete-lb-photo-btn" class="btn-danger small">🗑️ Usuń zdjęcie</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("close-lb-btn").addEventListener("click", () => {
      modal.classList.add("hidden");
    });

    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });

    document.getElementById("delete-lb-photo-btn").addEventListener("click", async () => {
      if (!activeLightbox) return;
      if (!confirm("Usunąć to zdjęcie z karty lokalu?")) return;
      await deletePhotoFromBar(activeLightbox.barId, activeLightbox.photoId);
    });
  }

  function openPhotoLightbox(barId, photoId) {
    buildPhotoLightboxModal();
    const bar = roomData.bars && roomData.bars[barId];
    if (!bar || !bar.photos || !bar.photos[photoId]) return;

    const p = bar.photos[photoId];
    activeLightbox = { barId, photoId };

    document.getElementById("lb-bar-title").textContent = `📸 ${bar.name}`;
    document.getElementById("lb-image").src = p.dataUrl;
    document.getElementById("lb-caption").textContent = p.caption || "Zdjęcie z wypadu / tablicy kranów";
    const kb = Math.max(1, Math.round(estimateBase64Bytes(p.dataUrl) / 1024));
    document.getElementById("lb-meta").textContent =
      `Dodał(a): ${p.authorAvatar || "📸"} ${p.author || "Ekipa"} • ${p.createdAt || ""} (${kb} KB)`;

    document.getElementById("photo-lightbox-modal").classList.remove("hidden");
  }

  function renderBarPhotosSection(barId) {
    const detailEl = document.getElementById("detail-view");
    if (!detailEl || detailEl.classList.contains("hidden") || !currentUser) return;
    const rawBar = roomData.bars && roomData.bars[barId];
    if (!rawBar) return;

    const prevBox = document.getElementById("bar-photos-box");
    if (prevBox) prevBox.remove();

    const photos = getBarPhotosList(rawBar);
    const canUploadMore = photos.length < MAX_PHOTOS_PER_BAR;
    const savedDraft = pendingPhotoCaptionDraft[barId] || "";

    const box = document.createElement("div");
    box.id = "bar-photos-box";
    box.className = "card-box";
    box.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">
        <strong>📸 Zdjęcia z wypadu / kranów (${photos.length}/${MAX_PHOTOS_PER_BAR})</strong>
        <span class="muted" style="font-size:0.72rem;">Auto-kompresja &lt;45 KB</span>
      </div>

      ${photos.length > 0 ? `
        <div class="photos-grid">
          ${photos.map((p) => `
            <div class="photo-thumb-wrap" data-phid="${escapeHtml(p.id)}" title="Kliknij, aby powiększyć">
              <img src="${escapeHtml(p.dataUrl)}" alt="${escapeHtml(p.caption || rawBar.name)}" loading="lazy" />
              <div class="photo-thumb-caption">
                ${escapeHtml(p.caption || p.author || "Zobacz")}
              </div>
            </div>
          `).join("")}
        </div>
      ` : `<p class="muted small-text">Brak zdjęć – wrzuć fotkę tablicy z cenami kranów lub klimatu lokalu!</p>`}

      ${canUploadMore ? `
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          <input
            type="text"
            id="photo-caption-input"
            placeholder="Krótki podpis (np. Tablica kranów piątek)"
            maxlength="70"
            value="${escapeHtml(savedDraft)}"
            style="flex:1; min-width:165px;"
          />
          <button type="button" id="pick-bar-photo-btn" class="btn-secondary small" style="white-space:nowrap;">
            📷 Dodaj zdjęcie
          </button>
          <input type="file" id="bar-photo-file-input" accept="image/*" class="hidden" />
        </div>
        <div id="photo-upload-status" class="small-text muted hidden"></div>
      ` : `
        <div class="muted small-text">Osiągnięto limit ${MAX_PHOTOS_PER_BAR} zdjęć (kliknij miniaturę, aby usunąć starsze).</div>
      `}
    `;

    // Wstaw sekcję zdjęć pod ściągawką barową (lub pod check-inem)
    const anchor = document.getElementById("bar-cheatsheet-box") || detailEl.querySelector(".checkin-box");
    if (anchor && anchor.nextSibling) {
      detailEl.insertBefore(box, anchor.nextSibling);
    } else {
      detailEl.insertBefore(box, detailEl.firstChild);
    }

    box.querySelectorAll(".photo-thumb-wrap").forEach((thumb) => {
      thumb.addEventListener("click", () => openPhotoLightbox(barId, thumb.dataset.phid));
    });

    if (canUploadMore) {
      const capInput = box.querySelector("#photo-caption-input");
      const pickBtn = box.querySelector("#pick-bar-photo-btn");
      const fileInput = box.querySelector("#bar-photo-file-input");
      const statusEl = box.querySelector("#photo-upload-status");

      capInput.addEventListener("input", () => {
        pendingPhotoCaptionDraft[barId] = capInput.value;
      });

      pickBtn.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;

        pickBtn.disabled = true;
        statusEl.classList.remove("hidden");
        statusEl.textContent = "⏳ Kompresowanie zdjęcia w przeglądarce...";

        try {
          const compressedDataUrl = await compressImageSource(file);
          const kb = Math.max(1, Math.round(estimateBase64Bytes(compressedDataUrl) / 1024));
          statusEl.textContent = `☁️ Zapisywanie (${kb} KB)...`;

          const caption = capInput.value.trim();
          delete pendingPhotoCaptionDraft[barId];
          await addCompressedPhotoToBar(barId, compressedDataUrl, caption);
        } catch (err) {
          alert(err.message || "Nie udało się dodać zdjęcia.");
          statusEl.classList.add("hidden");
          pickBtn.disabled = false;
        }
        e.target.value = "";
      });
    }
  }

  function decorateBarListCardsWithPhotoBadges() {
    const cards = document.querySelectorAll("#bar-list .bar-card");
    cards.forEach((card) => {
      const bid = card.dataset.id;
      const bar = roomData && roomData.bars && roomData.bars[bid];
      const count = getBarPhotosList(bar).length;
      if (count === 0 || card.querySelector(".photo-mini-badge")) return;

      let tagsWrap = card.querySelector(".mini-tags");
      if (!tagsWrap) {
        tagsWrap = document.createElement("div");
        tagsWrap.className = "mini-tags";
        card.firstElementChild.appendChild(tagsWrap);
      }
      const badge = document.createElement("span");
      badge.className = "photo-mini-badge";
      badge.textContent = `📸 ${count}`;
      badge.title = `W karcie lokalu dostępnych jest ${count} zdjęć`;
      tagsWrap.appendChild(badge);
    });
  }

  // ==========================================================================
  // 8. TABLICA „CO NOWEGO W EKIPIE” (REJESTRATOR NA ŻYWO + HISTORIA)
  // ==========================================================================
  function formatRelativeOrDate(ts, fallbackStr) {
    if (!ts) return fallbackStr || "";
    const diffSec = Math.max(0, Math.floor((Date.now() - Number(ts)) / 1000));
    if (diffSec < 60) return "przed chwilą";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} min temu`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} godz. temu`;
    return new Date(Number(ts)).toLocaleDateString("pl-PL");
  }

  // Łączy zdarzenia nagrane na żywo w meta.activity z istniejącymi ocenami, zdjęciami i check-inami
  function getCombinedActivityFeed() {
    const recorded = Array.isArray(roomData.meta && roomData.meta.activity)
      ? roomData.meta.activity.slice()
      : [];

    const seenKeys = new Set(recorded.map((ev) => `${ev.type}_${ev.barId || ""}_${ev.userName || ""}`));
    const synthesized = [];

    // Aktywne meldunki "Siedzę tu teraz"
    Object.keys(roomData.bars || {}).forEach((barId) => {
      const bar = roomData.bars[barId];
      if (!bar) return;

      if (typeof getActiveCheckinsForBar === "function") {
        getActiveCheckinsForBar(barId).forEach((ci) => {
          const k = `checkin_${barId}_${ci.userName}`;
          if (!seenKeys.has(k)) {
            seenKeys.add(k);
            synthesized.push({
              id: "syn_" + k,
              type: "checkin",
              icon: "🍻",
              userName: ci.userName,
              userAvatar: ci.userAvatar || "🍺",
              actionText: `siedzi teraz na żywo w lokalu „${bar.name}”`,
              barId,
              ts: ci.startedAt || Date.now()
            });
          }
        });
      }

      // Zdjęcia w barze
      getBarPhotosList(bar).forEach((ph) => {
        const k = `photo_${barId}_${ph.author}`;
        if (!seenKeys.has(k)) {
          seenKeys.add(k);
          synthesized.push({
            id: "syn_" + ph.id,
            type: "photo",
            icon: "📸",
            userName: ph.author || "Ekipa",
            userAvatar: ph.authorAvatar || "📸",
            actionText: `wrzucił(a) zdjęcie w „${bar.name}”${ph.caption ? ` („${ph.caption}”)` : ""}`,
            barId,
            ts: ph.ts || 0,
            dateStr: ph.createdAt
          });
        }
      });

      // Oceny znajomych
      const revs = (roomData.ratings && roomData.ratings[barId]) || {};
      Object.values(revs).forEach((r) => {
        if (!r || !r.userName) return;
        const k = `rating_${barId}_${r.userName}`;
        if (!seenKeys.has(k)) {
          seenKeys.add(k);
          const avg = typeof computeUserBarAverage === "function" ? computeUserBarAverage(r) : 0;
          synthesized.push({
            id: `syn_rev_${barId}_${r.userName}`,
            type: "rating",
            icon: "⭐",
            userName: r.userName,
            userAvatar: r.userAvatar || "🍺",
            actionText: `ocenił(a) „${bar.name}” na ★ ${avg.toFixed(1)}${r.comment ? ` – „${r.comment.slice(0, 45)}”` : ""}`,
            barId,
            ts: 0,
            dateStr: r.updatedAt || ""
          });
        }
      });
    });

    return [...recorded, ...synthesized]
      .sort((a, b) => (b.ts || 0) - (a.ts || 0))
      .slice(0, MAX_ACTIVITY_ITEMS);
  }

  function getLastSeenActivityTs() {
    if (!activeRoomId) return 0;
    try {
      const mapObj = JSON.parse(safeStorageGet(LAST_SEEN_ACTIVITY_KEY) || "{}");
      return Number(mapObj[activeRoomId] || 0);
    } catch (_) {
      return 0;
    }
  }

  function markActivitiesAsSeen() {
    if (!activeRoomId) return;
    const feed = getCombinedActivityFeed();
    const newestTs = feed.reduce((max, item) => Math.max(max, Number(item.ts || 0)), Date.now());
    try {
      const mapObj = JSON.parse(safeStorageGet(LAST_SEEN_ACTIVITY_KEY) || "{}");
      mapObj[activeRoomId] = newestTs;
      safeStorageSet(LAST_SEEN_ACTIVITY_KEY, JSON.stringify(mapObj));
    } catch (_) {}
    updateUnreadActivityBadge();
  }

  function updateUnreadActivityBadge() {
    const badgeEl = document.getElementById("activity-unread-badge");
    if (!badgeEl || !currentUser) return;
    const lastSeen = getLastSeenActivityTs();
    const unread = getCombinedActivityFeed().filter(
      (ev) => ev.ts && ev.ts > lastSeen && ev.userName !== currentUser.name
    ).length;

    if (unread > 0) {
      badgeEl.textContent = unread > 9 ? "9+" : String(unread);
      badgeEl.classList.remove("hidden");
    } else {
      badgeEl.classList.add("hidden");
    }
  }

  async function recordLiveActivity(origWriteFn, roomId, entry) {
    if (!roomId || !currentUser || roomId === "_default_hub" || roomId.startsWith("_qa_ping")) return;
    if (!roomData.meta) roomData.meta = {};
    const currentList = Array.isArray(roomData.meta.activity) ? roomData.meta.activity.slice() : [];

    const now = Date.now();
    const newEvent = {
      id: "act_" + now + "_" + Math.random().toString(36).slice(2, 5),
      ts: now,
      dateStr: new Date(now).toLocaleDateString("pl-PL"),
      userName: currentUser.name,
      userAvatar: currentUser.avatar || "🍺",
      ...entry
    };

    // Zastąp duplikat z ostatnich 90 sekund (np. szybka poprawka własnej oceny w tym samym barze)
    const deduped = currentList.filter(
      (old) =>
        !(
          old.type === newEvent.type &&
          old.barId === newEvent.barId &&
          old.userName === newEvent.userName &&
          now - Number(old.ts || 0) < 90000
        )
    );

    const updated = [newEvent, ...deduped].slice(0, MAX_ACTIVITY_ITEMS);
    roomData.meta.activity = updated;
    updateUnreadActivityBadge();

    try {
      await origWriteFn(roomId, "meta/activity", "PUT", updated);
    } catch (_) {}
  }

  function buildActivityModal() {
    if (document.getElementById("activity-modal")) return;

    const modal = document.createElement("div");
    modal.id = "activity-modal";
    modal.className = "modal-backdrop hidden";
    modal.innerHTML = `
      <div class="modal-card wide-modal" style="max-width:500px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h2>🔔 Co nowego w ekipie</h2>
          <button type="button" id="close-activity-modal-btn" class="btn-secondary small">✕</button>
        </div>
        <p class="muted small-text">Ostatnie oceny, ceny piwa, zdjęcia, szlaki i meldunki znajomych (kliknij wpis, aby pokazać lokal na mapie):</p>
        <div id="activity-modal-list" style="display:flex; flex-direction:column; gap:7px; max-height:60vh; overflow-y:auto;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    document.getElementById("close-activity-modal-btn").addEventListener("click", () => {
      modal.classList.add("hidden");
    });
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.add("hidden");
    });
  }

  function renderActivityRowsHtml(items) {
    if (items.length === 0) {
      return `<p class="muted small-text">Brak aktywności – oceńcie pierwszy lokal, wrzućcie zdjęcie kranów lub zróbcie check-in!</p>`;
    }

    return items.map((ev) => {
      const hasTargetBar = Boolean(ev.barId && roomData.bars && roomData.bars[ev.barId]);
      const timeLabel = formatRelativeOrDate(ev.ts, ev.dateStr);
      return `
        <div class="activity-item ${hasTargetBar ? "clickable" : ""}" ${hasTargetBar ? `data-act-bar="${escapeHtml(ev.barId)}"` : ""}>
          <div>
            <span>${escapeHtml(ev.icon || "🍻")} <strong>${escapeHtml(ev.userAvatar || "")} ${escapeHtml(ev.userName || "Ekipa")}</strong> ${escapeHtml(ev.actionText || "")}</span>
            ${timeLabel ? `<div class="muted" style="font-size:0.71rem; margin-top:2px;">🕒 ${escapeHtml(timeLabel)}</div>` : ""}
          </div>
          ${hasTargetBar ? `<span class="small-text" style="color:var(--accent); font-weight:700;">↗</span>` : ""}
        </div>
      `;
    }).join("");
  }

  function bindActivityJumpClicks(container, closeModalAfter = false) {
    container.querySelectorAll("[data-act-bar]").forEach((row) => {
      row.addEventListener("click", () => {
        const bid = row.dataset.actBar;
        if (closeModalAfter) {
          const m = document.getElementById("activity-modal");
          if (m) m.classList.add("hidden");
        }
        switchSidebarTab("bars");
        openBarDetail(bid, true);
      });
    });
  }

  function openActivityModal() {
    buildActivityModal();
    const listEl = document.getElementById("activity-modal-list");
    const feed = getCombinedActivityFeed();
    listEl.innerHTML = renderActivityRowsHtml(feed);
    bindActivityJumpClicks(listEl, true);
    markActivitiesAsSeen();
    document.getElementById("activity-modal").classList.remove("hidden");
  }

  // ==========================================================================
  // 7. PASEK „PODBOJU TYCHÓW” I ROZBUDOWANE ODZNAKI GRYWALIZACJI
  // ==========================================================================
  function getConquestRankTitle(pct) {
    if (pct >= 90) return "👑 Absolutni Władcy Tychów";
    if (pct >= 60) return "🔥 Legendy Tyskiego Szlaku";
    if (pct >= 30) return "🍻 Znawcy Tyskich Kranów";
    if (pct >= 10) return "🍺 Bywalcy Osiedlowi";
    return "🌱 Początkujący Zwiadowcy";
  }

  function computeDetailedMemberAchievements() {
    const users = Object.values(roomData.users || {});
    const bars = Object.values(roomData.bars || {});
    const totalBars = bars.length || 1;

    const profiles = users.map((u) => {
      const givenAvgs = [];
      let craftRated = 0;

      bars.forEach((b) => {
        const rev = roomData.ratings && roomData.ratings[b.id] && roomData.ratings[b.id][u.id];
        if (rev) {
          const avg = computeUserBarAverage(rev);
          if (avg > 0) {
            givenAvgs.push(avg);
            if (Array.isArray(b.tags) && b.tags.includes("krafty")) craftRated++;
          }
        }
      });

      const pricesAndTips = bars.filter(
        (b) =>
          b.beerPriceBy === u.name ||
          (b.cheatsheet && b.cheatsheet.updatedBy === u.name)
      ).length;

      const addedBars = bars.filter((b) => b.addedBy === u.name).length;

      let uploadedPhotos = 0;
      bars.forEach((b) => {
        uploadedPhotos += getBarPhotosList(b).filter((p) => p.author === u.name).length;
      });

      const organizedSocial =
        (roomData.meetup && roomData.meetup.createdBy === u.name) ||
        (roomData.meta && roomData.meta.pubCrawl && roomData.meta.pubCrawl.createdBy === u.name) ||
        bars.some((b) => typeof getActiveCheckinsForBar === "function" && getActiveCheckinsForBar(b.id).some((c) => c.userId === u.id));

      const meanGiven = givenAvgs.length
        ? givenAvgs.reduce((a, b) => a + b, 0) / givenAvgs.length
        : 0;

      const personalPct = Math.round((givenAvgs.length / totalBars) * 100);

      return {
        ...u,
        count: givenAvgs.length,
        meanGiven,
        craftRated,
        pricesAndTips,
        addedBars,
        uploadedPhotos,
        organizedSocial,
        personalPct,
        badges: []
      };
    }).sort((a, b) => b.count - a.count || b.uploadedPhotos - a.uploadedPhotos || b.meanGiven - a.meanGiven);

    const topCount = profiles[0] ? profiles[0].count : 0;
    const critics = profiles.filter((p) => p.count >= 2);
    const strictestId = critics.length ? [...critics].sort((a, b) => a.meanGiven - b.meanGiven)[0].id : null;
    const generousId = critics.length ? [...critics].sort((a, b) => b.meanGiven - a.meanGiven)[0].id : null;

    profiles.forEach((p) => {
      if (topCount > 0 && p.count === topCount) p.badges.push("👑 Król Szlaku");
      if (p.id === strictestId && strictestId !== generousId) p.badges.push("🧐 Surowy Krytyk");
      if (p.id === generousId && strictestId !== generousId) p.badges.push("😍 Dobry Wujek");
      if (p.pricesAndTips >= 1) p.badges.push("💸 Łowca Promocji");
      if (p.addedBars >= 1) p.badges.push("🧭 Odkrywca");
      if (p.craftRated >= 2) p.badges.push("🍻 Koneser Kraftów");
      if (p.uploadedPhotos >= 1) p.badges.push("📸 Fotoreporter");
      if (p.organizedSocial) p.badges.push("🔥 Dusza Towarzystwa");
    });

    return profiles;
  }

  function enhanceStatsTabWithConquestAndFeed() {
    const wrap = document.getElementById("stats-content");
    if (!wrap || !currentUser) return;

    const enrichedBars = getEnrichedBars();
    const totalBars = enrichedBars.length;
    const conqueredBars = enrichedBars.filter((b) => b.stats.count > 0).length;
    const pct = totalBars > 0 ? Math.round((conqueredBars / totalBars) * 100) : 0;
    const rankTitle = getConquestRankTitle(pct);

    const totalPhotos = enrichedBars.reduce((sum, b) => sum + getBarPhotosList(roomData.bars[b.id]).length, 0);
    const totalTips = enrichedBars.filter((b) => {
      const cs = roomData.bars[b.id] && roomData.bars[b.id].cheatsheet;
      return Boolean(cs && (cs.promo || cs.protip || cs.codes));
    }).length;
    const totalPrices = enrichedBars.filter((b) => b.numericPrice !== null).length;

    // 1. Pasek Podboju Tychów na samej górze zakładki 🏆 Top
    const existingConquest = document.getElementById("conquest-progress-box");
    if (existingConquest) existingConquest.remove();

    const conquestDiv = document.createElement("div");
    conquestDiv.id = "conquest-progress-box";
    conquestDiv.className = "conquest-card";
    conquestDiv.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
        <div>
          <div class="small-text" style="color:#fde68a; font-weight:700;">🗺️ PODBÓJ BAROWY TYCHÓW</div>
          <strong style="font-size:1rem;">${escapeHtml(rankTitle)}</strong>
        </div>
        <strong style="font-size:1.3rem; color:var(--green);">${pct}%</strong>
      </div>

      <div class="conquest-track">
        <div class="conquest-fill" style="width:${pct}%"></div>
      </div>

      <div class="small-text muted">
        Przetestowaliście wspólnie <strong>${conqueredBars} z ${totalBars}</strong> lokali na mapie Tychów.
      </div>

      <div class="conquest-counters">
        <div class="conquest-stat-pill">💸 Ceny piwa<br/><strong>${totalPrices}</strong></div>
        <div class="conquest-stat-pill">📌 Pro-tipy<br/><strong>${totalTips}</strong></div>
        <div class="conquest-stat-pill">📸 Zdjęcia<br/><strong>${totalPhotos}</strong></div>
      </div>
    `;

    // 2. Skrót tablicy „Co nowego w ekipie” (4 ostatnie zdarzenia + przycisk pełnej osi)
    const existingMiniFeed = document.getElementById("stats-mini-feed-box");
    if (existingMiniFeed) existingMiniFeed.remove();

    const feed = getCombinedActivityFeed();
    const miniFeedDiv = document.createElement("div");
    miniFeedDiv.id = "stats-mini-feed-box";
    miniFeedDiv.className = "card-box";
    miniFeedDiv.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <h3>🔔 Co nowego w ekipie</h3>
        <button type="button" id="open-full-feed-from-stats" class="btn-secondary small">Wszystkie (${feed.length})</button>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${renderActivityRowsHtml(feed.slice(0, 4))}
      </div>
    `;

    wrap.insertBefore(miniFeedDiv, wrap.firstChild);
    wrap.insertBefore(conquestDiv, wrap.firstChild);

    document.getElementById("open-full-feed-from-stats").addEventListener("click", openActivityModal);
    bindActivityJumpClicks(miniFeedDiv, false);

    // 3. Zastąpienie podstawowego rankingu znajomych rozszerzoną kartą z nowymi odznakami i indywidualnym % podboju
    const profiles = computeDetailedMemberAchievements();
    const cardsInStats = wrap.querySelectorAll(".card-box");
    const lastCard = cardsInStats[cardsInStats.length - 1];

    if (lastCard && lastCard.textContent.includes("Ranking aktywności")) {
      lastCard.innerHTML = `
        <h3>🍻 Ranking i odznaki ekipy</h3>
        ${profiles.map((p) => `
          <div class="member-row" style="flex-direction:column; align-items:stretch; gap:6px;">
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <strong>${escapeHtml(p.avatar || "🍺")} ${escapeHtml(p.name)}</strong>
              <span class="small-text">
                <strong>${p.count}/${totalBars}</strong> lokali (${p.personalPct}%)
                ${p.count ? `<span class="muted">• śr. ${p.meanGiven.toFixed(1)} ★</span>` : ""}
              </span>
            </div>
            <div class="progress-track" style="height:5px;">
              <div class="progress-fill" style="width:${p.personalPct}%"></div>
            </div>
            ${p.badges.length > 0 ? `
              <div class="gamification-badges">
                ${p.badges.map((b) => `<span class="g-badge">${escapeHtml(b)}</span>`).join("")}
              </div>
            ` : `<span class="muted" style="font-size:0.72rem;">Brak odznak – oceń lokal, wpisz cenę lub dodaj fotkę!</span>`}
          </div>
        `).join("")}
      `;
    }
  }

  // ==========================================================================
  // INTEGRACJA Z RDZENIEM APLIKACJI (v10 + v11)
  // ==========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    injectCrewLifeStyles();
    buildActivityModal();
    buildPhotoLightboxModal();

    const actBtn = document.getElementById("activity-top-btn");
    if (actBtn) {
      actBtn.addEventListener("click", openActivityModal);
    }

    // Przechwytywanie zapisów do bazy w celu automatycznego rejestrowania „Co nowego w ekipie”
    const origDbWritePath = window.dbWritePath;
    if (typeof origDbWritePath === "function") {
      window.dbWritePath = async function (roomId, subPath, method, payload) {
        const cleanSub = String(subPath || "").replace(/^\/+/, "");
        const wasExistingBar = (() => {
          const m = cleanSub.match(/^bars\/([^/]+)$/);
          return m ? Boolean(roomData.bars && roomData.bars[m[1]] && roomData.bars[m[1]]._persistedOnce) : false;
        })();

        await origDbWritePath(roomId, subPath, method, payload);

        if (!currentUser || !roomId || cleanSub === "" || cleanSub.startsWith("meta/activity") || cleanSub.startsWith("users")) {
          return;
        }

        // Dopasowanie zdarzenia do osi czasu
        let m;
        if ((m = cleanSub.match(/^ratings\/([^/]+)\/([^/]+)$/)) && method === "PUT" && payload) {
          const bar = roomData.bars && roomData.bars[m[1]];
          const barName = bar ? bar.name : "lokal";
          const avg = typeof computeUserBarAverage === "function" ? computeUserBarAverage(payload) : 0;
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "rating",
            icon: "⭐",
            barId: m[1],
            actionText: `ocenił(a) „${barName}” na ★ ${avg.toFixed(1)}${payload.comment ? ` – „${payload.comment.slice(0, 42)}”` : ""}`
          });
        } else if ((m = cleanSub.match(/^bars\/([^/]+)$/)) && method === "PATCH" && payload && payload.beerPrice) {
          const bar = roomData.bars && roomData.bars[m[1]];
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "price",
            icon: "💸",
            barId: m[1],
            actionText: `wpisał(a) cenę kufla w „${bar ? bar.name : "lokalu"}”: ${formatZl(payload.beerPrice)}`
          });
        } else if ((m = cleanSub.match(/^bars\/([^/]+)$/)) && method === "PUT" && payload && payload.name) {
          if (roomData.bars && roomData.bars[m[1]]) roomData.bars[m[1]]._persistedOnce = true;
          if (!wasExistingBar) {
            await recordLiveActivity(origDbWritePath, roomId, {
              type: "new_bar",
              icon: "🧭",
              barId: m[1],
              actionText: `dodał(a) lokal na mapę: „${payload.name}”`
            });
          }
        } else if ((m = cleanSub.match(/^bars\/([^/]+)\/cheatsheet$/)) && method === "PUT" && payload) {
          const bar = roomData.bars && roomData.bars[m[1]];
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "cheatsheet",
            icon: "📌",
            barId: m[1],
            actionText: `zaktualizował(a) ściągawkę / promo w „${bar ? bar.name : "lokalu"}”`
          });
        } else if ((m = cleanSub.match(/^bars\/([^/]+)\/photos\/([^/]+)$/)) && method === "PUT" && payload) {
          const bar = roomData.bars && roomData.bars[m[1]];
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "photo",
            icon: "📸",
            barId: m[1],
            actionText: `dodał(a) zdjęcie w „${bar ? bar.name : "lokalu"}”${payload.caption ? ` („${payload.caption}”)` : ""}`
          });
        } else if ((m = cleanSub.match(/^checkins\/([^/]+)\/([^/]+)$/)) && method === "PUT") {
          const bar = roomData.bars && roomData.bars[m[1]];
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "checkin",
            icon: "🍻",
            barId: m[1],
            actionText: `siedzi teraz na żywo w „${bar ? bar.name : "lokalu"}”!`
          });
        } else if (cleanSub === "meetup" && method === "PUT" && payload) {
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "meetup",
            icon: "📅",
            barId: "",
            actionText: `zorganizował(a) ustawkę: „${payload.title}” (${payload.when})`
          });
        } else if (cleanSub === "meta/pubCrawl" && method === "PUT" && payload) {
          await recordLiveActivity(origDbWritePath, roomId, {
            type: "crawl",
            icon: "🗺️",
            barId: (payload.barIds && payload.barIds[0]) || "",
            actionText: `wyznaczył(a) Szlak Piwny: „${payload.title}” (${(payload.barIds || []).length} bary)`
          });
        }
      };
    }

    // Rozszerzenie karty szczegółów lokalu o galerię zdjęć (z ochroną wpisywanego tekstu przed timerem 45s)
    const origOpenBarDetail = window.openBarDetail;
    if (typeof origOpenBarDetail === "function") {
      window.openBarDetail = function (barId, flyTo = false) {
        const activeEl = document.activeElement;
        const isTypingInsideDetail =
          !flyTo &&
          selectedBarId === barId &&
          activeEl &&
          (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA") &&
          document.getElementById("detail-view") &&
          document.getElementById("detail-view").contains(activeEl);

        if (isTypingInsideDetail) return;

        origOpenBarDetail(barId, flyTo);
        renderBarPhotosSection(barId);
      };
    }

    // Rozszerzenie listy barów o odznaki liczby zdjęć 📸
    const origRenderBarsTab = window.renderBarsTab;
    if (typeof origRenderBarsTab === "function") {
      window.renderBarsTab = function () {
        origRenderBarsTab();
        decorateBarListCardsWithPhotoBadges();
      };
    }

    // Rozszerzenie zakładki Statystyki o Pasek Podboju Tychów, Odznaki i Co nowego
    const origRenderStatsTab = window.renderStatsTab;
    if (typeof origRenderStatsTab === "function") {
      window.renderStatsTab = function () {
        origRenderStatsTab();
        enhanceStatsTabWithConquestAndFeed();
      };
    }

    // Rozszerzenie pełnego renderowania o licznik nieprzeczytanych nowości
    const origRenderEverything = window.renderEverything;
    if (typeof origRenderEverything === "function") {
      window.renderEverything = function (isSilentSync = false) {
        origRenderEverything(isSilentSync);
        decorateBarListCardsWithPhotoBadges();
        updateUnreadActivityBadge();
      };
    }

    // Zamknięcie modali przy wylogowaniu
    const origLogout = window.logoutUser;
    if (typeof origLogout === "function") {
      window.logoutUser = function (msg = "") {
        const actModal = document.getElementById("activity-modal");
        const lbModal = document.getElementById("photo-lightbox-modal");
        if (actModal) actModal.classList.add("hidden");
        if (lbModal) lbModal.classList.add("hidden");
        origLogout(msg);
      };
    }

    if (typeof currentUser !== "undefined" && currentUser) {
      window.renderEverything(false);
    }
  });

  // Eksport API modułu pod automatyczny audyt QA Bot v3
  window.__crewLifeV12 = {
    compressImageSource,
    estimateBase64Bytes,
    addCompressedPhotoToBar,
    deletePhotoFromBar,
    openPhotoLightbox,
    openActivityModal,
    getCombinedActivityFeed,
    computeDetailedMemberAchievements
  };
})();

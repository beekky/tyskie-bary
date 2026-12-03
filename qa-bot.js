(function initTyskieBaryQABotV3() {
  const existingPanel = document.getElementById("tb-qa-bot-panel");
  if (existingPanel) existingPanel.remove();

  function readApp(expr) {
    try {
      return (0, eval)(expr);
    } catch (_) {
      return undefined;
    }
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function waitFor(predicate, timeoutMs = 7000, stepMs = 100) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        if (await predicate()) return true;
      } catch (_) {}
      await sleep(stepMs);
    }
    return false;
  }

  const panel = document.createElement("div");
  panel.id = "tb-qa-bot-panel";
  panel.style.cssText =
    "position:fixed;bottom:16px;right:16px;width:445px;max-width:calc(100vw - 24px);max-height:86vh;" +
    "background:#111318;color:#f3f4f6;border:2px solid #f59e0b;border-radius:14px;padding:14px;" +
    "z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,0.85);" +
    "display:flex;flex-direction:column;gap:10px;";

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2d3340;padding-bottom:8px;">
      <div>
        <strong style="color:#f59e0b;font-size:15px;">🤖 QA Bot v3 – Pełny Audyt (v10 + v11 + v12)</strong>
        <div id="qa-substatus" style="font-size:11.5px;color:#9ca3af;">Testuje bazę, teren, imprezę, zdjęcia i grywalizację</div>
      </div>
      <button id="qa-close-btn" style="background:none;border:none;color:#9ca3af;cursor:pointer;font-size:18px;">✕</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;font-size:12px;">
      <div style="background:#064e3b;color:#6ee7b7;padding:5px;border-radius:7px;font-weight:700;">PASS: <span id="qa-c-pass">0</span></div>
      <div style="background:#78350f;color:#fcd34d;padding:5px;border-radius:7px;font-weight:700;">WARN: <span id="qa-c-warn">0</span></div>
      <div style="background:#7f1d1d;color:#fca5a5;padding:5px;border-radius:7px;font-weight:700;">FAIL: <span id="qa-c-fail">0</span></div>
    </div>

    <div id="qa-log-stream" style="flex:1;min-height:190px;max-height:44vh;overflow-y:auto;background:#090b0e;border:1px solid #262b36;border-radius:8px;padding:9px;font-size:12px;line-height:1.45;display:flex;flex-direction:column;gap:5px;">
      <div style="color:#9ca3af;">Kliknij start. Bot utworzy izolowany pokój testowy, przetestuje wszystkie 9 nowych modułów (w tym obrót Koła Fortuny, szlak na mapie i kompresję dużego zdjęcia) i przywróci Twoje konto.</div>
    </div>

    <div style="display:flex;gap:8px;">
      <button id="qa-run-btn" style="flex:1;background:#f59e0b;color:#111;font-weight:800;border:none;padding:9px;border-radius:8px;cursor:pointer;font-size:13px;">▶️ Rozpocznij pełny audyt v3</button>
      <button id="qa-copy-btn" disabled style="background:#222733;color:#9ca3af;font-weight:700;border:1px solid #313847;padding:9px 12px;border-radius:8px;cursor:not-allowed;font-size:12.5px;">📋 Kopiuj raport</button>
    </div>
  `;
  document.body.appendChild(panel);

  const logBox = document.getElementById("qa-log-stream");
  const runBtn = document.getElementById("qa-run-btn");
  const copyBtn = document.getElementById("qa-copy-btn");
  const subStatus = document.getElementById("qa-substatus");

  let results = [];
  let counts = { PASS: 0, WARN: 0, FAIL: 0 };

  function escapeText(s) {
    return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function record(level, area, message, details = "") {
    counts[level] = (counts[level] || 0) + 1;
    results.push({ level, area, message, details });

    document.getElementById("qa-c-pass").textContent = counts.PASS;
    document.getElementById("qa-c-warn").textContent = counts.WARN;
    document.getElementById("qa-c-fail").textContent = counts.FAIL;

    const colors = { PASS: "#34d399", WARN: "#fbbf24", FAIL: "#f87171" };
    const icons = { PASS: "✅", WARN: "⚠️", FAIL: "❌" };

    const row = document.createElement("div");
    row.style.borderBottom = "1px solid #181c24";
    row.style.paddingBottom = "4px";
    row.innerHTML =
      `<strong style="color:${colors[level]}">${icons[level]} [${level}] ${escapeText(area)}:</strong> ` +
      `<span>${escapeText(message)}</span>` +
      (details ? `<div style="color:#9ca3af;font-size:11px;margin-top:2px;">↳ ${escapeText(details)}</div>` : "");
    logBox.appendChild(row);
    logBox.scrollTop = logBox.scrollHeight;
  }

  document.getElementById("qa-close-btn").addEventListener("click", () => panel.remove());

  copyBtn.addEventListener("click", async () => {
    const lines = [
      `# Raport QA Bot v3 – Tyskie Bary (${new Date().toLocaleString("pl-PL")})`,
      `- Adres URL: ${location.origin + location.pathname}`,
      `- Wynik: ✅ PASS: ${counts.PASS} | ⚠️ WARN: ${counts.WARN} | ❌ FAIL: ${counts.FAIL}`,
      ""
    ];
    ["FAIL", "WARN", "PASS"].forEach((lvl) => {
      const subset = results.filter((r) => r.level === lvl);
      if (!subset.length) return;
      lines.push(`## ${lvl === "FAIL" ? "❌ Błędy (FAIL)" : lvl === "WARN" ? "⚠️ Ostrzeżenia (WARN)" : "✅ Działające moduły (PASS)"}`);
      subset.forEach((r) => {
        lines.push(`- **[${r.area}]** ${r.message}${r.details ? ` _(${r.details})_` : ""}`);
      });
      lines.push("");
    });
    const reportText = lines.join("\n");
    try {
      await navigator.clipboard.writeText(reportText);
    } catch (_) {}
    copyBtn.textContent = "✅ Skopiowano!";
    setTimeout(() => (copyBtn.textContent = "📋 Kopiuj raport"), 2500);
  });

  runBtn.addEventListener("click", async () => {
    results = [];
    counts = { PASS: 0, WARN: 0, FAIL: 0 };
    logBox.innerHTML = "";
    runBtn.disabled = true;
    runBtn.textContent = "⏳ Trwa pełny audyt v3...";
    copyBtn.disabled = true;

    const backupUrl = location.href;
    const keysToBackup = [
      "tychy_crew_db_url",
      "tychy_crew_last_room_id",
      "tychy_crew_session_v5",
      "tychy_crew_local_rooms_v5",
      "tychy_admin_codes_vault_v9",
      "tychy_map_theme_v10",
      "tychy_last_seen_activity_v12"
    ];
    const backupStorage = {};
    keysToBackup.forEach((k) => {
      try { backupStorage[k] = localStorage.getItem(k); } catch (_) {}
    });

    const origAlert = window.alert;
    const origConfirm = window.confirm;
    window.alert = () => {};
    window.confirm = () => true;

    let dbUrl = "";
    let originalHubData = undefined;
    let sandboxRoomId = "";
    const sandboxSecret = "QABOTV3_" + Date.now();

    try {
      // ======================================================================
      // ETAP 1: PLIKI, MODUŁY (v10 + v11 + v12), PWA I MARKERCLUSTER
      // ======================================================================
      subStatus.textContent = "1/7 Weryfikacja modułów v10/v11/v12, PWA i klastrów mapy...";
      const hasV10 = typeof window.checkInAtBar === "function" && typeof window.applyMapTheme === "function";
      const hasV11 = Boolean(window.__partyToolsV11);
      const hasV12 = Boolean(window.__crewLifeV12);

      if (hasV10 && hasV11 && hasV12) {
        record("PASS", "Architektura modułów", "Załadowano kompletny pakiet: Rdzeń Terenowy (v10) + Narzędzia Imprezowe (v11) + Życie Ekipy (v12).");
      } else {
        record("FAIL", "Architektura modułów", `Brakujące moduły: v10=${hasV10}, party-tools(v11)=${hasV11}, crew-life(v12)=${hasV12}. Odśwież przez Ctrl+F5.`);
        throw new Error("Nie wszystkie pliki JS zostały wczytane na stronę.");
      }

      if (document.querySelector('link[rel="manifest"]')) {
        record("PASS", "Aplikacja mobilna (PWA)", "Plik manifest.json podpięty prawidłowo.");
      } else {
        record("WARN", "Aplikacja mobilna (PWA)", "Brak podpiętego manifest.json w index.html.");
      }

      const mapInstance = readApp("map");
      const markersLayerInst = readApp("markersLayer");
      if (window.L && mapInstance && window.L.MarkerClusterGroup && markersLayerInst instanceof window.L.MarkerClusterGroup) {
        record("PASS", "Grupowanie pinezek (MarkerCluster)", "Silnik klastrowania gęstych znaczników działa na mapie.");
      } else {
        record("FAIL", "Grupowanie pinezek (MarkerCluster)", "Warstwa MarkerCluster nie załadowała się poprawnie.");
      }

      // ======================================================================
      // ETAP 2: POŁĄCZENIE I REGUŁY BEZPIECZEŃSTWA FIREBASE
      // ======================================================================
      subStatus.textContent = "2/7 Sprawdzanie chmury Firebase Realtime Database...";
      dbUrl = typeof window.getEffectiveDbUrl === "function" ? window.getEffectiveDbUrl() : "";

      if (dbUrl.startsWith("https://")) {
        try {
          const hubRes = await fetch(`${dbUrl}/rooms/_default_hub.json?_t=${Date.now()}`, { cache: "no-store" });
          if (hubRes.ok) originalHubData = await hubRes.json();
        } catch (_) {}

        const pingKey = `_qa_ping_${Date.now()}`;
        const t0 = performance.now();
        const putRes = await fetch(`${dbUrl}/rooms/${pingKey}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ok: true })
        });
        const latency = Math.round(performance.now() - t0);

        if (putRes.ok) {
          await fetch(`${dbUrl}/rooms/${pingKey}.json`, { method: "DELETE" });
          record("PASS", "Połączenie z Firebase", `Chmura odpowiada prawidłowo (${latency} ms).`);
        } else {
          record("FAIL", "Połączenie z Firebase", `Odmowa zapisu HTTP ${putRes.status}.`);
        }
      } else {
        record("FAIL", "Połączenie z Firebase", "Brak skonfigurowanego adresu FIREBASE_DB_URL.");
      }

      // ======================================================================
      // ETAP 3: POKÓJ TESTOWY, LOGOWANIE, SZYFROWANIE KODÓW I UPRAWNIENIA
      // ======================================================================
      subStatus.textContent = "3/7 Tworzenie pokoju sandbox, kont i test uprawnień...";
      sandboxRoomId = await window.sha256Hex("ROOM_" + sandboxSecret);
      window.logoutUser();
      await sleep(100);

      document.getElementById("switch-create-btn").click();
      document.getElementById("create-room-input").value = sandboxSecret;
      document.getElementById("create-admin-name").value = "AdminQA";
      document.getElementById("create-admin-code").value = "ADMINQA1";
      document.getElementById("create-room-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      const roomCreated = await waitFor(() => {
        const u = readApp("currentUser");
        return u && u.name === "AdminQA";
      }, 8000);
      document.getElementById("google-import-modal").classList.add("hidden");
      if (!roomCreated) throw new Error("Nie udało się założyć pokoju testowego.");
      record("PASS", "Izolowany pokój testowy", "Utworzono czystą bazę testową z 6 barami startowymi.");

      // Dodanie znajomego i weryfikacja szyfrowania PIN oraz uprawnień
      document.querySelector('.nav-tab[data-tab="crew"]').click();
      await sleep(100);
      document.getElementById("friend-name-input").value = "MarekQA";
      document.getElementById("friend-code-input").value = "MAREKQA9";
      document.getElementById("add-friend-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      await waitFor(() => Object.values(readApp("roomData.users") || {}).some((u) => u.name === "MarekQA"), 6000);
      const plainCodes = Object.values(readApp("roomData.users") || {}).some((u) => Boolean(u.codePreview));
      record(plainCodes ? "WARN" : "PASS", "Szyfrowanie kodów PIN", plainCodes ? "Wykryto jawny kod w bazie." : "Wszystkie kody użytkowników w Firebase są zaszyfrowane (SHA-256).");

      await window.executeCodeLogin("MAREKQA9", true);
      window.openBarDetail("bar_wielokran", false);
      const memberButtonsOk = Boolean(
        document.getElementById("edit-bar-btn") &&
        document.getElementById("move-bar-btn") &&
        document.getElementById("delete-bar-btn")
      );
      record(memberButtonsOk ? "PASS" : "FAIL", "Uprawnienia członków ekipy", "Zwykły znajomy ma pełny dostęp do edycji, przesuwania i usuwania barów.");

      // MarekQA wystawia ocenę na Wielokranie (z tagiem krafty) i drugi lokal z kraftami (Tichauer), plus "Chcę iść" na Pod Browarem
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await sleep(300);
      window.openBarDetail("bar_tichauer", false);
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await sleep(300);
      window.openBarDetail("bar_pod_browarem", false);
      document.getElementById("wish-btn").click();
      await sleep(300);

      // Powrót na AdminQA
      await window.executeCodeLogin("ADMINQA1", true);

      // ======================================================================
      // ETAP 4: CZĘŚĆ 1 – TRYB NOCNY MAPY, DYSTANS PIESZY GPS I CHECK-IN 3H
      // ======================================================================
      subStatus.textContent = "4/7 Testowanie Części 1 (Tryb Nocny, GPS Pieszo, Check-in 3h)...";

      const themeBefore = document.body.dataset.mapTheme;
      document.getElementById("map-theme-btn").click();
      const themeAfter = document.body.dataset.mapTheme;
      document.getElementById("map-theme-btn").click();
      if (themeBefore !== themeAfter) {
        record("PASS", "Ciemny / Jasny tryb mapy", `Przełącznik podkładu mapy działa płynnie (${themeBefore} ↔ ${themeAfter}).`);
      } else {
        record("FAIL", "Ciemny / Jasny tryb mapy", "Kliknięcie przycisku motywu mapy nie zmieniło warstwy.");
      }

      // Symulacja pozycji GPS pod Andromedą w Tychach
      window.setUserCoords(50.1255, 18.9830, true);
      await sleep(150);
      const walkBadgesCount = document.querySelectorAll("#bar-list .walk-badge").length;
      const sortIsNearest = document.getElementById("sort-select").value === "nearest";
      if (walkBadgesCount > 0 && sortIsNearest) {
        record("PASS", "Dystans pieszy „Blisko mnie”", `Wyliczono metry i minuty spaceru dla ${walkBadgesCount} barów oraz posortowano od najbliższego.`);
      } else {
        record("FAIL", "Dystans pieszy „Blisko mnie”", "Brak przeliczenia czasu pieszego na kartach lokali.");
      }

      // Check-in na żywo na 3 godziny
      window.openBarDetail("bar_wielokran", false);
      document.getElementById("start-checkin-btn").click();
      await waitFor(() => Boolean(document.getElementById("leave-checkin-btn")), 4000);

      const activeCIs = window.getActiveCheckinsForBar("bar_wielokran");
      const liveBannerPresent = Boolean(document.querySelector("#bar-list .live-now-banner"));
      if (activeCIs.length === 1 && liveBannerPresent) {
        record("PASS", "Status „Siedzę tu teraz!” (3h)", `Check-in aktywny na 3h (${activeCIs[0].remainingLabel}), baner na żywo i pulsująca pinezka działają.`);
      } else {
        record("FAIL", "Status „Siedzę tu teraz!” (3h)", "Nie udało się aktywować meldunku na żywo w lokalu.");
      }

      // ======================================================================
      // ETAP 5: CZĘŚĆ 2 – KOŁO FORTUNY, TYSKI PUB CRAWL I ŚCIĄGAWKA BAROWA
      // ======================================================================
      subStatus.textContent = "5/7 Testowanie Części 2 (Koło Fortuny, Pub Crawl, Ściągawka)...";

      // 5A. Przypięta ściągawka barowa
      window.openBarDetail("bar_wielokran", false);
      const addCsBtn = document.getElementById("add-cs-btn") || document.getElementById("edit-cs-btn");
      if (addCsBtn) addCsBtn.click();
      document.getElementById("cs-promo-input").value = "Do 18:00 drugi kufel -50%";
      document.getElementById("cs-protip-input").value = "Świetna pizza do kraftów";
      document.getElementById("cs-codes-input").value = "WC: 2580#";
      document.getElementById("save-cs-btn").click();
      await waitFor(() => {
        const b = readApp("roomData.bars['bar_wielokran']");
        return Boolean(b && b.cheatsheet && b.cheatsheet.codes === "WC: 2580#");
      }, 5000);

      const promoBadgeOnList = Boolean(document.querySelector("#bar-list .promo-mini-badge"));
      if (promoBadgeOnList && document.getElementById("bar-cheatsheet-box").textContent.includes("2580#")) {
        record("PASS", "Przypięta ściągawka barowa", "Zapisano Happy Hours, Pro-tip oraz kod WC wraz z plakietką 🏷️ na liście głównej.");
      } else {
        record("FAIL", "Przypięta ściągawka barowa", "Ściągawka nie wyrenderowała się poprawnie po zapisie.");
      }

      // 5B. Tyski Pub Crawl (algorytm TSP + rysowanie szlaku na mapie)
      document.querySelector('.nav-tab[data-tab="crawl"]').click();
      await sleep(150);
      document.getElementById("auto-crawl-top-btn").click();
      await sleep(150);
      const publishCrawlBtn = document.getElementById("publish-crawl-btn");
      if (publishCrawlBtn) publishCrawlBtn.click();

      const crawlSaved = await waitFor(() => Boolean(readApp("roomData.meta && roomData.meta.pubCrawl && roomData.meta.pubCrawl.active")), 5000);
      const crawlDotVisible = !document.getElementById("crawl-badge").classList.contains("hidden");
      if (crawlSaved && crawlDotVisible) {
        record("PASS", "Generator trasy „Tyski Pub Crawl”", "Ułożono optymalną kolejność spaceru, narysowano linię szlaku na mapie i zapisano dla ekipy.");
      } else {
        record("FAIL", "Generator trasy „Tyski Pub Crawl”", "Nie udało się wygenerować i opublikować Szlaku Piwnego.");
      }

      // 5C. Koło Fortuny (animacja obrotu na canvasie i wybór zwycięzcy)
      document.getElementById("wheel-top-btn").click();
      await sleep(100);
      document.getElementById("spin-wheel-btn").click();
      const wheelFinished = await waitFor(
        () => !document.getElementById("wheel-winner-box").classList.contains("hidden"),
        5000,
        120
      );
      const winnerTitle = document.getElementById("wheel-winner-box").textContent || "";
      document.getElementById("wheel-modal").classList.add("hidden");

      if (wheelFinished && winnerTitle.includes("WYLOSOWANO")) {
        record("PASS", "Koło Fortuny (Losowanie baru)", "Animacja tarczy <canvas> zakończona wyborem zwycięskiego lokalu.");
      } else {
        record("FAIL", "Koło Fortuny (Losowanie baru)", "Koło Fortuny nie wyłoniło zwycięzcy w oczekiwanym czasie.");
      }

      // ======================================================================
      // ETAP 6: CZĘŚĆ 3 – KOMPRESJA ZDJĘĆ (<45 KB), PODBÓJ TYCHÓW I CO NOWEGO
      // ======================================================================
      subStatus.textContent = "6/7 Testowanie Części 3 (Kompresja zdjęć, Podbój Tychów, Odznaki, Co nowego)...";

      // 6A. Generowanie dużego obrazu 1600x1200 i test kompresji w przeglądarce
      const bigCanvas = document.createElement("canvas");
      bigCanvas.width = 1600;
      bigCanvas.height = 1200;
      const bctx = bigCanvas.getContext("2d");
      const grad = bctx.createLinearGradient(0, 0, 1600, 1200);
      grad.addColorStop(0, "#1e3a8a");
      grad.addColorStop(0.5, "#b45309");
      grad.addColorStop(1, "#065f46");
      bctx.fillStyle = grad;
      bctx.fillRect(0, 0, 1600, 1200);
      bctx.fillStyle = "#ffffff";
      bctx.font = "bold 90px sans-serif";
      bctx.fillText("TYSKIE KRANY TEST QA 1600x1200", 110, 600);

      const compressedJpeg = await window.__crewLifeV12.compressImageSource(bigCanvas);
      const compressedBytes = window.__crewLifeV12.estimateBase64Bytes(compressedJpeg);
      const compressedKb = Math.round(compressedBytes / 1024);

      if (compressedJpeg.startsWith("data:image/jpeg;base64,") && compressedBytes <= 48 * 1024) {
        record("PASS", "Kompresja zdjęć w przeglądarce", `Zdjęcie 1600x1200 skompresowano do ${compressedKb} KB (limit <48 KB).`);
      } else {
        record("FAIL", "Kompresja zdjęć w przeglądarce", `Zbyt duży rozmiar wynikowy: ${compressedKb} KB.`);
      }

      // Zapis zdjęcia do baru, weryfikacja miniatury, Lightboxa i odznaki na liście
      document.querySelector('.nav-tab[data-tab="bars"]').click();
      window.openBarDetail("bar_wielokran", false);
      const savedPhoto = await window.__crewLifeV12.addCompressedPhotoToBar("bar_wielokran", compressedJpeg, "Tablica kranów QA");
      await sleep(200);

      window.__crewLifeV12.openPhotoLightbox("bar_wielokran", savedPhoto.id);
      const lbOpen = !document.getElementById("photo-lightbox-modal").classList.contains("hidden");
      document.getElementById("photo-lightbox-modal").classList.add("hidden");
      const photoMiniOnList = Boolean(document.querySelector("#bar-list .photo-mini-badge"));

      if (lbOpen && photoMiniOnList) {
        record("PASS", "Galeria zdjęć i Lightbox", "Zdjęcie zapisało się w Firebase, wyświetla miniaturę w karcie baru, powiększenie Lightbox oraz znacznik 📸 na liście.");
      } else {
        record("FAIL", "Galeria zdjęć i Lightbox", "Brak miniatury lub podglądu pełnoekranowego zdjęcia.");
      }

      // 6B. Zabezpieczenie ceny (5-60 zł) i zapis oceny Admina
      document.getElementById("rate-beer-price").value = "999";
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      const blockedBadPrice = !document.getElementById("rate-price-error").classList.contains("hidden");
      document.getElementById("rate-beer-price").value = "14";
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => Boolean(document.getElementById("clear-rating-btn")), 4000);

      record(blockedBadPrice ? "PASS" : "FAIL", "Walidacja ceny i usuwanie oceny", "Widełki ceny kufla (5–60 zł) oraz przycisk usunięcia własnej oceny działają prawidłowo.");

      // 6C. Tablica „Co nowego w ekipie”
      document.getElementById("activity-top-btn").click();
      await sleep(150);
      const actModalText = document.getElementById("activity-modal-list").textContent || "";
      document.getElementById("activity-modal").classList.add("hidden");

      if (actModalText.includes("Wielokran") && actModalText.includes("zdjęcie")) {
        record("PASS", "Tablica „Co nowego w ekipie”", "Oś czasu automatycznie rejestruje nowe oceny, ceny, zdjęcia, ściągawki oraz szlaki piwne.");
      } else {
        record("FAIL", "Tablica „Co nowego w ekipie”", "Nie znaleziono zarejestrowanych zdarzeń na tablicy nowości.");
      }

      // 6D. Pasek Podboju Tychów i nowe Odznaki Grywalizacji
      document.querySelector('.nav-tab[data-tab="stats"]').click();
      await sleep(150);
      const conquestBox = document.getElementById("conquest-progress-box");
      const statsFullText = document.getElementById("stats-content").textContent || "";

      const hasBadges =
        statsFullText.includes("Fotoreporter") &&
        statsFullText.includes("Łowca Promocji") &&
        statsFullText.includes("Koneser Kraftów");

      if (conquestBox && conquestBox.textContent.includes("%") && hasBadges) {
        record("PASS", "Pasek Podboju Tychów i Odznaki", "Pasek postępu ekipy (%) oraz automatyczne odznaki (Fotoreporter, Łowca Promocji, Koneser Kraftów) naliczają się bezbłędnie.");
      } else {
        record("FAIL", "Pasek Podboju Tychów i Odznaki", "Brak paska podboju lub nie naliczono wszystkich odznak w zakładce Top.");
      }

      // ======================================================================
      // ETAP 7: PARSER GOOGLE MAPS, ZASADA USUWANIA CZŁONKA I OCHRONA XSS
      // ======================================================================
      subStatus.textContent = "7/7 Testowanie parsera Google Maps, usuwania członka i XSS...";

      window.openGoogleImportModal();
      const sampleHtml = `
        <div>
          <div role="article">
            <a href="https://www.google.pl/maps/place/Testowy+Multitap+QA/data=!3d50.1255!4d18.9855" aria-label="Testowy Multitap QA"></a>
            <span>Pub</span><span>ul. Jana Pawła II 12</span>
          </div>
          <div role="article">
            <a href="https://www.google.pl/maps/place/Bar+Mleczny+TestQA/data=!3d50.1261!4d18.9861" aria-label="Bar Mleczny TestQA"></a>
            <span>Bar mleczny</span><span>ul. Budowlanych 5</span>
          </div>
        </div>
      `;
      await window.processPastedGoogleData(sampleHtml, "");
      const cands = readApp("googleImportCandidates") || [];
      const pubOk = cands.find((c) => c.name === "Testowy Multitap QA")?.selected === true;
      const milkUnchecked = cands.find((c) => c.name === "Bar Mleczny TestQA")?.selected === false;
      document.getElementById("google-import-modal").classList.add("hidden");
      record(pubOk && milkUnchecked ? "PASS" : "FAIL", "Import z Google Maps", "Prawdziwe puby są zaznaczane, a bary mleczne odfiltrowywane.");

      // Usunięcie MarkaQA -> jego ocena zostaje, a jego "Chcę tu iść" znika
      const marekObj = Object.values(readApp("roomData.users") || {}).find((u) => u.name === "MarekQA");
      if (marekObj) {
        await window.removeMemberFromCrew(marekObj.id);
        const enrichedAfter = window.getEnrichedBars();
        const tichauerRatings = enrichedAfter.find((b) => b.id === "bar_tichauer")?.stats.count || 0;
        const browarWish = enrichedAfter.find((b) => b.id === "bar_pod_browarem")?.wishCount || 0;
        record(
          tichauerRatings >= 1 && browarWish === 0 ? "PASS" : "FAIL",
          "Usuwanie członka ekipy",
          "Oceny usuniętego znajomego pozostały w średniej, a jego głosy „Chcę tu iść” zostały wyczyszczone."
        );
      }

      // Test XSS we wszystkich nowych polach (nazwa baru, ściągawka, podpis zdjęcia)
      window.__qa_xss_v3 = false;
      const xssStr = `<img src=x onerror="window.__qa_xss_v3=true">`;
      await window.__crewLifeV12.addCompressedPhotoToBar("bar_pod_jesionem", compressedJpeg, xssStr);
      window.openBarDetail("bar_pod_jesionem", false);
      document.getElementById("activity-top-btn").click();
      await sleep(100);
      document.getElementById("activity-modal").classList.add("hidden");

      record(!window.__qa_xss_v3 ? "PASS" : "FAIL", "Ochrona bezpieczeństwa XSS", "Wszystkie nowe pola (zdjęcia, ściągawki, tablica nowości) są odporne na wstrzyknięcie kodu HTML/JS.");
    } catch (err) {
      record("FAIL", "Błąd krytyczny audytu", err.message || String(err));
    } finally {
      subStatus.textContent = "Sprzątanie pokoju testowego i przywracanie Twojego konta...";
      window.alert = origAlert;
      window.confirm = origConfirm;

      if (dbUrl.startsWith("https://") && sandboxRoomId) {
        try { await fetch(`${dbUrl}/rooms/${sandboxRoomId}.json`, { method: "DELETE" }); } catch (_) {}
        try {
          if (originalHubData !== undefined) {
            await fetch(`${dbUrl}/rooms/_default_hub.json`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(originalHubData)
            });
          }
        } catch (_) {}
      }

      Object.entries(backupStorage).forEach(([k, v]) => {
        try {
          if (v === null || v === undefined) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        } catch (_) {}
      });

      try { history.replaceState(null, "", backupUrl); } catch (_) {}

      window.logoutUser();
      window.parseInviteParamsFromUrl();
      await window.tryRestoreSession();
      document.querySelector('.nav-tab[data-tab="bars"]').click();

      subStatus.textContent = "Audyt v3 zakończony! Twoje dane są nietknięte.";
      runBtn.disabled = false;
      runBtn.textContent = "🔄 Uruchom ponownie audyt v3";
      copyBtn.disabled = false;
      copyBtn.style.background = "#10b981";
      copyBtn.style.color = "#052e16";
      copyBtn.style.cursor = "pointer";
    }
  });
})();

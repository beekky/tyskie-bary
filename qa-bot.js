(function initTyskieBaryQABot() {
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
    "position:fixed;bottom:16px;right:16px;width:430px;max-width:calc(100vw - 24px);max-height:85vh;" +
    "background:#111318;color:#f3f4f6;border:2px solid #f59e0b;border-radius:14px;padding:14px;" +
    "z-index:2147483647;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,0.8);" +
    "display:flex;flex-direction:column;gap:10px;";

  panel.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2d3340;padding-bottom:8px;">
      <div>
        <strong style="color:#f59e0b;font-size:15px;">🤖 QA Bot v2 – Audyt Tyskie Bary</strong>
        <div id="qa-substatus" style="font-size:11.5px;color:#9ca3af;">Gotowy do weryfikacji wersji v9</div>
      </div>
      <button id="qa-close-btn" style="background:none;border:none;color:#9ca3af;cursor:pointer;font-size:18px;">✕</button>
    </div>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;font-size:12px;">
      <div style="background:#064e3b;color:#6ee7b7;padding:5px;border-radius:7px;font-weight:700;">PASS: <span id="qa-c-pass">0</span></div>
      <div style="background:#78350f;color:#fcd34d;padding:5px;border-radius:7px;font-weight:700;">WARN: <span id="qa-c-warn">0</span></div>
      <div style="background:#7f1d1d;color:#fca5a5;padding:5px;border-radius:7px;font-weight:700;">FAIL: <span id="qa-c-fail">0</span></div>
    </div>

    <div id="qa-log-stream" style="flex:1;min-height:180px;max-height:42vh;overflow-y:auto;background:#090b0e;border:1px solid #262b36;border-radius:8px;padding:9px;font-size:12px;line-height:1.45;display:flex;flex-direction:column;gap:5px;">
      <div style="color:#9ca3af;">Kliknij przycisk poniżej, aby uruchomić pełny audyt w izolowanym pokoju testowym.</div>
    </div>

    <div style="display:flex;gap:8px;">
      <button id="qa-run-btn" style="flex:1;background:#f59e0b;color:#111;font-weight:800;border:none;padding:9px;border-radius:8px;cursor:pointer;font-size:13px;">▶️ Rozpocznij pełny audyt</button>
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
      `# Raport QA Bot v2 – Tyskie Bary (${new Date().toLocaleString("pl-PL")})`,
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
    runBtn.textContent = "⏳ Trwa testowanie...";
    copyBtn.disabled = true;

    const backupUrl = location.href;
    const keysToBackup = [
      "tychy_crew_db_url",
      "tychy_crew_last_room_id",
      "tychy_crew_session_v5",
      "tychy_crew_local_rooms_v5",
      "tychy_admin_codes_vault_v9"
    ];
    const backupStorage = {};
    keysToBackup.forEach((k) => {
      try { backupStorage[k] = localStorage.getItem(k); } catch (_) {}
    });

    const origAlert = window.alert;
    const origConfirm = window.confirm;
    const interceptedAlerts = [];
    window.alert = (msg) => interceptedAlerts.push(String(msg));
    window.confirm = () => true;

    let dbUrl = "";
    let originalHubData = undefined;
    let sandboxRoomId = "";
    const sandboxSecret = "QABOT_" + Date.now();

    try {
      // 1. Wersja, PWA i Mapa
      subStatus.textContent = "1/8 Sprawdzanie plików, manifestu PWA i mapy...";
      const scriptEl = Array.from(document.querySelectorAll("script[src*='app.js']")).pop();
      const scriptSrc = scriptEl ? scriptEl.getAttribute("src") : "brak";

      if (typeof window.removeMemberFromCrew === "function" && typeof window.formatZl === "function") {
        record("PASS", "Wersja kodu", `Załadowano najnowszą wersję aplikacji (${scriptSrc}).`);
      } else {
        record("FAIL", "Wersja kodu", `Wczytano starszą wersję skryptu (${scriptSrc}) – odśwież stronę skrótem Ctrl+F5.`);
      }

      if (document.querySelector('link[rel="manifest"]')) {
        record("PASS", "Instalacja na telefonie (PWA)", "Plik manifest.json jest podpięty pod tryb pełnoekranowy.");
      } else {
        record("WARN", "Instalacja na telefonie (PWA)", "Brak znacznika link[rel='manifest'] w index.html.");
      }

      const mapInstance = readApp("map");
      const mapEl = document.getElementById("map");
      if (window.L && mapInstance && mapEl && mapEl.offsetWidth > 50) {
        record("PASS", "Mapa Leaflet", `Mapa wyrenderowana poprawnie (${mapEl.offsetWidth}x${mapEl.offsetHeight}px).`);
      } else {
        record("FAIL", "Mapa Leaflet", "Nie udało się zainicjować mapy.");
      }

      // 2. Połączenie z Firebase
      subStatus.textContent = "2/8 Sprawdzanie bazy Firebase...";
      const hardcodedUrl = (readApp("CONFIG && CONFIG.FIREBASE_DB_URL") || "").trim();
      dbUrl = typeof window.getEffectiveDbUrl === "function" ? window.getEffectiveDbUrl() : hardcodedUrl.replace(/\/+$/, "");

      if (hardcodedUrl.startsWith("https://")) {
        record("PASS", "Konfiguracja Firebase", "Adres FIREBASE_DB_URL jest wpisany na stałe w pliku app.js.");
      } else {
        record("WARN", "Konfiguracja Firebase", "Adres FIREBASE_DB_URL nie jest wpisany na stałe w CONFIG.");
      }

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
          record("PASS", "Połączenie z Firebase", `Zapis i odczyt w chmurze działa (${latency} ms).`);
        } else {
          record("FAIL", "Połączenie z Firebase", `Baza odrzuciła zapis kodem HTTP ${putRes.status}.`);
        }

        const rootProbe = await fetch(`${dbUrl}/rooms.json?shallow=true`, { cache: "no-store" });
        if (!rootProbe.ok) {
          record("PASS", "Bezpieczeństwo reguł Firebase", "Lista pokoi głównych (/rooms.json) jest chroniona przed podglądem.");
        } else {
          record("WARN", "Bezpieczeństwo reguł Firebase", "Węzeł główny /rooms.json pozwala wylistować klucze pokoi.");
        }
      }

      // 3. Pokój sandbox, wylogowanie i reset widoku
      subStatus.textContent = "3/8 Testowanie sesji i resetu widoku po wylogowaniu...";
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

      if (!roomCreated) throw new Error("Nie udało się utworzyć pokoju testowego.");
      record("PASS", "Zakładanie pokoju", "Utworzono izolowany pokój testowy.");

      window.openBarDetail("bar_wielokran", false);
      document.getElementById("logout-btn").click();
      await sleep(100);

      document.getElementById("login-code-input").value = "ADMINQA1";
      document.getElementById("login-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => Boolean(readApp("currentUser")), 6000);

      if (document.getElementById("detail-view").classList.contains("hidden")) {
        record("PASS", "Stan widoku po wylogowaniu", "Karta szczegółów baru zamyka się prawidłowo przy wylogowaniu.");
      } else {
        record("FAIL", "Stan widoku po wylogowaniu", "Karta szczegółów baru pozostała otwarta po przelogowaniu.");
      }

      // 4. Ekipa, ukrycie kodów w Firebase i pełne uprawnienia znajomego do barów
      subStatus.textContent = "4/8 Testowanie szyfrowania kodów i uprawnień znajomych...";
      document.querySelector('.nav-tab[data-tab="crew"]').click();
      await sleep(100);

      document.getElementById("friend-name-input").value = "MarekTest";
      document.getElementById("friend-code-input").value = "MAREKQA9";
      document.getElementById("add-friend-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      await waitFor(() => {
        const users = Object.values(readApp("roomData.users") || {});
        return users.some((u) => u.name === "MarekTest");
      }, 7000);

      const allDbUsers = Object.values(readApp("roomData.users") || {});
      const anyPlainCodeInDb = allDbUsers.some((u) => Boolean(u.codePreview));
      if (!anyPlainCodeInDb) {
        record("PASS", "Prywatność kodów członków", "Żadne jawne hasło (codePreview) nie jest przechowywane w bazie Firebase.");
      } else {
        record("WARN", "Prywatność kodów członków", "W bazie nadal wykryto pole codePreview.");
      }

      // Logowanie jako zwykły znajomy (MarekTest) i weryfikacja uprawnień ✏️ / 📍 / 🗑️
      await window.executeCodeLogin("MAREKQA9", true);
      window.openBarDetail("bar_wielokran", false);
      await sleep(100);

      const canMemberEditMoveDelete = Boolean(
        document.getElementById("edit-bar-btn") &&
        document.getElementById("move-bar-btn") &&
        document.getElementById("delete-bar-btn")
      );
      if (canMemberEditMoveDelete) {
        record("PASS", "Uprawnienia znajomych do barów", "Zwykły członek ekipy widzi przyciski edycji (✏️), przesuwania (📍) i usuwania (🗑️) lokali.");
      } else {
        record("FAIL", "Uprawnienia znajomych do barów", "Zwykły członek ekipy nie ma dostępu do edycji/przesuwania/usuwania barów.");
      }

      // MarekTest wystawia ocenę (5★) i klika "Chcę tu iść" na drugim barze – pod test usunięcia konta
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await sleep(400);
      window.openBarDetail("bar_pod_browarem", false);
      await sleep(100);
      document.getElementById("wish-btn").click();
      await sleep(400);

      // Powrót na konto Admina
      await window.executeCodeLogin("ADMINQA1", true);

      // 5. Filtr Google Maps (Bar Mleczny) + skrócone linki goo.gl
      subStatus.textContent = "5/8 Testowanie importu z Google Maps i filtra barów mlecznych...";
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
      const pubCand = cands.find((c) => c.name === "Testowy Multitap QA");
      const milkCand = cands.find((c) => c.name === "Bar Mleczny TestQA");

      if (pubCand && pubCand.selected && milkCand && !milkCand.selected) {
        record("PASS", "Import listy z Google Maps", "Prawdziwe puby są zaznaczane, a bary mleczne automatycznie odznaczane.");
      } else {
        record("FAIL", "Import listy z Google Maps", "Filtr nie odznaczył baru mlecznego podczas importu.");
      }

      interceptedAlerts.length = 0;
      await window.processPastedGoogleData("", "https://maps.app.goo.gl/AbCdEfGh12345");
      const helperVisible = !document.getElementById("gmaps-shortlink-helper").classList.contains("hidden");
      if (helperVisible && interceptedAlerts.length === 0) {
        record("PASS", "Skrócone linki mobilne Google (goo.gl)", "Wklejenie linku z telefonu otwiera wbudowaną wyszukiwarkę nazwy lokalu.");
      } else {
        record("WARN", "Skrócone linki mobilne Google (goo.gl)", "Brak płynnego pomocnika dla skróconych linków.");
      }
      document.getElementById("google-import-modal").classList.add("hidden");

      // 6. Walidacja ceny piwa (5-60 zł), czyszczenie ceny i usuwanie własnej oceny
      subStatus.textContent = "6/8 Testowanie blokady ceny piwa i usuwania własnej oceny...";
      window.openBarDetail("bar_tichauer", false);
      await sleep(150);

      // Próba wpisania 1500 zł
      document.getElementById("rate-beer-price").value = "1500";
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await sleep(150);

      const priceErrShown = !document.getElementById("rate-price-error").classList.contains("hidden");
      if (priceErrShown) {
        record("PASS", "Zabezpieczenie ceny piwa (5–60 zł)", "Formularz zablokował próbę zapisania błędnej ceny 1500 zł.");
      } else {
        record("FAIL", "Zabezpieczenie ceny piwa (5–60 zł)", "Udało się zapisać cenę spoza dozwolonego przedziału.");
      }

      // Poprawny zapis ceny 13.5 zł i własnej oceny Admina
      document.getElementById("rate-beer-price").value = "13.5";
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => Boolean(document.getElementById("clear-rating-btn")), 6000);

      if (document.getElementById("clear-beer-price-btn") && document.getElementById("clear-rating-btn")) {
        record("PASS", "Usuwanie własnej oceny i ceny", "Dostępne są przyciski wyczyszczenia ceny piwa oraz usunięcia własnej oceny lokalu.");
      } else {
        record("FAIL", "Usuwanie własnej oceny i ceny", "Brak przycisku wyczyszczenia ceny lub usunięcia własnej oceny.");
      }

      // 7. Reguła usuwania członka: ocena zostaje, "Chcę tu iść" znika!
      subStatus.textContent = "7/8 Testowanie usuwania członka (oceny zostają, Chcę tu iść znika)...";
      const marekUser = Object.values(readApp("roomData.users") || {}).find((u) => u.name === "MarekTest");
      if (marekUser) {
        await window.removeMemberFromCrew(marekUser.id);
        await window.syncRoomFromCloud(false);

        const barsAfter = readApp("getEnrichedBars()") || [];
        const wielokranAfter = barsAfter.find((b) => b.id === "bar_wielokran");
        const podBrowaremAfter = barsAfter.find((b) => b.id === "bar_pod_browarem");

        const ratingKept = wielokranAfter && wielokranAfter.stats.count >= 1;
        const wishlistCleared = podBrowaremAfter && podBrowaremAfter.wishCount === 0;

        if (ratingKept && wishlistCleared) {
          record("PASS", "Zasada usuwania członka ekipy", "Po usunięciu znajomego jego oceny zostały zachowane, a wszystkie jego oznaczenia 'Chcę tu iść' usunięte.");
        } else {
          record("FAIL", "Zasada usuwania członka ekipy", `Niezgodność po usunięciu: ocena=${ratingKept}, wyczyszczone_chce_isc=${wishlistCleared}.`);
        }
      }

      // 8. Statystyki i XSS
      subStatus.textContent = "8/8 Weryfikacja Statystyk i ochrony XSS...";
      document.querySelector('.nav-tab[data-tab="stats"]').click();
      await sleep(150);
      const statsText = document.getElementById("stats-content").textContent || "";
      if (statsText.includes("Wielokran") && statsText.includes("13.5 zł")) {
        record("PASS", "Zakładka Statystyki", "Ranking Top 5 oraz zestawienie najtańszego piwa (13.5 zł) wyświetlają się prawidłowo.");
      } else {
        record("FAIL", "Zakładka Statystyki", "Brak oczekiwanych danych w zakładce Statystyki.");
      }

      window.__qa_xss_tripped = false;
      await window.dbWritePath(sandboxRoomId, "bars/bar_xss_test", "PUT", {
        id: "bar_xss_test",
        name: `<img src=x onerror="window.__qa_xss_tripped=true">`,
        address: "Tychy",
        lat: 50.123,
        lng: 18.988,
        tags: []
      });
      await window.syncRoomFromCloud(false);
      if (!window.__qa_xss_tripped) {
        record("PASS", "Ochrona przed XSS", "Kod HTML w nazwach lokali jest bezpiecznie neutralizowany.");
      } else {
        record("FAIL", "Ochrona przed XSS", "Wykryto lukę XSS!");
      }
    } catch (err) {
      record("FAIL", "Wyjątek podczas audytu", err.message || String(err));
    } finally {
      subStatus.textContent = "Sprzątanie pokoju testowego i przywracanie Twojej sesji...";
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

      subStatus.textContent = "Zakończono! Twoje konto zostało przywrócone.";
      runBtn.disabled = false;
      runBtn.textContent = "🔄 Uruchom ponownie";
      copyBtn.disabled = false;
      copyBtn.style.background = "#10b981";
      copyBtn.style.color = "#052e16";
      copyBtn.style.cursor = "pointer";
    }
  });
})();

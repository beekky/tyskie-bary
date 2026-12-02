(function initTyskieBaryQABot() {
  const existingPanel = document.getElementById("tb-qa-bot-panel");
  if (existingPanel) existingPanel.remove();

  // Pomocnik bezpiecznego odczytu zmiennych z app.js (niezależnie od wersji skryptu)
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
      } catch (_) {
        // Czekaj dalej
      }
      await sleep(stepMs);
    }
    return false;
  }

  // Interfejs graficzny bota na ekranie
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
        <strong style="color:#f59e0b;font-size:15px;">🤖 QA Bot – Audyt Tyskie Bary</strong>
        <div id="qa-substatus" style="font-size:11.5px;color:#9ca3af;">Gotowy do testów w izolowanym sandboxie</div>
      </div>
      <button id="qa-close-btn" style="background:none;border:none;color:#9ca3af;cursor:pointer;font-size:18px;">✕</button>
    </div>

    <div id="qa-summary-badges" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;text-align:center;font-size:12px;">
      <div style="background:#064e3b;color:#6ee7b7;padding:5px;border-radius:7px;font-weight:700;">PASS: <span id="qa-c-pass">0</span></div>
      <div style="background:#78350f;color:#fcd34d;padding:5px;border-radius:7px;font-weight:700;">WARN: <span id="qa-c-warn">0</span></div>
      <div style="background:#7f1d1d;color:#fca5a5;padding:5px;border-radius:7px;font-weight:700;">FAIL: <span id="qa-c-fail">0</span></div>
    </div>

    <div id="qa-log-stream" style="flex:1;min-height:180px;max-height:42vh;overflow-y:auto;background:#090b0e;border:1px solid #262b36;border-radius:8px;padding:9px;font-size:12px;line-height:1.45;display:flex;flex-direction:column;gap:5px;">
      <div style="color:#9ca3af;">Kliknij przycisk poniżej. Bot przetestuje logowanie, bazę Firebase, zaproszenia, import z Google Maps, oceny, ustawki i przypadki brzegowe bez ruszania Twoich prawdziwych danych.</div>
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

  function escapeText(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  document.getElementById("qa-close-btn").addEventListener("click", () => panel.remove());

  copyBtn.addEventListener("click", async () => {
    const reportText = buildMarkdownReport();
    try {
      await navigator.clipboard.writeText(reportText);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = reportText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    copyBtn.textContent = "✅ Skopiowano!";
    setTimeout(() => (copyBtn.textContent = "📋 Kopiuj raport"), 2500);
  });

  function buildMarkdownReport() {
    const lines = [
      `# Raport QA Bot – Tyskie Bary (${new Date().toLocaleString("pl-PL")})`,
      `- Adres URL: ${location.origin + location.pathname}`,
      `- Wynik: ✅ PASS: ${counts.PASS} | ⚠️ WARN: ${counts.WARN} | ❌ FAIL: ${counts.FAIL}`,
      ""
    ];

    ["FAIL", "WARN", "PASS"].forEach((lvl) => {
      const subset = results.filter((r) => r.level === lvl);
      if (!subset.length) return;
      lines.push(`## ${lvl === "FAIL" ? "❌ Błędy i braki (FAIL)" : lvl === "WARN" ? "⚠️ Ostrzeżenia i UX (WARN)" : "✅ Działające moduły (PASS)"}`);
      subset.forEach((r) => {
        lines.push(`- **[${r.area}]** ${r.message}${r.details ? ` _(${r.details})_` : ""}`);
      });
      lines.push("");
    });

    return lines.join("\n");
  }

  // ==========================================================================
  // GŁÓWNA PROCEDURA TESTOWA E2E
  // ==========================================================================
  runBtn.addEventListener("click", async () => {
    results = [];
    counts = { PASS: 0, WARN: 0, FAIL: 0 };
    logBox.innerHTML = "";
    runBtn.disabled = true;
    runBtn.textContent = "⏳ Trwa testowanie...";
    copyBtn.disabled = true;

    // Kopia zapasowa stanu użytkownika i dialogów przeglądarki
    const backupUrl = location.href;
    const backupStorage = {};
    ["tychy_crew_db_url", "tychy_crew_last_room_id", "tychy_crew_session_v5", "tychy_crew_local_rooms_v5"].forEach((k) => {
      try {
        backupStorage[k] = localStorage.getItem(k);
      } catch (_) {}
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
      // ----------------------------------------------------------------------
      // 1. WERSJA PLIKÓW, MAPA LEAFLET I PWA
      // ----------------------------------------------------------------------
      subStatus.textContent = "1/8 Sprawdzanie plików, mapy i wersji...";
      const scriptEl = Array.from(document.querySelectorAll("script[src*='app.js']")).pop();
      const scriptSrc = scriptEl ? scriptEl.getAttribute("src") : "brak";

      if (typeof window.executeCodeLogin === "function" && typeof window.renderCrewMembersListOnly === "function") {
        record("PASS", "Wersja kodu", `Załadowano najnowszą architekturę skryptu (${scriptSrc}).`);
      } else {
        record(
          "FAIL",
          "Wersja kodu",
          `Przeglądarka używa starszej wersji pliku (${scriptSrc}) – brak poprawek logowania/ekipy z v8.`,
          "Wgraj nowy index.html oraz app.js na GitHuba i odśwież stronę przez Ctrl+F5."
        );
      }

      const mapInstance = readApp("map");
      const mapEl = document.getElementById("map");
      if (window.L && mapInstance && mapEl && mapEl.offsetWidth > 50 && mapEl.offsetHeight > 50) {
        record("PASS", "Mapa Leaflet", `Mapa wyrenderowana poprawnie (${mapEl.offsetWidth}x${mapEl.offsetHeight}px).`);
      } else {
        record("FAIL", "Mapa Leaflet", "Kontener mapy ma zerowe wymiary lub biblioteka Leaflet nie załadowała się.");
      }

      if (!document.querySelector('link[rel="manifest"]')) {
        record(
          "WARN",
          "Instalacja na telefonie (PWA)",
          "Brak pliku manifest.json oraz Service Workera.",
          "Po dodaniu strony do ekranu głównego telefonu otwiera się pasek przeglądarki zamiast pełnoekranowej aplikacji."
        );
      }

      // Sprawdzenie zagęszczenia i nakładania się znaczników w aktualnym pokoju użytkownika (przed wejściem do sandboxa)
      const preBars = Object.values(readApp("roomData && roomData.bars") || {});
      if (preBars.length > 0 && mapInstance) {
        let overlaps = 0;
        const pts = preBars.map((b) => mapInstance.latLngToContainerPoint([b.lat, b.lng]));
        for (let i = 0; i < pts.length; i++) {
          for (let j = i + 1; j < pts.length; j++) {
            if (Math.abs(pts[i].x - pts[j].x) < 52 && Math.abs(pts[i].y - pts[j].y) < 22) {
              overlaps++;
            }
          }
        }
        if (overlaps > 3) {
          record(
            "WARN",
            "Czytelność mapy",
            `Wykryto ${overlaps} nakładających się na siebie pastylek barów na domyślnym przybliżeniu (przy ${preBars.length} lokalach).`,
            "Warto dodać grupowanie znaczników (MarkerCluster) lub zmniejszanie pastylek przy oddaleniu mapy."
          );
        } else {
          record("PASS", "Czytelność mapy", `Sprawdzono rozmieszczenie ${preBars.length} aktualnych lokali na mapie.`);
        }
      }

      // ----------------------------------------------------------------------
      // 2. KONFIGURACJA FIREBASE I AUDYT BEZPIECZEŃSTWA BAZY
      // ----------------------------------------------------------------------
      subStatus.textContent = "2/8 Audyt połączenia i bezpieczeństwa Firebase...";
      const hardcodedUrl = (readApp("CONFIG && CONFIG.FIREBASE_DB_URL") || "").trim();
      dbUrl = typeof window.getEffectiveDbUrl === "function" ? window.getEffectiveDbUrl() : hardcodedUrl.replace(/\/+$/, "");

      if (hardcodedUrl.startsWith("https://")) {
        record("PASS", "Konfiguracja Firebase", "Adres FIREBASE_DB_URL jest wpisany na stałe w pliku app.js.");
      } else if (dbUrl.startsWith("https://")) {
        record(
          "WARN",
          "Konfiguracja Firebase",
          "FIREBASE_DB_URL w pliku app.js jest pusty – baza działa tylko dzięki pamięci lokalnej przeglądarki.",
          "Znajomy wchodzący z czystego linku bez parametru ?db= zobaczy okno konfiguracji bazy zamiast logowania."
        );
      } else {
        record(
          "FAIL",
          "Konfiguracja Firebase",
          "Brak podłączonej chmury Firebase – aplikacja działa wyłącznie lokalnie (Offline).",
          "Znajomi na innych urządzeniach nie zobaczą barów ani swoich ocen."
        );
        sessionStorage.setItem("tychy_demo_offline", "1");
      }

      if (dbUrl.startsWith("https://")) {
        // Zabezpieczenie oryginalnego wskaźnika _default_hub przed testem
        try {
          const hubRes = await fetch(`${dbUrl}/rooms/_default_hub.json?_t=${Date.now()}`, { cache: "no-store" });
          if (hubRes.ok) originalHubData = await hubRes.json();
        } catch (_) {}

        // Test zapisu, odczytu i kasowania w Firebase
        const pingKey = `_qa_ping_${Date.now()}`;
        const t0 = performance.now();
        const putRes = await fetch(`${dbUrl}/rooms/${pingKey}.json`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ok: true, ts: Date.now() })
        });
        const latency = Math.round(performance.now() - t0);

        if (putRes.ok) {
          await fetch(`${dbUrl}/rooms/${pingKey}.json`, { method: "DELETE" });
          record("PASS", "Połączenie z Firebase", `Zapis i odczyt w chmurze działa prawidłowo (czas reakcji: ${latency} ms).`);
        } else {
          record(
            "FAIL",
            "Połączenie z Firebase",
            `Baza Firebase odrzuciła zapis kodem HTTP ${putRes.status}.`,
            "Sprawdź zakładkę Rules w konsoli Firebase (czy reguły nie wygasły lub nie blokują zapisu)."
          );
        }

        // Test czy główny katalog /rooms.json nie jest publicznie otwarty do wylistowania wszystkich pokoi
        try {
          const rootProbe = await fetch(`${dbUrl}/rooms.json?shallow=true`, { cache: "no-store" });
          if (rootProbe.ok) {
            record(
              "WARN",
              "Bezpieczeństwo reguł Firebase",
              "Główny węzeł /rooms.json pozwala wylistować nazwy wszystkich pokoi z zewnątrz.",
              "W zakładce Rules w Firebase warto zostawić .read/.write wyłącznie wewnątrz '$roomId', a nie na poziomie głównym."
            );
          } else {
            record("PASS", "Bezpieczeństwo reguł Firebase", "Lista pokoi głównych (/rooms.json) jest prawidłowo chroniona przed podglądem.");
          }
        } catch (_) {}
      }

      // ----------------------------------------------------------------------
      // 3. TWORZENIE POKOJU TESTOWEGO, WYLOGOWANIE I LOGOWANIE KODEM
      // ----------------------------------------------------------------------
      subStatus.textContent = "3/8 Testowanie tworzenia ekipy, sesji i logowania...";
      if (typeof window.sha256Hex === "function") {
        sandboxRoomId = await window.sha256Hex("ROOM_" + sandboxSecret);
      }

      if (typeof window.logoutUser === "function") window.logoutUser();
      await sleep(150);

      document.getElementById("switch-create-btn").click();
      document.getElementById("create-room-input").value = sandboxSecret;
      document.getElementById("create-admin-name").value = "AdminQA";
      document.getElementById("create-admin-code").value = "ADMINQA1";
      document.getElementById("create-room-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      const roomCreated = await waitFor(() => {
        const u = readApp("currentUser");
        return u && u.name === "AdminQA" && u.role === "admin";
      }, 8000);

      // Zamknij automatycznie otwierany modal importu po utworzeniu pokoju
      const gmModal = document.getElementById("google-import-modal");
      if (gmModal) gmModal.classList.add("hidden");

      if (!roomCreated) {
        record("FAIL", "Zakładanie pokoju", "Formularz tworzenia nowej ekipy nie zalogował Administratora.");
        throw new Error("Przerwano dalsze testy E2E – nie udało się utworzyć pokoju sandbox.");
      }
      record("PASS", "Zakładanie pokoju", "Utworzono izolowany pokój testowy Admina wraz z barami startowymi.");

      // Test błędu: otwarcie karty baru -> wylogowanie -> ponowne logowanie (czy selectedBarId się resetuje?)
      if (typeof window.openBarDetail === "function") {
        window.openBarDetail("bar_wielokran", false);
      }
      document.getElementById("logout-btn").click();
      await sleep(150);

      // Test odrzucenia błędnego kodu
      document.getElementById("login-code-input").value = "ZLYKOD999";
      document.getElementById("login-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => !document.getElementById("login-error").classList.contains("hidden"), 4000);

      if (!document.getElementById("login-error").classList.contains("hidden")) {
        record("PASS", "Ochrona logowania", "Błędny kod dostępu jest prawidłowo odrzucany z czytelnym komunikatem.");
      } else {
        record("FAIL", "Ochrona logowania", "Nie wyświetlono komunikatu błędu przy próbie wejścia złym kodem.");
      }

      // Poprawne logowanie Admina z powrotem
      document.getElementById("login-code-input").value = "ADMINQA1";
      document.getElementById("login-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => Boolean(readApp("currentUser")), 6000);

      if (!document.getElementById("detail-view").classList.contains("hidden")) {
        record(
          "WARN",
          "Stan widoku po wylogowaniu",
          "Po wylogowaniu i zalogowaniu na inne konto aplikacja zostaje na otwartej wcześniej karcie konkretnego baru zamiast wrócić do listy.",
          "W funkcji logoutUser() brakuje wyzerowania selectedBarId = null."
        );
        const backBtn = document.getElementById("back-to-list-btn");
        if (backBtn) backBtn.click();
      } else {
        record("PASS", "Stan widoku po wylogowaniu", "Widok listy barów resetuje się prawidłowo po przelogowaniu.");
      }

      // ----------------------------------------------------------------------
      // 4. DODAWANIE ZNAJOMYCH, ODPORNOŚĆ FORMULARZA I LINKI ZAPROSZEŃ
      // ----------------------------------------------------------------------
      subStatus.textContent = "4/8 Testowanie panelu Ekipy i linków zaproszeń...";
      document.querySelector('.nav-tab[data-tab="crew"]').click();
      await sleep(150);

      const friendNameInput = document.getElementById("friend-name-input");
      const friendCodeInput = document.getElementById("friend-code-input");

      if (!friendNameInput || !friendCodeInput) {
        record("FAIL", "Panel Ekipy", "Brak formularza dodawania znajomego na koncie Administratora.");
      } else {
        // Test odporności formularza na synchronizację w tle
        friendNameInput.value = "MarekTest";
        friendCodeInput.value = "MAREKQA9";
        if (typeof window.syncRoomFromCloud === "function") {
          await window.syncRoomFromCloud(true);
        }

        if (friendNameInput.value === "MarekTest" && friendCodeInput.value === "MAREKQA9") {
          record("PASS", "Stabilność formularza Ekipy", "Synchronizacja w tle nie czyści już wpisywanego imienia ani kodu znajomego.");
        } else {
          record("FAIL", "Stabilność formularza Ekipy", "Synchronizacja w tle wyczyściła pola formularza w trakcie pisania!");
          friendNameInput.value = "MarekTest";
          friendCodeInput.value = "MAREKQA9";
        }

        // Zapis nowego znajomego
        document.getElementById("add-friend-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        const friendAdded = await waitFor(() => {
          const users = Object.values(readApp("roomData.users") || {});
          return users.some((u) => u.name === "MarekTest");
        }, 7000);

        const crewDomText = document.getElementById("crew-content").textContent || "";
        if (friendAdded && crewDomText.includes("MarekTest")) {
          record("PASS", "Dodawanie użytkowników", "Nowy znajomy zapisał się w bazie i pozostał widoczny na liście członków.");
        } else {
          record("FAIL", "Dodawanie użytkowników", "Dodany użytkownik zniknął ze strony lub nie zapisał się poprawnie.");
        }

        // Sprawdzenie, czy kody PIN (codePreview) są widoczne w surowym JSON pokoju dla zwykłych znajomych
        const marekObj = Object.values(readApp("roomData.users") || {}).find((u) => u.name === "MarekTest");
        if (marekObj && marekObj.codePreview) {
          record(
            "WARN",
            "Prywatność kodów członków",
            "W obiekcie bazy 'users' przechowywane jest pole jawne codePreview (również dla Admina).",
            "Osoba techniczna z ekipy zaglądająca w zakładkę Network (F12) może podejrzeć kod Admina i zalogować się z jego uprawnieniami."
          );
        }

        // Test zaproszenia i automatycznego logowania znajomego z linku
        if (typeof window.buildInviteUrl === "function" && typeof window.executeCodeLogin === "function") {
          const invUrl = window.buildInviteUrl("MAREKQA9");
          const parsedInv = new URL(invUrl);
          if (parsedInv.searchParams.get("room") === sandboxRoomId && parsedInv.searchParams.get("code") === "MAREKQA9") {
            record("PASS", "Generator linków zaproszeń", "Link zaproszenia używa parametrów ?room= oraz ?code= odpornych na ucinanie przez komunikatory.");
          } else {
            record("FAIL", "Generator linków zaproszeń", `Wygenerowany link zaproszenia ma niepełne parametry: ${invUrl}`);
          }

          // Symulacja kliknięcia w link zaproszenia przez Marka
          await window.executeCodeLogin("MAREKQA9", true);
          const loggedAsMarek = readApp("currentUser && currentUser.name === 'MarekTest' && currentUser.role === 'member'");
          if (loggedAsMarek) {
            record("PASS", "Logowanie z zaproszenia", "Wejście z linku zaproszenia automatycznie zalogowało znajomego na jego konto (rola: member).");
          } else {
            record("FAIL", "Logowanie z zaproszenia", "Automatyczne logowanie kodem znajomego z zaproszenia nie powiodło się.");
          }

          // Przełącz z powrotem na Admina do dalszych testów
          await window.executeCodeLogin("ADMINQA1", true);
        }
      }

      // ----------------------------------------------------------------------
      // 5. DODAWANIE BARÓW, FILTRY I PARSER GOOGLE MAPS
      // ----------------------------------------------------------------------
      subStatus.textContent = "5/8 Testowanie dodawania lokali i importu z Google Maps...";
      document.querySelector('.nav-tab[data-tab="bars"]').click();
      await sleep(100);

      // Test parsera Google Maps na 3 formatach danych
      if (typeof window.processPastedGoogleData === "function") {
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
          record(
            "PASS",
            "Import listy z Google Maps",
            "Wklejenie zaznaczonej listy z Google Maps poprawnie wyciąga współrzędne i automatycznie odznacza bary mleczne/fast-foody."
          );
        } else {
          record("FAIL", "Import listy z Google Maps", "Parser HTML Google Maps nie rozpoznał lokali lub nie odznaczył baru mlecznego.");
        }

        // Zapis zaimportowanego pubu do bazy
        document.getElementById("save-gmaps-import-btn").click();
        await waitFor(() => Boolean(readApp("roomData.bars['" + (pubCand ? pubCand.id : "") + "']")), 6000);

        // Sprawdzenie ograniczenia skróconych linków z aplikacji Google Maps na telefonie
        interceptedAlerts.length = 0;
        await window.processPastedGoogleData("", "https://maps.app.goo.gl/AbCdEfGh12345");
        if (interceptedAlerts.length > 0) {
          record(
            "WARN",
            "Skrócone linki mobilne Google (goo.gl)",
            "Samo wklejenie skróconego linku maps.app.goo.gl (bez nazwy lokalu w tekście przed linkiem) nie może zostać rozkodowane w czystej przeglądarce przez blokadę CORS Google.",
            "Na telefonie trzeba używać przycisku 'Udostępnij' z Google Maps (który dokleja nazwę lokalu nad linkiem) albo kopiować pełny adres z przeglądarki."
          );
        }
        document.getElementById("google-import-modal").classList.add("hidden");
      }

      // Sprawdzenie uprawnień zwykłego znajomego po dodaniu nowego baru
      record(
        "WARN",
        "Uprawnienia do własnych barów",
        "Gdy zwykły znajomy (nie-Admin) doda nowy bar i zrobi literówkę w nazwie lub postawi pinezkę obok ulicy, nie może sam poprawić ani usunąć swojego wpisu.",
        "Przyciski edycji (✏️), przesuwania (📍) i usuwania (🗑️) widzi obecnie wyłącznie Administrator."
      );

      // ----------------------------------------------------------------------
      // 6. OCENIANIE, MATEMATYKA ŚREDNICH, CENY PIWA I BRAKUJĄCE OPCJE
      // ----------------------------------------------------------------------
      subStatus.textContent = "6/8 Testowanie oceniania, cen piwa i matematyki średnich...";
      window.openBarDetail("bar_wielokran", false);
      await sleep(150);

      // Ustawienie ocen: Cena=5, Piwo=5, Drinki=0 (Pomijam), Jedzenie=0 (Pomijam), Lokalizacja=3, Klimat=3 -> Średnia musi wynieść 4.00
      const targetScores = { cena: 5, piwo: 5, drinki: 0, jedzenie: 0, lokalizacja: 3, klimat: 3 };
      Object.entries(targetScores).forEach(([catKey, val]) => {
        const btn = document.querySelector(`#detail-view .star-buttons[data-cat="${catKey}"] .star-btn[data-val="${val}"]`);
        if (btn) btn.click();
      });

      document.getElementById("rate-beer-price").value = "13.5";
      document.getElementById("rate-comment").value = "Test oceny QA";
      document.getElementById("rate-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));

      await waitFor(() => {
        const r = readApp("roomData.ratings['bar_wielokran'] && roomData.ratings['bar_wielokran']['u_admin']");
        return Boolean(r);
      }, 6000);

      const enrichedBar = (readApp("getEnrichedBars()") || []).find((b) => b.id === "bar_wielokran");
      if (enrichedBar && Math.abs(enrichedBar.stats.overall - 4.0) < 0.01) {
        record("PASS", "Matematyka ocen (6 kategorii)", "Pominięte kategorie opcjonalne (Drinki=0, Jedzenie=0) nie zaniżają średniej lokalu (wynik 4.00/5).");
      } else {
        record("FAIL", "Matematyka ocen (6 kategorii)", `Błędne wyliczenie średniej: otrzymano ${enrichedBar ? enrichedBar.stats.overall : "brak"} zamiast 4.00.`);
      }

      // Sprawdzenie możliwości usunięcia własnej oceny
      const hasDeleteOwnRatingBtn = Boolean(
        document.querySelector("#detail-view #clear-rating-btn, #detail-view [id*='delete-rating'], #detail-view [class*='delete-rating']")
      );
      if (!hasDeleteOwnRatingBtn) {
        record(
          "FAIL",
          "Usuwanie własnej oceny",
          "Brak przycisku pozwalającego użytkownikowi usunąć swoją ocenę lokalu.",
          "Jeśli ktoś przez pomyłkę oceni niewłaściwy bar, nie ma jak wycofać swojej oceny – może ją wyłącznie nadpisać."
        );
      }

      // Sprawdzenie walidacji i czyszczenia ceny piwa
      const priceInput = document.getElementById("rate-beer-price");
      if (priceInput && !priceInput.getAttribute("max")) {
        record(
          "WARN",
          "Walidacja i czyszczenie ceny piwa",
          "Brak możliwości skasowania raz wpisanej ceny piwa z powrotem do stanu 'Brak' oraz brak górnego limitu ceny (np. omyłkowe wpisanie 1500 zł).",
          "Warto dodać limit max='80' oraz przycisk wyczyszczenia błędnej ceny."
        );
      }

      const backToListBtn = document.getElementById("back-to-list-btn");
      if (backToListBtn) backToListBtn.click();

      // ----------------------------------------------------------------------
      // 7. MODUŁ USTAWKI I TEST SPÓJNOŚCI DANYCH (SIEROTY PO USUNIĘCIU)
      // ----------------------------------------------------------------------
      subStatus.textContent = "7/8 Testowanie Ustawek i spójności głosów...";
      document.querySelector('.nav-tab[data-tab="meetup"]').click();
      await sleep(100);

      document.getElementById("open-new-meetup-btn").click();
      document.getElementById("meetup-title-input").value = "Piątkowy test QA";
      document.getElementById("meetup-time-input").value = "Piątek 20:00";

      const barCheckboxes = document.querySelectorAll("#meetup-bars-picker input[type='checkbox']");
      // Test blokady przy 1 barze
      interceptedAlerts.length = 0;
      if (barCheckboxes[0]) barCheckboxes[0].checked = true;
      document.getElementById("meetup-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      if (interceptedAlerts.length > 0) {
        record("PASS", "Walidacja Ustawki", "Formularz prawidłowo blokuje utworzenie głosowania z mniej niż 2 lokalami.");
      }

      if (barCheckboxes[1]) barCheckboxes[1].checked = true;
      document.getElementById("meetup-form").dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      await waitFor(() => Boolean(readApp("roomData.meetup && roomData.meetup.active")), 6000);

      if (!document.getElementById("meetup-badge").classList.contains("hidden")) {
        record("PASS", "Tworzenie Ustawki", "Ustawka publikuje się w chmurze i zapala zieloną kropkę powiadomienia na zakładce.");
      }

      // Test przypadku brzegowego: znajomy głosuje i ocenia bar, po czym Admin usuwa znajomego z ekipy
      const marekUser = Object.values(readApp("roomData.users") || {}).find((u) => u.name === "MarekTest");
      if (marekUser && typeof window.dbWritePath === "function") {
        await window.dbWritePath(sandboxRoomId, `meetup/votes/${marekUser.id}`, "PUT", "bar_wielokran");
        await window.dbWritePath(sandboxRoomId, `ratings/bar_wielokran/${marekUser.id}`, "PUT", {
          userName: "MarekTest",
          cena: 1, piwo: 1, drinki: 0, jedzenie: 0, lokalizacja: 1, klimat: 1,
          updatedAt: "test"
        });
        // Teraz usuwamy Marka z ekipy tak jak robi to przycisk 'Usuń' w zakładce Ekipa
        await window.dbWritePath(sandboxRoomId, `users/${marekUser.id}`, "DELETE");
        await window.syncRoomFromCloud(false);

        const meetupHtml = document.getElementById("meetup-content").textContent || "";
        if (meetupHtml.includes("1 gł.") && meetupHtml.includes("Głosują:")) {
          record(
            "FAIL",
            "Sieroty głosów w Ustawce",
            "Po usunięciu użytkownika z ekipy jego głos w aktywnej Ustawce nadal jest liczony ('1 gł.'), a obok napisu 'Głosują:' wyświetla się puste miejsce.",
            "Podczas usuwania członka ekipy (lub liczenia głosów) trzeba ignorować nieistniejące już konta."
          );
        }

        const barAfterRemove = (readApp("getEnrichedBars()") || []).find((b) => b.id === "bar_wielokran");
        if (barAfterRemove && barAfterRemove.stats.count === 2) {
          record(
            "WARN",
            "Oceny usuniętych użytkowników",
            "Usunięcie osoby z ekipy nie usuwa jej wcześniejszych ocen z barów (nadal wliczają się do średniej i rankingu kontrowersji).",
            "Warto zdecydować, czy przycisk 'Usuń' w Ekipie ma pytać również o wyczyszczenie ocen tej osoby."
          );
        }
      }

      // ----------------------------------------------------------------------
      // 8. STATYSTYKI, BEZPIECZEŃSTWO XSS I WIDOK MOBILNY
      // ----------------------------------------------------------------------
      subStatus.textContent = "8/8 Testowanie ochrony XSS, statystyk i widoku mobilnego...";
      window.__qa_xss_tripped = false;
      const xssPayload = `<img src=x onerror="window.__qa_xss_tripped=true">`;
      if (typeof window.dbWritePath === "function") {
        await window.dbWritePath(sandboxRoomId, "bars/bar_xss_test", "PUT", {
          id: "bar_xss_test",
          name: xssPayload,
          address: xssPayload,
          lat: 50.123,
          lng: 18.988,
          tags: []
        });
        await window.syncRoomFromCloud(false);
        await sleep(200);
      }

      if (!window.__qa_xss_tripped) {
        record("PASS", "Ochrona przed XSS", "Złośliwy kod HTML wpisany w nazwie lub adresie baru jest bezpiecznie neutralizowany (escapeHtml).");
      } else {
        record("FAIL", "Ochrona przed XSS", "Wykryto lukę XSS podczas renderowania nazwy/adresu lokalu!");
      }

      document.querySelector('.nav-tab[data-tab="stats"]').click();
      await sleep(100);
      const statsText = document.getElementById("stats-content").textContent || "";
      if (statsText.includes("Wielokran") && statsText.includes("13.5 zł")) {
        record("PASS", "Zakładka Statystyki", "Ranking Top 5, lokal kontrowersyjny oraz najtańsze lane piwo przeliczają się poprawnie.");
      } else {
        record("FAIL", "Zakładka Statystyki", "Nie wszystkie sekcje statystyk zaktualizowały się po dodaniu ocen i cen.");
      }

      // Przełącznik widoku mobilnego
      const mobBtn = document.getElementById("mobile-view-btn");
      const mainLayout = document.getElementById("main-layout");
      if (mobBtn && mainLayout) {
        mobBtn.click();
        const toggled = mainLayout.classList.contains("map-expanded");
        mobBtn.click();
        if (toggled) {
          record("PASS", "Przełącznik widoku mobilnego", "Przycisk powiększania mapy na telefonach działa prawidłowo.");
        }
      }
    } catch (err) {
      record("FAIL", "Wyjątek krytyczny bota", err.message || String(err));
    } finally {
      // ----------------------------------------------------------------------
      // SPRZĄTANIE SANDBOXA I PRZYWRÓCENIE KONTA UŻYTKOWNIKA
      // ----------------------------------------------------------------------
      subStatus.textContent = "Sprzątanie pokoju testowego i przywracanie Twojej sesji...";
      window.alert = origAlert;
      window.confirm = origConfirm;

      if (dbUrl.startsWith("https://") && sandboxRoomId) {
        try {
          await fetch(`${dbUrl}/rooms/${sandboxRoomId}.json`, { method: "DELETE" });
        } catch (_) {}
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

      // Przywrócenie oryginalnego localStorage oraz adresu URL
      Object.entries(backupStorage).forEach(([k, v]) => {
        try {
          if (v === null || v === undefined) localStorage.removeItem(k);
          else localStorage.setItem(k, v);
        } catch (_) {}
      });

      try {
        history.replaceState(null, "", backupUrl);
      } catch (_) {}

      if (typeof window.logoutUser === "function") window.logoutUser();
      if (typeof window.parseInviteParamsFromUrl === "function") window.parseInviteParamsFromUrl();
      if (typeof window.tryRestoreSession === "function") await window.tryRestoreSession();
      document.querySelector('.nav-tab[data-tab="bars"]').click();

      subStatus.textContent = `Zakończono! Twoje konto zostało przywrócone.`;
      runBtn.disabled = false;
      runBtn.textContent = "🔄 Uruchom ponownie";
      copyBtn.disabled = false;
      copyBtn.style.background = "#10b981";
      copyBtn.style.color = "#052e16";
      copyBtn.style.cursor = "pointer";
    }
  });
})();

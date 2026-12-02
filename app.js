// ============================================================================
// KONFIGURACJA (WKLEJ TUTAJ SWÓJ ADRES DARMOWEJ BAZY FIREBASE SPARK)
// ============================================================================
const CONFIG = {
  // Wklej swój adres URL z Firebase Realtime Database (bez ukośnika na końcu):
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

// Wykrywanie fast-foodów, barów mlecznych i kawiarni, aby łatwo je odznaczyć jednym kliknięciem
const DAYTIME_OR_FASTFOOD_RE =
  /\b(mleczn\w*|stołówk\w*|stolowk\w*|obiad\w*\s+domow\w*|cukierni\w*|piekarni\w*|lodziarni\w*|kawiarni\w*|herbaciarni\w*|mcdonald\w*|kfc|burger\s+king|subway|max\s+premium|starbucks|costa\s+coffee|żabka|zabka|apteka|sklep|hotel\b)\b/i;

const STRICT_BAR_CAT_RE =
  /\b(pub|bar|browar|piwiarni\w*|wielokran|taproom|klub|kręgielni\w*|kregielni\w*|bilard\w*|koktajl\w*|cocktail\w*|winiarni\w*|ogródek|ogrodek)\b/i;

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
let pinPickMode = null;
let pendingCoords = null;
let movingBarId = null;
let syncIntervalId = null;
let googleImportCandidates = [];

// ============================================================================
// INICJALIZACJA
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  injectExtraStyles();
  parseUrlHashParams();
  initMap();
  injectSingleBarGooglePaste();
  buildGoogleImportModal();
  injectTopbarGoogleButton();
  renderTagFilterChips();
  bindEvents();
  checkDbSetupUI();
  await tryRestoreSession();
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
  `;
  document.head.appendChild(style);
}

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
// MAGICZNY IMPORT PROSTO Z GOOGLE MAPS (CTRL+C -> CTRL+V / ZBIERACZ / KML)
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

// Generuje bezpieczny skrypt zakładki (bez .innerHTML, w 100% zgodny z polityką CSP Google Maps)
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
      stat.textContent="Zebrano już: "+store.size+" lokali. Możesz przewinąć listę lub wpisać kolejne hasło w Google Maps (np. puby Tychy, restauracje Tychy) – licznik sam zbiera wszystko na bieżąco!";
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
        <strong>Krok 2: Skopiuj listę lokali z Google Maps (wybierz wygodniejszy sposób)</strong>
        <p class="muted small-text">
          • <strong>Bez instalacji (myszką):</strong> Przewiń boczną listę wyników w Google Maps w dół, zaznacz ją myszką od góry do dołu i wciśnij <code>Ctrl + C</code>.<br/>
          • <strong>Automat 1-klik (zbiera 100+ miejsc naraz):</strong> Przeciągnij ten przycisk na pasek zakładek u góry przeglądarki:
          <a id="gmaps-bookmarklet-link" class="bookmarklet-pill" title="Przeciągnij mnie na pasek zakładek!">🍺 Zbieracz Google Maps</a>
          i kliknij go będąc na karcie Google Maps.
        </p>
      </div>

      <div id="gmaps-paste-zone" class="gmaps-dropzone" tabindex="0">
        <div style="font-size:1.35rem; margin-bottom:4px;">📋 Kliknij tutaj i wciśnij <strong>Ctrl + V</strong></div>
        <p class="muted small-text" style="margin-bottom:8px;">
          Możesz wkleić zaznaczoną listę z Google Maps, paczkę ze Zbieracza, pojedyncze linki lub wgrać plik <code>.kml</code> z Google Moje Mapy.
        </p>
        <div style="display:flex; gap:6px; justify-content:center; flex-wrap:wrap;">
          <button type="button" id="read-clipboard-btn" class="btn-primary small">📋 Wklej ze schowka jednym kliknięciem</button>
          <button type="button" id="upload-kml-btn" class="btn-secondary small">📁 Wgraj plik .KML / .GeoJSON</button>
        </div>
        <input type="file" id="gmaps-file-input" accept=".kml,.json,.geojson" class="hidden" />
      </div>

      <!-- Sekcja podglądu wykrytych lokali przed zapisem -->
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

  // Ustawienie bezpiecznego linku Bookmarkletu
  const bmLink = document.getElementById("gmaps-bookmarklet-link");
  bmLink.href = createGoogleMapsCollectorHref();
  bmLink.addEventListener("click", (e) => {
    e.preventDefault();
    alert("Chwyć ten pomarańczowy przycisk lewym przyciskiem myszy i przeciągnij go na górny pasek zakładek przeglądarki (Ctrl+Shift+B pokazuje pasek). Następnie kliknij go będąc na otwartej karcie Google Maps!");
  });

  const closeModal = () => modal.classList.add("hidden");
  document.getElementById("close-gmaps-modal-top").addEventListener("click", closeModal);
  document.getElementById("close-gmaps-modal-btn").addEventListener("click", closeModal);

  // Obsługa Ctrl+V (zarówno w polu, jak i w całym otwartym oknie importu)
  window.addEventListener("paste", async (e) => {
    if (modal.classList.contains("hidden")) return;
    if (document.activeElement && document.activeElement.id === "gmaps-preview-filter") return;
    e.preventDefault();
    const htmlData = e.clipboardData ? e.clipboardData.getData("text/html") : "";
    const textData = e.clipboardData ? e.clipboardData.getData("text/plain") : "";
    await processPastedGoogleData(htmlData, textData);
  });

  // Obsługa przycisku "Wklej ze schowka" (Clipboard API z obsługą text/html oraz text/plain)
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
      alert("Przeglądarka poprosiła o skrót klawiaturowy – kliknij w ramkę i wciśnij na klawiaturze Ctrl + V.");
      return;
    }

    await processPastedGoogleData(htmlText, plainText);
  });

  // Wgrywanie pliku .kml / .geojson
  document.getElementById("upload-kml-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    document.getElementById("gmaps-file-input").click();
  });
  document.getElementById("gmaps-file-input").addEventListener("change", handleGoogleFileUpload);

  // Przyciski masowego zaznaczania w podglądzie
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

  // Zapis wybranych lokali z Google Maps do wspólnej bazy Firebase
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
        patchPayload[c.id] = {
          id: c.id,
          name: c.name,
          address: c.address || "Tychy",
          lat: c.lat,
          lng: c.lng,
          tags: c.tags || [],
          addedBy: currentUser ? currentUser.name : "Google Maps"
        };
      });

      await dbWritePath(activeRoomId, "bars", "PATCH", patchPayload);
      modal.classList.add("hidden");
      googleImportCandidates = [];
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
  document.getElementById("gmaps-preview-section").classList.add("hidden");
  document.getElementById("save-gmaps-import-btn").classList.add("hidden");
  document.getElementById("gmaps-preview-filter").value = "";
  document.getElementById("google-import-modal").classList.remove("hidden");
}

// Przetwarza dowolne dane wklejone z Google Maps (JSON Zbieracza, zaznaczony HTML listy lub linki)
async function processPastedGoogleData(htmlText, plainText) {
  const rawItems = [];

  // 1. Dane ze Zbieracza 1-klik (JSON)
  if (plainText && plainText.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(plainText.trim());
      if (parsed && parsed.source === "gmaps_collector" && Array.isArray(parsed.items)) {
        rawItems.push(...parsed.items);
      }
    } catch (_) {
      // To nie JSON – przejdź dalej
    }
  }

  // 2. Zaznaczony myszką fragment strony Google Maps (schowek HTML z linkami /maps/place/ i !3d!4d)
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

    // Jeśli pierwszy zaznaczony myszką kafelek złapał tytuł bez poprzedzającego znacznika <a>, dociągnij jego GPS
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

  // 3. Wklejone linki z paska przeglądarki lub z przycisku „Udostępnij” w telefonie
  if (rawItems.length === 0 && plainText) {
    const lines = plainText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const urlRegex = /https?:\/\/[^\s]+/g;
    const urls = plainText.match(urlRegex) || [];

    for (const u of urls) {
      const coords = extractCoordsFromGoogleUrl(u);
      const name = extractNameFromGoogleUrl(u);
      if (coords && name) {
        rawItems.push({ name, address: "Tychy", category: "", lat: coords.lat, lng: coords.lng });
      } else if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(u)) {
        // W aplikacji mobilnej Google Maps na Androidzie przed skróconym linkiem znajduje się nazwa lokalu
        const nonUrlLine = lines.find((l) => !l.startsWith("http"));
        if (nonUrlLine) {
          const geocoded = await geocodeNameInTychy(nonUrlLine);
          if (geocoded) rawItems.push(geocoded);
        }
      }
    }
  }

  if (rawItems.length === 0) {
    alert(
      "Nie wykryto lokali z Google Maps w schowku.\n\n" +
      "Upewnij się, że na stronie Google Maps zaznaczyłeś myszką boczną listę wyników (Ctrl+C) albo użyłeś pomarańczowego przycisku „Zbieracz Google Maps”."
    );
    return;
  }

  ingestGoogleCandidates(rawItems);
}

function extractCoordsFromGoogleUrl(url) {
  const re3d = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/g;
  let m;
  let last = null;
  while ((m = re3d.exec(url)) !== null) {
    last = m;
  }
  if (last) {
    return { lat: Number(last[1]), lng: Number(last[2]) };
  }

  const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (atMatch) {
    return { lat: Number(atMatch[1]), lng: Number(atMatch[2]) };
  }

  const qMatch = url.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (qMatch) {
    return { lat: Number(qMatch[1]), lng: Number(qMatch[2]) };
  }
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

  // Zachowaj wcześniej wklejone pozycje z otwartego okna (można wklejać kilka razy pod rząd!)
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

    const distKm =
      Math.hypot(
        (lat - CONFIG.TYCHY_CENTER[0]) * 111.32,
        (lng - CONFIG.TYCHY_CENTER[1]) * 71.5
      );
    const inTychy = distKm <= 9.5;

    const catText = String(item.category || "").trim();
    const fullCheck = `${name} ${catText}`;
    const isFastFoodOrCafe = DAYTIME_OR_FASTFOOD_RE.test(fullCheck) && !STRICT_BAR_CAT_RE.test(fullCheck);
    const isStrictBar = STRICT_BAR_CAT_RE.test(fullCheck);

    const cleanSlug = name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 14);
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
    listEl.innerHTML = `<p class="muted" style="padding:10px;">Brak pozycji pasujących do wyszukiwania (lub wszystkie wklejone lokale masz już na mapie).</p>`;
    return;
  }

  listEl.innerHTML = visible.map((c) => {
    const badges = [];
    if (c.category) badges.push(escapeHtml(c.category));
    if (!c.inTychy) badges.push("⚠️ Poza Tychami");
    else if (c.isFastFoodOrCafe) badges.push("☕ Kawiarnia / Fast-food");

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

// Wsparcie wklejania pojedynczego linku Google Maps również w ręcznym oknie „Dodaj bar”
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
      msgEl.textContent = "Skopiuj pełny link z paska przeglądarki Google Maps (zawiera współrzędne) lub wpisz nazwę niżej i kliknij 🔍 Szukaj.";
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
// KOMUNIKACJA Z BAZĄ (FIREBASE REST LUB TRYB LOKALNY)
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
    const url = `${getEffectiveDbUrl()}/rooms/${roomId}${cleanSub ? "/" + cleanSub : ""}.json`;
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (method !== "DELETE") opts.body = JSON.stringify(payload);
    const res = await fetch(url, opts);
    if (!res.ok) throw new Error(`Błąd zapisu (${res.status})`);
    return;
  }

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
    updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} lokali`);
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
  updateStatus(`${modeIcon} • ${Object.keys(roomData.bars).length} lokali`);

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
    text || "🎯 Kliknij miejsce na mapie Tychów, aby postawić lokal.";
  banner.classList.remove("hidden");
  document.getElementById("map").style.cursor = "crosshair";
}

function bindEvents() {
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
      openGoogleImportModal();
    } catch (err) {
      errEl.textContent = err.message || "Nie udało się utworzyć bazy – sprawdź adres URL i Reguły Firebase.";
      errEl.classList.remove("hidden");
    }
  });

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
  document.getElementById("sort-select").addEventListener("change", renderBarsTab);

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
    : "➕ Dodaj pojedynczy lokal (lub użyj 📍 Import z Google)";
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

  // Przycisk wskazania palcem na mapie wewnątrz modala
  if (!document.getElementById("pick-on-map-helper-btn")) {
    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.id = "pick-on-map-helper-btn";
    pickBtn.className = "btn-secondary small";
    pickBtn.textContent = "🎯 Lub kliknij punkt na mapie";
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
    alert("Nie znaleziono – wklej wyżej link z Google Maps albo kliknij „🎯 Lub kliknij punkt na mapie”.");
  }
  btn.textContent = "🔍 Szukaj";
}

async function handleSaveBarForm(e) {
  e.preventDefault();
  if (!pendingCoords) {
    // Spróbuj automatycznie znaleźć po wpisanej nazwie/adresie w Tychach
    const fallbackQuery =
      document.getElementById("bar-address-input").value.trim() ||
      document.getElementById("bar-name-input").value.trim();
    const autoGeo = await geocodeNameInTychy(fallbackQuery);
    if (autoGeo) {
      pendingCoords = { lat: autoGeo.lat, lng: autoGeo.lng };
    } else {
      alert("Wklej link z Google Maps lub kliknij przycisk „🎯 Lub kliknij punkt na mapie”.");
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
  const totalInDb = Object.keys(roomData.bars || {}).length;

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

  const listEl = document.getElementById("bar-list");

  const importCallout = totalInDb <= 20
    ? `
      <div class="card-box" style="border-color:var(--accent); background:rgba(245,158,11,0.08);">
        <strong>📍 Dodaj wszystkie ulubione miejsca prosto z Google Maps</strong>
        <p class="muted small-text">Zaznacz listę barów i restauracji w Google Maps (<code>Ctrl+C</code> ➔ <code>Ctrl+V</code>) lub użyj Zbieracza 1-klik, aby w 15 sekund wrzucić tu 50–100+ lokali:</p>
        <button type="button" id="sidebar-gmaps-import-btn" class="btn-primary small full-width">📍 Otwórz szybki import z Google Maps</button>
      </div>
    `
    : "";

  if (bars.length === 0) {
    listEl.innerHTML = `
      ${importCallout}
      <div style="padding:14px; text-align:center;">
        <p class="muted" style="margin-bottom:10px;">Brak lokali spełniających wybrane filtry.</p>
        <button id="empty-gmaps-btn" class="btn-primary small">📍 Importuj z Google Maps</button>
      </div>
    `;
    const b1 = listEl.querySelector("#sidebar-gmaps-import-btn");
    if (b1) b1.addEventListener("click", openGoogleImportModal);
    document.getElementById("empty-gmaps-btn").addEventListener("click", openGoogleImportModal);
    return;
  }

  listEl.innerHTML = importCallout + bars.map((bar) => {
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

  const b1 = listEl.querySelector("#sidebar-gmaps-import-btn");
  if (b1) b1.addEventListener("click", openGoogleImportModal);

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

  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(bar.name + " " + bar.address + " Tychy")}`;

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
        <a href="${gmapsUrl}" target="_blank" rel="noopener" style="color:var(--accent);">Otwórz w Google Maps ↗</a>
      </p>
      ${bar.wishNames.length > 0 ? `<p class="muted small-text" style="margin-top:4px; color:#93c5fd;">📌 Chętni na wyjście: ${escapeHtml(bar.wishNames.join(", "))}</p>` : ""}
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
      <span>🍺 Cena 0,5 l lanego piwa:</span>
      <strong>
        ${bar.numericPrice
          ? `${bar.numericPrice.toFixed(2).replace(".00", "")} zł <span class="muted small-text">(${escapeHtml(bar.beerPriceBy || "ekipa")}, ${escapeHtml(bar.beerPriceDate || "")})</span>`
          : " Jeszcze nie wpisano"}
      </strong>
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
      <strong>Twoja ocena (${escapeHtml(currentUser.name)})</strong>
      ${CATEGORIES.map((c) => renderStarButtons(c, myExisting[c.key])).join("")}

      <div class="rate-field">
        <span>🍺 Zaktualizuj cenę 0,5 l lanego piwa w zł (opcjonalnie)</span>
        <input type="number" step="0.5" min="0" id="rate-beer-price" placeholder="${bar.numericPrice ? "Obecnie: " + bar.numericPrice + " zł" : "np. 14"}" />
      </div>

      <div class="rate-field">
        <span>💬 Komentarz dla znajomych (opcjonalnie)</span>
        <textarea id="rate-comment" rows="2" placeholder="np. Świetne krafty na kranie, dobre jedzenie po 22">${escapeHtml(myExisting.comment || "")}</textarea>
      </div>

      <button type="submit" class="btn-primary full-width">Zapisz moją ocenę</button>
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

  await dbWritePath(activeRoomId, "meetup", "PUT", payload);
  document.getElementById("meetup-modal").classList.add("hidden");
  await syncRoomFromCloud(false);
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
              <strong style="color:var(--green);">${b.numericPrice.toFixed(2).replace(".00", "")} zł</strong>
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
function renderCrewTab() {
  const wrap = document.getElementById("crew-content");
  const isAdmin = currentUser && currentUser.role === "admin";
  const members = Object.values(roomData.users || {});
  const baseLink = buildInviteUrl();

  wrap.innerHTML = `
    <div class="card-box" style="border-color:var(--accent);">
      <h3>📍 Hurtowy import z Google Maps</h3>
      <p class="muted small-text">
        Przerzuć bary, puby i restauracje bezpośrednio z wyszukiwarki Google Maps (zaznaczając listę <code>Ctrl+C</code> ➔ <code>Ctrl+V</code> lub używając Zbieracza 1-klik).
      </p>
      <button type="button" id="crew-gmaps-import-btn" class="btn-primary full-width">📍 Otwórz import z Google Maps</button>
    </div>

    <div class="card-box">
      <h3>👥 Członkowie ekipy (${members.length})</h3>
      <p class="muted small-text">
        ${isAdmin
          ? "Twórz kody dla znajomych i kopiuj gotowe zaproszenia."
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

  document.getElementById("crew-gmaps-import-btn").addEventListener("click", openGoogleImportModal);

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

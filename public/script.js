/* NARL Data Portal — Frontend logic (Supabase-powered, dataset-driven) */
window.NARL = (function () {
  // ---------- Supabase config ----------
  const SUPABASE_URL = "https://fenravzdhdvjiwxofpuj.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlbnJhdnpkaGR2aml3eG9mcHVqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzMjMxNjcsImV4cCI6MjA5NTg5OTE2N30.3ftcX9zLiSB-hVyZ7TgI3B23KU1lGKdEzsbYkj6Gros";
  const DEFAULT_ADMIN_EMAIL = "admin@narl.local";
  const DEFAULT_ADMIN_PASSWORD = "admin123";
  const LOCAL_ADMIN_SESSION_KEY = "narl-local-admin-session";
  const DATASET_KEY = "narl-dataset-v1";
  const UPLOADS_KEY = "narl-uploads-v1";
  let sb = null;
  function getSb() {
    if (!sb && window.supabase?.createClient) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storage: localStorage },
      });
    }
    return sb;
  }
  const isDefaultAdmin = (e, p) => e.toLowerCase() === DEFAULT_ADMIN_EMAIL && p === DEFAULT_ADMIN_PASSWORD;
  function createLocalAdminSession() {
    const s = { user: { email: DEFAULT_ADMIN_EMAIL }, created_at: Date.now() };
    localStorage.setItem(LOCAL_ADMIN_SESSION_KEY, JSON.stringify(s)); return s;
  }
  function getLocalAdminSession() {
    try { const r = localStorage.getItem(LOCAL_ADMIN_SESSION_KEY); return r ? JSON.parse(r) : null; }
    catch { localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY); return null; }
  }
  const clearLocalAdminSession = () => localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);

  // ---------- Toast ----------
  function toast(message, variant = "primary") {
    if (!notifEnabled) return;
    const container = document.getElementById("toastContainer"); if (!container) return;
    const id = "t" + Date.now() + Math.random().toString(36).slice(2, 6);
    const colors = { primary:"bg-primary", success:"bg-success", danger:"bg-danger", warning:"bg-warning text-dark", info:"bg-info text-dark", secondary:"bg-secondary" };
    const safe = String(message ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
    container.insertAdjacentHTML("beforeend", `
      <div id="${id}" class="toast align-items-center text-white ${colors[variant] || colors.primary} border-0" role="alert">
        <div class="d-flex">
          <div class="toast-body">${safe}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
      </div>`);
    const el = document.getElementById(id);
    new bootstrap.Toast(el, { delay: 3500 }).show();
    el.addEventListener("hidden.bs.toast", () => el.remove());
  }

  // ---------- Theme ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("narl-theme", theme);
    const btn = document.getElementById("themeToggle");
    if (btn) btn.innerHTML = theme === "dark" ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    const sw = document.getElementById("darkModeSwitch");
    if (sw) sw.checked = theme === "dark";
  }
  const initTheme = () => applyTheme(localStorage.getItem("narl-theme") || "light");

  function wirePasswordToggle() {
    const toggle = document.getElementById("togglePassword");
    const pwd = document.getElementById("password");
    toggle?.addEventListener("click", () => {
      const isPwd = pwd.type === "password";
      pwd.type = isPwd ? "text" : "password";
      toggle.innerHTML = `<i class="fa-regular fa-eye${isPwd ? "-slash" : ""}"></i>`;
    });
  }

  // ---------- Login / Signup (unchanged behavior) ----------
  function initLogin() {
    initTheme(); wirePasswordToggle();
    const supa = getSb();
    supa?.auth.getSession().then(({ data }) => {
      if (data.session || getLocalAdminSession()) window.location.replace("index.html");
    });
    const form = document.getElementById("loginForm");
    const spinner = document.getElementById("loginSpinner");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      if (!email || password.length < 6) { toast("Enter a valid email and a password of at least 6 characters", "warning"); return; }
      spinner.classList.remove("d-none");
      let error = null;
      try {
        const result = await supa.auth.signInWithPassword({ email, password });
        error = result.error;
        if (error && isDefaultAdmin(email, password)) {
          const signup = await supa.auth.signUp({ email: DEFAULT_ADMIN_EMAIL, password: DEFAULT_ADMIN_PASSWORD, options: { data: { full_name: "NARL Admin" } } });
          if (!signup.error) error = null;
        }
      } catch (err) { error = err; }
      spinner.classList.add("d-none");
      if (error) {
        if (isDefaultAdmin(email, password)) {
          createLocalAdminSession();
          toast("Welcome back! Redirecting…", "success");
          setTimeout(() => window.location.replace("index.html"), 500);
          return;
        }
        toast(friendlyError(error, "Invalid email or password."), "danger"); return;
      }
      toast("Welcome back! Redirecting…", "success");
      setTimeout(() => window.location.replace("index.html"), 500);
    });
  }

  function initSignup() {
    initTheme(); wirePasswordToggle();
    const supa = getSb();
    const form = document.getElementById("signupForm");
    const spinner = document.getElementById("signupSpinner");
    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fullName = document.getElementById("fullName").value.trim().slice(0, 80);
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      if (!fullName || !email || password.length < 6) { toast("Fill all fields. Password must be at least 6 characters.", "warning"); return; }
      spinner.classList.remove("d-none");
      const { data, error } = await supa.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + "/login.html", data: { full_name: fullName } } });
      spinner.classList.add("d-none");
      if (error) { toast(friendlyError(error, "Couldn't create your account. Please try again."), "danger"); return; }
      if (data.session) { toast("Account created! Redirecting…", "success"); setTimeout(() => window.location.replace("index.html"), 500); }
      else { toast("Check your email to confirm your account.", "info"); setTimeout(() => window.location.replace("login.html"), 1500); }
    });
  }

  // ---------- Dataset (driven by uploaded Excel) ----------
  // dataset = { columns:[], rows:[{col:val,...}], dateKey, fileName, sheetName }
  let dataset = null;
  let table = null;
  let chartRefs = {};
  let rowDetailChartRef = null;
  let reportColumnChartRef = null;
  let notifEnabled = true;
  let selectedYear = "all";

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
  }

  // Map backend errors to safe, generic user messages; log details to console only.
  function friendlyError(err, fallback = "Something went wrong. Please try again.") {
    if (err) { try { console.error("[NARL]", err); } catch {} }
    return fallback;
  }

  // Parse many date shapes (Excel "01-04-2024", "2024-04-01", Date obj, Excel serial, etc.)
  function parseRowDate(v) {
    if (v == null || v === "") return null;
    if (v instanceof Date && !isNaN(v)) return v;
    if (typeof v === "number") {
      // Excel serial number (days since 1899-12-30)
      const ms = Math.round((v - 25569) * 86400 * 1000);
      const d = new Date(ms); return isNaN(d) ? null : d;
    }
    const s = String(v).trim();
    // DD-MM-YYYY or DD/MM/YYYY
    let m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
    if (m) {
      let [_, dd, mm, yy] = m; if (yy.length === 2) yy = "20" + yy;
      const d = new Date(+yy, +mm - 1, +dd); return isNaN(d) ? null : d;
    }
    // YYYY-MM-DD
    m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) { const d = new Date(+m[1], +m[2]-1, +m[3]); return isNaN(d) ? null : d; }
    const d = new Date(s); return isNaN(d) ? null : d;
  }
  const pad = n => (n<10?"0":"")+n;
  const toISO = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;

  function detectDateKey(columns, rows) {
    if (!rows.length) return null;
    // Prefer a column named like "date"
    const named = columns.find(c => /date|uploaded|created|received|time/i.test(c));
    if (named && rows.some(r => parseRowDate(r[named]))) return named;
    // Otherwise pick the column with most parseable dates
    let best = null, bestScore = 0;
    for (const c of columns) {
      const score = rows.reduce((a, r) => a + (parseRowDate(r[c]) ? 1 : 0), 0);
      if (score > bestScore) { bestScore = score; best = c; }
    }
    return bestScore > rows.length / 2 ? best : null;
  }

  function detectCategoricalKeys(columns, rows) {
    // Return up to 2 columns with low cardinality (good for pie/doughnut)
    const cands = [];
    for (const c of columns) {
      const vals = new Set(); let nonNum = 0;
      for (const r of rows) {
        const v = r[c]; if (v === "" || v == null) continue;
        vals.add(String(v));
        if (typeof v !== "number" && isNaN(+v)) nonNum++;
      }
      const card = vals.size;
      if (card >= 2 && card <= 12 && nonNum > rows.length * 0.5) cands.push({ c, card });
    }
    cands.sort((a, b) => a.card - b.card);
    return cands.slice(0, 2).map(x => x.c);
  }

  // Locate the EXP TYPE column (case/space insensitive). Falls back to first
  // categorical column when the dataset doesn't use that exact name.
  function getExpTypeKey() {
    const cols = dataset?.columns || [];
    const norm = s => String(s).toLowerCase().replace(/[^a-z]/g, "");
    const exact = cols.find(c => norm(c) === "exptype");
    if (exact) return exact;
    const fuzzy = cols.find(c => /exp.*type|type.*exp/i.test(c));
    if (fuzzy) return fuzzy;
    return detectCategoricalKeys(cols, dataset?.rows || [])[0] || null;
  }
  function getStatusKey() {
    const cols = dataset?.columns || [];
    const s = cols.find(c => /status|state/i.test(c));
    if (s) return s;
    const cats = detectCategoricalKeys(cols, dataset?.rows || []);
    return cats.find(c => c !== getExpTypeKey()) || cats[0] || null;
  }
  function uniqueValues(key) {
    if (!key || !dataset?.rows) return [];
    const s = new Set();
    for (const r of dataset.rows) { const v = r[key]; if (v != null && v !== "") s.add(String(v)); }
    return [...s].sort((a, b) => a.localeCompare(b));
  }

  function saveDataset() {
    if (!dataset) { localStorage.removeItem(DATASET_KEY); return; }
    // Persist the FULL dataset so the user's upload survives reloads, browser
    // restarts and offline use. Only the user's explicit delete removes it.
    const tryStore = (rows) => {
      const payload = JSON.stringify({ ...dataset, rows, savedAt: Date.now() });
      localStorage.setItem(DATASET_KEY, payload);
    };
    try { tryStore(dataset.rows); return; } catch (_) { /* fall through */ }
    // Quota exceeded — progressively shrink instead of silently dropping.
    const tiers = [50000, 25000, 10000, 5000, 2000];
    for (const n of tiers) {
      try { tryStore(dataset.rows.slice(0, n)); return; } catch (_) { /* try smaller */ }
    }
  }
  function loadDataset() {
    try { const r = localStorage.getItem(DATASET_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
  }
  function clearDataset() {
    dataset = null;
    localStorage.removeItem(DATASET_KEY);
  }

  function getRecordDate(row) {
    const byRow = dataset?.dateKey ? parseRowDate(row?.[dataset.dateKey]) : null;
    if (byRow) return byRow;
    const uploadDate = dataset?.uploadedAt || dataset?.createdAt || dataset?.savedAt;
    if (typeof uploadDate === "number" && uploadDate > 10000000000) {
      const d = new Date(uploadDate);
      return isNaN(d) ? null : d;
    }
    return parseRowDate(uploadDate);
  }

  // ---------- KPI counters ----------
  function animateCounter(el, target) {
    el.textContent = Number(target || 0).toLocaleString();
  }
  function updateKPIs() {
    const els = document.querySelectorAll("#section-dashboard .stat-value");
    if (!els.length) return;
    let total = 0, today = 0, month = 0, year = 0;
    if (dataset?.rows?.length) {
      const now = new Date();
      const ymd = toISO(now), ym = ymd.slice(0,7), y = String(now.getFullYear());
      total = dataset.rows.length;
      for (const r of dataset.rows) {
        const d = getRecordDate(r); if (!d) continue;
        const iso = toISO(d);
        if (iso === ymd) today++;
        if (iso.startsWith(ym)) month++;
        if (iso.startsWith(y)) year++;
      }
    }
    const vals = [total, today, month, year];
    els.forEach((el, i) => { el.dataset.count = vals[i] ?? 0; animateCounter(el, vals[i] ?? 0); });
  }

  // ---------- Charts ----------
  const PALETTE = ["#4f46e5","#06b6d4","#8b5cf6","#10b981","#f59e0b","#ec4899","#ef4444","#3b82f6","#14b8a6","#a855f7","#eab308","#f97316"];

  function groupBy(rows, keyFn) {
    const m = new Map();
    for (const r of rows) { const k = keyFn(r); if (k == null) continue; m.set(k, (m.get(k) || 0) + 1); }
    return m;
  }

  // Shared axis/tooltip config for every bar chart. Ensures Y starts at 0,
  // integer ticks, no overlapping X labels, and tooltips show exact counts.
  function barScales(horizontal, maxVal) {
    const valueAxis = {
      beginAtZero: true,
      suggestedMax: Math.max(1, Math.ceil((maxVal || 1) * 1.1)),
      ticks: { precision: 0, stepSize: Math.max(1, Math.ceil((maxVal || 1) / 6)) },
      grid: { color: "rgba(127,127,127,.12)" },
    };
    const catAxis = {
      ticks: { autoSkip: false, maxRotation: 55, minRotation: 0, callback: function(v){
        const lbl = String(this.getLabelForValue(v));
        return lbl.length > 16 ? lbl.slice(0,15)+"…" : lbl;
      }},
      grid: { display: false },
    };
    return horizontal ? { x: valueAxis, y: catAxis } : { x: catAxis, y: valueAxis };
  }
  function exactTooltip(_label) {
    return { callbacks: {
      title: (items) => items?.[0]?.label ?? "",
      label: (ctx) => {
        const raw = (ctx.dataset?.data?.[ctx.dataIndex]);
        const val = (raw != null) ? raw
          : (ctx.chart?.options?.indexAxis === "y" ? ctx.parsed.x : ctx.parsed.y);
        return ` ${Number(val || 0).toLocaleString()} records`;
      },
    }};
  }
  function validateCounts(chartName, dataArr, expectedTotal) {
    const sum = dataArr.reduce((a,b) => a + (Number(b) || 0), 0);
    if (sum !== expectedTotal) {
      console.warn(`[chart:${chartName}] sum mismatch — chart=${sum} dataset=${expectedTotal}`);
    } else {
      console.debug(`[chart:${chartName}] ok — ${sum} records across ${dataArr.length} bars`);
    }
  }

  function populateYearSelect(id, years) {
    const sel = document.getElementById(id);
    if (!sel) return;
    const cur = sel.value || selectedYear;
    sel.innerHTML = `<option value="all">All Years</option>` +
      years.map(y => `<option value="${y}" ${String(y) === cur ? "selected" : ""}>${y}</option>`).join("");
    sel.onchange = () => {
      selectedYear = sel.value;
      document.querySelectorAll(".year-filter").forEach(s => { if (s.value !== selectedYear) s.value = selectedYear; });
      buildCharts();
    };
  }

  function syncYearSelects() {
    document.querySelectorAll(".year-filter").forEach(sel => {
      if (sel.value !== selectedYear) sel.value = selectedYear;
    });
  }

  function buildCharts() {
    Object.values(chartRefs).forEach(c => { try { c?.destroy?.(); } catch {} });
    chartRefs = {};
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    Chart.defaults.color = dark ? "#cbd5e1" : "#374151";
    Chart.defaults.borderColor = dark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.06)";
    Chart.defaults.devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    Chart.defaults.animation = false;

    const rows = dataset?.rows || [];
    console.debug(`[charts] rebuilding for ${rows.length} rows, dateKey=${dataset?.dateKey||"upload date"}`);

    // Monthly bar — optionally filtered by selected year
    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const yearMap = new Map();
    for (const r of rows) {
      const d = getRecordDate(r); if (!d) continue;
      yearMap.set(d.getFullYear(), (yearMap.get(d.getFullYear()) || 0) + 1);
    }
    const years = [...yearMap.keys()].sort();
    const yearly = years.map(y => yearMap.get(y));
    const datedTotal = yearly.reduce((a, b) => a + b, 0);

    populateYearSelect("dashYearFilter", years);
    populateYearSelect("anaYearFilter", years);
    syncYearSelects();

    const activeYear = selectedYear === "all" ? null : +selectedYear;
    const monthly = new Array(12).fill(0);
    for (const r of rows) {
      const d = getRecordDate(r); if (!d) continue;
      if (activeYear == null || d.getFullYear() === activeYear) monthly[d.getMonth()]++;
    }
    const monthlyTotal = monthly.reduce((a,b)=>a+b,0);

    const grad = (ctx,a,b)=>{const g=ctx.createLinearGradient(0,0,0,300);g.addColorStop(0,a);g.addColorStop(1,b);return g;};

    ["miniBarChart","barChart"].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      const ctx = el.getContext("2d");
      chartRefs[id] = new Chart(ctx, {
        type: "bar",
        data: { labels: months, datasets: [{ label: "Records", data: monthly, backgroundColor: grad(ctx,"#4f46e5","#06b6d4"), borderRadius: 8, borderSkipped: false, maxBarThickness: 48 }] },
        options: {
          responsive: true, maintainAspectRatio: false, resizeDelay: 100,
          plugins: { legend: { display: false }, title: { display: false }, tooltip: exactTooltip("Records") },
          scales: barScales(false, Math.max(...monthly)),
          onClick: (_e, els) => {
            if (!els?.length) return;
            const mi = els[0].index;
            const match = rows.filter(r => {
              const d = getRecordDate(r);
              return d && d.getMonth() === mi && (activeYear == null || d.getFullYear() === activeYear);
            });
            const yearLabel = activeYear == null ? "All Years" : activeYear;
            openRecordsModal(`${months[mi]} (${yearLabel}) — ${match.length} records`, match);
          },
        },
      });
      validateCounts(id, monthly, monthlyTotal);
    });


    // Yearly: always bar
    const lineEl = document.getElementById("lineChart");
    if (lineEl) {
      chartRefs.lineChart = new Chart(lineEl.getContext("2d"), {
        type: "bar",
        data: { labels: years.map(String), datasets: [{ label: "Records", data: yearly, backgroundColor: years.map((_,i)=>PALETTE[i%PALETTE.length]), borderRadius: 8, borderSkipped: false, maxBarThickness: 56 }] },
        options: {
          responsive: true, maintainAspectRatio: false, resizeDelay: 100,
          plugins: { legend: { display: false }, title: { display: false }, tooltip: exactTooltip("Records") },
          scales: barScales(false, Math.max(0, ...yearly)),
          onClick: (_e, els) => {
            if (!els?.length) return;
            const y = years[els[0].index];
            const match = rows.filter(r => { const d = getRecordDate(r); return d && d.getFullYear() === y; });
            openRecordsModal(`Year ${y} — ${match.length} records`, match);
          },
        }
      });
      validateCounts("lineChart", yearly, datedTotal);
    }

    // EXP TYPE bar (clickable drill-down)
    const expKey = getExpTypeKey();
    const statusKey = getStatusKey();

    // Update panel titles and hints to reflect actual Excel column names
    const dateKeyLabel = dataset?.dateKey || "Date";
    const expKeyLabel = expKey || "Category";
    const statusKeyLabel = statusKey || "Status";

    const setTitle = (id, iconCls, text) => { const el = document.getElementById(id); if (el) el.innerHTML = `<i class="${iconCls} me-2"></i>${text}`; };
    setTitle("title-dash-monthly", "fa-solid fa-chart-column", `Monthly by ${dateKeyLabel}`);
    setTitle("title-dash-exp", "fa-solid fa-chart-column", expKeyLabel);
    setTitle("title-ana-monthly", "fa-solid fa-chart-column", `Monthly by ${dateKeyLabel}`);
    setTitle("title-ana-yearly", "fa-solid fa-chart-line", `Yearly by ${dateKeyLabel}`);
    setTitle("title-ana-exp", "fa-solid fa-chart-column", `${expKeyLabel} Distribution`);
    setTitle("title-ana-status", "fa-solid fa-chart-bar", `${statusKeyLabel} Overview`);
    const hintDash = document.getElementById("hint-dash-exp");
    if (hintDash) hintDash.textContent = `Click a bar to see all records for that ${expKeyLabel}.`;
    const hintAna = document.getElementById("hint-ana-exp");
    if (hintAna) hintAna.textContent = `Click a bar to drill into that ${expKeyLabel}.`;
    const buildBarChart = (canvasId, key, { onClick } = {}) => {
      const el = document.getElementById(canvasId);
      if (!el || !key) return;
      const grp = groupBy(rows, r => {
        const v = r[key];
        return (v == null || v === "") ? "—" : String(v).trim();
      });
      // Sort desc by count for readable bars.
      let pairs = [...grp.entries()].sort((a,b) => b[1] - a[1]);
      const expectedTotal = pairs.reduce((a,[,v])=>a+v,0);
      if (pairs.length > 20) {
        const top = pairs.slice(0, 15);
        const other = pairs.slice(15).reduce((a,[,v])=>a+v,0);
        pairs = [...top, ["Other", other]];
      }
      const labels = pairs.map(p => p[0]);
      const data = pairs.map(p => p[1]);
      const horizontal = labels.length > 8;
      const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);
      chartRefs[canvasId] = new Chart(el.getContext("2d"), {
        type: "bar",
        data: { labels, datasets: [{ label: key, data, backgroundColor: colors, borderRadius: 6, borderSkipped: false, maxBarThickness: 48 }] },
        options: {
          responsive: true, maintainAspectRatio: false, resizeDelay: 100,
          indexAxis: horizontal ? "y" : "x",
          plugins: {
            legend: { display: false },
            title: { display: false },
            tooltip: exactTooltip(key),
          },
          scales: barScales(horizontal, Math.max(0, ...data)),
          onClick: onClick ? (evt, elements) => {
            if (!elements?.length) return;
            const label = labels[elements[0].index];
            if (label && label !== "Other") onClick(label);
          } : undefined,
        }
      });
      validateCounts(canvasId, data, expectedTotal);
    };

    // Status overview, optionally filtered by EXP type
    const statusSel = document.getElementById("statusExpFilter");
    const selectedExpForStatus = statusSel?.value || "";
    const statusRows = selectedExpForStatus && expKey
      ? rows.filter(r => String(r[expKey]) === selectedExpForStatus) : rows;
    const statusGrp = statusKey ? groupBy(statusRows, r => {
      const v = r[statusKey]; return (v == null || v === "") ? "—" : String(v).trim();
    }) : new Map();
    const sPairs = [...statusGrp.entries()].sort((a,b)=>b[1]-a[1]);
    const sLabels = sPairs.map(p => p[0]);
    const sData = sPairs.map(p => p[1]);
    const sEl = document.getElementById("doughnutChart");
    if (sEl) {
      chartRefs.doughnutChart = new Chart(sEl.getContext("2d"), {
        type: "bar",
        data: { labels: sLabels, datasets: [{ label: statusKey || "Status", data: sData, backgroundColor: sLabels.map((_,i)=>PALETTE[(i+3)%PALETTE.length]), borderRadius: 6, maxBarThickness: 56 }] },
        options: {
          responsive: true, maintainAspectRatio: false, resizeDelay: 100, indexAxis: "x",
          plugins: {
            legend: { display:false },
            title: { display: false },
            tooltip: exactTooltip(statusKey || "Status"),
          },
          scales: barScales(false, Math.max(0, ...sData)),
          onClick: (_e, els) => {
            if (!els?.length || !statusKey) return;
            const sv = sLabels[els[0].index];
            const match = statusRows.filter(r => String(r[statusKey] ?? "—") === String(sv));
            const ctxLabel = selectedExpForStatus ? ` (${expKeyLabel}: ${selectedExpForStatus})` : "";
            openRecordsModal(`${statusKeyLabel}: ${sv}${ctxLabel} — ${match.length} records`, match);
          },

        }
      });
      validateCounts("doughnutChart", sData, statusRows.length);
    }

    const drillExp = (label) => openExpTypeDetail(label);
    buildBarChart("pieChart", expKey, { onClick: drillExp });
    buildBarChart("miniCatChart", expKey, { onClick: drillExp });

    // Datalists + filter dropdown
    const dl = document.getElementById("expTypeList");
    if (dl && expKey) dl.innerHTML = uniqueValues(expKey).map(v => `<option value="${escapeHtml(v)}"></option>`).join("");
    if (statusSel && expKey) {
      const cur = statusSel.value;
      statusSel.innerHTML = `<option value="">All ${expKeyLabel}</option>` + uniqueValues(expKey).map(v => `<option ${v===cur?"selected":""}>${escapeHtml(v)}</option>`).join("");
    }
  }

  // ---------- Reports ----------
  function buildReports() {
    const rows = dataset?.rows || [];
    const cols = dataset?.columns || [];
    const expKey = getExpTypeKey();

    // Stats
    document.getElementById("reportTotalRecords").textContent = rows.length.toLocaleString();
    document.getElementById("reportColumns").textContent = cols.length.toLocaleString();
    document.getElementById("reportUploads").textContent = loadUploadsList().length.toLocaleString();

    // Date range
    let earliest = null, latest = null;
    for (const r of rows) {
      const d = getRecordDate(r);
      if (!d) continue;
      if (!earliest || d < earliest) earliest = d;
      if (!latest || d > latest) latest = d;
    }
    const drEl = document.getElementById("reportDateRange");
    if (earliest && latest) {
      drEl.textContent = `${toISO(earliest)} → ${toISO(latest)}`;
      drEl.style.fontSize = "1rem";
    } else {
      drEl.textContent = "—";
      drEl.style.fontSize = "1.7rem";
    }

    // Data quality table
    const qBody = document.querySelector("#qualityTable tbody");
    const qEmpty = document.getElementById("qualityEmpty");
    if (!rows.length) {
      if (qBody) qBody.innerHTML = "";
      if (qEmpty) qEmpty.classList.remove("d-none");
    } else {
      if (qEmpty) qEmpty.classList.add("d-none");
      if (qBody) {
        qBody.innerHTML = cols.map(c => {
          let missing = 0, unique = new Set(), nums = 0, dates = 0;
          for (const r of rows) {
            const v = r[c];
            if (v == null || String(v).trim() === "") missing++;
            else {
              unique.add(String(v));
              if (typeof v === "number" || /^-?\d+([.,]\d+)?$/.test(String(v))) nums++;
              else if (parseRowDate(v)) dates++;
            }
          }
          let type = "Text";
          if (dates > rows.length * 0.5) type = "Date";
          else if (nums > rows.length * 0.5) type = "Number";
          else if (unique.size <= Math.min(20, rows.length * 0.3)) type = "Category";
          return `<tr><td>${escapeHtml(c)}</td><td>${missing}</td><td>${unique.size}</td><td><span class="badge badge-soft">${type}</span></td></tr>`;
        }).join("");
      }
    }

    // Column overview chart (data type distribution)
    const cEmpty = document.getElementById("columnOverviewEmpty");
    const cCanvas = document.getElementById("reportColumnChart");
    if (reportColumnChartRef) { try { reportColumnChartRef.destroy(); } catch {} reportColumnChartRef = null; }
    if (!rows.length) {
      if (cEmpty) cEmpty.classList.remove("d-none");
    } else {
      if (cEmpty) cEmpty.classList.add("d-none");
      const typeCounts = { Date:0, Number:0, Category:0, Text:0 };
      for (const c of cols) {
        let nums = 0, dates = 0, nonEmpty = 0;
        for (const r of rows) {
          const v = r[c];
          if (v == null || String(v).trim() === "") continue;
          nonEmpty++;
          if (typeof v === "number" || /^-?\d+([.,]\d+)?$/.test(String(v))) nums++;
          else if (parseRowDate(v)) dates++;
        }
        if (dates > nonEmpty * 0.5) typeCounts.Date++;
        else if (nums > nonEmpty * 0.5) typeCounts.Number++;
        else if (nonEmpty > 0) {
          const uniq = new Set(rows.map(r => String(r[c]))).size;
          if (uniq <= Math.min(20, nonEmpty * 0.3)) typeCounts.Category++;
          else typeCounts.Text++;
        }
      }
      const labels = Object.keys(typeCounts).filter(k => typeCounts[k] > 0);
      const data = labels.map(l => typeCounts[l]);
      if (cCanvas) {
        reportColumnChartRef = new Chart(cCanvas.getContext("2d"), {
          type: "doughnut",
          data: { labels, datasets: [{ data, backgroundColor: ["#4f46e5","#06b6d4","#8b5cf6","#10b981"], borderWidth: 0 }] },
          options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
        });
      }
    }

    // EXP Type summary table
    const expBody = document.querySelector("#expTypeReportTable tbody");
    const expEmpty = document.getElementById("expTypeReportEmpty");
    if (!expKey || !rows.length) {
      if (expBody) expBody.innerHTML = "";
      if (expEmpty) expEmpty.classList.remove("d-none");
    } else {
      if (expEmpty) expEmpty.classList.add("d-none");
      const grp = groupBy(rows, r => r[expKey] ?? "—");
      const pairs = [...grp.entries()].sort((a,b) => b[1] - a[1]);
      if (expBody) {
        expBody.innerHTML = pairs.map(([val, count]) => {
          const pct = ((count / rows.length) * 100).toFixed(1);
          let early = null, late = null;
          for (const r of rows) {
            if (String(r[expKey] ?? "—") !== String(val)) continue;
            const d = getRecordDate(r);
            if (!d) continue;
            if (!early || d < early) early = d;
            if (!late || d > late) late = d;
          }
          const eStr = early ? toISO(early) : "—";
          const lStr = late ? toISO(late) : "—";
          return `<tr><td>${escapeHtml(val)}</td><td>${count}</td><td>${pct}%</td><td>${eStr}</td><td>${lStr}</td></tr>`;
        }).join("");
      }
    }
  }

  function exportReport() {
    const rows = dataset?.rows || [];
    const cols = dataset?.columns || [];
    if (!rows.length) { toast("Upload data to generate a report.", "warning"); return; }
    const expKey = getExpTypeKey();
    const lines = [];
    lines.push("NARL Data Portal — Summary Report");
    lines.push(`Generated: ${new Date().toLocaleString()}`);
    lines.push(`Total Records: ${rows.length}`);
    lines.push(`Columns: ${cols.length}`);
    lines.push(`Uploads: ${loadUploadsList().length}`);
    lines.push("");
    if (expKey) {
      lines.push(`EXP Type Breakdown (${expKey}):`);
      const grp = groupBy(rows, r => r[expKey] ?? "—");
      const pairs = [...grp.entries()].sort((a,b) => b[1] - a[1]);
      pairs.forEach(([val, count]) => {
        lines.push(`${val},${count},${((count/rows.length)*100).toFixed(1)}%`);
      });
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `narl-report-${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Report exported as CSV", "success");
  }

  function printReport() {
    const section = document.getElementById("section-reports");
    if (!section || section.classList.contains("d-none")) { toast("Open the Reports section first.", "warning"); return; }
    window.print();
  }

  // ---------- Settings helpers ----------
  function updateSettingsInfo() {
    const dsInfo = document.getElementById("settingDatasetInfo");
    const upInfo = document.getElementById("settingUploadsInfo");
    if (dsInfo) {
      dsInfo.textContent = dataset ? `${dataset.fileName} · ${dataset.rows.length} rows · ${dataset.columns.length} cols` : "No data loaded";
    }
    if (upInfo) {
      const n = loadUploadsList().length;
      upInfo.textContent = n ? `${n} saved upload${n!==1?"s":""}` : "0 saved uploads";
    }
  }

  function applySettings() {
    const ps = document.getElementById("settingPageSize")?.value || "10";
    localStorage.setItem("narl-page-size", ps);
    const df = document.getElementById("settingDateFormat")?.value || "iso";
    localStorage.setItem("narl-date-format", df);
    if (table) { table.page.len(Number(ps)).draw(); }
  }

  function loadSettings() {
    const ps = localStorage.getItem("narl-page-size") || "10";
    const df = localStorage.getItem("narl-date-format") || "iso";
    const elPs = document.getElementById("settingPageSize");
    const elDf = document.getElementById("settingDateFormat");
    if (elPs) elPs.value = ps;
    if (elDf) elDf.value = df;
    notifEnabled = localStorage.getItem("narl-notif") !== "false";
    const elNotif = document.getElementById("notifSwitch");
    if (elNotif) elNotif.checked = notifEnabled;
  }

  // Generic popup: shows a list of records (any subset) in the rowDetail modal
  function openRecordsModal(title, matchRows) {
    const cols = dataset?.columns || [];
    document.getElementById("rowDetailTitle").innerHTML =
      `<i class="fa-solid fa-table-list me-2"></i>${escapeHtml(title)}`;
    const fields = document.getElementById("rowDetailFields");
    fields.innerHTML = (matchRows || []).slice(0, 200).map((r, i) =>
      `<tr><th class="text-muted small" style="width:60px">#${i+1}</th><td class="small">${cols.map(c => `<div><span class="text-muted">${escapeHtml(c)}:</span> ${escapeHtml(r[c] ?? "")}</div>`).join("")}</td></tr>`
    ).join("") || `<tr><td class="text-muted small">No matching records.</td></tr>`;
    const hint = document.getElementById("rowDetailChartHint");
    if (hint) hint.textContent = matchRows && matchRows.length > 200 ? `Showing first 200 of ${matchRows.length} records.` : "";
    if (rowDetailChartRef) { try { rowDetailChartRef.destroy(); } catch {} rowDetailChartRef = null; }
    bootstrap.Modal.getOrCreateInstance(document.getElementById("rowDetailModal")).show();
  }

  // Open detail modal for a selected EXP TYPE — shows all rows + breakdown

  function openExpTypeDetail(expValue) {
    const expKey = getExpTypeKey(); if (!expKey) return;
    const match = (dataset?.rows || []).filter(r => String(r[expKey]) === String(expValue));
    const statusKey = getStatusKey();
    const grp = statusKey ? groupBy(match, r => r[statusKey] ?? "—") : new Map();
    const labels = [...grp.keys()].map(String);
    const data = labels.map(l => grp.get(l));
    document.getElementById("rowDetailTitle").innerHTML =
      `<i class="fa-solid fa-chart-column me-2"></i>${escapeHtml(expKey)}: ${escapeHtml(expValue)} (${match.length} records)`;
    const fields = document.getElementById("rowDetailFields");
    const cols = dataset.columns;
    fields.innerHTML = match.slice(0, 200).map((r, i) =>
      `<tr><th class="text-muted small" style="width:60px">#${i+1}</th><td class="small">${cols.map(c => `<div><span class="text-muted">${escapeHtml(c)}:</span> ${escapeHtml(r[c] ?? "")}</div>`).join("")}</td></tr>`
    ).join("") || `<tr><td class="text-muted small">No matching records.</td></tr>`;
    document.getElementById("rowDetailChartHint").textContent =
      labels.length ? `Status breakdown for ${expValue}` : "No status breakdown available.";
    const ctx = document.getElementById("rowDetailChart");
    if (rowDetailChartRef) { try { rowDetailChartRef.destroy(); } catch {} rowDetailChartRef = null; }
    if (labels.length) {
      rowDetailChartRef = new Chart(ctx.getContext("2d"), {
        type: "bar",
        data: { labels, datasets: [{ label: statusKey || "Status", data, backgroundColor: labels.map((_,i)=>PALETTE[i%PALETTE.length]), borderRadius: 6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display:false }, title: { display:true, text: statusKey || "Status" } } }
      });
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById("rowDetailModal")).show();
  }

  // ---------- Row detail modal (click a row -> pie/bar of related data) ----------
  function openRowDetail(rowObj) {
    const cols = dataset?.columns || [];
    const fields = document.getElementById("rowDetailFields");
    const hint = document.getElementById("rowDetailChartHint");
    if (!fields || !rowObj) return;
    fields.innerHTML = cols.map(c => `<tr><th class="text-muted small" style="width:40%">${escapeHtml(c)}</th><td class="small">${escapeHtml(rowObj[c] ?? "")}</td></tr>`).join("");

    const catKeys = detectCategoricalKeys(cols, dataset.rows);
    const dk = dataset?.dateKey;
    const primaryCat = catKeys[0];
    const secondaryCat = catKeys.find(c => c !== primaryCat);
    let labels = [], data = [], grpKey = "", filterDesc = "";
    if (primaryCat && rowObj[primaryCat] != null) {
      const match = dataset.rows.filter(r => String(r[primaryCat]) === String(rowObj[primaryCat]));
      filterDesc = `${primaryCat} = "${rowObj[primaryCat]}" · ${match.length} records`;
      if (secondaryCat) {
        const g = groupBy(match, r => r[secondaryCat] ?? "—");
        labels = [...g.keys()].map(String); data = labels.map(l => g.get(l)); grpKey = secondaryCat;
      } else if (dk) {
        const g = groupBy(match, r => { const d = parseRowDate(r[dk]); return d ? d.getFullYear() : null; });
        const ks = [...g.keys()].filter(k=>k!=null).sort();
        labels = ks.map(String); data = ks.map(k => g.get(k)); grpKey = "Year";
      }
    }
    // Year breakdown => bar; small => pie; large => bar
    let chartType = "pie";
    if (grpKey === "Year") chartType = "bar";
    else if (labels.length > 8) chartType = "bar";
    if (!labels.length) {
      const nums = cols.map(c => [c, Number(rowObj[c])]).filter(([,v]) => Number.isFinite(v) && v !== 0);
      if (nums.length >= 2) { labels = nums.map(n=>n[0]); data = nums.map(n=>n[1]); grpKey = "Values"; chartType = "pie"; filterDesc = "Numeric values in this record"; }
    }
    hint.textContent = labels.length ? `${chartType.toUpperCase()} · grouped by ${grpKey} · ${filterDesc}` : "No related breakdown available for this row.";

    const ctx = document.getElementById("rowDetailChart");
    if (rowDetailChartRef) { try { rowDetailChartRef.destroy(); } catch {} rowDetailChartRef = null; }
    if (labels.length) {
      const colors = labels.map((_, i) => PALETTE[i % PALETTE.length]);
      rowDetailChartRef = new Chart(ctx.getContext("2d"), {
        type: chartType,
        data: chartType === "bar"
          ? { labels, datasets: [{ label: grpKey, data, backgroundColor: colors, borderRadius: 6 }] }
          : { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0 }] },
        options: { responsive: true, maintainAspectRatio: false,
          plugins: { legend: { position: "bottom", display: chartType !== "bar" }, title: { display: true, text: grpKey } } }
      });
    }
    bootstrap.Modal.getOrCreateInstance(document.getElementById("rowDetailModal")).show();
  }

  // ---------- Records table (dynamic columns) ----------
  function rebuildTable() {
    const tableEl = document.getElementById("recordsTable");
    if (!tableEl) return;
    if (table) { try { table.destroy(); } catch {} table = null; }
    const thead = tableEl.querySelector("thead");
    const tbody = tableEl.querySelector("tbody");
    // Empty state: no dataset yet -> no fake column headers, friendly message only.
    if (!dataset || !dataset.columns?.length) {
      thead.innerHTML = "";
      tbody.innerHTML = `<tr><td class="text-center text-muted py-4">Upload an Excel file to see records here.</td></tr>`;
      return;
    }
    const cols = dataset.columns;
    const rows = dataset.rows || [];
    thead.innerHTML = `<tr>${cols.map(c => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
    const dk = dataset.dateKey;
    const dataRows = rows.map(r => cols.map(c => {
      let v = r[c];
      if (c === dk) { const d = parseRowDate(v); if (d) v = toISO(d); }
      return v == null ? "" : String(v);
    }));
    const dateColIdx = dk ? cols.indexOf(dk) : -1;
    table = $(tableEl).DataTable({
      data: dataRows,
      pageLength: 10, lengthMenu: [5,10,25,50,100],
      order: dateColIdx >= 0 ? [[dateColIdx, "desc"]] : [],
      responsive: true, fixedHeader: true,
      dom: 'rtip',
      buttons: [
        { extend:"copy",  className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-regular fa-copy me-1"></i>Copy' },
        { extend:"csv",   className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-file-csv me-1"></i>CSV' },
        { extend:"excel", className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-file-excel me-1"></i>Excel' },
        { extend:"print", className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-print me-1"></i>Print' },
      ],
      language: { search: "", searchPlaceholder: "Search records..." },
      drawCallback: function () { updateRecordsFoundLabel(); },
    });
    $(tableEl).off("click.rowdetail").on("click.rowdetail", "tbody tr", function () {
      const rowData = table.row(this).data(); if (!rowData) return;
      const obj = {}; cols.forEach((c, i) => obj[c] = rowData[i]);
      openRowDetail(obj);
    });
  }

  function updateExpTypeStats(expValue) {
    const wrap = document.getElementById("expTypeStats"); if (!wrap) return;
    const expKey = getExpTypeKey();
    if (!expValue || !expKey) { wrap.classList.add("d-none"); return; }
    const match = (dataset?.rows || []).filter(r => String(r[expKey]) === String(expValue));
    const now = new Date();
    const ym = toISO(now).slice(0,7), y = String(now.getFullYear());
    let m=0, yr=0;
    for (const r of match) { const d = getRecordDate(r); if (!d) continue;
      const iso = toISO(d); if (iso.startsWith(ym)) m++; if (iso.startsWith(y)) yr++; }
    document.getElementById("expStatType").textContent = expValue;
    document.getElementById("expStatCount").textContent = match.length.toLocaleString();
    document.getElementById("expStatMonth").textContent = m.toLocaleString();
    document.getElementById("expStatYear").textContent = yr.toLocaleString();
    wrap.classList.remove("d-none");
  }

  // Find a column key by fuzzy patterns (case/space-insensitive)
  function findColKey(patterns) {
    const cols = dataset?.columns || [];
    const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
    for (const p of patterns) {
      const np = norm(p);
      const exact = cols.find(c => norm(c) === np);
      if (exact) return exact;
    }
    for (const p of patterns) {
      const re = new RegExp(p, "i");
      const fuzzy = cols.find(c => re.test(c));
      if (fuzzy) return fuzzy;
    }
    return null;
  }
  function getUserKey()   { return findColKey(["user name","username","user"]); }
  function getRegionKey() { return findColKey(["region"]); }
  function getEsfKey()    { return findColKey(["esf name","esfname","esf"]); }

  function fillSelect(id, values, current) {
    const sel = document.getElementById(id); if (!sel) return;
    const cur = current ?? sel.value;
    sel.innerHTML = `<option value="">All</option>` + values.map(v => `<option ${v===cur?"selected":""}>${escapeHtml(v)}</option>`).join("");
  }

  function refreshSearchFilters() {
    fillSelect("filterExpType", uniqueValues(getExpTypeKey()));
    fillSelect("filterUser",    uniqueValues(getUserKey()));
    fillSelect("filterRegion",  uniqueValues(getRegionKey()));
    fillSelect("filterEsf",     uniqueValues(getEsfKey()));
  }

  function updateRecordsFoundLabel() {
    const lbl = document.getElementById("recordsFoundLabel");
    const pg = document.getElementById("recordsPageLabel");
    if (!table) { if (lbl) lbl.innerHTML = '<i class="fa-solid fa-table-list me-2"></i>0 records found'; if (pg) pg.textContent = "Page 1 of 1"; return; }
    const info = table.page.info();
    if (lbl) lbl.innerHTML = `<i class="fa-solid fa-table-list me-2"></i>${info.recordsDisplay.toLocaleString()} records found`;
    if (pg)  pg.textContent = `Page ${info.pages ? info.page+1 : 1} of ${Math.max(1, info.pages)}`;
  }

  function applyFilters() {
    if (!table) return;
    const search   = document.getElementById("filterSearch").value.trim();
    const expSel   = document.getElementById("filterExpType").value;
    const userSel  = document.getElementById("filterUser").value;
    const regSel   = document.getElementById("filterRegion").value;
    const esfSel   = document.getElementById("filterEsf").value;
    const date     = document.getElementById("filterDate").value;
    const month    = document.getElementById("filterMonth").value; // "01".."12"
    const year     = document.getElementById("filterYear").value;
    const from     = document.getElementById("filterFrom").value;
    const to       = document.getElementById("filterTo").value;
    const cols     = dataset?.columns || [];
    const dateIdx  = dataset?.dateKey ? cols.indexOf(dataset.dateKey) : -1;
    const idxOf    = k => k ? cols.indexOf(k) : -1;
    const expIdx   = idxOf(getExpTypeKey());
    const userIdx  = idxOf(getUserKey());
    const regIdx   = idxOf(getRegionKey());
    const esfIdx   = idxOf(getEsfKey());
    $.fn.dataTable.ext.search.pop();
    $.fn.dataTable.ext.search.push((s, row) => {
      if (expSel  && expIdx  >= 0 && String(row[expIdx])  !== expSel)  return false;
      if (userSel && userIdx >= 0 && String(row[userIdx]) !== userSel) return false;
      if (regSel  && regIdx  >= 0 && String(row[regIdx])  !== regSel)  return false;
      if (esfSel  && esfIdx  >= 0 && String(row[esfIdx])  !== esfSel)  return false;
      if (dateIdx >= 0) {
        const d = row[dateIdx];
        if (!d) { if (date||month||year||from||to) return false; }
        else {
          if (date && d !== date) return false;
          if (month && d.slice(5,7) !== month) return false;
          if (year && !d.startsWith(year)) return false;
          if (from && d < from) return false;
          if (to && d > to) return false;
        }
      }
      return true;
    });
    table.search(search || "").draw();
    updateExpTypeStats(expSel || "");
    updateRecordsFoundLabel();
    toast(expSel ? `Showing only "${expSel}"` : "Filters applied", "info");
  }
  function resetFilters() {
    ["filterSearch","filterExpType","filterUser","filterRegion","filterEsf",
     "filterDate","filterWeek","filterMonth","filterYear","filterFrom","filterTo"]
      .forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
    $.fn.dataTable.ext.search.pop();
    table?.search("").draw();
    updateExpTypeStats("");
    updateRecordsFoundLabel();
    toast("Filters reset", "secondary");
  }

  // Refresh year filter options from dataset
  function refreshYearFilter() {
    const sel = document.getElementById("filterYear"); if (!sel) return;
    const years = new Set();
    if (dataset?.rows?.length) for (const r of dataset.rows) {
      const d = getRecordDate(r); if (d) years.add(d.getFullYear());
    }
    const list = [...years].sort((a,b)=>b-a);
    sel.innerHTML = `<option value="">All</option>` + list.map(y => `<option>${y}</option>`).join("");
  }

  // ---------- Dataset apply ----------
  function applyDataset(next, { persist = true, silent = false } = {}) {
    dataset = { ...next, uploadedAt: next.uploadedAt || next.createdAt || next.savedAt || new Date().toISOString() };
    if (persist) saveDataset();
    updateKPIs();
    buildCharts();
    rebuildTable();
    refreshYearFilter();
    refreshSearchFilters();
    buildReports();
    updateSettingsInfo();
    updateRecordsFoundLabel();
    if (!silent) toast(`Dashboard updated from ${next.fileName} (${next.rows.length} rows)`, "success");
  }

  // ---------- Excel upload ----------
  let parsedUpload = null;
  // Infer a friendly name for a column from a sample of its values.
  function inferColumnName(samples) {
    if (!samples || !samples.length) return "Field";
    let dates = 0, nums = 0, texts = 0, times = 0;
    const uniq = new Set();
    for (const v of samples) {
      uniq.add(String(v));
      if (v instanceof Date) { dates++; continue; }
      if (typeof v === "number") { nums++; continue; }
      const s = String(v).trim();
      if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) { times++; continue; }
      if (parseRowDate(s) && /[-/]/.test(s)) { dates++; continue; }
      if (/^-?\d+([.,]\d+)?$/.test(s)) { nums++; continue; }
      texts++;
    }
    const total = samples.length;
    if (dates / total > 0.6) return "Date";
    if (times / total > 0.6) return "Time";
    if (nums / total > 0.6) return "Number";
    if (texts > 0 && uniq.size <= Math.max(8, total * 0.3)) return "Category";
    return "Text";
  }

  function cleanColumns(columns, rows) {
    // Drop columns that have no data at all and are unnamed placeholders.
    const origToClean = {};
    const cleaned = [];
    for (const c of columns) {
      const isEmptyPlaceholder = /^__EMPTY(_\d+)?$/i.test(c);
      const hasData = rows.some(r => r[c] != null && String(r[c]).trim() !== "");
      if (!hasData && isEmptyPlaceholder) continue;
      origToClean[c] = c;
      cleaned.push(c);
    }
    for (const r of rows) {
      for (const orig of Object.keys(r)) {
        if (!(orig in origToClean) && /^__EMPTY(_\d+)?$/i.test(orig)) delete r[orig];
      }
    }
    return cleaned;
  }


  function openRenameColumnsModal() {
    const cols = dataset?.columns || parsedUpload?.columns || [];
    const rows = dataset?.rows || parsedUpload?.rows || [];
    if (!cols.length) { toast("Upload an Excel file first.", "warning"); return; }
    const body = document.getElementById("renameColumnsBody");
    body.innerHTML = cols.map((c, i) => {
      const sample = rows.find(r => r[c] != null && r[c] !== "");
      const sv = sample ? String(sample[c]).slice(0, 40) : "";
      return `<tr>
        <td class="text-muted small">${escapeHtml(c)}</td>
        <td><input type="text" class="form-control form-control-sm rename-col-input" data-orig="${escapeHtml(c)}" value="${escapeHtml(c)}" /></td>
        <td class="text-muted small">${escapeHtml(sv)}</td>
      </tr>`;
    }).join("");
    bootstrap.Modal.getOrCreateInstance(document.getElementById("renameColumnsModal")).show();
  }

  function saveRenamedColumns() {
    if (!dataset) { toast("No dataset to rename.", "warning"); return; }
    const inputs = document.querySelectorAll(".rename-col-input");
    const map = {};
    const used = new Set();
    inputs.forEach(inp => {
      const orig = inp.dataset.orig;
      let next = (inp.value || "").trim() || orig;
      let base = next, n = 1;
      while (used.has(next)) { n++; next = `${base} ${n}`; }
      used.add(next);
      map[orig] = next;
    });
    const newCols = dataset.columns.map(c => map[c] || c);
    const newRows = dataset.rows.map(r => {
      const o = {};
      for (const c of dataset.columns) o[map[c] || c] = r[c];
      return o;
    });
    const newDateKey = dataset.dateKey ? (map[dataset.dateKey] || dataset.dateKey) : null;
    if (parsedUpload) {
      parsedUpload.columns = parsedUpload.columns.map(c => map[c] || c);
      parsedUpload.rows = parsedUpload.rows.map(r => { const o = {}; for (const k of Object.keys(r)) o[map[k] || k] = r[k]; return o; });
    }
    applyDataset({ ...dataset, columns: newCols, rows: newRows, dateKey: newDateKey });
    renderPreview();
    bootstrap.Modal.getOrCreateInstance(document.getElementById("renameColumnsModal")).hide();
    toast("Column titles updated.", "success");
  }

  function renderPreview() {

    const thead = document.querySelector("#uploadPreview thead");
    const tbody = document.querySelector("#uploadPreview tbody");
    if (!parsedUpload) { thead.innerHTML = ""; tbody.innerHTML = ""; return; }
    thead.innerHTML = `<tr>${parsedUpload.columns.map(c => `<th>${escapeHtml(c)}</th>`).join("")}</tr>`;
    tbody.innerHTML = parsedUpload.rows.slice(0, 50).map(r =>
      `<tr>${parsedUpload.columns.map(c => `<td>${escapeHtml(r[c] ?? "")}</td>`).join("")}</tr>`
    ).join("");
  }

  function handleFile(file) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast("File too large (>15MB)", "warning"); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array", cellDates: true });
        const sheetName = wb.SheetNames[0];
        const sheet = wb.Sheets[sheetName];
        const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true, blankrows: false });

        // Find the first row that looks like DATA (mostly numbers/dates), then
        // treat ALL preceding non-empty rows as header rows and join them per
        // column. This recovers real headers like "User Name" / "EXP TYPE"
        // even when the sheet has a banner row above and avoids fake names
        // like "Column 4" or "Category".
        const looksLikeData = (arr) => {
          if (!arr || !arr.length) return false;
          let dataish = 0, total = 0;
          for (const v of arr) {
            if (v == null || v === "") continue;
            total++;
            if (v instanceof Date || typeof v === "number") { dataish++; continue; }
            const t = String(v).trim();
            if (/^-?\d+([.,]\d+)?$/.test(t)) dataish++;
            else if (parseRowDate(t)) dataish++;
          }
          return total >= 2 && dataish / total >= 0.5;
        };
        let dataStart = 0;
        const scanLimit = Math.min(aoa.length, 15);
        for (let i = 0; i < scanLimit; i++) {
          if (looksLikeData(aoa[i])) { dataStart = i; break; }
          dataStart = i + 1;
        }
        if (dataStart >= aoa.length) dataStart = Math.min(1, aoa.length);

        const headerRows = aoa.slice(0, dataStart);
        const colCount = Math.max(
          ...aoa.slice(dataStart, dataStart + 200).map(r => (r || []).length),
          ...headerRows.map(r => (r || []).length),
          1
        );

        const seen = new Map();
        let columns = [];
        for (let i = 0; i < colCount; i++) {
          const parts = [];
          for (const hr of headerRows) {
            const v = hr?.[i];
            if (v == null || v === "") continue;
            const t = String(v).trim();
            if (t && !parts.includes(t)) parts.push(t);
          }
          let name = parts.join(" ").trim();
          if (!name) name = ""; // leave blank — cleanColumns will drop if truly empty
          const base = name || `_blank_${i}`;
          let candidate = base, n = 1;
          while (seen.has(candidate)) { n++; candidate = `${base} ${n}`; }
          seen.set(candidate, true);
          columns.push(candidate);
        }
        const rows = [];
        for (let r = dataStart; r < aoa.length; r++) {
          const arr = aoa[r];
          if (!arr || arr.every(v => v == null || v === "")) continue;
          const obj = {};
          for (let c = 0; c < columns.length; c++) obj[columns[c]] = arr[c] ?? "";
          rows.push(obj);
        }
        // Drop columns whose name starts with _blank_ AND have no data
        columns = columns.filter(c => {
          if (!/^_blank_\d+/.test(c)) return true;
          const has = rows.some(r => r[c] != null && String(r[c]).trim() !== "");
          if (!has) { for (const r of rows) delete r[c]; return false; }
          return true;
        });
        columns = cleanColumns(columns, rows);
        const anyAuto = columns.some(c => /^_blank_\d+/.test(c));

        // Normalize Date instances to ISO so JSON storage works
        for (const r of rows) for (const c of columns) {
          if (r[c] instanceof Date) r[c] = toISO(r[c]);
        }
        const uploadedAt = new Date().toISOString();
        parsedUpload = { fileName: file.name, sheetName, columns, rows, uploadedAt };
        document.getElementById("uploadMeta").classList.remove("d-none");
        document.getElementById("uploadFileName").textContent = file.name;
        document.getElementById("uploadFileInfo").textContent =
          `${sheetName} · ${rows.length.toLocaleString()} rows · ${columns.length} columns · showing first 50`;
        renderPreview();
        const dk = detectDateKey(columns, rows);
        applyDataset({ fileName: file.name, sheetName, columns, rows, dateKey: dk, uploadedAt });
        addUploadToHistory(parsedUpload);
        showSection("dashboard");
        if (anyAuto) {
          toast("Some columns had no title in the Excel — please name them.", "info");
          setTimeout(() => openRenameColumnsModal(), 400);
        }

      } catch (err) {
        console.error(err);
        toast("Could not read file. Make sure it's a valid Excel/CSV.", "danger");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  // ---------- Local upload history (stored in browser; survives reloads) ----------
  function loadUploadsList() {
    try { return JSON.parse(localStorage.getItem(UPLOADS_KEY) || "[]"); } catch { return []; }
  }
  function saveUploadsList(list) {
    const tryStore = (arr) => localStorage.setItem(UPLOADS_KEY, JSON.stringify(arr));
    try { tryStore(list); return; } catch {}
    // Quota — progressively trim row payloads from oldest entries
    const trimmed = list.map((u, i) => i === 0 ? u : { ...u, rows: (u.rows || []).slice(0, 1000) });
    try { tryStore(trimmed); return; } catch {}
    try { tryStore(list.slice(0, 5)); } catch {}
  }
  function addUploadToHistory(upload) {
    const list = loadUploadsList();
    const id = "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const entry = {
      id,
      file_name: upload.fileName,
      sheet_name: upload.sheetName,
      row_count: upload.rows.length,
      columns: upload.columns,
      rows: upload.rows,
      created_at: upload.uploadedAt || new Date().toISOString(),
    };
    list.unshift(entry);
    saveUploadsList(list);
    renderUploadHistory();
  }
  function renderUploadHistory() {
    const list = document.getElementById("uploadHistory"); if (!list) return;
    const items = loadUploadsList();
    if (!items.length) {
      list.innerHTML = `<li class="text-muted small text-center py-3">No uploads yet.</li>`;
      return;
    }
    list.innerHTML = items.map(u => `
      <li class="list-group-item d-flex justify-content-between align-items-center bg-transparent">
        <div style="cursor:pointer" data-load="${u.id}">
          <div class="fw-semibold small">${escapeHtml(u.file_name)}</div>
          <small class="text-muted">${escapeHtml(u.sheet_name || "")} · ${u.row_count} rows · ${new Date(u.created_at).toLocaleString()}</small>
        </div>
        <div class="d-flex gap-1">
          <button class="btn btn-sm btn-link" data-load="${u.id}" title="Load"><i class="fa-solid fa-arrow-up-right-from-square"></i></button>
          <button class="btn btn-sm btn-link text-danger" data-delete="${u.id}" aria-label="Delete"><i class="fa-regular fa-trash-can"></i></button>
        </div>
      </li>`).join("");
    list.querySelectorAll("[data-load]").forEach(b => {
      b.addEventListener("click", () => {
        const row = loadUploadsList().find(x => x.id === b.dataset.load); if (!row) return;
        const rows = row.rows || [];
        let columns = row.columns || (rows[0] ? Object.keys(rows[0]) : []);
        columns = cleanColumns(columns, rows);
        const dk = detectDateKey(columns, rows);
        applyDataset({ fileName: row.file_name, sheetName: row.sheet_name, columns, rows, dateKey: dk, uploadedAt: row.created_at });
        showSection("dashboard");
      });
    });
    list.querySelectorAll("[data-delete]").forEach(b => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const items2 = loadUploadsList();
        const row = items2.find(x => x.id === b.dataset.delete);
        const label = row ? row.file_name : "this upload";
        const modalEl = document.getElementById("confirmDeleteModal");
        document.getElementById("confirmDeleteName").textContent = label;
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        const confirmBtn = document.getElementById("confirmDeleteBtn");
        const onConfirm = () => {
          confirmBtn.removeEventListener("click", onConfirm);
          const next = loadUploadsList().filter(x => x.id !== b.dataset.delete);
          saveUploadsList(next);
          if (row && dataset && dataset.fileName === row.file_name && dataset.sheetName === (row.sheet_name || "")) {
            clearDataset();
            updateKPIs(); buildCharts(); rebuildTable(); refreshYearFilter();
          }
          modal.hide();
          toast(`Deleted "${label}"`, "secondary");
          renderUploadHistory();
        };
        confirmBtn.addEventListener("click", onConfirm);
        modalEl.addEventListener("hidden.bs.modal", () => confirmBtn.removeEventListener("click", onConfirm), { once: true });
        modal.show();
      });
    });
  }

  function initUpload() {
    const dz = document.getElementById("uploadDropzone");
    const input = document.getElementById("excelFile");
    if (!dz || !input) return;
    input.addEventListener("change", (e) => handleFile(e.target.files[0]));
    ["dragenter","dragover"].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("drag"); }));
    ["dragleave","drop"].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("drag"); }));
    dz.addEventListener("drop", (e) => { if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]); });
    document.getElementById("clearUpload")?.addEventListener("click", () => {
      if (!confirm("Remove ALL uploaded data? This clears the current dataset and upload history from this browser.")) return;
      parsedUpload = null;
      document.getElementById("uploadMeta")?.classList.add("d-none");
      input.value = "";
      // Wipe stored dataset + uploads history
      clearDataset();
      try { localStorage.removeItem(UPLOADS_KEY); } catch {}
      // Refresh UI
      updateKPIs(); buildCharts(); rebuildTable(); refreshYearFilter();
      renderUploadHistory();
      try { renderPreview && renderPreview(); } catch {}
      toast("All uploaded data removed", "secondary");
    });
    document.getElementById("renameColumns")?.addEventListener("click", openRenameColumnsModal);
    document.getElementById("renameColumnsSave")?.addEventListener("click", saveRenamedColumns);

    renderUploadHistory();
  }

  // ---------- Section nav ----------
  function showSection(name) {
    document.querySelectorAll(".app-section").forEach(s => s.classList.add("d-none"));
    document.getElementById("section-" + name)?.classList.remove("d-none");
    document.querySelectorAll(".sidebar-nav .nav-link").forEach(l => l.classList.toggle("active", l.dataset.section === name));
    if (window.innerWidth < 992) document.getElementById("sidebar")?.classList.remove("show");
    if (name === "reports") buildReports();
    if (name === "settings") updateSettingsInfo();
    requestAnimationFrame(() => {
      Object.values(chartRefs).forEach(c => { try { c?.resize?.(); } catch {} });
      try { reportColumnChartRef?.resize?.(); } catch {}
    });
  }

  // ---------- Dashboard init ----------
  async function initDashboard() {
    initTheme();
    const supa = getSb();
    const { data: { session } } = await supa.auth.getSession();
    const localSession = getLocalAdminSession();
    if (!session && !localSession) { window.location.replace("login.html"); return; }
    document.getElementById("userEmail").textContent = session?.user?.email || localSession.user.email;

    document.getElementById("pageLoader")?.classList.add("hidden");
    const td = document.getElementById("todayDate");
    if (td) td.textContent = new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"short",day:"numeric"});

    // Restore previously uploaded dataset from localStorage (persists across refresh)
    try {
      const saved = loadDataset();
      if (saved && Array.isArray(saved.rows) && saved.rows.length) {
        applyDataset(saved, { persist: false, silent: true });
      } else {
        updateKPIs(); buildCharts(); rebuildTable(); refreshYearFilter();
      }
    } catch (err) {
      console.warn("Failed to restore dataset:", err);
      try { localStorage.removeItem(DATASET_KEY); } catch {}
      updateKPIs(); buildCharts(); rebuildTable(); refreshYearFilter();
    }

    initUpload();

    document.getElementById("sidebarToggle")?.addEventListener("click", () => {
      const sb = document.getElementById("sidebar");
      const mw = document.getElementById("mainWrapper");
      if (window.innerWidth < 992) sb.classList.toggle("show");
      else { sb.classList.toggle("collapsed"); mw.classList.toggle("expanded"); }
    });

    document.getElementById("themeToggle")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark"); buildCharts();
    });
    document.getElementById("darkModeSwitch")?.addEventListener("change", (e) => {
      applyTheme(e.target.checked ? "dark" : "light"); buildCharts();
    });

    document.querySelectorAll("[data-section]").forEach(link => {
      link.addEventListener("click", (e) => { e.preventDefault(); showSection(link.dataset.section); });
    });

    document.getElementById("applyFilters")?.addEventListener("click", applyFilters);
    document.getElementById("resetFilters")?.addEventListener("click", resetFilters);

    // Live filter as user types or changes any filter
    ["filterSearch","filterExpType","filterUser","filterRegion","filterEsf",
     "filterDate","filterMonth","filterYear","filterFrom","filterTo"].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      const evt = el.tagName === "SELECT" || el.type === "date" ? "change" : "input";
      el.addEventListener(evt, () => applyFilters());
    });

    // Export buttons trigger DataTables' built-in exports
    const fireBtn = (sel) => { try { table?.button(sel).trigger(); } catch {} };
    document.getElementById("exportCsvBtn")?.addEventListener("click", () => fireBtn(".buttons-csv"));
    document.getElementById("exportExcelBtn")?.addEventListener("click", () => fireBtn(".buttons-excel"));
    document.getElementById("exportPdfBtn")?.addEventListener("click", () => {
      // Fallback: print dialog acts as "Save as PDF"
      try { table?.button(".buttons-print").trigger(); } catch { window.print(); }
    });

    // Status overview EXP-type filter
    document.getElementById("statusExpFilter")?.addEventListener("change", () => buildCharts());

    // Reports actions
    document.getElementById("exportReport")?.addEventListener("click", exportReport);
    document.getElementById("printReport")?.addEventListener("click", printReport);

    // Settings actions
    loadSettings();
    document.getElementById("settingPageSize")?.addEventListener("change", applySettings);
    document.getElementById("settingDateFormat")?.addEventListener("change", applySettings);
    document.getElementById("notifSwitch")?.addEventListener("change", (e) => {
      notifEnabled = !!e.target.checked;
      localStorage.setItem("narl-notif", String(notifEnabled));
    });
    document.getElementById("clearDatasetBtn")?.addEventListener("click", () => {
      if (!confirm("Clear the current dataset?")) return;
      clearDataset();
      updateKPIs(); buildCharts(); rebuildTable(); refreshYearFilter(); buildReports(); updateSettingsInfo();
      toast("Dataset cleared", "secondary");
    });
    document.getElementById("clearUploadsBtn")?.addEventListener("click", () => {
      if (!confirm("Clear all upload history?")) return;
      try { localStorage.removeItem(UPLOADS_KEY); } catch {}
      renderUploadHistory(); updateSettingsInfo(); buildReports();
      toast("Upload history cleared", "secondary");
    });

    const doLogout = async (e) => {
      e?.preventDefault();
      clearLocalAdminSession();
      await supa.auth.signOut();
      window.location.replace("login.html");
    };
    document.getElementById("logoutLink")?.addEventListener("click", doLogout);
    document.getElementById("logoutDropdown")?.addEventListener("click", doLogout);

    supa.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.replace("login.html");
    });

    toast(`Welcome back, ${session?.user?.email || localSession.user.email}`, "success");
  }

  return { initLogin, initSignup, initDashboard };
})();

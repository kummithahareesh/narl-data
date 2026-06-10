/* NARL Data Portal — Frontend logic (Supabase-powered) */
window.NARL = (function () {
  // ---------- Supabase config (publishable values, safe in browser) ----------
  const SUPABASE_URL = "https://fenravzdhdvjiwxofpuj.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlbnJhdnpkaGR2aml3eG9mcHVqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAzMjMxNjcsImV4cCI6MjA5NTg5OTE2N30.3ftcX9zLiSB-hVyZ7TgI3B23KU1lGKdEzsbYkj6Gros";
  const DEFAULT_ADMIN_EMAIL = "admin@narl.local";
  const DEFAULT_ADMIN_PASSWORD = "admin123";
  const LOCAL_ADMIN_SESSION_KEY = "narl-local-admin-session";
  let sb = null;
  function getSb() {
    if (!sb && window.supabase?.createClient) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, storage: localStorage },
      });
    }
    return sb;
  }

  function isDefaultAdmin(email, password) {
    return email.toLowerCase() === DEFAULT_ADMIN_EMAIL && password === DEFAULT_ADMIN_PASSWORD;
  }

  function createLocalAdminSession() {
    const session = {
      user: { email: DEFAULT_ADMIN_EMAIL },
      created_at: Date.now(),
    };
    localStorage.setItem(LOCAL_ADMIN_SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function getLocalAdminSession() {
    try {
      const raw = localStorage.getItem(LOCAL_ADMIN_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
      return null;
    }
  }

  function clearLocalAdminSession() {
    localStorage.removeItem(LOCAL_ADMIN_SESSION_KEY);
  }

  // ---------- Toast ----------
  function toast(message, variant = "primary") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const id = "t" + Date.now() + Math.random().toString(36).slice(2, 6);
    const colors = { primary:"bg-primary", success:"bg-success", danger:"bg-danger", warning:"bg-warning text-dark", info:"bg-info text-dark", secondary:"bg-secondary" };
    container.insertAdjacentHTML("beforeend", `
      <div id="${id}" class="toast align-items-center text-white ${colors[variant] || colors.primary} border-0" role="alert">
        <div class="d-flex">
          <div class="toast-body">${message}</div>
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
  function initTheme() { applyTheme(localStorage.getItem("narl-theme") || "light"); }

  // ---------- Password reveal ----------
  function wirePasswordToggle() {
    const toggle = document.getElementById("togglePassword");
    const pwd = document.getElementById("password");
    toggle?.addEventListener("click", () => {
      const isPwd = pwd.type === "password";
      pwd.type = isPwd ? "text" : "password";
      toggle.innerHTML = `<i class="fa-regular fa-eye${isPwd ? "-slash" : ""}"></i>`;
    });
  }

  // ---------- Login ----------
  function initLogin() {
    initTheme();
    wirePasswordToggle();
    const supa = getSb();

    // If already signed in, skip to dashboard
    supa?.auth.getSession().then(({ data }) => {
      if (data.session || getLocalAdminSession()) window.location.replace("index.html");
    });

    const form = document.getElementById("loginForm");
    const spinner = document.getElementById("loginSpinner");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      if (!email || password.length < 6) {
        toast("Enter a valid email and a password of at least 6 characters", "warning");
        return;
      }
      spinner.classList.remove("d-none");
      let error = null;
      try {
        const result = await supa.auth.signInWithPassword({ email, password });
        error = result.error;
        if (error && isDefaultAdmin(email, password)) {
          const signup = await supa.auth.signUp({
            email: DEFAULT_ADMIN_EMAIL,
            password: DEFAULT_ADMIN_PASSWORD,
            options: { data: { full_name: "NARL Admin" } },
          });
          if (!signup.error) error = null;
        }
      } catch (err) {
        error = err;
      }
      spinner.classList.add("d-none");
      if (error) {
        if (isDefaultAdmin(email, password)) {
          createLocalAdminSession();
          toast("Welcome back! Redirecting…", "success");
          setTimeout(() => window.location.replace("index.html"), 500);
          return;
        }
        toast(error.message || "Invalid credentials", "danger");
        return;
      }
      toast("Welcome back! Redirecting…", "success");
      setTimeout(() => window.location.replace("index.html"), 500);
    });
  }

  // ---------- Signup ----------
  function initSignup() {
    initTheme();
    wirePasswordToggle();
    const supa = getSb();

    const form = document.getElementById("signupForm");
    const spinner = document.getElementById("signupSpinner");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fullName = document.getElementById("fullName").value.trim().slice(0, 80);
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      if (!fullName || !email || password.length < 6) {
        toast("Fill all fields. Password must be at least 6 characters.", "warning");
        return;
      }
      spinner.classList.remove("d-none");
      const { data, error } = await supa.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: window.location.origin + "/login.html",
          data: { full_name: fullName },
        },
      });
      spinner.classList.add("d-none");
      if (error) { toast(error.message, "danger"); return; }
      if (data.session) {
        toast("Account created! Redirecting…", "success");
        setTimeout(() => window.location.replace("index.html"), 500);
      } else {
        toast("Check your email to confirm your account.", "info");
        setTimeout(() => window.location.replace("login.html"), 1500);
      }
    });
  }

  // ---------- Sample data (demo) ----------
  const categories = ["Atmospheric", "Radar", "Lidar", "Satellite", "Weather", "Ionosphere"];
  const statuses = [
    { label: "Active", cls: "status-active" },
    { label: "Pending", cls: "status-pending" },
    { label: "Under Review", cls: "status-review" },
    { label: "Rejected", cls: "status-rejected" },
  ];
  const pad = (n) => (n < 10 ? "0" + n : "" + n);
  const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  function generateData(n = 80) {
    const rows = [], today = new Date();
    for (let i = 0; i < n; i++) {
      const d = new Date(today); d.setDate(today.getDate() - Math.floor(Math.random() * 365));
      const cat = categories[Math.floor(Math.random()*categories.length)];
      const st = statuses[Math.floor(Math.random()*statuses.length)];
      rows.push({
        date: fmtDate(d), id: "NARL-" + (10000 + i), category: cat,
        status: `<span class="status-pill ${st.cls}">${st.label}</span>`,
        remarks: ["Verified data","Awaiting review","Calibration pending","Auto-ingested","Manual entry"][Math.floor(Math.random()*5)],
      });
    }
    return rows;
  }

  // ---------- Counters ----------
  function animateCounters() {
    document.querySelectorAll(".stat-value").forEach((el) => {
      const target = +el.dataset.count, dur = 1200, start = performance.now();
      const step = (now) => {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = Math.floor(p * target).toLocaleString();
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target.toLocaleString();
      };
      requestAnimationFrame(step);
    });
  }

  // ---------- Charts ----------
  let chartRefs = {};
  function buildCharts() {
    Object.values(chartRefs).forEach((c) => c?.destroy?.());
    chartRefs = {};
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    const text = dark ? "#cbd5e1" : "#374151";
    const grid = dark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.06)";
    Chart.defaults.color = text; Chart.defaults.borderColor = grid;

    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const monthly = months.map(() => Math.floor(Math.random() * 800) + 200);
    const yearly = [2200, 3100, 4800, 6200, 7400, 9800];
    const catCounts = categories.map(() => Math.floor(Math.random() * 200) + 50);
    const statusCounts = [42, 25, 18, 15];
    const grad = (ctx,a,b)=>{const g=ctx.createLinearGradient(0,0,0,300);g.addColorStop(0,a);g.addColorStop(1,b);return g;};
    const baseOpts = { responsive:true, maintainAspectRatio:false };

    const mk = (id, type, data, extra={}) => {
      const el = document.getElementById(id); if (!el) return;
      chartRefs[id] = new Chart(el.getContext("2d"), { type, data, options:{...baseOpts, ...extra}});
    };

    [["miniBarChart"],["barChart"]].forEach(([id]) => {
      const el = document.getElementById(id); if (!el) return;
      const ctx = el.getContext("2d");
      chartRefs[id] = new Chart(ctx, {
        type:"bar",
        data:{labels:months,datasets:[{label:"Records",data:monthly,backgroundColor:grad(ctx,"#4f46e5","#06b6d4"),borderRadius:8,borderSkipped:false}]},
        options:{...baseOpts,plugins:{legend:{display:false}},scales:{y:{grid:{color:grid}},x:{grid:{display:false}}}},
      });
    });

    mk("lineChart","line",
      {labels:["2021","2022","2023","2024","2025","2026"],datasets:[{label:"Records",data:yearly,borderColor:"#8b5cf6",backgroundColor:"rgba(139,92,246,.15)",fill:true,tension:.4,pointBackgroundColor:"#8b5cf6",pointRadius:5}]},
      {plugins:{legend:{display:false}}});
    mk("pieChart","pie",
      {labels:categories,datasets:[{data:catCounts,backgroundColor:["#4f46e5","#06b6d4","#8b5cf6","#10b981","#f59e0b","#ec4899"],borderWidth:0}]},
      {plugins:{legend:{position:"bottom"}}});
    mk("miniPieChart","pie",
      {labels:categories,datasets:[{data:catCounts,backgroundColor:["#4f46e5","#06b6d4","#8b5cf6","#10b981","#f59e0b","#ec4899"],borderWidth:0}]},
      {plugins:{legend:{position:"bottom"}}});
    mk("doughnutChart","doughnut",
      {labels:["Active","Pending","Review","Rejected"],datasets:[{data:statusCounts,backgroundColor:["#10b981","#f59e0b","#06b6d4","#ef4444"],borderWidth:0}]},
      {cutout:"65%",plugins:{legend:{position:"bottom"}}});
  }

  // ---------- DataTable ----------
  let table;
  function initTable() {
    const data = generateData(80);
    table = $("#recordsTable").DataTable({
      data: data.map(r => [r.date, r.id, r.category, r.status, r.remarks]),
      pageLength: 10, lengthMenu: [5,10,25,50],
      order: [[0,"desc"]], responsive: true, fixedHeader: true,
      dom: '<"d-flex justify-content-between flex-wrap gap-2 mb-3"Bf>rtip',
      buttons: [
        { extend:"copy", className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-regular fa-copy me-1"></i>Copy' },
        { extend:"csv",  className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-file-csv me-1"></i>CSV' },
        { extend:"excel",className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-file-excel me-1"></i>Excel' },
        { extend:"print",className:"btn btn-sm btn-outline-secondary", text:'<i class="fa-solid fa-print me-1"></i>Print' },
      ],
      language: { search: "", searchPlaceholder: "Search records..." },
    });
  }
  function applyFilters() {
    const search = document.getElementById("filterSearch").value;
    const date = document.getElementById("filterDate").value;
    const month = document.getElementById("filterMonth").value;
    const year = document.getElementById("filterYear").value;
    const from = document.getElementById("filterFrom").value;
    const to = document.getElementById("filterTo").value;
    $.fn.dataTable.ext.search.pop();
    $.fn.dataTable.ext.search.push((s, row) => {
      const d = row[0];
      if (date && d !== date) return false;
      if (month && !d.startsWith(month)) return false;
      if (year && !d.startsWith(year)) return false;
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
    table.search(search || "").draw();
    toast("Filters applied", "info");
  }
  function resetFilters() {
    ["filterSearch","filterDate","filterWeek","filterMonth","filterYear","filterFrom","filterTo"]
      .forEach(id => { const el=document.getElementById(id); if(el) el.value=""; });
    $.fn.dataTable.ext.search.pop();
    table.search("").draw();
    toast("Filters reset", "secondary");
  }

  // ---------- Excel upload ----------
  let parsedUpload = null; // { fileName, sheetName, columns, rows }

  function renderPreview() {
    const thead = document.querySelector("#uploadPreview thead");
    const tbody = document.querySelector("#uploadPreview tbody");
    if (!parsedUpload) { thead.innerHTML = ""; tbody.innerHTML = ""; return; }
    thead.innerHTML = `<tr>${parsedUpload.columns.map(c => `<th>${escapeHtml(String(c))}</th>`).join("")}</tr>`;
    const preview = parsedUpload.rows.slice(0, 50);
    tbody.innerHTML = preview.map(r =>
      `<tr>${parsedUpload.columns.map(c => `<td>${escapeHtml(String(r[c] ?? ""))}</td>`).join("")}</tr>`
    ).join("");
  }
  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[m]));
  }

  function handleFile(file) {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { toast("File too large (>15MB)", "warning"); return; }
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
        const sheetName = wb.SheetNames[0];
        const sheet = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
        const columns = rows.length ? Object.keys(rows[0]) : [];
        parsedUpload = { fileName: file.name, sheetName, columns, rows };
        document.getElementById("uploadMeta").classList.remove("d-none");
        document.getElementById("uploadFileName").textContent = file.name;
        document.getElementById("uploadFileInfo").textContent =
          `${sheetName} · ${rows.length.toLocaleString()} rows · ${columns.length} columns · showing first 50`;
        renderPreview();
        toast(`Parsed ${rows.length} rows from ${file.name}`, "success");
      } catch (err) {
        console.error(err);
        toast("Could not read file. Make sure it's a valid Excel/CSV.", "danger");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function saveUploadToServer() {
    if (!parsedUpload) return;
    const supa = getSb();
    const localSession = getLocalAdminSession();
    if (localSession) {
      toast("Demo admin mode: upload preview works, but cloud saving needs backend login.", "info");
      return;
    }
    const { data: { user } } = await supa.auth.getUser();
    if (!user) { toast("Please sign in again", "warning"); return; }
    const spinner = document.getElementById("saveSpinner");
    spinner.classList.remove("d-none");
    const { error } = await supa.from("excel_uploads").insert({
      user_id: user.id,
      file_name: parsedUpload.fileName,
      sheet_name: parsedUpload.sheetName,
      row_count: parsedUpload.rows.length,
      columns: parsedUpload.columns,
      rows: parsedUpload.rows.slice(0, 5000), // cap to keep payload sane
    });
    spinner.classList.add("d-none");
    if (error) { toast("Save failed: " + error.message, "danger"); return; }
    toast("Saved to your account ✓", "success");
    await loadUploadHistory();
  }

  async function loadUploadHistory() {
    const supa = getSb();
    const list = document.getElementById("uploadHistory");
    if (!list) return;
    if (getLocalAdminSession()) {
      list.innerHTML = `<li class="text-muted small text-center py-3">Backend fetch unavailable in this browser. Sign in again later to view saved uploads.</li>`;
      return;
    }
    let data = null;
    let error = null;
    try {
      const result = await supa.from("excel_uploads")
        .select("id, file_name, sheet_name, row_count, created_at")
        .order("created_at", { ascending: false })
        .limit(10);
      data = result.data;
      error = result.error;
    } catch (err) {
      error = err;
    }
    if (error) { list.innerHTML = `<li class="text-danger small text-center py-3">${error.message}</li>`; return; }
    if (!data?.length) { list.innerHTML = `<li class="text-muted small text-center py-3">No uploads yet.</li>`; return; }
    list.innerHTML = data.map(u => `
      <li class="list-group-item d-flex justify-content-between align-items-center bg-transparent">
        <div>
          <div class="fw-semibold small">${escapeHtml(u.file_name)}</div>
          <small class="text-muted">${escapeHtml(u.sheet_name || "")} · ${u.row_count} rows · ${new Date(u.created_at).toLocaleString()}</small>
        </div>
        <button class="btn btn-sm btn-link text-danger" data-delete="${u.id}" aria-label="Delete"><i class="fa-regular fa-trash-can"></i></button>
      </li>`).join("");
    list.querySelectorAll("[data-delete]").forEach(b => {
      b.addEventListener("click", async () => {
        const id = b.dataset.delete;
        const { error } = await supa.from("excel_uploads").delete().eq("id", id);
        if (error) toast(error.message, "danger");
        else { toast("Deleted", "secondary"); loadUploadHistory(); }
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
      parsedUpload = null;
      document.getElementById("uploadMeta").classList.add("d-none");
      input.value = "";
    });
    document.getElementById("saveUpload")?.addEventListener("click", saveUploadToServer);
    loadUploadHistory();
  }

  // ---------- Section navigation ----------
  function showSection(name) {
    document.querySelectorAll(".app-section").forEach(s => s.classList.add("d-none"));
    document.getElementById("section-" + name)?.classList.remove("d-none");
    document.querySelectorAll(".sidebar-nav .nav-link").forEach(l => {
      l.classList.toggle("active", l.dataset.section === name);
    });
    if (window.innerWidth < 992) document.getElementById("sidebar")?.classList.remove("show");
  }

  // ---------- Dashboard ----------
  async function initDashboard() {
    initTheme();
    const supa = getSb();

    // Session guard
    const { data: { session } } = await supa.auth.getSession();
    const localSession = getLocalAdminSession();
    if (!session && !localSession) { window.location.replace("login.html"); return; }
    document.getElementById("userEmail").textContent = session?.user?.email || localSession.user.email;

    setTimeout(() => document.getElementById("pageLoader")?.classList.add("hidden"), 300);

    const td = document.getElementById("todayDate");
    if (td) td.textContent = new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"short",day:"numeric"});

    animateCounters();
    initTable();
    buildCharts();
    initUpload();

    // Sidebar toggle
    document.getElementById("sidebarToggle")?.addEventListener("click", () => {
      const sb = document.getElementById("sidebar");
      const mw = document.getElementById("mainWrapper");
      if (window.innerWidth < 992) sb.classList.toggle("show");
      else { sb.classList.toggle("collapsed"); mw.classList.toggle("expanded"); }
    });

    // Theme
    document.getElementById("themeToggle")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark"); buildCharts();
    });
    document.getElementById("darkModeSwitch")?.addEventListener("change", (e) => {
      applyTheme(e.target.checked ? "dark" : "light"); buildCharts();
    });

    // Nav
    document.querySelectorAll("[data-section]").forEach(link => {
      link.addEventListener("click", (e) => { e.preventDefault(); showSection(link.dataset.section); });
    });

    // Filters
    document.getElementById("applyFilters")?.addEventListener("click", applyFilters);
    document.getElementById("resetFilters")?.addEventListener("click", resetFilters);

    // Logout
    const doLogout = async (e) => {
      e?.preventDefault();
      clearLocalAdminSession();
      await supa.auth.signOut();
      window.location.replace("login.html");
    };
    document.getElementById("logoutLink")?.addEventListener("click", doLogout);
    document.getElementById("logoutDropdown")?.addEventListener("click", doLogout);

    // React to auth changes (e.g. token expired in another tab)
    supa.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") window.location.replace("login.html");
    });

    toast(`Welcome back, ${session?.user?.email || localSession.user.email}`, "success");
  }

  return { initLogin, initSignup, initDashboard };
})();

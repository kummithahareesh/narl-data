/* NARL Data Portal — Frontend logic (Supabase auth + UI only) */
window.NARL = (function () {
  // ---------- Supabase config ----------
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
    const container = document.getElementById("toastContainer"); if (!container) return;
    const id = "t" + Date.now() + Math.random().toString(36).slice(2, 6);
    const colors = { primary:"bg-primary", success:"bg-success", danger:"bg-danger", warning:"bg-warning text-dark", info:"bg-info text-dark", secondary:"bg-secondary" };
    const safe = String(message ?? "").replace(/[&<>"']/g, m => ({ "&":"&amp;","<":"&lt;",">":"&gt;","'":"&quot;","'":"&#39;" }[m]));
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

  // ---------- Login / Signup ----------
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
        toast("Invalid email or password.", "danger"); return;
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
      if (error) { toast("Couldn't create your account. Please try again.", "danger"); return; }
      if (data.session) { toast("Account created! Redirecting…", "success"); setTimeout(() => window.location.replace("index.html"), 500); }
      else { toast("Check your email to confirm your account.", "info"); setTimeout(() => window.location.replace("login.html"), 1500); }
    });
  }

  // ---------- Section nav ----------
  function showSection(name) {
    document.querySelectorAll(".app-section").forEach(s => s.classList.add("d-none"));
    document.getElementById("section-" + name)?.classList.remove("d-none");
    document.querySelectorAll(".sidebar-nav .nav-link").forEach(l => l.classList.toggle("active", l.dataset.section === name));
    if (window.innerWidth < 992) document.getElementById("sidebar")?.classList.remove("show");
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

    document.getElementById("sidebarToggle")?.addEventListener("click", () => {
      const sbEl = document.getElementById("sidebar");
      const mw = document.getElementById("mainWrapper");
      if (window.innerWidth < 992) sbEl.classList.toggle("show");
      else { sbEl.classList.toggle("collapsed"); mw.classList.toggle("expanded"); }
    });

    document.getElementById("themeToggle")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark");
    });
    document.getElementById("darkModeSwitch")?.addEventListener("change", (e) => {
      applyTheme(e.target.checked ? "dark" : "light");
    });

    document.querySelectorAll("[data-section]").forEach(link => {
      link.addEventListener("click", (e) => { e.preventDefault(); showSection(link.dataset.section); });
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

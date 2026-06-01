/* NARL Data Portal — Frontend logic */
window.NARL = (function () {
  // ---------- Toast helper ----------
  function toast(message, variant = "primary") {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const id = "t" + Date.now();
    const colors = {
      primary: "bg-primary",
      success: "bg-success",
      danger: "bg-danger",
      warning: "bg-warning text-dark",
      info: "bg-info text-dark",
    };
    const html = `
      <div id="${id}" class="toast align-items-center text-white ${colors[variant] || colors.primary} border-0" role="alert">
        <div class="d-flex">
          <div class="toast-body">${message}</div>
          <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
      </div>`;
    container.insertAdjacentHTML("beforeend", html);
    const el = document.getElementById(id);
    const t = new bootstrap.Toast(el, { delay: 3000 });
    t.show();
    el.addEventListener("hidden.bs.toast", () => el.remove());
  }

  // ---------- Theme ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("narl-theme", theme);
    const btn = document.getElementById("themeToggle");
    if (btn) btn.innerHTML = theme === "dark"
      ? '<i class="fa-solid fa-sun"></i>'
      : '<i class="fa-solid fa-moon"></i>';
    const sw = document.getElementById("darkModeSwitch");
    if (sw) sw.checked = theme === "dark";
  }
  function initTheme() {
    const saved = localStorage.getItem("narl-theme") || "light";
    applyTheme(saved);
  }

  // ---------- Login page ----------
  function initLogin() {
    initTheme();
    const form = document.getElementById("loginForm");
    const toggle = document.getElementById("togglePassword");
    const pwd = document.getElementById("password");
    const spinner = document.getElementById("loginSpinner");

    toggle?.addEventListener("click", () => {
      const isPwd = pwd.type === "password";
      pwd.type = isPwd ? "text" : "password";
      toggle.innerHTML = `<i class="fa-regular fa-eye${isPwd ? "-slash" : ""}"></i>`;
    });

    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = document.getElementById("email").value.trim();
      const password = pwd.value.trim();
      if (!email || !password) {
        toast("Please fill in both fields", "warning");
        return;
      }
      spinner.classList.remove("d-none");
      setTimeout(() => {
        spinner.classList.add("d-none");
        toast("Login successful! Redirecting…", "success");
        setTimeout(() => (window.location.href = "index.html"), 600);
      }, 900);
    });
  }

  // ---------- Sample data ----------
  const categories = ["Atmospheric", "Radar", "Lidar", "Satellite", "Weather", "Ionosphere"];
  const statuses = [
    { label: "Active", cls: "status-active" },
    { label: "Pending", cls: "status-pending" },
    { label: "Under Review", cls: "status-review" },
    { label: "Rejected", cls: "status-rejected" },
  ];
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function fmtDate(d) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
  function generateData(n = 80) {
    const rows = [];
    const today = new Date();
    for (let i = 0; i < n; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - Math.floor(Math.random() * 365));
      const cat = categories[Math.floor(Math.random()*categories.length)];
      const st = statuses[Math.floor(Math.random()*statuses.length)];
      rows.push({
        date: fmtDate(d),
        id: "NARL-" + (10000 + i),
        category: cat,
        status: `<span class="status-pill ${st.cls}">${st.label}</span>`,
        remarks: ["Verified data", "Awaiting review", "Calibration pending", "Auto-ingested", "Manual entry"][Math.floor(Math.random()*5)],
      });
    }
    return rows;
  }

  // ---------- Animated counters ----------
  function animateCounters() {
    document.querySelectorAll(".stat-value").forEach((el) => {
      const target = +el.dataset.count;
      const dur = 1200, start = performance.now();
      function step(now) {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = Math.floor(p * target).toLocaleString();
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = target.toLocaleString();
      }
      requestAnimationFrame(step);
    });
  }

  // ---------- Charts ----------
  let chartRefs = {};
  function chartBaseColors() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    return {
      text: dark ? "#cbd5e1" : "#374151",
      grid: dark ? "rgba(255,255,255,.08)" : "rgba(0,0,0,.06)",
    };
  }
  function buildCharts() {
    Object.values(chartRefs).forEach((c) => c?.destroy?.());
    chartRefs = {};
    const { text, grid } = chartBaseColors();
    Chart.defaults.color = text;
    Chart.defaults.borderColor = grid;

    const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    const monthlyData = months.map(() => Math.floor(Math.random() * 800) + 200);
    const yearly = [2200, 3100, 4800, 6200, 7400, 9800];
    const catCounts = categories.map(() => Math.floor(Math.random() * 200) + 50);
    const statusCounts = [42, 25, 18, 15];

    const gradient = (ctx, c1, c2) => {
      const g = ctx.createLinearGradient(0,0,0,300);
      g.addColorStop(0,c1); g.addColorStop(1,c2);
      return g;
    };

    function makeBar(id) {
      const el = document.getElementById(id);
      if (!el) return;
      const ctx = el.getContext("2d");
      chartRefs[id] = new Chart(ctx, {
        type: "bar",
        data: {
          labels: months,
          datasets: [{
            label: "Records",
            data: monthlyData,
            backgroundColor: gradient(ctx, "#4f46e5", "#06b6d4"),
            borderRadius: 8, borderSkipped: false,
          }],
        },
        options: {
          responsive:true, maintainAspectRatio:false,
          plugins:{legend:{display:false}},
          scales:{ y:{grid:{color:grid}}, x:{grid:{display:false}} },
        },
      });
    }
    function makeLine(id) {
      const el = document.getElementById(id);
      if (!el) return;
      const ctx = el.getContext("2d");
      chartRefs[id] = new Chart(ctx, {
        type:"line",
        data:{
          labels:["2021","2022","2023","2024","2025","2026"],
          datasets:[{
            label:"Records", data:yearly,
            borderColor:"#8b5cf6", backgroundColor:"rgba(139,92,246,.15)",
            fill:true, tension:.4, pointBackgroundColor:"#8b5cf6", pointRadius:5,
          }],
        },
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false}}},
      });
    }
    function makePie(id) {
      const el = document.getElementById(id);
      if (!el) return;
      chartRefs[id] = new Chart(el.getContext("2d"), {
        type:"pie",
        data:{ labels:categories, datasets:[{
          data:catCounts,
          backgroundColor:["#4f46e5","#06b6d4","#8b5cf6","#10b981","#f59e0b","#ec4899"],
          borderWidth:0,
        }]},
        options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:"bottom"}}},
      });
    }
    function makeDoughnut(id) {
      const el = document.getElementById(id);
      if (!el) return;
      chartRefs[id] = new Chart(el.getContext("2d"), {
        type:"doughnut",
        data:{ labels:["Active","Pending","Review","Rejected"], datasets:[{
          data:statusCounts,
          backgroundColor:["#10b981","#f59e0b","#06b6d4","#ef4444"],
          borderWidth:0,
        }]},
        options:{responsive:true,maintainAspectRatio:false,cutout:"65%",plugins:{legend:{position:"bottom"}}},
      });
    }
    makeBar("miniBarChart");
    makePie("miniPieChart");
    makeBar("barChart");
    makeLine("lineChart");
    makePie("pieChart");
    makeDoughnut("doughnutChart");
  }

  // ---------- DataTable ----------
  let table;
  function initTable() {
    const data = generateData(80);
    table = $("#recordsTable").DataTable({
      data: data.map(r => [r.date, r.id, r.category, r.status, r.remarks]),
      pageLength: 10,
      lengthMenu: [5,10,25,50],
      order: [[0,"desc"]],
      responsive: true,
      fixedHeader: true,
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
    $.fn.dataTable.ext.search.push((settings, row) => {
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

  // ---------- Section nav ----------
  function showSection(name) {
    document.querySelectorAll(".app-section").forEach(s => s.classList.add("d-none"));
    const target = document.getElementById("section-" + name);
    if (target) target.classList.remove("d-none");
    document.querySelectorAll(".sidebar-nav .nav-link").forEach(l => {
      l.classList.toggle("active", l.dataset.section === name);
    });
    // collapse on mobile
    if (window.innerWidth < 992) document.getElementById("sidebar").classList.remove("show");
  }

  // ---------- Dashboard init ----------
  function initDashboard() {
    initTheme();

    // Hide loader
    setTimeout(() => {
      document.getElementById("pageLoader")?.classList.add("hidden");
    }, 400);

    // Today date
    const td = document.getElementById("todayDate");
    if (td) td.textContent = new Date().toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"short",day:"numeric"});

    animateCounters();
    initTable();
    buildCharts();

    // Sidebar toggle
    document.getElementById("sidebarToggle")?.addEventListener("click", () => {
      const sb = document.getElementById("sidebar");
      const mw = document.getElementById("mainWrapper");
      if (window.innerWidth < 992) {
        sb.classList.toggle("show");
      } else {
        sb.classList.toggle("collapsed");
        mw.classList.toggle("expanded");
      }
    });

    // Theme toggle
    document.getElementById("themeToggle")?.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "light";
      applyTheme(cur === "dark" ? "light" : "dark");
      buildCharts();
    });
    document.getElementById("darkModeSwitch")?.addEventListener("change", (e) => {
      applyTheme(e.target.checked ? "dark" : "light");
      buildCharts();
    });

    // Nav
    document.querySelectorAll(".sidebar-nav .nav-link[data-section]").forEach(link => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        showSection(link.dataset.section);
      });
    });

    // Filters
    document.getElementById("applyFilters")?.addEventListener("click", applyFilters);
    document.getElementById("resetFilters")?.addEventListener("click", resetFilters);

    toast("Welcome to NARL Data Portal", "success");
  }

  return { initLogin, initDashboard };
})();

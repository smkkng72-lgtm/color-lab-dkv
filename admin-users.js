/* DKV Learning Lab - Admin User Management */
(function () {
  "use strict";

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));

  const style = document.createElement("style");
  style.textContent = `
    #dkvUserAdmin{max-width:980px}
    #dkvUserAdmin .admin-grid{display:grid;grid-template-columns:minmax(260px, .9fr) minmax(300px,1.1fr);gap:16px}
    #dkvUserAdmin .admin-field{margin:12px 0}
    #dkvUserAdmin label{display:block;font-size:13px;font-weight:750;margin-bottom:5px}
    #dkvUserAdmin input,#dkvUserAdmin select{width:100%;padding:11px;border:1px solid #e7e9f0;border-radius:9px;font:inherit;background:#fff}
    #dkvUserAdmin .admin-table-wrap{overflow-x:auto}
    #dkvUserAdmin table{width:100%;border-collapse:collapse;font-size:13px}
    #dkvUserAdmin th,#dkvUserAdmin td{text-align:left;padding:10px;border-bottom:1px solid #e7e9f0;white-space:nowrap}
    #dkvUserAdmin th{color:#687087;background:#f8f9fc}
    #dkvUserAdmin .admin-message{font-size:13px;min-height:22px;margin-top:10px}
    #dkvUserAdmin .admin-count{font-size:12px;color:#687087}
    #dkvUserAdmin .user-status{font-size:11px;font-weight:700;padding:4px 7px;border-radius:20px;background:#e8f7ef;color:#137547}
    #dkvUserAdmin .user-status.off{background:#fff1e8;color:#a54b12}
    #dkvUserAdmin .user-actions{display:flex;gap:5px;flex-wrap:wrap}
    #dkvUserAdmin .user-actions button{font-size:11px;padding:6px 8px}
    #dkvUserAdmin .admin-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 14px}
    #dkvUserAdmin .admin-stat{background:#f8f9fc;border:1px solid #e7e9f0;border-radius:12px;padding:12px}
    #dkvUserAdmin .admin-stat strong{display:block;font-size:23px;color:#20243a}
    #dkvUserAdmin .admin-filters{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:8px;margin:12px 0}
    #dkvUserAdmin .admin-filters input,#dkvUserAdmin .admin-filters select{min-width:0;width:100%;padding:10px;border:1px solid #e7e9f0;border-radius:9px;background:#fff;font:inherit}
    @media(max-width:760px){#dkvUserAdmin .admin-grid{grid-template-columns:1fr}#dkvUserAdmin .admin-filters{grid-template-columns:1fr}#dkvUserAdmin .admin-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
  `;
  document.head.appendChild(style);

  function showPage() {
    const profile = window.DKV_PROFILE;
    const app = document.getElementById("app");
    if (!app) return;
    if (!profile || profile.role !== "admin") {
      alert("Menu ini hanya dapat diakses Administrator.");
      if (typeof window.go === "function") window.go("home");
      return;
    }

    app.innerHTML = `
      <div id="dkvUserAdmin">
        <div class="head">
          <div class="eyebrow">ADMINISTRASI</div>
          <h1>Manajemen Pengguna</h1>
          <p>Tambah akun siswa dan guru, lalu lihat daftar akun yang sudah terdaftar.</p>
        </div>
        <div class="admin-grid">
          <section class="panel">
            <h3>Tambah akun baru</h3>
            <form id="dkvCreateUserForm">
              <div class="admin-field">
                <label for="dkvNewName">Nama lengkap</label>
                <input id="dkvNewName" required maxlength="100" placeholder="Nama siswa/guru">
              </div>
              <div class="admin-field">
                <label for="dkvNewUsername">Username</label>
                <input id="dkvNewUsername" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" autocomplete="off" placeholder="contoh: ahmad01">
                <small class="tiny">3–30 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.</small>
              </div>
              <div class="admin-field">
                <label for="dkvNewPassword">Password awal</label>
                <input id="dkvNewPassword" type="password" required minlength="8" autocomplete="new-password" placeholder="Minimal 8 karakter">
              </div>
              <div class="admin-field">
                <label for="dkvNewRole">Jenis akun</label>
                <select id="dkvNewRole">
                  <option value="student">Siswa</option>
                  <option value="teacher">Guru</option>
                </select>
              </div>
              <div class="admin-field" id="dkvClassField">
                <label for="dkvNewClass">Kelas siswa</label>
                <select id="dkvNewClass">
                  <option value="">Pilih kelas</option>
                  <option value="X">Kelas X</option>
                  <option value="XI">Kelas XI</option>
                  <option value="XII">Kelas XII</option>
                </select>
              </div>
              <button class="btn" id="dkvCreateUserButton" type="submit">Buat akun</button>
              <div class="admin-message" id="dkvCreateUserMessage" role="status"></div>
            </form>
          </section>
          <section class="panel">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
              <h3 style="margin:0">Daftar pengguna</h3>
              <div style="display:flex;gap:7px;flex-wrap:wrap">
                <button class="btn light" id="dkvRefreshUsers" type="button">Muat ulang</button>
                <button class="btn light" id="dkvExportUsers" type="button">Export CSV</button>
                <button class="btn light" id="dkvTemplateUsers" type="button">Template CSV</button>
                <button class="btn light" id="dkvImportUsers" type="button">Import CSV</button>
                <input id="dkvImportFile" type="file" accept=".csv,text/csv" hidden>
              </div>
            </div>
            <div class="admin-stats">
              <div class="admin-stat"><span class="tiny">Kelas X</span><strong id="dkvCountX">—</strong></div>
              <div class="admin-stat"><span class="tiny">Kelas XI</span><strong id="dkvCountXI">—</strong></div>
              <div class="admin-stat"><span class="tiny">Kelas XII</span><strong id="dkvCountXII">—</strong></div>
            </div>
            <p class="admin-count" id="dkvUserCount">Memuat data...</p>
            <div class="admin-filters">
              <input id="dkvSearchUsers" type="search" placeholder="Cari nama atau username..." aria-label="Cari pengguna">
              <select id="dkvFilterRole" aria-label="Filter peran">
                <option value="">Semua peran</option><option value="student">Siswa</option><option value="teacher">Guru</option><option value="admin">Admin</option>
              </select>
              <select id="dkvFilterClass" aria-label="Filter kelas">
                <option value="">Semua kelas</option><option value="X">Kelas X</option><option value="XI">Kelas XI</option><option value="XII">Kelas XII</option><option value="none">Tanpa kelas</option>
              </select>
            </div>
            <div class="admin-table-wrap">
              <table>
                <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Kelas</th><th>Status</th><th>Aksi</th></tr></thead>
                <tbody id="dkvUsersRows"><tr><td colspan="6">Memuat data...</td></tr></tbody>
              </table>
            </div>
            <div class="admin-message" id="dkvListMessage" role="status"></div>
          </section>
        </div>
      </div>`;

    const client = window.DKV_SUPABASE;
    const roleSelect = document.getElementById("dkvNewRole");
    const classField = document.getElementById("dkvClassField");
    const form = document.getElementById("dkvCreateUserForm");
    const submit = document.getElementById("dkvCreateUserButton");
    const message = document.getElementById("dkvCreateUserMessage");

    roleSelect.addEventListener("change", () => {
      classField.style.display = roleSelect.value === "student" ? "block" : "none";
    });

    let allUsers = [];

    function renderUsers() {
      const rows = document.getElementById("dkvUsersRows");
      const count = document.getElementById("dkvUserCount");
      const query = document.getElementById("dkvSearchUsers").value.trim().toLowerCase();
      const role = document.getElementById("dkvFilterRole").value;
      const classFilter = document.getElementById("dkvFilterClass").value;

      const students = allUsers.filter(u => u.role === "student");
      document.getElementById("dkvCountX").textContent = students.filter(u => u.class_level === "X").length;
      document.getElementById("dkvCountXI").textContent = students.filter(u => u.class_level === "XI").length;
      document.getElementById("dkvCountXII").textContent = students.filter(u => u.class_level === "XII").length;

      const filtered = allUsers.filter(u => {
        const matchesQuery = !query || (u.full_name || "").toLowerCase().includes(query) || (u.username || "").toLowerCase().includes(query);
        const matchesRole = !role || u.role === role;
        const matchesClass = !classFilter || (classFilter === "none" ? !u.class_level : u.class_level === classFilter);
        return matchesQuery && matchesRole && matchesClass;
      });

      count.textContent = filtered.length + " dari " + allUsers.length + " akun ditampilkan";
      if (!filtered.length) {
        rows.innerHTML = '<tr><td colspan="6">Tidak ada pengguna yang cocok dengan pencarian/filter.</td></tr>';
        return;
      }
      rows.innerHTML = filtered.map(u => `
        <tr>
          <td>${escapeHtml(u.full_name || "-")}</td>
          <td>${escapeHtml(u.username || "-")}</td>
          <td>${escapeHtml(u.role || "-")}</td>
          <td>${escapeHtml(u.class_level || "-")}</td>
          <td><span class="user-status ${u.is_active === false ? "off" : ""}">${u.is_active === false ? "Nonaktif" : "Aktif"}</span></td>
          <td>${u.role === "admin" ? '<span class="tiny">Dilindungi</span>' : `
            <div class="user-actions">
              <button class="btn light" type="button" data-user-action="edit" data-user-id="${escapeHtml(u.user_id)}">Edit</button>
              <button class="btn light" type="button" data-user-action="password" data-user-id="${escapeHtml(u.user_id)}">Reset sandi</button>
              <button class="btn light" type="button" data-user-action="toggle" data-user-id="${escapeHtml(u.user_id)}">${u.is_active === false ? "Aktifkan" : "Nonaktifkan"}</button>
            </div>`}
          </td>
        </tr>`).join("");
    }

    async function loadUsers() {
      const rows = document.getElementById("dkvUsersRows");
      const count = document.getElementById("dkvUserCount");
      const listMessage = document.getElementById("dkvListMessage");
      rows.innerHTML = '<tr><td colspan="4">Memuat data...</td></tr>';
      listMessage.textContent = "";
      const { data, error } = await client
        .from("profiles")
        .select("user_id,full_name,username,role,class_level,is_active,created_at")
        .order("created_at", { ascending: false });
      if (error) {
        rows.innerHTML = '<tr><td colspan="6">Data belum dapat ditampilkan.</td></tr>';
        count.textContent = "";
        listMessage.textContent = "Gagal membaca profiles: " + error.message;
        listMessage.style.color = "#b45309";
        return;
      }
      allUsers = data || [];
      renderUsers();
    }

    ["dkvSearchUsers", "dkvFilterRole", "dkvFilterClass"].forEach(id => {
      document.getElementById(id).addEventListener("input", renderUsers);
      document.getElementById(id).addEventListener("change", renderUsers);
    });
    document.getElementById("dkvRefreshUsers").addEventListener("click", loadUsers);

    async function manageUser(action, userId, extra = {}) {
      const listMessage = document.getElementById("dkvListMessage");
      listMessage.style.color = "#687087";
      listMessage.textContent = "Menyimpan perubahan...";
      const { data, error } = await client.functions.invoke("manage-user", {
        body: { action, user_id: userId, ...extra }
      });
      if (error || data?.error) {
        let detail = data?.error || error?.message || "Terjadi kesalahan.";
        if (error?.context && typeof error.context.json === "function") {
          try { const payload = await error.context.json(); if (payload?.error) detail = payload.error; } catch (_) {}
        }
        listMessage.style.color = "#b45309";
        listMessage.textContent = "Gagal: " + detail;
        return false;
      }
      listMessage.style.color = "#16845f";
      listMessage.textContent = data?.message || "Perubahan berhasil disimpan.";
      await loadUsers();
      return true;
    }

    document.getElementById("dkvUsersRows").addEventListener("click", async (event) => {
      const button = event.target.closest("[data-user-action]");
      if (!button) return;
      const user = allUsers.find(u => u.user_id === button.dataset.userId);
      if (!user || user.role === "admin") return;
      const action = button.dataset.userAction;

      if (action === "edit") {
        const fullName = prompt("Nama lengkap:", user.full_name || "");
        if (fullName === null) return;
        if (!fullName.trim()) { alert("Nama lengkap tidak boleh kosong."); return; }
        let classLevel = user.class_level || "";
        if (user.role === "student") {
          classLevel = prompt("Kelas siswa: ketik X, XI, atau XII", classLevel);
          if (classLevel === null) return;
          classLevel = classLevel.trim().toUpperCase();
          if (!["X", "XI", "XII"].includes(classLevel)) { alert("Kelas harus X, XI, atau XII."); return; }
        }
        await manageUser("edit_profile", user.user_id, { full_name: fullName.trim(), class_level: user.role === "student" ? classLevel : null });
      } else if (action === "password") {
        const password = prompt("Masukkan password baru (minimal 8 karakter) untuk " + user.username + ":");
        if (password === null) return;
        if (password.length < 8) { alert("Password minimal 8 karakter."); return; }
        if (!confirm("Reset password akun " + user.username + "?")) return;
        await manageUser("reset_password", user.user_id, { password });
      } else if (action === "toggle") {
        const active = user.is_active === false;
        const question = active ? "Aktifkan kembali akun " + user.username + "?" : "Nonaktifkan akun " + user.username + "? Pengguna tidak dapat login, tetapi data belajarnya tetap disimpan.";
        if (!confirm(question)) return;
        await manageUser("set_active", user.user_id, { is_active: active });
      }
    });

    function downloadCsv(filename, rows) {
      const csv = rows.map(row => row.map(value => {
        const v = String(value ?? "");
        return '"' + v.replace(/"/g, '""') + '"';
      }).join(",")).join("\r\n");
      const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url; link.download = filename; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function parseCsv(text) {
      const rows = []; let row = [], value = "", quoted = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], next = text[i + 1];
        if (ch === '"' && quoted && next === '"') { value += '"'; i++; }
        else if (ch === '"') quoted = !quoted;
        else if (ch === "," && !quoted) { row.push(value); value = ""; }
        else if ((ch === "\n" || ch === "\r") && !quoted) {
          if (ch === "\r" && next === "\n") i++;
          row.push(value); value = "";
          if (row.some(cell => cell.trim() !== "")) rows.push(row);
          row = [];
        } else value += ch;
      }
      row.push(value);
      if (row.some(cell => cell.trim() !== "")) rows.push(row);
      return rows;
    }

    document.getElementById("dkvExportUsers").addEventListener("click", () => {
      const rows = [["full_name", "username", "role", "class_level", "status", "created_at"]];
      allUsers.forEach(u => rows.push([u.full_name, u.username, u.role, u.class_level || "", u.is_active === false ? "nonaktif" : "aktif", u.created_at || ""]));
      downloadCsv("dkv-learning-lab-pengguna.csv", rows);
    });

    document.getElementById("dkvTemplateUsers").addEventListener("click", () => {
      downloadCsv("template-import-pengguna-dkv.csv", [
        ["full_name", "username", "password", "role", "class_level"],
        ["Nama Siswa", "siswa02", "GantiPassword123", "student", "X"],
        ["Nama Guru", "guru02", "GantiPassword123", "teacher", ""]
      ]);
    });

    const importInput = document.getElementById("dkvImportFile");
    document.getElementById("dkvImportUsers").addEventListener("click", () => importInput.click());
    importInput.addEventListener("change", async () => {
      const file = importInput.files?.[0];
      if (!file) return;
      const listMessage = document.getElementById("dkvListMessage");
      const importButton = document.getElementById("dkvImportUsers");
      importButton.disabled = true;
      listMessage.style.color = "#687087";
      listMessage.textContent = "Membaca file CSV...";
      try {
        const parsed = parseCsv((await file.text()).replace(/^\uFEFF/, ""));
        if (parsed.length < 2) throw new Error("File CSV belum berisi baris akun.");
        const headers = parsed[0].map(h => h.trim().toLowerCase());
        const required = ["full_name", "username", "password", "role", "class_level"];
        const missing = required.filter(h => !headers.includes(h));
        if (missing.length) throw new Error("Kolom wajib belum lengkap: " + missing.join(", "));
        const index = Object.fromEntries(required.map(h => [h, headers.indexOf(h)]));
        let success = 0, failed = 0;
        const errors = [];
        const seen = new Set();
        const records = parsed.slice(1).filter(r => r.some(v => v.trim()));
        if (records.length > 200) throw new Error("Maksimal 200 akun per file. Bagi file menjadi beberapa bagian.");
        for (let i = 0; i < records.length; i++) {
          const r = records[i];
          const item = Object.fromEntries(required.map(h => [h, (r[index[h]] || "").trim()]));
          item.username = item.username.toLowerCase();
          item.role = item.role.toLowerCase();
          item.class_level = item.class_level.toUpperCase();
          const line = i + 2;
          if (seen.has(item.username)) { failed++; errors.push("Baris " + line + ": username berulang di file."); continue; }
          seen.add(item.username);
          if (!item.full_name || !/^[a-z0-9._-]{3,30}$/.test(item.username) || item.password.length < 8 ||
              !["student", "teacher"].includes(item.role) ||
              (item.role === "student" && !["X", "XI", "XII"].includes(item.class_level)) ||
              (item.role === "teacher" && item.class_level !== "")) {
            failed++; errors.push("Baris " + line + ": periksa nama, username, password, peran, dan kelas."); continue;
          }
          const { data, error } = await client.functions.invoke("create-user", {
            body: {
              full_name: item.full_name, username: item.username, password: item.password,
              role: item.role, class_level: item.role === "student" ? item.class_level : null
            }
          });
          if (error || data?.error) {
            failed++;
            errors.push("Baris " + line + " (" + item.username + "): " + (data?.error || error?.message || "gagal membuat akun"));
          } else success++;
          listMessage.textContent = "Memproses " + (i + 1) + "/" + records.length + " akun...";
        }
        await loadUsers();
        listMessage.style.color = failed ? "#b45309" : "#16845f";
        listMessage.textContent = "Import selesai: " + success + " berhasil, " + failed + " gagal." +
          (errors.length ? " " + errors.slice(0, 5).join(" ") : "") +
          (errors.length > 5 ? " Dan " + (errors.length - 5) + " kesalahan lainnya." : "");
      } catch (err) {
        listMessage.style.color = "#b45309";
        listMessage.textContent = "Import dibatalkan: " + err.message;
      } finally {
        importButton.disabled = false;
        importInput.value = "";
      }
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      message.textContent = "";
      message.style.color = "#687087";
      const username = document.getElementById("dkvNewUsername").value.trim().toLowerCase();
      const full_name = document.getElementById("dkvNewName").value.trim();
      const password = document.getElementById("dkvNewPassword").value;
      const role = roleSelect.value;
      const class_level = role === "student" ? document.getElementById("dkvNewClass").value : null;

      if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        message.textContent = "Username harus 3–30 karakter dan hanya memakai huruf kecil, angka, titik, _ atau -.";
        message.style.color = "#b45309";
        return;
      }
      if (password.length < 8 || !full_name) {
        message.textContent = "Nama wajib diisi dan password minimal 8 karakter.";
        message.style.color = "#b45309";
        return;
      }
      if (role === "student" && !class_level) {
        message.textContent = "Silakan pilih kelas siswa.";
        message.style.color = "#b45309";
        return;
      }

      submit.disabled = true;
      submit.textContent = "Membuat akun...";
      const { data, error } = await client.functions.invoke("create-user", {
        body: { username, password, full_name, role, class_level }
      });
      submit.disabled = false;
      submit.textContent = "Buat akun";

      if (error || data?.error) {
        let detail = data?.error || error?.message || "Terjadi kesalahan.";
        if (error?.context && typeof error.context.json === "function") {
          try {
            const payload = await error.context.json();
            if (payload?.error) detail = payload.error;
          } catch (_) {}
        }
        message.textContent = "Akun belum berhasil dibuat: " + detail;
        message.style.color = "#b45309";
        return;
      }

      message.textContent = "Berhasil membuat akun " + username + ". Berikan username dan password awal kepada pemilik akun.";
      message.style.color = "#16845f";
      form.reset();
      classField.style.display = "block";
      await loadUsers();
    });

    loadUsers();
    document.getElementById("crumb").textContent = "Manajemen Pengguna";
    document.querySelectorAll(".nav button").forEach((b) => b.classList.toggle("active", b.dataset.p === "users"));
    document.getElementById("side")?.classList.remove("open");
    window.scrollTo(0, 0);
  }

  function addAdminMenu(profile) {
    const nav = document.getElementById("nav");
    if (!nav || !profile || profile.role !== "admin") return;
    if (nav.querySelector('[data-p="users"]')) return;
    nav.insertAdjacentHTML("beforeend",
      '<div class="navlabel" id="dkvAdminNavLabel">ADMINISTRASI</div><button data-p="users">♙ &nbsp; Manajemen Pengguna</button>');
  }

  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.getElementById("nav");
    if (!nav) return;
    nav.addEventListener("click", (event) => {
      const button = event.target.closest('[data-p="users"]');
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      showPage();
    }, true);
    if (window.DKV_PROFILE) addAdminMenu(window.DKV_PROFILE);
  });

  window.addEventListener("dkv:profile-ready", (event) => addAdminMenu(event.detail));
  window.addEventListener("dkv:profile-cleared", () => {
    document.querySelector('[data-p="users"]')?.remove();
    document.getElementById("dkvAdminNavLabel")?.remove();
  });
})();

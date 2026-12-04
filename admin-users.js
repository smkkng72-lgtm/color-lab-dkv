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
    @media(max-width:760px){#dkvUserAdmin .admin-grid{grid-template-columns:1fr}}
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
              <button class="btn light" id="dkvRefreshUsers" type="button">Muat ulang</button>
            </div>
            <p class="admin-count" id="dkvUserCount">Memuat data...</p>
            <div class="admin-table-wrap">
              <table>
                <thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Kelas</th></tr></thead>
                <tbody id="dkvUsersRows"><tr><td colspan="4">Memuat data...</td></tr></tbody>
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

    async function loadUsers() {
      const rows = document.getElementById("dkvUsersRows");
      const count = document.getElementById("dkvUserCount");
      const listMessage = document.getElementById("dkvListMessage");
      rows.innerHTML = '<tr><td colspan="4">Memuat data...</td></tr>';
      listMessage.textContent = "";
      const { data, error } = await client
        .from("profiles")
        .select("full_name,username,role,class_level,created_at")
        .order("created_at", { ascending: false });
      if (error) {
        rows.innerHTML = '<tr><td colspan="4">Data belum dapat ditampilkan.</td></tr>';
        count.textContent = "";
        listMessage.textContent = "Gagal membaca profiles: " + error.message;
        listMessage.style.color = "#b45309";
        return;
      }
      count.textContent = (data || []).length + " akun terdaftar";
      if (!data || !data.length) {
        rows.innerHTML = '<tr><td colspan="4">Belum ada pengguna.</td></tr>';
        return;
      }
      rows.innerHTML = data.map((u) => `
        <tr>
          <td>${escapeHtml(u.full_name || "-")}</td>
          <td>${escapeHtml(u.username || "-")}</td>
          <td>${escapeHtml(u.role || "-")}</td>
          <td>${escapeHtml(u.class_level || "-")}</td>
        </tr>`).join("");
    }

    document.getElementById("dkvRefreshUsers").addEventListener("click", loadUsers);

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

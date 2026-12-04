import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const reply = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method tidak diizinkan." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  // Supabase Edge Functions menyediakan kumpulan key baru sebagai JSON.
  // Publishable key dipakai untuk memvalidasi sesi pengguna.
  // Secret key hanya dipakai di server untuk operasi admin (melewati RLS).
  const publishableKeys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
  const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}");
  const anonKey = publishableKeys.default;
  const serviceKey = secretKeys.default;

  if (!anonKey || !serviceKey) {
    return reply({ error: "Konfigurasi Supabase Publishable/Secret Key tidak tersedia pada Edge Function." }, 500);
  }
  const authHeader = req.headers.get("Authorization") || "";

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: authData, error: authError } = await caller.auth.getUser();
  if (authError || !authData.user) return reply({ error: "Sesi login tidak valid. Silakan login kembali." }, 401);

  const { data: callerProfile, error: profileError } = await admin
    .from("profiles").select("role").eq("user_id", authData.user.id).maybeSingle();

  if (profileError || callerProfile?.role !== "admin") {
    return reply({ error: "Hanya administrator yang dapat mengelola akun." }, 403);
  }

  let body: any;
  try { body = await req.json(); } catch { return reply({ error: "Format permintaan tidak valid." }, 400); }

  const action = String(body.action || "");
  const userId = String(body.user_id || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return reply({ error: "ID pengguna tidak valid." }, 400);
  }
  if (userId === authData.user.id) return reply({ error: "Akun administrator yang sedang digunakan tidak dapat diubah dari menu ini." }, 400);

  const { data: target, error: targetError } = await admin
    .from("profiles").select("user_id,role,username").eq("user_id", userId).maybeSingle();
  if (targetError || !target) return reply({ error: "Pengguna tidak ditemukan." }, 404);
  if (!["student", "teacher"].includes(target.role)) {
    return reply({ error: "Akun administrator dilindungi dan tidak dapat diubah di sini." }, 403);
  }

  if (action === "edit_profile") {
    const fullName = String(body.full_name || "").trim();
    const classLevel = body.class_level == null || body.class_level === "" ? null : String(body.class_level).toUpperCase();
    if (!fullName || fullName.length > 100) return reply({ error: "Nama wajib diisi dan maksimal 100 karakter." }, 400);
    if (target.role === "student" && !["X", "XI", "XII"].includes(classLevel)) {
      return reply({ error: "Kelas siswa harus X, XI, atau XII." }, 400);
    }
    if (target.role === "teacher" && classLevel !== null) return reply({ error: "Akun guru tidak menggunakan kelas siswa." }, 400);

    const { error } = await admin.from("profiles").update({
      full_name: fullName,
      class_level: target.role === "student" ? classLevel : null,
    }).eq("user_id", userId);
    if (error) return reply({ error: "Gagal memperbarui profil: " + error.message }, 400);
    return reply({ message: "Profil " + target.username + " berhasil diperbarui." });
  }

  if (action === "reset_password") {
    const password = String(body.password || "");
    if (password.length < 8) return reply({ error: "Password minimal 8 karakter." }, 400);
    const { error } = await admin.auth.admin.updateUserById(userId, { password });
    if (error) return reply({ error: "Gagal reset password: " + error.message }, 400);
    return reply({ message: "Password akun " + target.username + " berhasil direset. Sampaikan password baru secara pribadi kepada pemilik akun." });
  }

  if (action === "set_active") {
    if (typeof body.is_active !== "boolean") return reply({ error: "Status akun tidak valid." }, 400);
    const isActive = body.is_active;
    const { error: authUpdateError } = await admin.auth.admin.updateUserById(userId, {
      ban_duration: isActive ? "none" : "876000h",
    });
    if (authUpdateError) return reply({ error: "Gagal mengubah akses login: " + authUpdateError.message }, 400);

    const { error: dbError } = await admin.from("profiles")
      .update({ is_active: isActive }).eq("user_id", userId);
    if (dbError) {
      await admin.auth.admin.updateUserById(userId, {
        ban_duration: isActive ? "876000h" : "none",
      });
      return reply({ error: "Status login tidak tersimpan di profil: " + dbError.message }, 400);
    }
    return reply({ message: isActive ? "Akun " + target.username + " aktif kembali." : "Akun " + target.username + " dinonaktifkan. Data belajar tetap tersimpan." });
  }

  return reply({ error: "Perintah pengelolaan tidak dikenal." }, 400);
});

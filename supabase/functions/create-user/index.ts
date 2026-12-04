import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") || "";

  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const callerClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });

  const { data: callerData, error: callerError } = await callerClient.auth.getUser();
  if (callerError || !callerData.user) {
    return Response.json({ error: "Sesi login tidak valid." }, { status: 401, headers: cors });
  }

  const { data: callerProfile } = await admin
    .from("profiles").select("role").eq("user_id", callerData.user.id).maybeSingle();

  if (!callerProfile || !["teacher", "admin"].includes(callerProfile.role)) {
    return Response.json({ error: "Hanya guru/admin yang dapat membuat akun." }, { status: 403, headers: cors });
  }

  let body: any;
  try { body = await req.json(); } catch {
    return Response.json({ error: "Format permintaan tidak valid." }, { status: 400, headers: cors });
  }

  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  const fullName = String(body.full_name || "").trim();
  const classLevel = ["X", "XI", "XII"].includes(body.class_level) ? body.class_level : null;
  const role = ["student", "teacher"].includes(body.role) ? body.role : "student";

  if (!/^[a-z0-9._-]{3,30}$/.test(username) || password.length < 8 || !fullName) {
    return Response.json({ error: "Username minimal 3 karakter, password minimal 8 karakter, dan nama wajib diisi." }, { status: 400, headers: cors });
  }
  if (role === "teacher" && callerProfile.role !== "admin") {
    return Response.json({ error: "Hanya admin yang dapat membuat akun guru." }, { status: 403, headers: cors });
  }
  if (role === "student" && !classLevel) {
    return Response.json({ error: "Pilih kelas X, XI, atau XII." }, { status: 400, headers: cors });
  }

  const email = `${username}@users.dkvlearninglab.invalid`;
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { username, full_name: fullName, class_level: classLevel },
    app_metadata: { role },
  });

  if (createError || !created.user) {
    return Response.json({ error: "Akun gagal dibuat. Periksa apakah username sudah digunakan." }, { status: 400, headers: cors });
  }

  return Response.json({
    user: { id: created.user.id, username, full_name: fullName, role, class_level: classLevel },
    message: "Akun berhasil dibuat.",
  }, { status: 201, headers: cors });
});

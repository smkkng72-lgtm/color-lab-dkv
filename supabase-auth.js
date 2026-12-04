
(async function(){
  const cfg=window.DKV_SUPABASE_CONFIG||{};
  const configured=cfg.url && cfg.publishableKey &&
    !cfg.url.includes("PROJECT-REF") && !cfg.publishableKey.includes("REPLACE_WITH");
  if(!configured){console.info("DKV Learning Lab: Supabase belum dikonfigurasi; mode lokal tetap aktif.");return;}
  if(!window.supabase?.createClient){console.error("Supabase JS gagal dimuat.");return;}

  const client=window.supabase.createClient(cfg.url,cfg.publishableKey);
  window.DKV_SUPABASE=client;
  window.DKV_PROFILE=null;

  const gate=document.createElement("div");
  gate.id="dkvAuthGate";
  gate.innerHTML=`<div class="auth-card">
    <div class="eyebrow">SMK · DESAIN KOMUNIKASI VISUAL</div>
    <h1>DKV LEARNING LAB</h1>
    <p>Masuk menggunakan username dan password yang diberikan oleh guru.</p>
    <form id="dkvLoginForm">
      <label for="dkvUsername">Username</label>
      <input id="dkvUsername" autocomplete="username" required minlength="3" maxlength="30" placeholder="contoh: siswa01">
      <label for="dkvPassword">Password</label>
      <input id="dkvPassword" type="password" autocomplete="current-password" required>
      <button class="btn" id="dkvLoginButton" type="submit">Masuk ke ruang belajar</button>
    </form>
    <div id="dkvAuthMessage" role="status"></div>
    <p style="font-size:12px">Belum punya akun atau lupa password? Hubungi guru/pengelola DKV LEARNING LAB.</p>
  </div>`;
  document.body.appendChild(gate);
  gate.style.display="flex";

  const top=document.querySelector(".top");
  if(top){
    const area=document.createElement("span");
    area.id="dkvUserArea";
    area.innerHTML=`<span id="dkvUserPill"></span><button class="btn light" id="dkvLogout" style="display:none">Keluar</button>`;
    top.appendChild(area);
  }

  const msg=(t,bad=false)=>{
    const el=document.getElementById("dkvAuthMessage");
    if(el){el.textContent=t;el.style.color=bad?"#b45309":"#16845f";}
  };

  function usernameEmail(u){
    return u.trim().toLowerCase()+"@users.dkvlearninglab.invalid";
  }

  async function syncProgress(){
    const user=(await client.auth.getUser()).data.user;
    if(!user)return;
    const ids=[...(window.DKV_data?.done||[])];
    const notes=window.DKV_data?.notes||{};
    const keys=[...new Set([...ids,...Object.keys(notes)])].filter(k=>/^m(X|XI|XII)\d+$/.test(k));
    if(!keys.length)return;
    const rows=keys.map(k=>({
      user_id:user.id,
      module_key:k,
      completed:ids.includes(k),
      note:notes[k]||null,
      updated_at:new Date().toISOString()
    }));
    const {error}=await client.from("module_progress").upsert(rows,{onConflict:"user_id,module_key"});
    if(error)console.warn("Sinkronisasi progres gagal:",error.message);
  }
  window.DKV_syncProgress=syncProgress;

  async function activateSession(session){
    const {data:profile,error}=await client.from("profiles")
      .select("user_id,username,full_name,role,class_level,is_active")
      .eq("user_id",session.user.id).single();
    if(error||!profile){await client.auth.signOut();msg("Profil akun belum tersedia. Hubungi administrator.",true);return;}
    if(profile.is_active===false){
      await client.auth.signOut();
      window.DKV_PROFILE=null;
      msg("Akun ini sedang dinonaktifkan. Hubungi administrator DKV.",true);
      return;
    }
    window.DKV_PROFILE=profile;
    window.dispatchEvent(new CustomEvent("dkv:profile-ready",{detail:profile}));
    if(typeof window.DKV_useUserData==="function")window.DKV_useUserData(session.user);
    const {data:rows}=await client.from("module_progress")
      .select("module_key,completed,note").eq("user_id",session.user.id);
    if(rows){
      rows.forEach(r=>{
        if(r.completed&&!data.done.includes(r.module_key))data.done.push(r.module_key);
        if(r.note){data.notes=data.notes||{};data.notes[r.module_key]=r.note;}
      });
      localStorage.setItem("dkvLabData:"+session.user.id,JSON.stringify(window.DKV_data));
    }
    gate.style.display="none";
    const pill=document.getElementById("dkvUserPill");
    const logout=document.getElementById("dkvLogout");
    if(pill)pill.textContent=`${profile.full_name||profile.username} · ${profile.role}`;
    if(logout)logout.style.display="inline-block";
    if(typeof refreshNav==="function")refreshNav();
    if(typeof go==="function")go("home");
  }

  document.getElementById("dkvLoginForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const btn=document.getElementById("dkvLoginButton");
    const loginId=document.getElementById("dkvUsername").value.trim().toLowerCase();
    const password=document.getElementById("dkvPassword").value;
    const isEmail=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(loginId);
    const isUsername=/^[a-z0-9._-]{3,30}$/.test(loginId);
    if(!isEmail&&!isUsername){msg("Masukkan email yang valid atau username 3–30 karakter.",true);return;}
    btn.disabled=true;btn.textContent="Memeriksa akun…";msg("");
    const loginEmail=isEmail?loginId:usernameEmail(loginId);
    const {data:result,error}=await client.auth.signInWithPassword({email:loginEmail,password});
    btn.disabled=false;btn.textContent="Masuk ke ruang belajar";
    if(error){msg("Username atau password salah. Periksa kembali atau hubungi guru.",true);return;}
    await activateSession(result.session);
  });

  document.getElementById("dkvLogout")?.addEventListener("click",async()=>{
    await client.auth.signOut();
    window.DKV_PROFILE=null;
    if(typeof window.DKV_useUserData==="function")window.DKV_useUserData(null);
    gate.style.display="flex";
    document.getElementById("dkvPassword").value="";
    document.getElementById("dkvLogout").style.display="none";
    document.getElementById("dkvUserPill").textContent="";
    msg("Kamu sudah keluar.");
    if(typeof refreshNav==="function")refreshNav();
    if(typeof go==="function")go("home");
  });

  const {data:{session}}=await client.auth.getSession();
  if(session)await activateSession(session);
})();

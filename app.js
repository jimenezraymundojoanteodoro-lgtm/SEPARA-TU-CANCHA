const LOGO_SRC = "logo-cancha.png";
let CANCHAS_DB = [];
let MIS_CANCHAS_DB = [];
let BLOQUEOS_DB = [];

const mem = {};
const DB = {
  get(k, d) {
    try { const v = localStorage.getItem("stc_" + k); if (v !== null) return JSON.parse(v); } catch (e) {}
    return k in mem ? mem[k] : d;
  },
  set(k, v) {
    mem[k] = v;
    try { localStorage.setItem("stc_" + k, JSON.stringify(v)); } catch (e) {}
  }
};

const $ = (s, r = document) => r.querySelector(s);
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const iso = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const sumaDias = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const hoy = () => iso(new Date());
const fechaLarga = f => new Date(f + "T12:00:00").toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
const finHora = h => String(+String(h).slice(0, 2) + 1).padStart(2, "0") + ":00";
const normHora = h => String(h ?? "").slice(0, 5);
const reservas = () => DB.get("reservas", []);
const bloqueos = () => BLOQUEOS_DB;

function normalizarCancha(raw) {
  const hIni = Math.max(0, Math.min(23, parseInt(raw.hora_inicio ?? 8, 10) || 8));
  const hFin = Math.max(hIni + 1, Math.min(24, parseInt(raw.hora_fin ?? 23, 10) || 23));
  const horas = [];
  for (let h = hIni; h < hFin; h++) {
    horas.push(String(h).padStart(2, "0") + ":00");
  }
  const caractArr = String(raw.caracteristicas ?? "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  return {
    id: Number(raw.id),
    administrador_id: raw.administrador_id ? Number(raw.administrador_id) : null,
    nombre: raw.nombre || "Cancha sin nombre",
    zona: raw.zona || "Centro",
    tipo: raw.tipo || "Fútbol 7",
    dir: raw.direccion || raw.dir || "Sin dirección especificada",
    precio: Number(raw.precio_hora ?? raw.precio ?? 0),
    hora_inicio: hIni,
    hora_fin: hFin,
    horas,
    logo_url: raw.logo_url || "",
    qr_url: raw.qr_url || "",
    monto_adelanto: Number(raw.monto_adelanto ?? 20),
    acepta_pago_total: raw.acepta_pago_total !== undefined ? Boolean(Number(raw.acepta_pago_total)) : true,
    acepta_adelanto: raw.acepta_adelanto !== undefined ? Boolean(Number(raw.acepta_adelanto)) : true,
    acepta_despues: raw.acepta_despues !== undefined ? Boolean(Number(raw.acepta_despues)) : true,
    serv: caractArr,
    desc: raw.descripcion || raw.desc || "Sin descripción adicional."
  };
}

function normalizarBloqueo(raw) {
  return {
    id: Number(raw.id),
    canchaId: Number(raw.cancha_id ?? raw.canchaId),
    cancha_id: Number(raw.cancha_id ?? raw.canchaId),
    fecha: String(raw.fecha ?? ""),
    hora: normHora(raw.hora_inicio ?? raw.hora),
    hora_inicio: normHora(raw.hora_inicio ?? raw.hora),
    hora_fin: normHora(raw.hora_fin ?? ""),
    motivo: raw.motivo || ""
  };
}

const cancha = id => CANCHAS_DB.find(c => c.id === Number(id));
const horasDeCancha = id => cancha(id)?.horas || [];

const ocupada = (id, f, h) =>
  bloqueos().some(b =>
    Number(b.canchaId ?? b.cancha_id) === Number(id) &&
    String(b.fecha) === String(f) &&
    normHora(b.hora ?? b.hora_inicio) === normHora(h)
  ) ||
  reservas().some(r =>
    Number(r.canchaId ?? r.cancha_id) === Number(id) &&
    String(r.fecha) === String(f) &&
    normHora(r.hora ?? r.hora_inicio) === normHora(h) &&
    String(r.estado ?? "").toLowerCase() !== "cancelada"
  );

const pasada = (f, h) => f === hoy() && +String(h).slice(0, 2) <= new Date().getHours();
const disponible = (id, f, h) => !ocupada(id, f, h) && !pasada(f, h);
const libres = (id, f) => horasDeCancha(id).filter(h => disponible(id, f, h));
const aviso0 = "";

async function cargarCanchasPublicas() {
  try {
    const r = await fetch("api_canchas.php?accion=listar_publico");
    const data = await r.json();
    CANCHAS_DB = data.ok && Array.isArray(data.canchas) ? data.canchas.map(normalizarCancha) : [];
  } catch (e) {
    CANCHAS_DB = [];
  }
}

async function cargarMisCanchas() {
  try {
    const r = await fetch("api_canchas.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "mis_canchas" })
    });
    const data = await r.json();
    MIS_CANCHAS_DB = data.ok && Array.isArray(data.canchas) ? data.canchas.map(normalizarCancha) : [];
  } catch (e) {
    MIS_CANCHAS_DB = [];
  }
}

async function cargarBloqueosPublicos() {
  try {
    const r = await fetch("bloqueos.php?accion=listar_publico");
    const data = await r.json();
    BLOQUEOS_DB = data.ok && Array.isArray(data.bloqueos) ? data.bloqueos.map(normalizarBloqueo) : [];
  } catch (e) {
    BLOQUEOS_DB = [];
  }
}

async function cargarMisBloqueos() {
  try {
    const r = await fetch("bloqueos.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "mis_bloqueos" })
    });
    const data = await r.json();
    BLOQUEOS_DB = data.ok && Array.isArray(data.bloqueos) ? data.bloqueos.map(normalizarBloqueo) : [];
  } catch (e) {
    BLOQUEOS_DB = [];
  }
}

function animacionEntrada() {
  if (sessionStorage.getItem("stc_intro_vista")) return;
  sessionStorage.setItem("stc_intro_vista", "1");

  document.body.insertAdjacentHTML("afterbegin", `
    <div id="intro-anim" role="dialog" aria-label="Cargando Separa tu cancha">
      <div class="intro-box">
        <img class="intro-logo" src="${esc(LOGO_SRC)}" alt="Separa tu cancha · Reserva · Juega · Disfruta">
        <div class="intro-barra"><i></i></div>
        <button type="button" class="intro-saltar" id="intro-saltar">Saltar animación</button>
      </div>
    </div>
  `);

  const cerrar = () => {
    const el = $("#intro-anim");
    if (!el || el.classList.contains("oculto")) return;
    el.classList.add("oculto");
    setTimeout(() => el.remove(), 480);
  };

  $("#intro-saltar").onclick = cerrar;
  setTimeout(cerrar, 1200);
}

function layout() {
  const p = document.body.dataset.p;
  const cur = k => p === k ? ' aria-current="page"' : "";

  document.body.insertAdjacentHTML("afterbegin", `
    <div id="aviso" hidden>
      <div class="wrap"><span id="aviso-txt"></span><button type="button" id="aviso-x" aria-label="Cerrar aviso">Cerrar</button></div>
    </div>
    <header>
      <div class="wrap nav">
        <a class="logo" href="index.html" data-nav-inicio>
          <img class="logo-img" src="${esc(LOGO_SRC)}" alt="Logo Separa tu cancha" onerror="this.style.display='none'">
          <span>SEPARA TU <b>CANCHA</b></span>
        </a>
        <nav class="menu-top" aria-label="Menú principal">
          <a href="index.html" data-nav-inicio${cur("inicio")}>Inicio (Jugador)</a>
          <a href="index.html#canchas" data-nav-canchas>Canchas</a>
          <a href="index.html#como" data-nav-como>Cómo funciona</a>
          <a href="admin.html"${cur("admin")}>Cuenta Admin</a>
        </nav>
      </div>
    </header>
  `);

  document.body.insertAdjacentHTML("beforeend", `
    <footer>
      <div class="wrap">
        <span>Separa tu cancha · Sullana, Perú</span>
        <span>Jugadores sin cuenta · Administradores con inicio de sesión.</span>
      </div>
    </footer>
  `);

  const a = DB.get("aviso", aviso0);
  if (a) { $("#aviso-txt").textContent = "Aviso: " + a; $("#aviso").hidden = false; }
  $("#aviso-x").onclick = () => { $("#aviso").hidden = true; };
}

const banner = (c, g) => {
  const logoHtml = c.logo_url
    ? `<img src="${esc(c.logo_url)}" alt="${esc(c.nombre)}" style="position:absolute;left:12px;top:12px;z-index:2;width:44px;height:44px;object-fit:cover;border-radius:10px;border:1px solid var(--verde);background:#050706" onerror="this.style.display='none'">`
    : "";
  return `<div class="banner${g ? " grande" : ""}">${logoHtml}<span>${esc(c.tipo)}</span></div>`;
};

async function paginaInicio() {
  await Promise.all([cargarCanchasPublicas(), cargarBloqueosPublicos()]);

  const dias = [...Array(7).keys()].map(sumaDias);
  $("#f-dia").innerHTML = dias.map((d, i) => `<option value="${d}">${i === 0 ? "Hoy" : i === 1 ? "Mañana" : fechaLarga(d)}</option>`).join("");
  const zonas = [...new Set(CANCHAS_DB.map(c => c.zona))];
  $("#f-zona").innerHTML = `<option value="">Todas</option>` + zonas.map(z => `<option>${esc(z)}</option>`).join("");

  let modo = "todas";
  let idxSim = 0;

  function mostrarVista(nombreVista) {
    $("#vista-inicio").hidden = nombreVista !== "inicio";
    $("#vista-canchas").hidden = nombreVista !== "canchas";
    $("#vista-como").hidden = nombreVista !== "como";
    window.scrollTo(0, 0);
  }

  document.querySelectorAll("[data-nav-inicio]").forEach(a => {
    a.addEventListener("click", e => {
      if ($("#vista-inicio")) {
        e.preventDefault();
        mostrarVista("inicio");
      }
    });
  });
  document.querySelectorAll("[data-nav-canchas]").forEach(a => {
    a.addEventListener("click", e => {
      if ($("#vista-canchas")) {
        e.preventDefault();
        mostrarVista("canchas");
      }
    });
  });
  document.querySelectorAll("[data-nav-como]").forEach(a => {
    a.addEventListener("click", e => {
      if ($("#vista-como")) {
        e.preventDefault();
        mostrarVista("como");
      }
    });
  });

  $("#ir-canchas").onclick = () => mostrarVista("canchas");
  $("#ir-como").onclick = () => mostrarVista("como");
  $("#btn-volver-inicio").onclick = () => mostrarVista("inicio");
  $("#btn-volver-inicio-2").onclick = () => mostrarVista("inicio");

  function pintarSimulador() {
    if (!CANCHAS_DB.length) {
      $("#sim-titulo").textContent = "Aún no hay canchas registradas";
      $("#sim-meta").textContent = "Entra a Cuenta Admin y crea tu primera cancha.";
      $("#sim-horas").innerHTML = "";
      $("#sim-reservar").href = "admin.html";
      $("#sim-reservar").textContent = "Ir a Cuenta Admin";
      return;
    }

    const c = CANCHAS_DB[idxSim % CANCHAS_DB.length];
    $("#sim-titulo").textContent = c.nombre;
    $("#sim-meta").textContent = `${c.zona} · ${c.tipo} · ${c.hora_inicio}:00 a ${c.hora_fin}:00 · S/ ${c.precio}/h`;
    $("#sim-horas").innerHTML = c.horas.slice(0, 6).map(h => {
      const ok = disponible(c.id, hoy(), h);
      return ok
        ? `<a class="slot-demo" href="reserva.html?id=${c.id}&fecha=${hoy()}&hora=${h}">${h}</a>`
        : `<span class="slot-demo oc">${h}</span>`;
    }).join("");
    $("#sim-reservar").href = `reserva.html?id=${c.id}&fecha=${hoy()}`;
    $("#sim-reservar").textContent = "Ir a reservar";
  }

  function pintarZonasRapidas() {
    const cont = $("#zona-rapida");
    if (modo !== "zonas") { cont.style.display = "none"; return; }
    cont.style.display = "flex";
    const actual = $("#f-zona").value;
    cont.innerHTML = ["Todas", ...zonas].map(z => {
      const val = z === "Todas" ? "" : z;
      return `<button type="button" class="pill" data-z="${esc(val)}" aria-pressed="${actual === val}">${esc(z)}</button>`;
    }).join("");
  }

  function pintar() {
    const f = $("#f-dia").value;
    const z = $("#f-zona").value;
    const t = $("#f-tipo").value;
    const q = $("#f-texto").value.trim().toLowerCase();
    const p = parseFloat($("#f-precio").value);

    const lista = CANCHAS_DB.filter(c =>
      (!z || c.zona === z) &&
      (!t || c.tipo === t) &&
      (!q || c.nombre.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q) || c.serv.some(s => s.toLowerCase().includes(q))) &&
      (isNaN(p) || c.precio <= p)
    );

    $("#conteo").textContent = `${lista.length} ${lista.length === 1 ? "cancha encontrada" : "canchas encontradas"} para ${fechaLarga(f)}`;
    $("#lista").classList.toggle("lista-modo", modo === "lista");

    $("#lista").innerHTML = lista.length ? lista.map(c => {
      const l = libres(c.id, f);
      return `
        <article class="card">
          ${banner(c)}
          <div class="cuerpo">
            <div>
              <h3>${esc(c.nombre)}</h3>
              <div class="meta">${esc(c.dir)} · ${esc(c.zona)} · ${c.hora_inicio}:00 - ${c.hora_fin}:00</div>
            </div>
            <p class="meta">${esc(c.desc)}</p>
            <div class="chips">${c.serv.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div>
            <div class="libres">
              ${l.length
                ? l.slice(0, 4).map(h => `<a href="reserva.html?id=${c.id}&fecha=${f}&hora=${h}">${h}</a>`).join("") +
                  (l.length > 4 ? `<span class="meta">+${l.length - 4} más</span>` : "")
                : `<span class="meta">Sin horarios libres este día</span>`
              }
            </div>
            <div class="pie">
              <div class="precio">S/ ${c.precio} <small>/ hora</small></div>
              <a class="btn sm" href="reserva.html?id=${c.id}&fecha=${f}">Reservar turno</a>
            </div>
          </div>
        </article>`;
    }).join("") : `<div class="vacio">No hay canchas registradas con esos filtros todavía.</div>`;

    const hl = CANCHAS_DB.reduce((s, c) => s + libres(c.id, hoy()).length, 0);
    const minPrecio = CANCHAS_DB.length ? Math.min(...CANCHAS_DB.map(c => c.precio)) : 0;
    $("#stats").innerHTML = `
      <div><b>${CANCHAS_DB.length}</b><span>canchas en red</span></div>
      <div><b>${hl}</b><span>horas libres hoy</span></div>
      <div><b>S/ ${minPrecio}</b><span>desde por hora</span></div>
    `;
    pintarZonasRapidas();
  }

  $("#btn-rotar").onclick = () => { idxSim++; pintarSimulador(); };

  document.querySelectorAll(".m-tab").forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll(".m-tab").forEach(b => b.setAttribute("aria-selected", "false"));
      btn.setAttribute("aria-selected", "true");
      modo = btn.dataset.modo;
      pintar();
    };
  });

  $("#zona-rapida").onclick = e => {
    const b = e.target.closest("button[data-z]");
    if (!b) return;
    $("#f-zona").value = b.dataset.z;
    pintar();
  };

  ["#f-dia", "#f-zona", "#f-tipo", "#f-texto", "#f-precio"].forEach(s => $(s).addEventListener("input", pintar));
  pintarSimulador();
  pintar();
}

async function paginaReserva() {
  await Promise.all([cargarCanchasPublicas(), cargarBloqueosPublicos()]);
  const p = new URLSearchParams(location.search);
  const c = cancha(+p.get("id"));
  const app = $("#app");
  if (!c) {
    app.innerHTML = `<div class="vacio" style="margin-top:40px">No encontramos esa cancha. <a href="index.html">Volver al inicio</a></div>`;
    return;
  }

  document.title = `Reservar ${c.nombre} · Separa tu cancha`;
  const dias = [...Array(7).keys()].map(sumaDias);
  let fecha = dias.includes(p.get("fecha")) ? p.get("fecha") : hoy();
  let hora = p.get("hora");
  if (hora && !disponible(c.id, fecha, hora)) hora = null;

  const formEl = $("#form");
  const msgEl = $("#msg");
  if (formEl && msgEl && !$("#bloque-pago-reserva")) {
    const opcionesDisponibles = [];
    if (c.acepta_pago_total) opcionesDisponibles.push({ val: "total", txt: "Pago total para confirmar reserva" });
    if (c.acepta_adelanto) opcionesDisponibles.push({ val: "adelanto", txt: "Pago de adelanto para reservar" });
    if (c.acepta_despues) opcionesDisponibles.push({ val: "despues", txt: "Pago después del juego" });
    if (!opcionesDisponibles.length) {
      opcionesDisponibles.push({ val: "despues", txt: "Pago después del juego" });
    }

    const radiosHtml = opcionesDisponibles.map((op, idx) => `
      <label style="display:flex;align-items:center;gap:8px;flex-direction:row">
        <input type="radio" name="modalidad_pago" value="${op.val}" ${idx === 0 ? "checked" : ""} style="width:auto">
        <span>${op.txt}</span>
      </label>
    `).join("");

    msgEl.insertAdjacentHTML("beforebegin", `
      <div class="bloque" id="bloque-pago-reserva">
        <h3>4. Modalidad de pago</h3>
        <div style="display:flex;flex-direction:column;gap:10px">${radiosHtml}</div>
        <div id="panel-qr-comprobante" style="display:flex;flex-direction:column;gap:10px;margin-top:14px">
          <p id="texto-monto-pago" style="margin:0;font-size:.95rem"></p>
          <img id="img-qr-cancha" alt="QR de pago de la cancha" style="display:none;max-width:180px;border-radius:10px;background:#fff;padding:6px">
          <label>Sube la captura de tu pago (Yape / Plin / transferencia)
            <input type="file" id="input-comprobante-archivo" accept="image/*">
          </label>
          <input type="hidden" id="comprobante-url">
          <small id="estado-comprobante" style="opacity:.85"></small>
        </div>
      </div>
    `);
  }

  function actualizarVistaPago() {
    const panel = $("#panel-qr-comprobante");
    if (!panel) return;
    const elegida = document.querySelector('input[name="modalidad_pago"]:checked')?.value || "despues";
    const ocultoComp = $("#comprobante-url");
    const textoMonto = $("#texto-monto-pago");
    const imgQr = $("#img-qr-cancha");

    if (elegida === "despues") {
      panel.style.display = "none";
      if (ocultoComp) ocultoComp.value = "";
      return;
    }

    panel.style.display = "flex";
    if (textoMonto) {
      textoMonto.textContent = elegida === "total"
        ? `Monto total a pagar: S/ ${Number(c.precio || 0).toFixed(2)}`
        : `Monto de adelanto a pagar: S/ ${Number(c.monto_adelanto || 20).toFixed(2)}`;
    }
    if (imgQr) {
      if (c.qr_url) {
        imgQr.src = c.qr_url;
        imgQr.style.display = "block";
      } else {
        imgQr.style.display = "none";
      }
    }
  }

  document.querySelectorAll('input[name="modalidad_pago"]').forEach(r => {
    r.addEventListener("change", actualizarVistaPago);
  });

  const inputComp = $("#input-comprobante-archivo");
  if (inputComp && typeof subirImagenDispositivo === "function") {
    inputComp.addEventListener("change", async () => {
      if (!inputComp.files?.[0]) return;
      const estadoComp = $("#estado-comprobante");
      const ocultoComp = $("#comprobante-url");
      try {
        if (estadoComp) estadoComp.textContent = "Subiendo comprobante a uploads/...";
        const ruta = await subirImagenDispositivo(inputComp);
        if (ocultoComp) ocultoComp.value = ruta;
        if (estadoComp) estadoComp.textContent = "Comprobante listo: " + ruta;
      } catch (err) {
        if (estadoComp) estadoComp.textContent = "Error: " + err.message;
      }
    });
  }

  $("#info").innerHTML = `
    ${banner(c, true)}
    <div style="margin-top:20px">
      <h1 style="font-size:2rem;letter-spacing:-.03em">${esc(c.nombre)}</h1>
      <p class="meta">${esc(c.dir)}, ${esc(c.zona)} · Horario habitual: ${c.hora_inicio}:00 a ${c.hora_fin}:00</p>
      <p style="margin:12px 0">${esc(c.desc)}</p>
      <div class="chips">${c.serv.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div>
    </div>`;

  function pintar() {
    $("#dias").innerHTML = dias.map(d => {
      const t = new Date(d + "T12:00:00");
      return `<button type="button" class="dia" data-d="${d}" aria-pressed="${d === fecha}">
        <small>${t.toLocaleDateString("es-PE", { weekday: "short" })}</small>
        <b>${t.getDate()}</b>
        <small>${t.toLocaleDateString("es-PE", { month: "short" })}</small>
      </button>`;
    }).join("");

    $("#horas").innerHTML = c.horas.map(h =>
      `<button type="button" class="hora" data-h="${h}" aria-pressed="${h === hora}" ${disponible(c.id, fecha, h) ? "" : "disabled"}>${h}</button>`
    ).join("");

    $("#resumen").innerHTML = `
      <div class="fila"><span>Cancha</span><b>${esc(c.nombre)}</b></div>
      <div class="fila"><span>Fecha</span><b>${fechaLarga(fecha)}</b></div>
      <div class="fila"><span>Horario</span><b>${hora ? hora + " a " + finHora(hora) : "Elige una hora"}</b></div>
      <div class="fila"><span>Duración</span><b>1 hora</b></div>
      <div class="total"><span class="meta">Total en cancha</span><b>S/ ${c.precio}</b></div>`;

    $("#enviar").disabled = !hora;
    actualizarVistaPago();
  }

  $("#dias").onclick = e => { const b = e.target.closest(".dia"); if (b) { fecha = b.dataset.d; hora = null; pintar(); } };
  $("#horas").onclick = e => { const b = e.target.closest(".hora"); if (b && !b.disabled) { hora = b.dataset.h; pintar(); } };

  $("#form").onsubmit = async e => {
    e.preventDefault();
    const n = $("#nombre").value.trim(), cel = $("#cel").value.trim(), m = $("#msg");
    const modalidadPago = document.querySelector('input[name="modalidad_pago"]:checked')?.value || "despues";
    const comprobanteUrl = ($("#comprobante-url")?.value || "").trim();

    const err = t => { m.innerHTML = `<div class="msg err" role="alert">${t}</div>`; };
    if (!hora) return err("Elige una hora libre.");
    if (n.length < 3) return err("Escribe tu nombre completo.");
    if (!/^9\d{8}$/.test(cel)) return err("Escribe un celular de 9 dígitos que empiece con 9.");
    if (!disponible(c.id, fecha, hora)) { hora = null; pintar(); return err("Esa hora acaba de ocuparse. Elige otra."); }
    if ((modalidadPago === "total" || modalidadPago === "adelanto") && !comprobanteUrl) {
      return err("Sube la captura de tu comprobante de pago o elige Pago después del juego.");
    }

    const payload = JSON.stringify({
      cancha_id: c.id,
      nombre_cliente: n,
      telefono: cel,
      fecha,
      hora_inicio: hora,
      hora_fin: finHora(hora),
      modalidad_pago: modalidadPago,
      comprobante_url: comprobanteUrl
    });

    const endpoints = ["guardar_reserva.php", "guardar_reservas.php", "Guardar_reservas.php"];
    let data = null;
    let conecto = false;

    for (const url of endpoints) {
      try {
        const resp = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload
        });
        if (!resp.ok) continue;
        const txt = await resp.text();
        data = JSON.parse(txt);
        conecto = true;
        break;
      } catch (errFetch) {}
    }

    if (!conecto || !data) {
      return err("No se encontró guardar_reserva.php ni guardar_reservas.php en la carpeta del proyecto.");
    }

    if (!data.ok) {
      return err(data.mensaje || "No se pudo guardar la reserva en la base de datos.");
    }

    const n0 = DB.get("seq", 1), codigo = "STC-" + String(n0).padStart(4, "0");
    DB.set("seq", n0 + 1);
    DB.set("reservas", [...reservas(), {
      id: data.id || n0,
      codigo,
      canchaId: c.id,
      administradorId: c.administrador_id,
      fecha,
      hora,
      nombre: n,
      cel,
      nota: $("#nota").value.trim(),
      modalidad_pago: modalidadPago,
      comprobante_url: comprobanteUrl,
      estado: "Pendiente"
    }]);

    $("#contenido").hidden = true;
    $("#exito").hidden = false;
    $("#exito").innerHTML = `
      <div class="check">✓</div>
      <h1 style="letter-spacing:-.03em">Solicitud enviada</h1>
      <p class="meta">El administrador revisará tu pedido y te contactará al ${esc(cel)}.</p>
      <div class="codigo">${codigo}</div>
      <div class="bloque">
        <div class="fila"><span>Cancha</span><b>${esc(c.nombre)}</b></div>
        <div class="fila"><span>Fecha</span><b>${fechaLarga(fecha)}</b></div>
        <div class="fila"><span>Horario</span><b>${hora} a ${finHora(hora)}</b></div>
        <div class="fila"><span>Modalidad de pago</span><b>${esc(modalidadPago)}</b></div>
        <div class="fila"><span>A nombre de</span><b>${esc(n)}</b></div>
        <div class="fila"><span>Estado</span><b>Pendiente de confirmación</b></div>
      </div>
      <div class="acciones">
        <a class="btn" href="index.html">Volver al inicio</a>
        <a class="btn sec" href="reserva.html?id=${c.id}">Reservar otra hora</a>
      </div>`;
    window.scrollTo(0, 0);
  };

  pintar();
}

function paginaAdmin() {
  let filtro = "Todas";
  let seccionActiva = "canchas";
  let adminActual = null;
  let inicializado = false;

  function cambiarSeccionAdmin(sec) {
    seccionActiva = sec;
    document.querySelectorAll("#admin-tabs .pill").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.sec === sec));
    });
    $("#sec-admin-canchas").hidden = sec !== "canchas";
    $("#sec-admin-reservas").hidden = sec !== "reservas";
    $("#sec-admin-bloqueos").hidden = sec !== "bloqueos";
    $("#sec-admin-avisos").hidden = sec !== "avisos";
  }

  function refrescarHorasBloqueo() {
    const idCancha = +$("#b-cancha").value;
    const cObj = MIS_CANCHAS_DB.find(x => x.id === idCancha);
    const horasDisp = cObj ? cObj.horas : [];
    $("#b-hora").innerHTML = horasDisp.length
      ? horasDisp.map(h => `<option value="${esc(h)}">${esc(h)}</option>`).join("")
      : `<option value="">Sin horas configuradas</option>`;
  }

  function poblarSelectorMisCanchas() {
    if (!MIS_CANCHAS_DB.length) {
      $("#b-cancha").innerHTML = `<option value="">No tienes canchas registradas aún</option>`;
      $("#b-hora").innerHTML = `<option value="">--</option>`;
      return;
    }
    const prev = +$("#b-cancha").value;
    $("#b-cancha").innerHTML = MIS_CANCHAS_DB.map(c => `<option value="${c.id}">${esc(c.nombre)} (${esc(c.tipo)})</option>`).join("");
    if (MIS_CANCHAS_DB.some(c => c.id === prev)) {
      $("#b-cancha").value = String(prev);
    }
    refrescarHorasBloqueo();
  }

  function limpiarFormularioCancha() {
    $("#c-id").value = "";
    $("#c-nombre").value = "";
    $("#c-tipo").value = "Fútbol 7";
    $("#c-zona").value = "";
    $("#c-dir").value = "";
    $("#c-precio").value = "";
    $("#c-logo").value = "";
    if ($("#c-qr")) $("#c-qr").value = "";
    if ($("#c-adelanto")) $("#c-adelanto").value = "20";
    if ($("#c-pago-total")) $("#c-pago-total").checked = true;
    if ($("#c-pago-adelanto")) $("#c-pago-adelanto").checked = true;
    if ($("#c-pago-despues")) $("#c-pago-despues").checked = true;
    $("#c-hini").value = "8";
    $("#c-hfin").value = "23";
    $("#c-caract").value = "";
    $("#c-desc").value = "";
    $("#form-cancha-titulo").textContent = "Crear cancha y perfil";
    $("#btn-guardar-cancha").textContent = "Guardar cancha";
  }

  function pintarMisCanchas() {
    const cont = $("#lista-mis-canchas");
    if (!MIS_CANCHAS_DB.length) {
      cont.innerHTML = `<div class="vacio">Aún no registraste ninguna cancha en tu cuenta. Usa el formulario de arriba para crear tu primera cancha.</div>`;
      return;
    }
    cont.innerHTML = MIS_CANCHAS_DB.map(c => `
      <article class="card">
        ${banner(c)}
        <div class="cuerpo">
          <div>
            <h3>${esc(c.nombre)}</h3>
            <div class="meta">${esc(c.dir)} · ${esc(c.zona)} · ${c.hora_inicio}:00 a ${c.hora_fin}:00</div>
          </div>
          <p class="meta">${esc(c.desc)}</p>
          <div class="chips">${c.serv.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div>
          <div class="pie">
            <div class="precio">S/ ${c.precio} <small>/ hora</small></div>
            <div class="acc">
              <button type="button" class="btn sm sec" data-editar="${c.id}">Editar perfil</button>
              <button type="button" class="btn sm rojo" data-borrar="${c.id}">Borrar</button>
            </div>
          </div>
        </div>
      </article>
    `).join("");
  }

  async function mostrarEstadoAuth() {
    const loginSec = $("#login-admin");
    const panelSec = $("#panel-admin");

    try {
      const r = await fetch("login_admin.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accion: "estado" })
      });
      const ses = await r.json();

      if (!ses.logueado) {
        adminActual = null;
        loginSec.hidden = false;
        panelSec.hidden = true;
        return;
      }

      adminActual = ses;
      loginSec.hidden = true;
      panelSec.hidden = false;
      $("#adm-sesion-txt").textContent = `Sesión iniciada como ${ses.nombre}`;
      await Promise.all([cargarMisCanchas(), cargarMisBloqueos()]);
      poblarSelectorMisCanchas();
      pintarMisCanchas();
    } catch (err) {
      loginSec.hidden = false;
      panelSec.hidden = true;
      $("#login-msg").innerHTML = `<div class="msg err">Error al conectar con login_admin.php. Revisa XAMPP.</div>`;
      return;
    }

    if (!inicializado) {
      inicializado = true;
      $("#b-fecha").min = $("#b-fecha").value = hoy();
      $("#b-cancha").addEventListener("change", refrescarHorasBloqueo);

      $("#admin-tabs").onclick = e => {
        const b = e.target.closest("button[data-sec]");
        if (b) cambiarSeccionAdmin(b.dataset.sec);
      };

      $("#btn-limpiar-cancha").onclick = limpiarFormularioCancha;

      $("#form-cancha").onsubmit = async e => {
        e.preventDefault();
        const msg = $("#c-msg");
        const payload = {
          accion: "guardar_cancha",
          id: $("#c-id").value,
          nombre: $("#c-nombre").value.trim(),
          tipo: $("#c-tipo").value,
          zona: $("#c-zona").value.trim(),
          direccion: $("#c-dir").value.trim(),
          precio_hora: $("#c-precio").value,
          logo_url: $("#c-logo").value.trim(),
          qr_url: $("#c-qr") ? $("#c-qr").value.trim() : "",
          monto_adelanto: $("#c-adelanto") ? $("#c-adelanto").value : 20,
          acepta_pago_total: $("#c-pago-total") ? $("#c-pago-total").checked : true,
          acepta_adelanto: $("#c-pago-adelanto") ? $("#c-pago-adelanto").checked : true,
          acepta_despues: $("#c-pago-despues") ? $("#c-pago-despues").checked : true,
          hora_inicio: $("#c-hini").value,
          hora_fin: $("#c-hfin").value,
          caracteristicas: $("#c-caract").value.trim(),
          descripcion: $("#c-desc").value.trim()
        };

        const resp = await fetch("api_canchas.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await resp.json();
        if (!data.ok) {
          msg.innerHTML = `<div class="msg err" role="alert">${esc(data.mensaje || "No se pudo guardar la cancha.")}</div>`;
          return;
        }

        msg.innerHTML = `<div class="msg">${esc(data.mensaje || "Guardado correctamente.")}</div>`;
        limpiarFormularioCancha();
        await Promise.all([cargarMisCanchas(), cargarMisBloqueos()]);
        poblarSelectorMisCanchas();
        pintarMisCanchas();
        pintar();
      };

      $("#lista-mis-canchas").onclick = async e => {
        const btnEdit = e.target.closest("button[data-editar]");
        if (btnEdit) {
          const item = MIS_CANCHAS_DB.find(x => x.id === Number(btnEdit.dataset.editar));
          if (!item) return;
          $("#c-id").value = item.id;
          $("#c-nombre").value = item.nombre;
          $("#c-tipo").value = item.tipo;
          $("#c-zona").value = item.zona;
          $("#c-dir").value = item.dir;
          $("#c-precio").value = item.precio;
          $("#c-logo").value = item.logo_url;
          if ($("#c-qr")) $("#c-qr").value = item.qr_url || "";
          if ($("#c-adelanto")) $("#c-adelanto").value = item.monto_adelanto ?? 20;
          if ($("#c-pago-total")) $("#c-pago-total").checked = Boolean(item.acepta_pago_total);
          if ($("#c-pago-adelanto")) $("#c-pago-adelanto").checked = Boolean(item.acepta_adelanto);
          if ($("#c-pago-despues")) $("#c-pago-despues").checked = Boolean(item.acepta_despues);
          $("#c-hini").value = item.hora_inicio;
          $("#c-hfin").value = item.hora_fin;
          $("#c-caract").value = item.serv.join(", ");
          $("#c-desc").value = item.desc;
          $("#form-cancha-titulo").textContent = `Editando: ${item.nombre}`;
          $("#btn-guardar-cancha").textContent = "Actualizar perfil y cancha";
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }

        const btnBorrar = e.target.closest("button[data-borrar]");
        if (btnBorrar) {
          const idBorrar = Number(btnBorrar.dataset.borrar);
          const resp = await fetch("api_canchas.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accion: "eliminar_cancha", id: idBorrar })
          });
          const data = await resp.json();
          const msg = $("#c-msg");
          if (!data.ok) {
            msg.innerHTML = `<div class="msg err" role="alert">${esc(data.mensaje || "No se pudo eliminar.")}</div>`;
            return;
          }
          msg.innerHTML = `<div class="msg">${esc(data.mensaje || "Cancha eliminada.")}</div>`;
          await Promise.all([cargarMisCanchas(), cargarMisBloqueos()]);
          poblarSelectorMisCanchas();
          pintarMisCanchas();
          pintar();
        }
      };

      $("#pills").onclick = e => { const b = e.target.closest(".pill"); if (b) { filtro = b.dataset.f; pintar(); } };

      $("#tabla").onclick = async e => {
        const b = e.target.closest("button[data-a]");
        if (!b) return;
        const nuevoEstado = b.dataset.a;
        const idReserva = +b.dataset.r;
        const resObj = reservas().find(r => r.id === idReserva);

        DB.set("reservas", reservas().map(r => r.id === idReserva ? { ...r, estado: nuevoEstado } : r));

        if (nuevoEstado === "Confirmada" && resObj) {
          const cId = Number(resObj.canchaId ?? resObj.cancha_id);
          const hIni = normHora(resObj.hora ?? resObj.hora_inicio);
          if (cId && resObj.fecha && hIni && !ocupada(cId, resObj.fecha, hIni)) {
            await fetch("bloqueos.php", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                accion: "bloquear",
                cancha_id: cId,
                fecha: resObj.fecha,
                hora_inicio: hIni,
                hora_fin: finHora(hIni),
                motivo: `Reserva confirmada (${resObj.codigo || idReserva})`
              })
            });
            await cargarMisBloqueos();
          }
        }
        pintar();
      };

      $("#lista-b").onclick = async e => {
        const b = e.target.closest("button[data-q]");
        if (!b) return;
        const idBloqueo = Number(b.dataset.q);
        const resp = await fetch("bloqueos.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accion: "quitar_bloqueo", id: idBloqueo })
        });
        const data = await resp.json();
        if (!data.ok) {
          $("#b-msg").innerHTML = `<div class="msg err">${esc(data.mensaje || "No se pudo quitar el bloqueo.")}</div>`;
          return;
        }
        await cargarMisBloqueos();
        $("#b-msg").innerHTML = `<div class="msg">${esc(data.mensaje || "Bloqueo eliminado.")}</div>`;
        pintar();
      };

      $("#b-btn").onclick = async () => {
        const id = +$("#b-cancha").value;
        const f = $("#b-fecha").value;
        const h = $("#b-hora").value;
        const m = $("#b-msg");
        const pertenece = MIS_CANCHAS_DB.some(x => x.id === id);

        if (!pertenece || !h || !f) {
          m.innerHTML = `<div class="msg err">Elige una de tus canchas, una fecha y una hora.</div>`;
          return;
        }
        if (ocupada(id, f, h)) {
          m.innerHTML = `<div class="msg err">Ese horario ya está bloqueado o reservado.</div>`;
          return;
        }

        const resp = await fetch("bloqueos.php", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accion: "bloquear",
            cancha_id: id,
            fecha: f,
            hora_inicio: h,
            hora_fin: finHora(h),
            motivo: "Bloqueado desde panel admin"
          })
        });
        const data = await resp.json();
        if (!data.ok) {
          m.innerHTML = `<div class="msg err">${esc(data.mensaje || "No se pudo bloquear el horario.")}</div>`;
          return;
        }

        await cargarMisBloqueos();
        m.innerHTML = `<div class="msg">${esc(data.mensaje || `Horario ${h} bloqueado para el ${f}.`)}</div>`;
        pintar();
      };

      $("#a-btn").onclick = () => {
        const t = $("#a-txt").value.trim(), m = $("#a-msg");
        if (t.length < 5) { m.innerHTML = `<div class="msg err">Escribe un mensaje de al menos 5 caracteres.</div>`; return; }
        DB.set("aviso", t); $("#a-txt").value = ""; $("#aviso-txt").textContent = "Aviso: " + t; $("#aviso").hidden = false;
        m.innerHTML = `<div class="msg">Aviso publicado. Lo verán todos los jugadores.</div>`;
      };

      $("#a-quitar").onclick = () => {
        DB.set("aviso", ""); $("#aviso").hidden = true;
        $("#a-msg").innerHTML = `<div class="msg">Aviso retirado.</div>`;
      };
    }

    pintar();
  }

  function pintar() {
    if (!adminActual) return;
    const myId = Number(adminActual.id);
    const misIds = new Set(MIS_CANCHAS_DB.map(c => Number(c.id)));

    const rs = reservas()
      .filter(r => misIds.has(Number(r.canchaId ?? r.cancha_id)) || Number(r.administradorId) === myId)
      .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));

    const cnt = e => rs.filter(r => r.estado === e).length;
    const conf = rs.filter(r => r.estado === "Confirmada");

    $("#k-pend").textContent = cnt("Pendiente");
    $("#k-conf").textContent = conf.length;
    $("#k-hoy").textContent = conf.filter(r => r.fecha === hoy()).length;
    $("#k-ing").textContent = "S/ " + conf.reduce((s, r) => {
      const cObj = MIS_CANCHAS_DB.find(x => Number(x.id) === Number(r.canchaId ?? r.cancha_id));
      return s + (cObj ? cObj.precio : 0);
    }, 0);

    $("#pills").innerHTML = ["Todas", "Pendiente", "Confirmada", "Cancelada"].map(f =>
      `<button type="button" class="pill" data-f="${f}" aria-pressed="${f === filtro}">${f === "Todas" ? "Todas" : f + "s"} (${f === "Todas" ? rs.length : cnt(f)})</button>`
    ).join("");

    const v = rs.filter(r => filtro === "Todas" || r.estado === filtro);
    $("#tabla").innerHTML = v.length ? v.map(r => {
      const cId = Number(r.canchaId ?? r.cancha_id);
      const cObj = MIS_CANCHAS_DB.find(x => Number(x.id) === cId);
      const nomCancha = cObj ? cObj.nombre : `Cancha #${cId}`;
      const hIni = normHora(r.hora ?? r.hora_inicio);
      const pagoTxt = r.modalidad_pago || "despues";
      const compLink = r.comprobante_url
        ? `<br><a href="${esc(r.comprobante_url)}" target="_blank" style="color:var(--verde);font-size:.8rem">Ver comprobante</a>`
        : "";
      return `
        <tr>
          <td><b>${esc(r.codigo)}</b></td>
          <td>${esc(nomCancha)}</td>
          <td>${fechaLarga(r.fecha)}<br><span class="meta">${hIni} a ${finHora(hIni)}</span></td>
          <td>${esc(r.nombre)}<br><span class="meta">${esc(r.cel)}</span><br><span class="meta">Pago: ${esc(pagoTxt)}</span>${compLink}</td>
          <td><span class="est ${r.estado}">${r.estado}</span></td>
          <td>
            <div class="acc">
              ${r.estado === "Pendiente" ? `<button type="button" class="btn sm" data-a="Confirmada" data-r="${r.id}">Confirmar</button>` : ""}
              ${r.estado !== "Cancelada" ? `<button type="button" class="btn sm rojo" data-a="Cancelada" data-r="${r.id}">Cancelar</button>` : ""}
            </div>
          </td>
        </tr>`;
    }).join("")
      : `<tr><td colspan="6" class="meta" style="padding:26px">No hay reservas en tus canchas todavía.</td></tr>`;

    const bsPropios = bloqueos().filter(b => misIds.has(Number(b.cancha_id ?? b.canchaId)));

    $("#lista-b").innerHTML = bsPropios.length
      ? bsPropios.map(b => {
          const cId = Number(b.cancha_id ?? b.canchaId);
          const cObj = MIS_CANCHAS_DB.find(x => Number(x.id) === cId);
          const nomCancha = cObj ? cObj.nombre : `Cancha #${cId}`;
          const hBloq = normHora(b.hora_inicio ?? b.hora);
          return `<li><span>${esc(nomCancha)}, ${esc(b.fecha)} a las ${esc(hBloq)}</span><button type="button" class="btn sm sec" data-q="${b.id}">Quitar</button></li>`;
        }).join("")
      : `<li class="meta">No tienes horarios bloqueados en tus canchas.</li>`;
  }

  $("#tab-ir-login").onclick = () => {
    $("#tab-ir-login").setAttribute("aria-pressed", "true");
    $("#tab-ir-registro").setAttribute("aria-pressed", "false");
    $("#form-login").style.display = "flex";
    $("#form-registro").style.display = "none";
  };

  $("#tab-ir-registro").onclick = () => {
    $("#tab-ir-registro").setAttribute("aria-pressed", "true");
    $("#tab-ir-login").setAttribute("aria-pressed", "false");
    $("#form-registro").style.display = "flex";
    $("#form-login").style.display = "none";
  };

  $("#form-registro").onsubmit = async e => {
    e.preventDefault();
    const nombre = $("#reg-nombre").value.trim();
    const correo = $("#reg-correo").value.trim();
    const contrasena = $("#reg-pass").value;
    const msg = $("#registro-msg");

    const r = await fetch("registro_admin.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre, correo, contrasena })
    });
    const data = await r.json();

    if (!data.ok) {
      msg.innerHTML = `<div class="msg err" role="alert">${esc(data.mensaje || "No se pudo crear la cuenta.")}</div>`;
      return;
    }

    msg.innerHTML = "";
    $("#reg-pass").value = "";
    await mostrarEstadoAuth();
  };

  $("#form-login").onsubmit = async e => {
    e.preventDefault();
    const correo = $("#adm-user").value.trim();
    const contrasena = $("#adm-pass").value;
    const msg = $("#login-msg");

    const r = await fetch("login_admin.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, contrasena })
    });
    const data = await r.json();

    if (!data.ok) {
      msg.innerHTML = `<div class="msg err" role="alert">${esc(data.mensaje || "Credenciales incorrectas.")}</div>`;
      return;
    }

    msg.innerHTML = "";
    $("#adm-pass").value = "";
    await mostrarEstadoAuth();
  };

  $("#btn-logout").onclick = async () => {
    await fetch("login_admin.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "logout" })
    });
    await mostrarEstadoAuth();
  };

  mostrarEstadoAuth();
}

animacionEntrada();
layout();
({ inicio: paginaInicio, reserva: paginaReserva, admin: paginaAdmin })[document.body.dataset.p]?.();

function configurarAplicativo() {
  if (!document.querySelector('link[rel="manifest"]')) {
    const linkManifest = document.createElement("link");
    linkManifest.rel = "manifest";
    linkManifest.href = "manifest.json";
    document.head.appendChild(linkManifest);
  }

  if (!document.querySelector('meta[name="theme-color"]')) {
    const metaTheme = document.createElement("meta");
    metaTheme.name = "theme-color";
    metaTheme.content = "#050706";
    document.head.appendChild(metaTheme);
  }

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }
}

configurarAplicativo();

async function subirImagenDispositivo(inputFile) {
  const archivo = inputFile?.files?.[0];
  if (!archivo) {
    throw new Error("Selecciona una imagen primero.");
  }

  const formData = new FormData();
  formData.append("imagen", archivo);

  const respuesta = await fetch("subir_imagen.php", {
    method: "POST",
    body: formData
  });

  const datos = await respuesta.json();
  if (!respuesta.ok || !datos.ok) {
    throw new Error(datos.error || "Error al subir la imagen.");
  }

  return datos.url;
}

document.addEventListener("DOMContentLoaded", () => {
  const inputArchivo = document.getElementById("c-logo-archivo");
  const inputLogoOculto = document.getElementById("c-logo");
  const estadoLogo = document.getElementById("c-logo-estado");
  const previewLogo = document.getElementById("c-logo-preview");

  if (inputArchivo && inputLogoOculto) {
    inputArchivo.addEventListener("change", async () => {
      const archivo = inputArchivo.files?.[0];
      if (!archivo) return;

      const lector = new FileReader();
      lector.onload = (e) => {
        if (previewLogo) {
          previewLogo.src = e.target.result;
          previewLogo.style.display = "block";
        }
      };
      lector.readAsDataURL(archivo);

      try {
        if (estadoLogo) estadoLogo.textContent = "Subiendo imagen a uploads/...";
        const rutaGuardada = await subirImagenDispositivo(inputArchivo);
        inputLogoOculto.value = rutaGuardada;
        if (estadoLogo) estadoLogo.textContent = "Listo: " + rutaGuardada;
      } catch (err) {
        if (estadoLogo) estadoLogo.textContent = "Error: " + err.message;
      }
    });
  }

  const inputQr = document.getElementById("c-qr-archivo");
  const inputQrOculto = document.getElementById("c-qr");
  const estadoQr = document.getElementById("c-qr-estado");
  const previewQr = document.getElementById("c-qr-preview");

  if (inputQr && inputQrOculto) {
    inputQr.addEventListener("change", async () => {
      const archivo = inputQr.files?.[0];
      if (!archivo) return;

      const lector = new FileReader();
      lector.onload = (e) => {
        if (previewQr) {
          previewQr.src = e.target.result;
          previewQr.style.display = "block";
        }
      };
      lector.readAsDataURL(archivo);

      try {
        if (estadoQr) estadoQr.textContent = "Subiendo QR a uploads/...";
        const rutaQr = await subirImagenDispositivo(inputQr);
        inputQrOculto.value = rutaQr;
        if (estadoQr) estadoQr.textContent = "Listo: " + rutaQr;
      } catch (err) {
        if (estadoQr) estadoQr.textContent = "Error: " + err.message;
      }
    });
  }
});
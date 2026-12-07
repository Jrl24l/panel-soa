// El frontend SOLO habla con el gateway (/api/...). No sabe qué APIs externas hay detrás.

const $ = (id) => document.getElementById(id);

const NOMBRES_MONEDA = {
  USD: "Dólar estadounidense", MXN: "Peso mexicano", EUR: "Euro",
  GBP: "Libra esterlina", JPY: "Yen japonés", CAD: "Dólar canadiense",
};

let ultimasDivisas = null;
let ultimoHistorial = null;

// ------------------------------------------------------------------
// Iconos del clima (SVG simples, sin dependencias)
// ------------------------------------------------------------------
const SOL = '<circle cx="24" cy="24" r="8" fill="#fde047"/><g stroke="#fde047" stroke-width="3" stroke-linecap="round"><path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.3 11.3l3.5 3.5M33.2 33.2l3.5 3.5M11.3 36.7l3.5-3.5M33.2 14.8l3.5-3.5"/></g>';
const LUNA = '<path d="M30 8a14 14 0 1 0 10 22A12 12 0 0 1 30 8z" fill="#e0e7ff"/>';
const NUBE = (x = 0, y = 0, color = "#fff") =>
  `<path transform="translate(${x} ${y})" d="M14 38h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2A8 8 0 0 0 14 38z" fill="${color}"/>`;
const GOTAS = '<g stroke="#bae6fd" stroke-width="3" stroke-linecap="round"><path d="M17 41l-2 5M25 41l-2 5M33 41l-2 5"/></g>';
const RAYO = '<path d="M26 36l-6 8h6l-3 6 8-9h-6l3-5z" fill="#fde047"/>';
const NIEVE = '<g fill="#fff"><circle cx="17" cy="44" r="2"/><circle cx="25" cy="46" r="2"/><circle cx="33" cy="44" r="2"/></g>';
const NIEBLA = '<g stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"><path d="M10 40h28M14 46h24"/></g>';

function iconoClima(codigo, deDia = true) {
  let dentro;
  if (codigo === 0) dentro = deDia ? SOL : LUNA;
  else if (codigo <= 2) dentro = `<g transform="translate(-6 -6) scale(.8)">${deDia ? SOL : LUNA}</g>${NUBE(4, 4)}`;
  else if (codigo === 3) dentro = NUBE(-4, -2, "#e2e8f0") + NUBE(4, 4);
  else if (codigo <= 48) dentro = NUBE(0, -6) + NIEBLA;
  else if (codigo <= 67 || (codigo >= 80 && codigo <= 82)) dentro = NUBE(0, -6) + GOTAS;
  else if (codigo <= 77 || codigo === 85 || codigo === 86) dentro = NUBE(0, -6) + NIEVE;
  else dentro = NUBE(0, -8, "#cbd5e1") + RAYO;
  return `<svg viewBox="0 0 48 52" fill="none">${dentro}</svg>`;
}

// ------------------------------------------------------------------
// Llamadas al gateway (con registro de tiempos)
// ------------------------------------------------------------------
async function api(ruta) {
  const inicio = performance.now();
  let ok = false;
  try {
    const resp = await fetch(ruta);
    const datos = await resp.json();
    ok = resp.ok;
    return datos;
  } finally {
    registrar(ruta, Math.round(performance.now() - inicio), ok);
  }
}

function registrar(ruta, ms, ok) {
  const lista = $("registro");
  lista.querySelector(".registro-vacio")?.remove();
  const li = document.createElement("li");
  const hora = new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  li.innerHTML = `<span class="hora">${hora}</span><code></code><span class="ms ${ok ? "ok" : "mal"}">${ms} ms</span>`;
  li.querySelector("code").textContent = "GET " + decodeURIComponent(ruta);
  lista.prepend(li);
  while (lista.children.length > 30) lista.lastChild.remove();
}

// Muestra u oculta el mensaje de error de una tarjeta
function errorEn(tarjetaId, mensaje) {
  const p = $(tarjetaId).querySelector(".error-tarjeta");
  p.hidden = !mensaje;
  p.textContent = mensaje ? "No disponible: " + mensaje : "";
}

const formato = (n, dec = 2) =>
  Number(n).toLocaleString("es-MX", { minimumFractionDigits: dec, maximumFractionDigits: dec });

// ------------------------------------------------------------------
// Clima
// ------------------------------------------------------------------
function pintarClima(c) {
  const tarjeta = $("tarjeta-clima");
  errorEn("tarjeta-clima", c.error);
  if (c.error) {
    $("kpi-temp").textContent = "–";
    $("kpi-temp-nota").textContent = "Sin datos";
    return;
  }

  tarjeta.classList.toggle("noche", !c.esDeDia);
  tarjeta.classList.toggle("lluvia", c.codigo >= 51);

  $("clima-ciudad").textContent = c.ciudad;
  $("clima-region").textContent = c.region;
  $("clima-icono").innerHTML = iconoClima(c.codigo, c.esDeDia);
  $("clima-temp").textContent = Math.round(c.temperatura);
  $("clima-desc").textContent = c.descripcion;
  $("clima-sens").textContent = `${Math.round(c.sensacion)}°C`;
  $("clima-hum").textContent = `${c.humedad}%`;
  $("clima-viento").textContent = `${c.viento} km/h`;

  $("pronostico").innerHTML = c.pronostico
    .map((d) => {
      const dia = new Date(d.fecha + "T12:00").toLocaleDateString("es-MX", { weekday: "short" });
      return `<div class="dia" title="${d.descripcion}">
        <small>${dia.replace(".", "")}</small>
        ${iconoClima(d.codigo)}
        <b>${Math.round(d.max)}°</b>
        <span>${Math.round(d.min)}° · ${d.lluvia ?? 0}%</span>
      </div>`;
    })
    .join("");

  $("kpi-temp").textContent = `${Math.round(c.temperatura)}°C`;
  $("kpi-temp-nota").textContent = `${c.ciudad} · ${c.descripcion}`;
}

// ------------------------------------------------------------------
// Divisas y convertidor
// ------------------------------------------------------------------
function pintarDivisas(d) {
  errorEn("tarjeta-divisas", d.error);
  if (d.error) return;
  ultimasDivisas = d;

  $("divisas-fecha").textContent = new Date(d.fecha + "T12:00").toLocaleDateString("es-MX", {
    day: "numeric", month: "short", year: "numeric",
  });

  $("lista-tasas").innerHTML = Object.entries(d.tasas)
    .map(([codigo, valor]) => `
      <li>
        <span class="moneda-codigo">${codigo}</span>
        <span class="moneda-nombre">${NOMBRES_MONEDA[codigo] || codigo}<small>1 ${d.base} =</small></span>
        <span class="moneda-valor">${formato(valor, 4)}</span>
      </li>`)
    .join("");

  $("conv-base").textContent = d.base;
  const select = $("conv-destino");
  const previo = select.value;
  select.innerHTML = Object.keys(d.tasas).map((c) => `<option>${c}</option>`).join("");
  select.value = d.tasas[previo] ? previo : d.base === "MXN" ? "USD" : "MXN";
  convertir();
}

function convertir() {
  if (!ultimasDivisas) return;
  const monto = Number($("conv-monto").value) || 0;
  const destino = $("conv-destino").value;
  const resultado = monto * ultimasDivisas.tasas[destino];
  $("conv-resultado").textContent = `${formato(resultado)} ${destino}`;
}

// ------------------------------------------------------------------
// Historial (gráfica SVG hecha a mano)
// ------------------------------------------------------------------
function pintarHistorial(h) {
  errorEn("tarjeta-historial", h.error);
  if (h.error || !h.serie?.length) return;
  ultimoHistorial = h;

  const valores = h.serie.map((p) => p.valor);
  const primero = valores[0];
  const ultimo = valores[valores.length - 1];
  const cambio = ((ultimo - primero) / primero) * 100;
  const sube = cambio >= 0;

  $("historial-titulo").textContent = `${h.base} → ${h.destino} · últimos 30 días`;
  const v = $("historial-variacion");
  v.className = "variacion " + (sube ? "sube" : "baja");
  v.textContent = `${sube ? "▲" : "▼"} ${formato(Math.abs(cambio))}%`;

  $("grafica-pie").innerHTML = `
    <span>Mínimo <b>${formato(Math.min(...valores), 4)}</b></span>
    <span>Máximo <b>${formato(Math.max(...valores), 4)}</b></span>
    <span>Actual <b>${formato(ultimo, 4)}</b></span>`;

  $("kpi-cambio-etiqueta").textContent = `${h.base} → ${h.destino}`;
  $("kpi-cambio").textContent = formato(ultimo, 4);
  const nota = $("kpi-cambio-nota");
  nota.className = "kpi-nota " + (sube ? "sube" : "baja");
  nota.textContent = `${sube ? "▲" : "▼"} ${formato(Math.abs(cambio))}% en 30 días`;

  dibujarGrafica();
}

function dibujarGrafica() {
  const h = ultimoHistorial;
  if (!h) return;
  const svg = $("grafica-svg");
  const ancho = svg.clientWidth;
  const alto = svg.clientHeight;
  const m = { arriba: 16, abajo: 26, izq: 52, der: 8 };

  const valores = h.serie.map((p) => p.valor);
  let min = Math.min(...valores);
  let max = Math.max(...valores);
  const margen = (max - min) * 0.12 || max * 0.01;
  min -= margen;
  max += margen;

  const x = (i) => m.izq + (i / (h.serie.length - 1)) * (ancho - m.izq - m.der);
  const y = (val) => m.arriba + (1 - (val - min) / (max - min)) * (alto - m.arriba - m.abajo);

  const puntos = h.serie.map((p, i) => `${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`);
  const linea = "M" + puntos.join(" L");
  const area = `${linea} L${x(h.serie.length - 1)},${alto - m.abajo} L${x(0)},${alto - m.abajo} Z`;

  // Líneas guía horizontales
  let guias = "";
  for (let i = 0; i <= 3; i++) {
    const val = min + ((max - min) * i) / 3;
    const yy = y(val);
    guias += `<line x1="${m.izq}" x2="${ancho - m.der}" y1="${yy}" y2="${yy}" stroke="#eef1f6"/>
      <text x="${m.izq - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="#94a3b8">${formato(val, 2)}</text>`;
  }
  // Etiquetas de fecha (inicio, medio, fin)
  const fechas = [0, Math.floor((h.serie.length - 1) / 2), h.serie.length - 1]
    .map((i) => {
      const t = new Date(h.serie[i].fecha + "T12:00").toLocaleDateString("es-MX", { day: "numeric", month: "short" });
      const anchor = i === 0 ? "start" : i === h.serie.length - 1 ? "end" : "middle";
      return `<text x="${x(i)}" y="${alto - 6}" text-anchor="${anchor}" font-size="11" fill="#94a3b8">${t}</text>`;
    })
    .join("");

  svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
  svg.innerHTML = `
    <defs>
      <linearGradient id="relleno" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" stop-color="#4f46e5" stop-opacity=".22"/>
        <stop offset="100%" stop-color="#4f46e5" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${guias}${fechas}
    <path d="${area}" fill="url(#relleno)"/>
    <path d="${linea}" fill="none" stroke="#4f46e5" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    <line id="cursor-linea" y1="${m.arriba}" y2="${alto - m.abajo}" stroke="#94a3b8" stroke-dasharray="3 3" visibility="hidden"/>
    <circle id="cursor-punto" r="5" fill="#fff" stroke="#4f46e5" stroke-width="2.5" visibility="hidden"/>
    <rect id="zona" x="${m.izq}" y="0" width="${ancho - m.izq - m.der}" height="${alto}" fill="transparent"/>`;

  const tooltip = $("grafica-tooltip");
  const zona = svg.querySelector("#zona");
  zona.addEventListener("mousemove", (e) => {
    const rect = svg.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const i = Math.round(((px - m.izq) / (ancho - m.izq - m.der)) * (h.serie.length - 1));
    const p = h.serie[Math.max(0, Math.min(h.serie.length - 1, i))];
    const idx = h.serie.indexOf(p);
    const cx = x(idx), cy = y(p.valor);
    svg.querySelector("#cursor-linea").setAttribute("x1", cx);
    svg.querySelector("#cursor-linea").setAttribute("x2", cx);
    svg.querySelector("#cursor-linea").setAttribute("visibility", "visible");
    const punto = svg.querySelector("#cursor-punto");
    punto.setAttribute("cx", cx);
    punto.setAttribute("cy", cy);
    punto.setAttribute("visibility", "visible");
    tooltip.hidden = false;
    tooltip.style.left = cx + "px";
    tooltip.style.top = Math.max(0, cy - 44) + "px";
    const fecha = new Date(p.fecha + "T12:00").toLocaleDateString("es-MX", { day: "numeric", month: "long" });
    tooltip.textContent = `${fecha} · ${formato(p.valor, 4)} ${h.destino}`;
  });
  zona.addEventListener("mouseleave", () => {
    tooltip.hidden = true;
    svg.querySelector("#cursor-linea").setAttribute("visibility", "hidden");
    svg.querySelector("#cursor-punto").setAttribute("visibility", "hidden");
  });
}

// ------------------------------------------------------------------
// Chiste
// ------------------------------------------------------------------
function pintarChiste(ch) {
  errorEn("tarjeta-chiste", ch.error);
  if (ch.error) return;
  $("chiste-texto").textContent = ch.texto;
  $("chiste-fuente").textContent = `Fuente: ${ch.fuente}`;
}

async function otroChiste() {
  const tarjeta = $("tarjeta-chiste");
  tarjeta.classList.add("cargando");
  try {
    pintarChiste(await api("/api/chiste"));
  } catch {
    errorEn("tarjeta-chiste", "el gateway no respondió");
  }
  tarjeta.classList.remove("cargando");
}

// ------------------------------------------------------------------
// Estado de servicios y diagrama
// ------------------------------------------------------------------
async function cargarEstado() {
  let servicios;
  try {
    servicios = await api("/api/estado");
  } catch {
    $("kpi-servicios").textContent = "0 / 3";
    $("kpi-servicios-nota").textContent = "Gateway sin respuesta";
    return;
  }
  const activos = servicios.filter((s) => s.activo).length;
  $("kpi-servicios").textContent = `${activos} / ${servicios.length}`;
  $("kpi-servicios-nota").textContent = activos === servicios.length ? "Todo en orden" : "Hay servicios caídos";
  $("kpi-servicios-nota").className = "kpi-nota " + (activos === servicios.length ? "sube" : "baja");

  $("tabla-servicios").innerHTML = servicios
    .map((s) => `
      <tr>
        <td><b>${s.nombre}</b><small>${s.descripcion}</small></td>
        <td>:${s.puerto}</td>
        <td>${s.externa}</td>
        <td class="latencia">${s.ms != null ? s.ms + " ms" : "—"}</td>
        <td><span class="estado ${s.activo ? "ok" : "mal"}">${s.activo ? "Activo" : "Caído"}</span></td>
      </tr>`)
    .join("");

  $("diagrama-servicios").innerHTML = servicios
    .map((s) => `
      <div class="nodo nodo-servicio">
        <span class="punto ${s.activo ? "ok" : "mal"}"></span>
        <div><b style="text-transform:capitalize">Servicio ${s.nombre}</b><span style="display:block">:${s.puerto}</span></div>
      </div>`)
    .join("");
}

// ------------------------------------------------------------------
// Orquestación: una sola llamada al gateway trae todo
// ------------------------------------------------------------------
const TARJETAS = ["tarjeta-clima", "tarjeta-divisas", "tarjeta-historial", "tarjeta-chiste"];

async function cargarPanel() {
  const ciudad = $("ciudad").value.trim() || "Culiacán";
  const base = $("base").value;
  const boton = document.querySelector(".boton-primario");
  boton.classList.add("girando");
  TARJETAS.forEach((id) => $(id).classList.add("cargando"));

  try {
    const datos = await api(`/api/panel?ciudad=${encodeURIComponent(ciudad)}&base=${base}`);
    pintarClima(datos.clima);
    pintarDivisas(datos.divisas);
    pintarHistorial(datos.historial);
    pintarChiste(datos.chiste);
    $("kpi-tiempo").textContent = `${datos._msTotal} ms`;
  } catch {
    TARJETAS.forEach((id) => errorEn(id, "el gateway no respondió"));
  }

  TARJETAS.forEach((id) => $(id).classList.remove("cargando"));
  boton.classList.remove("girando");
  cargarEstado();
}

// ------------------------------------------------------------------
// Navegación lateral: resalta la sección visible
// ------------------------------------------------------------------
const enlaces = document.querySelectorAll("nav a");
const observador = new IntersectionObserver(
  (entradas) => {
    entradas.forEach((e) => {
      if (!e.isIntersecting) return;
      enlaces.forEach((a) => {
        const activo = a.getAttribute("href") === "#" + e.target.id;
        a.classList.toggle("activo", activo);
        if (activo) $("titulo-seccion").textContent = a.textContent.trim();
      });
    });
  },
  { rootMargin: "-40% 0px -55% 0px" }
);
["resumen", "mercado", "servicios", "arquitectura"].forEach((id) => observador.observe($(id)));

// Al llegar al final de la página, marcar la última sección
window.addEventListener("scroll", () => {
  if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 4) {
    enlaces.forEach((a) => a.classList.toggle("activo", a.getAttribute("href") === "#arquitectura"));
    $("titulo-seccion").textContent = "Arquitectura";
  }
});

// ------------------------------------------------------------------
// Eventos
// ------------------------------------------------------------------
$("filtros").addEventListener("submit", (e) => {
  e.preventDefault();
  cargarPanel();
});
$("base").addEventListener("change", cargarPanel);
$("otro-chiste").addEventListener("click", otroChiste);
$("revisar-estado").addEventListener("click", cargarEstado);
$("conv-monto").addEventListener("input", convertir);
$("conv-destino").addEventListener("change", convertir);
window.addEventListener("resize", dibujarGrafica);

$("registro").innerHTML = '<li class="registro-vacio">Sin llamadas todavía.</li>';
cargarPanel();

// Mostrar el host real del gateway (localhost o el dominio publicado)
$("gateway-host").textContent = location.host;

// API GATEWAY / ORQUESTADOR (puerto 3000)
// Es el único punto de entrada para el frontend. Reenvía peticiones a cada servicio
// y, en /api/panel, combina (orquesta) varios servicios en una sola respuesta.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { responderJSON } = require("./servicios/comun");

// En el hosting (Render) el puerto lo asigna la plataforma; en local es 3000
const PUERTO = Number(process.env.PORT) || 3000;

// Registro de servicios: el gateway solo conoce su dirección y su contrato
const SERVICIOS = {
  clima:   { url: "http://localhost:3001", externa: "Open-Meteo",  descripcion: "Clima actual y pronóstico" },
  divisas: { url: "http://localhost:3002", externa: "Frankfurter", descripcion: "Tipos de cambio e historial" },
  chistes: { url: "http://localhost:3003", externa: "JokeAPI",     descripcion: "Contenido de entretenimiento" },
};

// Llama a un servicio y mide cuánto tardó
async function llamar(servicio, ruta) {
  const inicio = performance.now();
  const resp = await fetch(SERVICIOS[servicio].url + ruta, { signal: AbortSignal.timeout(10000) });
  const datos = await resp.json();
  const ms = Math.round(performance.now() - inicio);
  if (!resp.ok) {
    const err = new Error(datos.error || `Error en ${servicio}`);
    err.ms = ms;
    throw err;
  }
  return { ...datos, _ms: ms };
}

// Convierte el resultado de Promise.allSettled en datos o en un error legible
const unir = (r) =>
  r.status === "fulfilled" ? r.value : { error: r.reason.message, _ms: r.reason.ms ?? null };

const TIPOS = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml" };

function servirArchivo(res, ruta) {
  const publico = path.join(__dirname, "public");
  const archivo = path.join(publico, ruta === "/" ? "index.html" : ruta);
  if (!archivo.startsWith(publico)) return responderJSON(res, 403, {});
  fs.readFile(archivo, (err, contenido) => {
    if (err) return responderJSON(res, 404, { error: "No encontrado" });
    res.writeHead(200, { "Content-Type": (TIPOS[path.extname(archivo)] || "text/plain") + "; charset=utf-8" });
    res.end(contenido);
  });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PUERTO}`);
    const q = url.searchParams;
    const ciudad = encodeURIComponent(q.get("ciudad") || "Culiacán");
    const base = encodeURIComponent(q.get("base") || "USD");
    const destino = encodeURIComponent(q.get("destino") || (base === "MXN" ? "USD" : "MXN"));

    try {
      switch (url.pathname) {
        // Rutas individuales: cada una delega en un solo servicio
        case "/api/clima":
          return responderJSON(res, 200, await llamar("clima", `/clima?ciudad=${ciudad}`));
        case "/api/divisas":
          return responderJSON(res, 200, await llamar("divisas", `/divisas?base=${base}`));
        case "/api/historial":
          return responderJSON(res, 200, await llamar("divisas", `/historial?base=${base}&destino=${destino}&dias=30`));
        case "/api/chiste":
          return responderJSON(res, 200, await llamar("chistes", "/chiste"));

        // Orquestación: llama a los servicios en paralelo y une los resultados.
        // Si uno falla, los demás siguen funcionando (bajo acoplamiento).
        case "/api/panel": {
          const inicio = performance.now();
          const [clima, divisas, historial, chiste] = await Promise.allSettled([
            llamar("clima", `/clima?ciudad=${ciudad}`),
            llamar("divisas", `/divisas?base=${base}`),
            llamar("divisas", `/historial?base=${base}&destino=${destino}&dias=30`),
            llamar("chistes", "/chiste"),
          ]);
          return responderJSON(res, 200, {
            clima: unir(clima),
            divisas: unir(divisas),
            historial: unir(historial),
            chiste: unir(chiste),
            _msTotal: Math.round(performance.now() - inicio),
          });
        }

        // Estado de cada servicio: activo/caído y latencia
        case "/api/estado": {
          const nombres = Object.keys(SERVICIOS);
          const resultados = await Promise.allSettled(nombres.map((n) => llamar(n, "/salud")));
          return responderJSON(
            res,
            200,
            nombres.map((n, i) => ({
              nombre: n,
              ...SERVICIOS[n],
              puerto: new URL(SERVICIOS[n].url).port,
              activo: resultados[i].status === "fulfilled",
              ms: resultados[i].status === "fulfilled" ? resultados[i].value._ms : null,
            }))
          );
        }

        default:
          return servirArchivo(res, url.pathname);
      }
    } catch (err) {
      responderJSON(res, 502, { error: err.message });
    }
  })
  .listen(PUERTO, () => console.log(`[gateway] Panel listo en http://localhost:${PUERTO}`));

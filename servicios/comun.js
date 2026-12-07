// Utilidades compartidas por todos los servicios (sin dependencias externas)
const http = require("http");

// Envía una respuesta JSON
function responderJSON(res, codigo, datos) {
  res.writeHead(codigo, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(datos));
}

// Crea un servicio con rutas simples: { "/ruta": async (params) => datos }
function crearServicio(nombre, puerto, rutas) {
  const servidor = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${puerto}`);
    const params = Object.fromEntries(url.searchParams);

    // Ruta de salud: el gateway la usa para saber si el servicio está vivo
    if (url.pathname === "/salud") {
      return responderJSON(res, 200, { servicio: nombre, estado: "ok" });
    }

    const manejador = rutas[url.pathname];
    if (!manejador) {
      return responderJSON(res, 404, { error: "Ruta no encontrada" });
    }

    try {
      const datos = await manejador(params);
      responderJSON(res, 200, { servicio: nombre, ...datos });
    } catch (err) {
      responderJSON(res, err.codigo || 502, { servicio: nombre, error: err.message });
    }
  });

  servidor.listen(puerto, () => {
    console.log(`[${nombre}] escuchando en http://localhost:${puerto}`);
  });
}

// Llama a una API externa y devuelve el JSON (con límite de tiempo)
async function obtenerJSON(url) {
  const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) throw new Error(`La API externa respondió ${resp.status}`);
  return resp.json();
}

module.exports = { crearServicio, obtenerJSON, responderJSON };

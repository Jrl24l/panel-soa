// SERVICIO DE CLIMA (puerto 3001)
// Proveedor principal: Open-Meteo. Respaldo: wttr.in. Ambos sin clave.
// Quien usa este servicio no sabe cuál proveedor respondió: el contrato es el mismo.
const { crearServicio, obtenerJSON } = require("./comun");

const DESCRIPCIONES = {
  0: "Despejado", 1: "Mayormente despejado", 2: "Parcialmente nublado", 3: "Nublado",
  45: "Niebla", 48: "Niebla con escarcha",
  51: "Llovizna ligera", 53: "Llovizna", 55: "Llovizna intensa",
  61: "Lluvia ligera", 63: "Lluvia", 65: "Lluvia intensa",
  71: "Nieve ligera", 73: "Nieve", 75: "Nieve intensa",
  80: "Chubascos", 81: "Chubascos fuertes", 82: "Chubascos violentos",
  95: "Tormenta", 96: "Tormenta con granizo", 99: "Tormenta fuerte con granizo",
};

// ---------- Caché: evita repetir llamadas a la misma ciudad durante 10 minutos ----------
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map();

// ---------- Proveedor 1: Open-Meteo ----------
async function desdeOpenMeteo(ciudad) {
  const geo = await obtenerJSON(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ciudad)}&count=1&language=es`
  );
  if (!geo.results || geo.results.length === 0) {
    const err = new Error(`No se encontró la ciudad "${ciudad}"`);
    err.codigo = 404;
    throw err;
  }
  const lugar = geo.results[0];

  const datos = await obtenerJSON(
    `https://api.open-meteo.com/v1/forecast?latitude=${lugar.latitude}&longitude=${lugar.longitude}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max` +
      `&forecast_days=6&timezone=auto`
  );
  const actual = datos.current;
  const d = datos.daily;

  return {
    ciudad: lugar.name,
    region: [lugar.admin1, lugar.country].filter(Boolean).join(", "),
    temperatura: actual.temperature_2m,
    sensacion: actual.apparent_temperature,
    humedad: actual.relative_humidity_2m,
    viento: actual.wind_speed_10m,
    codigo: actual.weather_code,
    esDeDia: actual.is_day === 1,
    descripcion: DESCRIPCIONES[actual.weather_code] || "Sin descripción",
    pronostico: d.time.slice(1).map((fecha, i) => ({
      fecha,
      codigo: d.weather_code[i + 1],
      descripcion: DESCRIPCIONES[d.weather_code[i + 1]] || "",
      max: d.temperature_2m_max[i + 1],
      min: d.temperature_2m_min[i + 1],
      lluvia: d.precipitation_probability_max[i + 1],
    })),
    fuente: "Open-Meteo",
  };
}

// ---------- Proveedor 2 (respaldo): wttr.in ----------
// wttr.in usa otros códigos de clima; los traducimos a los mismos que Open-Meteo
function codigoDesdeWttr(c) {
  c = Number(c);
  if (c === 113) return 0;
  if (c === 116) return 2;
  if (c === 119 || c === 122) return 3;
  if ([143, 248, 260].includes(c)) return 45;
  if ([200, 386, 389, 392, 395].includes(c)) return 95;
  if ([179, 227, 230, 323, 326, 329, 332, 335, 338, 368, 371].includes(c)) return 71;
  if ([308, 359, 305, 356].includes(c)) return 65;
  return 61; // el resto son variantes de lluvia o llovizna
}

async function desdeWttr(ciudad) {
  const j = await obtenerJSON(`https://wttr.in/${encodeURIComponent(ciudad)}?format=j1&lang=es`);
  const c = j.current_condition?.[0];
  if (!c) throw new Error(`No se encontró la ciudad "${ciudad}"`);
  const area = j.nearest_area?.[0] || {};
  const codigo = codigoDesdeWttr(c.weatherCode);
  const hora = new Date().getUTCHours();

  return {
    ciudad: area.areaName?.[0]?.value || ciudad,
    region: [area.region?.[0]?.value, area.country?.[0]?.value].filter(Boolean).join(", "),
    temperatura: Number(c.temp_C),
    sensacion: Number(c.FeelsLikeC),
    humedad: Number(c.humidity),
    viento: Number(c.windspeedKmph),
    codigo,
    esDeDia: hora >= 13 || hora < 1, // aproximado para la zona horaria del Pacífico mexicano
    descripcion: c.lang_es?.[0]?.value || DESCRIPCIONES[codigo] || "Sin descripción",
    pronostico: j.weather.slice(1).map((d) => {
      const cod = codigoDesdeWttr(d.hourly[4].weatherCode);
      return {
        fecha: d.date,
        codigo: cod,
        descripcion: DESCRIPCIONES[cod] || "",
        max: Number(d.maxtempC),
        min: Number(d.mintempC),
        lluvia: Number(d.hourly[4].chanceofrain),
      };
    }),
    fuente: "wttr.in (respaldo)",
  };
}

crearServicio("clima", 3001, {
  // GET /clima?ciudad=Culiacán
  "/clima": async ({ ciudad = "Culiacán" }) => {
    const clave = ciudad.trim().toLowerCase();
    const guardado = cache.get(clave);
    if (guardado && Date.now() - guardado.hora < CACHE_MS) {
      return { ...guardado.datos, enCache: true };
    }

    let datos;
    try {
      datos = await desdeOpenMeteo(ciudad);
    } catch (err) {
      if (err.codigo === 404) throw err; // la ciudad no existe: no tiene caso preguntar a otro
      console.log(`[clima] Open-Meteo falló (${err.message}); usando wttr.in`);
      datos = await desdeWttr(ciudad);
    }

    cache.set(clave, { hora: Date.now(), datos });
    return datos;
  },
});

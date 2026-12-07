// SERVICIO DE CLIMA (puerto 3001)
// Envuelve la API pública de Open-Meteo (no requiere clave).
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

crearServicio("clima", 3001, {
  // GET /clima?ciudad=Culiacán
  "/clima": async ({ ciudad = "Culiacán" }) => {
    // 1) Convertir el nombre de la ciudad en coordenadas
    const geo = await obtenerJSON(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(ciudad)}&count=1&language=es`
    );
    if (!geo.results || geo.results.length === 0) {
      const err = new Error(`No se encontró la ciudad "${ciudad}"`);
      err.codigo = 404;
      throw err;
    }
    const lugar = geo.results[0];

    // 2) Pedir el clima actual y el pronóstico de esas coordenadas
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
      horaLocal: actual.time,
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
  },
});

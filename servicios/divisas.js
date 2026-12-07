// SERVICIO DE DIVISAS (puerto 3002)
// Envuelve la API pública de Frankfurter (tipos de cambio del Banco Central Europeo, sin clave).
const { crearServicio, obtenerJSON } = require("./comun");

const MONEDAS = ["USD", "MXN", "EUR", "GBP", "JPY", "CAD"];

const fechaISO = (d) => d.toISOString().slice(0, 10);

crearServicio("divisas", 3002, {
  // GET /divisas?base=USD  → tipos de cambio de hoy
  "/divisas": async ({ base = "USD" }) => {
    const destinos = MONEDAS.filter((m) => m !== base).join(",");
    const datos = await obtenerJSON(
      `https://api.frankfurter.app/latest?from=${encodeURIComponent(base)}&to=${destinos}`
    );
    return { base: datos.base, fecha: datos.date, tasas: datos.rates, fuente: "Frankfurter (BCE)" };
  },

  // GET /historial?base=USD&destino=MXN&dias=30  → serie histórica para la gráfica
  "/historial": async ({ base = "USD", destino = "MXN", dias = "30" }) => {
    const inicio = new Date(Date.now() - Number(dias) * 86400000);
    const datos = await obtenerJSON(
      `https://api.frankfurter.app/${fechaISO(inicio)}..?from=${encodeURIComponent(base)}&to=${encodeURIComponent(destino)}`
    );
    const serie = Object.entries(datos.rates).map(([fecha, tasas]) => ({ fecha, valor: tasas[destino] }));
    return { base, destino, serie, fuente: "Frankfurter (BCE)" };
  },
});

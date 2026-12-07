// SERVICIO DE CHISTES (puerto 3003)
// Envuelve JokeAPI en español (sin clave). Si falla, usa una lista local de respaldo.
const { crearServicio, obtenerJSON } = require("./comun");

const RESPALDO = [
  "¿Qué le dice un bit a otro? Nos vemos en el bus.",
  "¿Por qué el programador confundió Halloween con Navidad? Porque OCT 31 = DEC 25.",
  "Hay 10 tipos de personas: las que entienden binario y las que no.",
];

crearServicio("chistes", 3003, {
  // GET /chiste
  "/chiste": async () => {
    try {
      const datos = await obtenerJSON(
        "https://v2.jokeapi.dev/joke/Programming,Misc,Pun?lang=es&safe-mode"
      );
      const texto = datos.type === "single" ? datos.joke : `${datos.setup} — ${datos.delivery}`;
      return { texto, fuente: "JokeAPI" };
    } catch {
      const texto = RESPALDO[Math.floor(Math.random() * RESPALDO.length)];
      return { texto, fuente: "Respaldo local (JokeAPI no respondió)" };
    }
  },
});

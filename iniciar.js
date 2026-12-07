// Arranca los 3 servicios y el gateway, cada uno como un proceso independiente.
const { spawn } = require("child_process");
const path = require("path");

const procesos = [
  "servicios/clima.js",
  "servicios/divisas.js",
  "servicios/chistes.js",
  "gateway.js",
].map((archivo) =>
  spawn(process.execPath, [path.join(__dirname, archivo)], { stdio: "inherit" })
);

// Al cerrar (Ctrl+C), detener todos los procesos
process.on("SIGINT", () => {
  procesos.forEach((p) => p.kill());
  process.exit();
});

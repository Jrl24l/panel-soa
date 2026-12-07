# Nexo · Panel SOA

Panel web que consume servicios externos usando **Arquitectura Orientada a Servicios (SOA)**.
Muestra clima con pronóstico, tipos de cambio con convertidor e historial de 30 días, y un chiste del día.

## Arquitectura

```
Navegador ──▶ API Gateway :3000 ──▶ Servicio Clima    :3001 ──▶ Open-Meteo
                                ├─▶ Servicio Divisas  :3002 ──▶ Frankfurter
                                └─▶ Servicio Chistes  :3003 ──▶ JokeAPI
```

| Parte | Archivo | Rol en SOA |
|---|---|---|
| Servicios | `servicios/clima.js`, `divisas.js`, `chistes.js` | Servicios autónomos; cada uno oculta su API externa |
| Contrato común | `servicios/comun.js` | HTTP + JSON y ruta `/salud` en todos |
| API Gateway | `gateway.js` | Registro, enrutamiento, orquestación (`/api/panel`) y monitoreo (`/api/estado`) |
| Cliente | `public/` | Solo habla con el gateway |
| Arranque | `iniciar.js` | Cada servicio corre en su propio proceso |

## Cómo correrlo

Requiere [Node.js](https://nodejs.org) 18 o superior. No hay dependencias ni claves de API.

```bash
npm start
```

Abre http://localhost:3000

## APIs externas
- [Open-Meteo](https://open-meteo.com) — clima
- [Frankfurter](https://frankfurter.app) — tipos de cambio (Banco Central Europeo)
- [JokeAPI](https://jokeapi.dev) — chistes

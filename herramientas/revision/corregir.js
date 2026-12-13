"use strict";
// Pide a Codex que corrija las tandas ya redactadas y guarda su respuesta.
// Uso: node herramientas/revision/corregir.js <ruta-de-codex-companion.mjs> [total-de-tandas]
// Va tanda a tanda según aparecen las propuestas; se puede parar y volver a lanzar.
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { RAIZ, TRABAJO, leer, escribir } = require("./comun");

const [companion, total = "32"] = process.argv.slice(2);
const TODO = path.join(TRABAJO, "todo");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

function codex(n) {
  const encargo = `Sigue herramientas/revision/instrucciones-corrector.md para la tanda ${n} (NN = ${n}).`;
  return new Promise((resolve, reject) => {
    execFile("node", [companion, "task", "--fresh", encargo], { cwd: RAIZ, maxBuffer: 64 * 1024 * 1024, timeout: 30 * 60 * 1000 },
      (error, salida, registro) => (error ? reject(new Error(`${error.message}\n${String(registro).slice(-600)}`)) : resolve(salida)));
  });
}

(async () => {
  const fallos = {};
  const quedan = new Set(Array.from({ length: Number(total) }, (_, i) => String(i + 1).padStart(2, "0")));
  for (const n of [...quedan]) if (fs.existsSync(path.join(TODO, `corr-${n}.json`))) quedan.delete(n);
  let sinNovedad = 0;
  while (quedan.size && sinNovedad < 90 * 60) {
    const lista = [...quedan].find((n) => fs.existsSync(path.join(TODO, `prop-${n}.json`)));
    if (!lista) {
      await esperar(30000);
      sinNovedad += 30;
      continue;
    }
    sinNovedad = 0;
    try {
      leer(`todo/prop-${lista}.json`);
      const salida = await codex(lista);
      const json = salida.slice(salida.indexOf("["), salida.lastIndexOf("]") + 1);
      const correcciones = JSON.parse(json);
      escribir(`todo/corr-${lista}.json`, correcciones);
      quedan.delete(lista);
      console.log(`tanda ${lista}: ${correcciones.length} correcciones`);
    } catch (error) {
      fallos[lista] = (fallos[lista] || 0) + 1;
      console.log(`tanda ${lista}: fallo ${fallos[lista]}: ${error.message.slice(0, 400)}`);
      if (fallos[lista] >= 2) quedan.delete(lista);
      if (Object.keys(fallos).length >= 3 && Object.values(fallos).every((v) => v >= 2)) break;
      await esperar(30000);
    }
  }
  console.log(`Terminado. Sin corregir: ${Array.from({ length: Number(total) }, (_, i) => String(i + 1).padStart(2, "0")).filter((n) => !fs.existsSync(path.join(TODO, `corr-${n}.json`))).join(", ") || "ninguna"}`);
})();

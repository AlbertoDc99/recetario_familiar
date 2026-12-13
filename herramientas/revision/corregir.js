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

// Varias tandas a la vez: de una en una eran horas.
const A_LA_VEZ = 3;

(async () => {
  const numeros = Array.from({ length: Number(total) }, (_, i) => String(i + 1).padStart(2, "0"));
  const corregida = (n) => fs.existsSync(path.join(TODO, `corr-${n}.json`));
  const quedan = new Set(numeros.filter((n) => !corregida(n)));
  const enCurso = new Set();
  const fallos = {};
  let sinNovedad = 0;

  async function trabajador() {
    while (quedan.size && sinNovedad < 90 * 60) {
      const n = [...quedan].find((x) => !enCurso.has(x) && fs.existsSync(path.join(TODO, `prop-${x}.json`)));
      if (!n) {
        await esperar(30000);
        sinNovedad += 30 / A_LA_VEZ;
        continue;
      }
      sinNovedad = 0;
      enCurso.add(n);
      try {
        leer(`todo/prop-${n}.json`);
        const salida = await codex(n);
        const correcciones = JSON.parse(salida.slice(salida.indexOf("["), salida.lastIndexOf("]") + 1));
        escribir(`todo/corr-${n}.json`, correcciones);
        quedan.delete(n);
        console.log(`tanda ${n}: ${correcciones.length} correcciones`);
      } catch (error) {
        fallos[n] = (fallos[n] || 0) + 1;
        console.log(`tanda ${n}: fallo ${fallos[n]}: ${error.message.slice(0, 400)}`);
        if (fallos[n] >= 2) quedan.delete(n);
        // Muchos fallos seguidos suele ser que se ha agotado la cuota: parar.
        if (Object.values(fallos).filter((v) => v >= 2).length >= 3) quedan.clear();
        await esperar(30000);
      }
      enCurso.delete(n);
    }
  }

  await Promise.all(Array.from({ length: A_LA_VEZ }, trabajador));
  console.log(`Terminado. Sin corregir: ${numeros.filter((n) => !corregida(n)).join(", ") || "ninguna"}`);
})();

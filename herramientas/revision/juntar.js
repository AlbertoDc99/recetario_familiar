"use strict";
// Junta las propuestas de todas las tandas con las correcciones de Codex y las comprueba.
// Deja trabajo/final-todo.json (solo las recetas que cambian) e informe-todo.html.
// Uso: node herramientas/revision/juntar.js
const fs = require("fs");
const path = require("path");
const { TRABAJO, leer, escribir } = require("./comun");
const { validar } = require("./validar");
const { pagina } = require("./informe");

const TODO = path.join(TRABAJO, "todo");
const tandas = fs.readdirSync(TODO).map((f) => /^lote-(\d+)\.json$/.exec(f)?.[1]).filter(Boolean).sort();
const salida = [];
const originales = new Map();
const faltan = [];

for (const n of tandas) {
  const lote = leer(`todo/lote-${n}.json`);
  if (!fs.existsSync(path.join(TODO, `prop-${n}.json`))) {
    faltan.push(n);
    continue;
  }
  const propuestas = new Map(leer(`todo/prop-${n}.json`).map((p) => [p.id, p]));
  const corregida = fs.existsSync(path.join(TODO, `corr-${n}.json`));
  for (const c of corregida ? leer(`todo/corr-${n}.json`) : []) {
    if (!propuestas.has(c.id)) continue;
    propuestas.set(c.id, c);
  }
  for (const original of lote) {
    const p = propuestas.get(original.id);
    if (!p || p.sinCambios) continue;
    originales.set(original.id, original);
    const { graves } = validar(original, p);
    salida.push({ ...p, tanda: n, sinCorregir: !corregida, graves });
  }
}

// Las 24 del piloto, ya revisadas.
for (const letra of ["A", "B"]) {
  const lote = new Map(leer(`lote-${letra}.json`).map((f) => [f.id, f]));
  for (const p of leer(`final-${letra}.json`)) {
    const original = lote.get(p.id);
    originales.set(p.id, original);
    salida.push({ ...p, tanda: `piloto ${letra}`, graves: validar(original, p).graves });
  }
}

escribir("final-todo.json", salida);
fs.writeFileSync(path.join(TRABAJO, "informe-todo.html"), pagina(salida, originales));
console.log(`Recetas que cambian: ${salida.length}. Con aviso grave: ${salida.filter((p) => p.graves.length).length}. Tandas sin redactar: ${faltan.join(", ") || "ninguna"}. Sin corregir: ${[...new Set(salida.filter((p) => p.sinCorregir).map((p) => p.tanda))].join(", ") || "ninguna"}.`);

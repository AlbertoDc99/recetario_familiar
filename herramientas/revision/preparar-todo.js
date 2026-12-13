"use strict";
// Reparte en tandas todas las recetas que aún no tienen propuesta.
// Cada una lleva sus líneas del Word que no están en la web (raciones, moldes, pasos cortados…).
// Uso: node herramientas/revision/preparar-todo.js [KB por tanda]
const fs = require("fs");
const path = require("path");
const { F, TRABAJO, leerRecetas, leer, escribir, huella, aFicha, textoDe } = require("./comun");

const TAMANO = Number(process.argv[2] || 45) * 1024;
const TODO = path.join(TRABAJO, "todo");
const norm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, "");

const recetas = leerRecetas();
const titulos = new Set(recetas.map((r) => norm(r.title)));
const word = new Map(leer("word.json").map((x) => [x.id, x.bloque || []]));
const hechas = new Set(["final-A.json", "final-B.json"].flatMap((f) => leer(f).map((p) => p.id)));

function soloEnWord(receta, ficha) {
  const web = norm(textoDe(ficha).split("\n").map(F.limpiarLinea).join(" "));
  const lineas = [];
  for (const [i, linea] of (word.get(receta.id) || []).entries()) {
    const n = norm(F.limpiarLinea(linea));
    if (i > 0 && titulos.has(n) && n !== norm(receta.title)) break; // empieza la receta siguiente
    if (n.length < 3 || n === norm(receta.title) || /^(ingredientes|preparacion|elaboracion|modode\w+)$/.test(n)) continue;
    if (!web.includes(n)) lineas.push(linea);
  }
  return lineas.slice(0, 40);
}

const fichas = recetas.filter((r) => !hechas.has(r.id)).map((r) => {
  const ficha = aFicha(r);
  return { ...ficha, soloEnWord: soloEnWord(r, ficha) };
});

fs.mkdirSync(TODO, { recursive: true });
const tandas = [[]];
let ocupado = 0;
for (const ficha of fichas) {
  const peso = JSON.stringify(ficha, null, 1).length;
  if (ocupado + peso > TAMANO && tandas.at(-1).length) {
    tandas.push([]);
    ocupado = 0;
  }
  tandas.at(-1).push(ficha);
  ocupado += peso;
}
tandas.forEach((t, i) => escribir(`todo/lote-${String(i + 1).padStart(2, "0")}.json`, t));
const porId = new Map(recetas.map((r) => [r.id, r]));
escribir("todo/huellas.json", Object.fromEntries(fichas.map((f) => [f.id, huella(porId.get(f.id))])));
console.log(`${fichas.length} recetas en ${tandas.length} tandas; ${fichas.filter((f) => f.soloEnWord.length).length} traen líneas del Word.`);

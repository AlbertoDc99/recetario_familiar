"use strict";
// Elige las recetas con más problemas y las reparte en lotes para los agentes.
// Uso: node herramientas/revision/preparar.js [cuántas] [ids-obligatorios...]
const fs = require("fs");
const { F, TRABAJO, leerRecetas, escribir, huella, aFicha, pasos, textoDe } = require("./comun");

const cuantas = Number(process.argv[2] || 24);
const fijas = process.argv.slice(3);

function problemas(ficha) {
  const lista = [];
  const items = ficha.ingredientSections.flatMap((p) => p.items);
  const texto = textoDe(ficha);
  if (/\u20E3|\p{Extended_Pictographic}/u.test(texto)) lista.push("emojis");
  if (items.some((i) => i.length > 90)) lista.push("ingrediente demasiado largo");
  if (pasos(ficha).some((p) => p.length > 350)) lista.push("paso enorme");
  if (!pasos(ficha).length) lista.push("sin pasos");
  if (/\bgr(s)?\b\.?|\bcdas?\b/i.test(texto)) lista.push("unidades");
  if (items.some((i) => i === i.toUpperCase() && i.length > 8)) lista.push("título entre ingredientes");
  return lista;
}

const recetas = leerRecetas().filter((r) => !/^probando/.test(r.id));
const marcadas = recetas.map((r) => ({ r, lista: problemas(aFicha(r)) }));
const elegidas = [
  ...marcadas.filter((m) => fijas.includes(m.r.id)),
  ...marcadas.filter((m) => !fijas.includes(m.r.id) && m.lista.length >= 2)
    .sort((a, b) => b.lista.length - a.lista.length),
].slice(0, cuantas);

fs.mkdirSync(TRABAJO, { recursive: true });
const lotes = { A: [], B: [] };
elegidas.forEach((m, i) => lotes[i % 2 ? "B" : "A"].push(aFicha(m.r)));
escribir("lote-A.json", lotes.A);
escribir("lote-B.json", lotes.B);
escribir("huellas.json", Object.fromEntries(elegidas.map((m) => [m.r.id, huella(m.r)])));

const resumen = {};
marcadas.forEach((m) => m.lista.forEach((p) => { resumen[p] = (resumen[p] || 0) + 1; }));
console.log("Recetas con algún problema:", marcadas.filter((m) => m.lista.length).length, "de", recetas.length);
console.log(resumen);
console.log("Lote A:", lotes.A.map((f) => f.id).join(", "));
console.log("Lote B:", lotes.B.map((f) => f.id).join(", "));

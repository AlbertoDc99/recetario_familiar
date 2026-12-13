"use strict";
// Aplica a recipes.json las propuestas revisadas y aprobadas.
// Uso: node herramientas/revision/aplicar.js final-A.json final-B.json
// Se salta las recetas editadas desde que se prepararon y las que tienen fallos graves.
const fs = require("fs");
const { DATOS, leerRecetas, leer, huella, aFicha, pasos } = require("./comun");
const { validar } = require("./validar");

const huellas = leer("huellas.json");
const propuestas = new Map(process.argv.slice(2).flatMap(leer).filter((p) => !p.sinCambios).map((p) => [p.id, p]));
const saltadas = [];
let aplicadas = 0;

const recetas = leerRecetas().map((receta) => {
  const p = propuestas.get(receta.id);
  if (!p) return receta;
  if (huella(receta) !== huellas[receta.id]) {
    saltadas.push(`${receta.id}: editada después de revisarla`);
    return receta;
  }
  const { graves } = validar(aFicha(receta), p);
  if (graves.length && !p.aceptada) {
    saltadas.push(`${receta.id}: ${graves.join(" | ")}`);
    return receta;
  }
  aplicadas += 1;
  const conPartes = p.ingredientSections.length > 1 || Boolean(p.ingredientSections[0]?.title);
  const rica = p.preparation.some((b) => b.type !== "step");
  return {
    ...receta,
    ingredients: p.ingredientSections.flatMap((s) => s.items),
    ingredientSections: conPartes ? p.ingredientSections.map((s) => ({ title: s.title || "Otros", items: s.items })) : [],
    steps: pasos(p),
    preparation: rica ? p.preparation : [],
    notes: p.notes,
    servings: receta.servings || p.servings || "",
  };
});

fs.writeFileSync(DATOS, `${JSON.stringify(recetas, null, 2)}\n`);
console.log(`Aplicadas ${aplicadas}. Saltadas ${saltadas.length}.`);
saltadas.forEach((s) => console.log(" -", s));

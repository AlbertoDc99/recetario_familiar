"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const F = require("../../assets/js/formato.js");

const RAIZ = path.resolve(__dirname, "../..");
const DATOS = path.join(RAIZ, "assets/data/recipes.json");
const TRABAJO = path.join(__dirname, "trabajo");

const leerRecetas = () => JSON.parse(fs.readFileSync(DATOS, "utf8"));
const leer = (nombre) => JSON.parse(fs.readFileSync(path.resolve(TRABAJO, nombre), "utf8"));
const escribir = (nombre, datos) => fs.writeFileSync(path.resolve(TRABAJO, nombre), JSON.stringify(datos, null, 1));

// Huella de una receta: si alguien la edita después de revisarla, la propuesta no se aplica.
const huella = (receta) => crypto.createHash("sha1").update(JSON.stringify(receta)).digest("hex").slice(0, 12);

// La forma común con la que trabajan los agentes: partes de ingredientes y bloques de preparación.
function aFicha(receta) {
  const partes = (receta.ingredientSections || []).filter((p) => p?.items?.length);
  return {
    id: receta.id,
    title: receta.title,
    category: receta.category,
    type: receta.type,
    servings: receta.servings || "",
    ingredientSections: partes.length
      ? partes.map((p) => ({ title: p.title === "Otros" ? "" : p.title || "", items: p.items }))
      : [{ title: "", items: receta.ingredients || [] }],
    preparation: receta.preparation?.length
      ? receta.preparation
      : (receta.steps || []).map((text) => ({ type: "step", text })),
    notes: receta.notes || "",
  };
}

const pasos = (ficha) => ficha.preparation.filter((b) => b.type === "step").map((b) => b.text);
const textoDe = (ficha) => [
  ...ficha.ingredientSections.flatMap((p) => [p.title, ...p.items]),
  ...ficha.preparation.map((b) => b.text || ""),
  ficha.notes,
  ficha.servings || "",
].join("\n");

module.exports = { F, RAIZ, DATOS, TRABAJO, leerRecetas, leer, escribir, huella, aFicha, pasos, textoDe };

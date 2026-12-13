"use strict";
// Pruebas de las reglas que protegen las recetas: node --test herramientas/pruebas
const test = require("node:test");
const assert = require("node:assert");
const C = require("../../assets/js/cambios.js");
const F = require("../../assets/js/formato.js");

const receta = (id, extra = {}) => ({ id, title: id, ingredients: ["1 huevo"], steps: ["Batir."], notes: "", ...extra });
const paso = (text) => ({ type: "step", text });
const foto = { type: "image", src: "a.jpg" };

test("editar una nota no pisa los pasos que otro cambió después", () => {
  const antes = receta("a");
  const { lista } = C.aplicar([receta("a", { steps: ["Batir mucho."] })], {
    upserts: { a: receta("a", { notes: "rica" }) }, deletes: [], bases: { a: antes },
  });
  assert.deepStrictEqual([lista[0].steps, lista[0].notes], [["Batir mucho."], "rica"]);
});

test("si los dos cambian lo mismo gana lo mío y se avisa", () => {
  const { lista, avisos } = C.aplicar([receta("a", { notes: "suya" })], {
    upserts: { a: receta("a", { notes: "mía" }) }, deletes: [], bases: { a: receta("a") },
  });
  assert.strictEqual(lista[0].notes, "mía");
  assert.strictEqual(avisos.length, 1);
});

test("no se borra una receta que alguien cambió después", () => {
  const { lista, avisos } = C.aplicar([receta("a", { notes: "nueva" })], { upserts: {}, deletes: ["a"], bases: { a: receta("a") } });
  assert.strictEqual(lista.length, 1);
  assert.strictEqual(avisos.length, 1);
});

test("dos recetas nuevas con el mismo nombre se conservan las dos", () => {
  const { lista } = C.aplicar([receta("flan", { notes: "de ella" })], {
    upserts: { flan: receta("flan", { notes: "de él" }) }, deletes: [], bases: { flan: null },
  });
  assert.deepStrictEqual(lista.map((r) => r.id).sort(), ["flan", "flan-2"]);
});

test("añadir un paso no mueve las fotos de sitio", () => {
  const bloques = [paso("Uno."), paso("Dos."), foto, paso("Tres.")];
  const out = C.ajustarPreparacion(bloques, ["Cero.", "Uno.", "Dos.", "Tres."]);
  assert.deepStrictEqual(out.map((b) => b.text || b.src), ["Cero.", "Uno.", "Dos.", "a.jpg", "Tres."]);
});

test("los ingredientes por partes van y vuelven sin descolocarse", () => {
  const partes = [{ title: "Otros", items: ["1 huevo"] }, { title: "Relleno", items: ["2 limones", "1 huevo"] }];
  const vuelta = F.textoAIngredientes(F.ingredientesATexto(partes, []));
  assert.deepStrictEqual(vuelta.ingredientSections, partes);
});

test("la limpieza de líneas respeta las cifras", () => {
  assert.strictEqual(F.limpiarLinea("1️⃣ Pela 2 plátanos"), "Pela 2 plátanos");
  assert.strictEqual(F.limpiarLinea("1.000 g de harina"), "1.000 g de harina");
  assert.strictEqual(F.limpiarLinea("3 - 4 huevos"), "3 - 4 huevos");
});

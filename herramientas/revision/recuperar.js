"use strict";
// Devuelve a las recetas los párrafos del Word que se perdieron al importarlos (ver word.js).
// Las notas y consejos van a «notas»; lo demás, a la preparación, en el sitio que ocupaba en el Word.
const fs = require("fs");
const { F, DATOS, leerRecetas, leer } = require("./comun");

const norm = (t) => F.limpiarLinea(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, "");
const sustancial = (p) => p.length > 60 && !/https?:|^fuente|^consejos para/i.test(p);
const esNota = (p) => /^(nota|consejo|truco)/i.test(p);

const word = new Map(leer("word.json").map((x) => [x.id, x]));
let pasosNuevos = 0;
let notasNuevas = 0;

const recetas = leerRecetas().map((receta) => {
  const w = word.get(receta.id);
  // La de salmón es otra receta distinta que venía a continuación: se añade aparte.
  const perdidos = (w?.perdido || []).filter(sustancial);
  if (!perdidos.length || receta.id === "salmon-al-estragon-lomos-de") return receta;
  const r = { ...receta, steps: [...(receta.steps || [])] };
  if (receta.preparation?.length) r.preparation = [...receta.preparation];
  for (const parrafo of perdidos) {
    const limpio = F.limpiarLinea(parrafo);
    if (esNota(limpio)) {
      r.notes = [r.notes, limpio].filter(Boolean).join("\n");
      notasNuevas += 1;
      continue;
    }
    // Va detrás del último párrafo anterior del Word que sí está en los pasos.
    let posicion = 0;
    for (let k = w.bloque.indexOf(parrafo) - 1; k > 0 && !posicion; k -= 1) {
      const n = norm(w.bloque[k]);
      if (n.length < 12) continue;
      const i = r.steps.findIndex((s) => norm(s).includes(n) || n.includes(norm(s)));
      if (i >= 0) posicion = i + 1;
    }
    if (r.preparation) {
      const anterior = posicion ? r.preparation.findIndex((b) => b.type === "step" && b.text === r.steps[posicion - 1]) : -1;
      r.preparation.splice(anterior + 1, 0, { type: "step", text: limpio });
    }
    r.steps.splice(posicion, 0, limpio);
    pasosNuevos += 1;
  }
  return r;
});

fs.writeFileSync(DATOS, `${JSON.stringify(recetas, null, 2)}\n`);
console.log(`Recuperados ${pasosNuevos} pasos y ${notasNuevas} notas.`);

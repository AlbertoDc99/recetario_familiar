"use strict";
// Genera trabajo/informe.html con el antes y el después de cada receta revisada.
// Uso: node herramientas/revision/informe.js
const fs = require("fs");
const path = require("path");
const { TRABAJO, leer } = require("./comun");

const e = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function ficha(f) {
  const ingredientes = f.ingredientSections.map((p) => `${p.title ? `<h4>${e(p.title)}</h4>` : ""}<ul>${p.items.map((i) => `<li>${e(i)}</li>`).join("")}</ul>`).join("");
  let pasos = "";
  let n = 0;
  for (const b of f.preparation) {
    if (b.type === "heading") pasos += `<h4>${e(b.text)}</h4>`;
    if (b.type === "step") pasos += `<p><b>${(n += 1)}.</b> ${e(b.text)}</p>`;
  }
  return `<h3>Ingredientes</h3>${ingredientes}<h3>Preparación</h3>${pasos || "<p><i>Sin pasos</i></p>"}${f.notes ? `<h3>Notas</h3><p>${e(f.notes)}</p>` : ""}`;
}

let cuerpo = "";
let total = 0;
for (const lote of ["A", "B"]) {
  const originales = new Map(leer(`lote-${lote}.json`).map((f) => [f.id, f]));
  for (const p of leer(`final-${lote}.json`)) {
    const o = originales.get(p.id);
    total += 1;
    cuerpo += `<section><h2>${e(o.title)}</h2>
      <div class="dos"><article><span>Antes</span>${ficha(o)}</article><article class="despues"><span>Después</span>${ficha(p)}</article></div>
      ${p.doubts?.length ? `<div class="dudas"><b>Para que decidas tú:</b><ul>${p.doubts.map((d) => `<li>${e(d)}</li>`).join("")}</ul></div>` : ""}
      ${p.review ? `<p class="rev"><b>Corrector (${lote === "A" ? "Codex" : "Claude"}):</b> ${e(p.review)}</p>` : ""}
    </section>`;
  }
}

const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revisión de recetas</title><style>
body{font:16px/1.5 Georgia,serif;margin:0;padding:16px;background:#f7f1e8;color:#2d251c;max-width:1100px;margin:auto}
section{margin:0 0 36px}h2{border-bottom:2px solid #a9603f}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:700px){.dos{grid-template-columns:1fr}}
article{background:#fff;border-radius:10px;padding:12px;opacity:.8}article.despues{opacity:1;border:2px solid #66724a}
article span{font:700 12px Arial;text-transform:uppercase;letter-spacing:.1em;color:#7d2f4b}
.dudas{background:#fdeecb;border-radius:10px;padding:10px 14px;margin-top:10px}.rev{font-size:14px;color:#6a5c4c}
</style><h1>Revisión de ${total} recetas</h1><p>Todavía no se ha cambiado nada en la web.</p>${cuerpo}</html>`;

fs.writeFileSync(path.join(TRABAJO, "informe.html"), html);
console.log("trabajo/informe.html:", total, "recetas");

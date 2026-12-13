"use strict";
// Página con el antes y el después de cada receta revisada (la usa juntar.js).
// Sola, genera trabajo/informe.html con el piloto: node herramientas/revision/informe.js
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
  const raciones = f.servings ? `<p><i>Raciones: ${e(f.servings)}</i></p>` : "";
  return `${raciones}<h3>Ingredientes</h3>${ingredientes}<h3>Preparación</h3>${pasos || "<p><i>Sin pasos</i></p>"}${f.notes ? `<h3>Notas</h3><p>${e(f.notes).replace(/\n/g, "<br>")}</p>` : ""}`;
}

function pagina(propuestas, originales) {
  const cuerpo = propuestas.map((p) => {
    const o = originales.get(p.id);
    const marcas = [p.graves?.length ? "aviso" : "", p.doubts?.length ? "dudas" : ""].filter(Boolean);
    return `<details class="${marcas.join(" ")}"><summary>${e(o.title)}${p.graves?.length ? " <em>⚠ revisar</em>" : ""}${p.doubts?.length ? ` <small>${p.doubts.length} dudas</small>` : ""}</summary>
      <div class="dos"><article><span>Antes</span>${ficha(o)}</article><article class="despues"><span>Después</span>${ficha(p)}</article></div>
      ${p.doubts?.length ? `<div class="dudas-caja"><b>Para que decidas tú:</b><ul>${p.doubts.map((d) => `<li>${e(d)}</li>`).join("")}</ul></div>` : ""}
      ${p.graves?.length ? `<p class="rev"><b>Comprobador:</b> ${e(p.graves.join(" · "))}</p>` : ""}
      ${p.review ? `<p class="rev"><b>Corrector:</b> ${e(p.review)}</p>` : ""}
    </details>`;
  }).join("\n");

  return `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revisión de recetas</title><style>
body{font:16px/1.5 Georgia,serif;margin:auto;padding:16px;background:#f7f1e8;color:#2d251c;max-width:1100px}
details{margin:0 0 8px;background:#fffdf8;border-radius:10px;padding:8px 12px}summary{cursor:pointer;font-weight:700}
summary em{color:#a3341f;font-style:normal;font-size:13px}summary small{color:#8a6d1d;font-weight:400}
.dos{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}@media(max-width:700px){.dos{grid-template-columns:1fr}}
article{background:#fbf7ed;border-radius:10px;padding:12px}article.despues{border:2px solid #66724a}
article span{font:700 12px Arial;text-transform:uppercase;letter-spacing:.1em;color:#7d2f4b}
.dudas-caja{background:#fdeecb;border-radius:10px;padding:10px 14px;margin-top:10px}.rev{font-size:14px;color:#6a5c4c}
nav{position:sticky;top:0;background:#f7f1e8;padding:8px 0;display:flex;gap:8px;flex-wrap:wrap}
nav button,nav input{font:inherit;padding:6px 12px;border-radius:20px;border:1px solid #d8cbb8;background:#fffdf8}
</style><h1>Revisión de ${propuestas.length} recetas</h1><p>Todavía no se ha cambiado nada en la web. Pulsa una receta para ver el antes y el después.</p>
<nav><input type="search" placeholder="Buscar por nombre" oninput="filtrar()"><button onclick="modo='';filtrar()">Todas</button><button onclick="modo='dudas';filtrar()">Con dudas</button><button onclick="modo='aviso';filtrar()">A revisar</button></nav>
${cuerpo}
<script>var modo="";function filtrar(){var q=document.querySelector("input").value.toLowerCase();document.querySelectorAll("details").forEach(function(d){d.hidden=(modo&&!d.classList.contains(modo))||d.querySelector("summary").textContent.toLowerCase().indexOf(q)<0})}</script></html>`;
}

module.exports = { pagina };

if (require.main === module) {
  const originales = new Map();
  const propuestas = [];
  for (const lote of ["A", "B"]) {
    for (const f of leer(`lote-${lote}.json`)) originales.set(f.id, f);
    propuestas.push(...leer(`final-${lote}.json`));
  }
  fs.writeFileSync(path.join(TRABAJO, "informe.html"), pagina(propuestas, originales));
  console.log("trabajo/informe.html:", propuestas.length, "recetas");
}

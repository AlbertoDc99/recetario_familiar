"use strict";
// Compara las recetas de la web con los Word originales para encontrar texto que se perdió al importarlos.
// Uso: node herramientas/revision/word.js <carpeta con dulces.xml y evernote.xml>
// (cada .xml es word/document.xml sacado del .docx con: unzip -p "doc.docx" word/document.xml)
const fs = require("fs");
const path = require("path");
const { F, leerRecetas, escribir, aFicha, textoDe } = require("./comun");

const DOCS = { "DULCES.docx": "dulces.xml", "RECETAS DE EVERNOTE.docx": "evernote.xml" };
const entidades = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function parrafos(xml) {
  // Un salto de línea dentro de un párrafo cuenta como línea aparte.
  return (xml.match(/<w:p[ >][\s\S]*?<\/w:p>/g) || []).flatMap((p) => p.split("<w:br/>")).map((p) => {
    const texto = (p.match(/<w:t(?: [^>]*)?>[^<]*<\/w:t>|<w:br\/>|<w:tab\/>/g) || [])
      .map((t) => (t.startsWith("<w:t>") || t.startsWith("<w:t ") ? t.replace(/<[^>]+>/g, "") : " "))
      .join("")
      .replace(/&(amp|lt|gt|quot|apos);/g, (_, e) => entidades[e])
      .replace(/\s+/g, " ")
      .trim();
    return { t: texto, fotos: (p.match(/r:embed="/g) || []).length };
  }).filter((p) => p.t || p.fotos);
}

const norm = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, "");

// Un párrafo está en la web si aparecen casi todos sus grupos de tres palabras (la web pudo partirlo).
const palabras = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-zñ]{2,}/g) || [];
const trios = (ws) => ws.slice(0, -2).map((w, i) => `${w} ${ws[i + 1]} ${ws[i + 2]}`);
const cubierto = (parrafo, conjunto) => {
  const mios = trios(palabras(parrafo));
  return mios.length > 0 && mios.filter((t) => conjunto.has(t)).length / mios.length >= 0.7;
};

function comparar(recetas, ps) {
  const ns = ps.map((p) => norm(F.limpiarLinea(p.t)));
  const fichas = recetas.map((r) => ({ r, titulo: norm(r.title), texto: norm(textoDe(aFicha(r)).split("\n").map(F.limpiarLinea).join(" ")) }));
  const contiene = (ficha, i) => ns[i].length >= 8 && ficha.texto.includes(ns[i]);
  // Cada receta empieza en el párrafo de su título que más contenido suyo tiene detrás.
  for (const f of fichas) {
    let mejor = null;
    for (let i = 0; i < ns.length; i += 1) {
      if (!ns[i] || (ns[i] !== f.titulo && !(f.titulo.length > 10 && ns[i].startsWith(f.titulo)))) continue;
      let puntos = 0;
      for (let j = i + 1; j < Math.min(ns.length, i + 40); j += 1) if (contiene(f, j)) puntos += 1;
      if (!mejor || puntos > mejor.puntos) mejor = { i, puntos };
    }
    f.inicio = mejor?.i ?? null;
  }
  const inicios = [...new Set(fichas.map((f) => f.inicio).filter((i) => i !== null))].sort((a, b) => a - b);
  const todo = fichas.map((f) => f.texto).join(" ");
  const global = new Set(trios(palabras(recetas.map((r) => textoDe(aFicha(r))).join(" "))));
  return fichas.map((f) => {
    if (f.inicio === null) return { id: f.r.id, localizada: false };
    const fin = inicios.find((i) => i > f.inicio) ?? ns.length;
    const bloque = ps.slice(f.inicio, Math.min(fin, f.inicio + 120));
    const perdido = bloque.slice(1).filter((p) => {
      const n = norm(F.limpiarLinea(p.t));
      return n.length >= 12 && !/^(ingredientes|preparacion|elaboracion)/.test(n) && !f.texto.includes(n) && !todo.includes(n) && !cubierto(p.t, global) && !/^https?/.test(p.t);
    }).map((p) => p.t);
    return { id: f.r.id, localizada: true, perdido, fotos: bloque.reduce((s, p) => s + p.fotos, 0), bloque: bloque.map((p) => p.t).filter(Boolean) };
  });
}

const carpeta = process.argv[2];
const recetas = leerRecetas();
const salida = [];
for (const [doc, xml] of Object.entries(DOCS)) {
  const ps = parrafos(fs.readFileSync(path.join(carpeta, xml), "utf8"));
  const mias = recetas.filter((r) => r.source === doc);
  const res = comparar(mias, ps);
  salida.push(...res);
  const loc = res.filter((x) => x.localizada);
  const con = loc.filter((x) => x.perdido.length);
  console.log(`${doc}: ${ps.length} párrafos, ${mias.length} recetas, localizadas ${loc.length}, con texto del Word que no está en la web: ${con.length} (${con.reduce((s, x) => s + x.perdido.length, 0)} párrafos)`);
}
escribir("word.json", salida);
const peores = salida.filter((x) => x.perdido?.length).sort((a, b) => b.perdido.length - a.perdido.length);
console.log("más texto perdido:");
for (const x of peores.slice(0, 8)) console.log(" ", x.id, x.perdido.length, JSON.stringify(x.perdido.slice(0, 3)).slice(0, 260));
const cang = salida.find((x) => x.id === "canapes-de-cangrejo");
console.log("canapés de cangrejo en el Word:", JSON.stringify(cang?.bloque).slice(0, 900));

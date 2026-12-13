"use strict";
// Comprobaciones automáticas de una propuesta frente al original. No usa ningún modelo.
// Uso: node herramientas/revision/validar.js lote-A.json propuesta-A.json
const { F, leer, escribir, pasos, textoDe } = require("./comun");

const QUEBRADOS = { "½": "1/2", "¼": "1/4", "¾": "3/4", "⅓": "1/3", "⅔": "2/3" };

function numeros(texto) {
  const limpio = texto.split("\n").map(F.limpiarLinea).join("\n")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[½¼¾⅓⅔]/g, (q) => ` ${QUEBRADOS[q]} `)
    .replace(/(\d)y(\d)/gi, "$1 $2");
  return limpio.match(/\d+(?:[.,/]\d+)*/g) || [];
}

// «diez» y «10» son la misma cifra: no es inventarse nada.
const EN_LETRA = {
  un: "1", una: "1", uno: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8",
  nueve: "9", diez: "10", once: "11", doce: "12", trece: "13", catorce: "14", quince: "15", dieciséis: "16",
  dieciocho: "18", veinte: "20", veinticinco: "25", treinta: "30", cuarenta: "40", cincuenta: "50", cien: "100",
  medio: "1/2", media: "1/2", cuarto: "1/4",
};
const escritasEnLetra = (texto) => (texto.toLowerCase().match(/[a-záéíóúñ]+/g) || []).map((p) => EN_LETRA[p]).filter(Boolean);

// Numeración de pasos, llamadas a notas y precios: que desaparezcan no es perder nada.
const sinRuido = (texto) => texto
  .replace(/https?:\/\/\S+/g, " ")
  .replace(/\b(paso|nota)\s*n?[º°.]?\s*\d+/gi, " ")
  .replace(/(^|[\n.:;])\s*\d{1,2}\s*(º|°(?!\s*C)|ª|\.-|\)|\.(?=\s*[A-ZÁÉÍÓÚ]))/g, "$1 ")
  .replace(/\(\d\)/g, " ")
  .replace(/\d+(?:[.,’']\d+)?\s*(€|euros?\b|céntimos)/gi, " ");

const contar = (lista) => lista.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
const palabras = (texto) => new Set(
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-zñ]{4,}/g) || [],
);
// Basta la raíz para reconocer «batimos» en «batir».
const raiz = (p) => p.slice(0, 4);

function validar(original, propuesta) {
  const graves = [];
  const avisos = [];
  const antes = textoDe(original);
  const despues = textoDe(propuesta);

  const a = contar(numeros(sinRuido(antes)));
  const d = contar(numeros(despues));
  const perdidos = [...a.keys()].filter((n) => !d.has(n));
  // Las cifras recuperadas del Word no son inventadas.
  const delWord = new Set(numeros([...(original.soloEnWord || []), ...(original.word || [])].join("\n")));
  const enLetra = new Set(escritasEnLetra([antes, ...(original.soloEnWord || [])].join("\n")));
  const enOriginal = new Set(numeros(antes));
  const inventados = [...d.keys()].filter((n) => !enOriginal.has(n) && !delWord.has(n) && !enLetra.has(n));
  if (perdidos.length) graves.push(`cifras que desaparecen: ${perdidos.join(", ")}`);
  if (inventados.length) graves.push(`cifras que no estaban: ${inventados.join(", ")}`);

  const enDespues = new Set([...palabras(despues)].map(raiz));
  const enAntes = new Set([...palabras(antes)].map(raiz));
  const faltan = [...palabras(antes)].filter((p) => !enDespues.has(raiz(p)));
  const nuevas = [...palabras(despues)].filter((p) => !enAntes.has(raiz(p)));
  if (faltan.length > Math.max(4, palabras(antes).size * 0.1)) avisos.push(`palabras que desaparecen: ${faltan.slice(0, 25).join(", ")}`);
  if (nuevas.length > Math.max(4, palabras(despues).size * 0.08)) avisos.push(`palabras nuevas: ${nuevas.slice(0, 25).join(", ")}`);

  for (const url of antes.match(/https?:\/\/\S+/g) || []) {
    if (!despues.includes(url)) graves.push(`enlace perdido: ${url}`);
  }
  const fotos = (f) => f.preparation.filter((b) => b.type === "image").map((b) => b.src).join();
  if (fotos(original) !== fotos(propuesta)) graves.push("las fotos de la preparación han cambiado");

  const lineas = [...propuesta.ingredientSections.flatMap((p) => p.items), ...pasos(propuesta)];
  if (lineas.some((l) => F.limpiarLinea(l) !== l.trim())) graves.push("quedan emojis, viñetas o numeración");
  if (pasos(propuesta).some((p) => p.length > 380)) avisos.push("algún paso sigue siendo demasiado largo");
  if (pasos(propuesta).some((p) => !/[.!?)"»]$/.test(p.trim()))) avisos.push("algún paso no termina en punto");
  if (propuesta.ingredientSections.some((p) => p.items.some((i) => i.length > 110))) avisos.push("algún ingrediente es una frase larga");

  return { graves, avisos };
}

if (require.main === module) {
  const [lote, propuesta] = process.argv.slice(2);
  const originales = new Map(leer(lote).map((f) => [f.id, f]));
  const resultado = {};
  for (const p of leer(propuesta)) {
    const o = originales.get(p.id);
    originales.delete(p.id);
    if (p.sinCambios) continue;
    resultado[p.id] = o ? validar(o, p) : { graves: ["id desconocido"], avisos: [] };
  }
  for (const id of originales.keys()) resultado[id] = { graves: ["sin propuesta"], avisos: [] };
  escribir(propuesta.replace(/([^/\\]+)$/, "validacion-$1"), resultado);
  for (const [id, r] of Object.entries(resultado)) {
    console.log(r.graves.length ? "✗" : r.avisos.length ? "·" : "✓", id, [...r.graves, ...r.avisos].join(" | "));
  }
}

module.exports = { validar };

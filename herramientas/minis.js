"use strict";
// Crea una versión pequeña (WebP) de la foto principal de cada receta para las tarjetas y el menú.
// Las fotos originales no se tocan. Si falta alguna (p. ej. recién subida desde el editor),
// la web usa la original, así que basta con pasarlo de vez en cuando.
// Necesita «sharp», que no forma parte del proyecto: node herramientas/minis.js <carpeta con node_modules>
const fs = require("fs");
const path = require("path");
const sharp = require(require.resolve("sharp", { paths: [path.resolve(process.argv[2] || ".")] }));

const RAIZ = path.resolve(__dirname, "..");
const DESTINO = path.join(RAIZ, "assets/img/mini");
const LADO = 640;

(async () => {
  const recetas = JSON.parse(fs.readFileSync(path.join(RAIZ, "assets/data/recipes.json"), "utf8"));
  const fotos = [...new Set(recetas.map((r) => (r.image || (r.images || [])[0] || "").trim()).filter(Boolean))];
  fs.mkdirSync(DESTINO, { recursive: true });
  const usadas = new Set();
  let nuevas = 0;
  let antes = 0;
  let despues = 0;
  for (const foto of fotos) {
    const nombre = `${path.basename(foto)}.webp`;
    if (usadas.has(nombre)) throw new Error(`Dos fotos con el mismo nombre: ${foto}`);
    usadas.add(nombre);
    const origen = path.join(RAIZ, foto);
    const salida = path.join(DESTINO, nombre);
    if (!fs.existsSync(origen)) continue;
    if (!fs.existsSync(salida)) {
      await sharp(origen).rotate().resize({ width: LADO, height: LADO, fit: "inside", withoutEnlargement: true }).webp({ quality: 72 }).toFile(salida);
      nuevas += 1;
    }
    antes += fs.statSync(origen).size;
    despues += fs.statSync(salida).size;
  }
  const sobran = fs.readdirSync(DESTINO).filter((f) => !usadas.has(f));
  sobran.forEach((f) => fs.unlinkSync(path.join(DESTINO, f)));
  console.log(`${nuevas} nuevas de ${usadas.size}; ${(antes / 1e6).toFixed(0)} MB -> ${(despues / 1e6).toFixed(1)} MB; borradas ${sobran.length} que ya no se usan.`);
})();

// Cómo se juntan los cambios del editor con lo publicado, sin pisar lo que hayan hecho otros.
(function (global) {
  "use strict";

  const vacio = (v) => v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && !v.length);

  function estable(valor) {
    if (Array.isArray(valor)) {
      return `[${valor.map(estable).join(",")}]`;
    }
    if (valor && typeof valor === "object") {
      return `{${Object.keys(valor).sort().filter((k) => !vacio(valor[k])).map((k) => `${k}:${estable(valor[k])}`).join(",")}}`;
    }
    return JSON.stringify(valor);
  }

  const iguales = (a, b) => (vacio(a) && vacio(b)) || estable(a) === estable(b);
  const conFoto = (r) => ({ ...r, needsImageReview: Boolean(r.needsImageReview || !r.image) });
  const mismaReceta = (a, b) => iguales(conFoto(a), conFoto(b));

  // Campos que solo tienen sentido juntos.
  const GRUPOS = [["ingredients", "ingredientSections"], ["steps", "preparation"], ["image", "images", "needsImageReview"]];

  // Mezcla tres versiones: lo que había al empezar a editar, lo mío y lo publicado ahora.
  function mezclar(antes, mia, publicada) {
    const resultado = { ...publicada };
    const choques = [];
    const hechos = new Set();
    const claves = [...new Set([...Object.keys(antes), ...Object.keys(mia), ...Object.keys(publicada)])];
    for (const clave of claves) {
      if (hechos.has(clave)) continue;
      const grupo = GRUPOS.find((g) => g.includes(clave)) || [clave];
      grupo.forEach((k) => hechos.add(k));
      const cambieYo = grupo.some((k) => !iguales(mia[k], antes[k]));
      if (!cambieYo) continue;
      if (grupo.some((k) => !iguales(publicada[k], antes[k]) && !iguales(publicada[k], mia[k]))) {
        choques.push(clave);
      }
      grupo.forEach((k) => {
        if (mia[k] === undefined) delete resultado[k];
        else resultado[k] = mia[k];
      });
    }
    return { receta: resultado, choques };
  }

  // cambios = { upserts: {id: receta}, deletes: [id], bases: {id: receta publicada al empezar | null} }
  function aplicar(lista, cambios) {
    const bases = cambios.bases || {};
    const avisos = [];
    const borrar = new Set(cambios.deletes);
    const pendientes = new Map(Object.entries(cambios.upserts));
    const resultado = [];
    const ocupados = new Set(lista.map((r) => r.id));
    const nuevas = [];

    for (const receta of lista) {
      const mia = pendientes.get(receta.id);
      if (mia) {
        pendientes.delete(receta.id);
        const antes = bases[receta.id];
        if (antes === null && !mismaReceta(receta, mia)) {
          // Otra persona creó a la vez una receta con el mismo nombre: se conservan las dos.
          let n = 2;
          while (ocupados.has(`${mia.id}-${n}`)) n += 1;
          ocupados.add(`${mia.id}-${n}`);
          resultado.push(receta);
          nuevas.push({ ...mia, id: `${mia.id}-${n}` });
        } else if (antes) {
          const { receta: mezcla, choques } = mezclar(antes, mia, receta);
          if (choques.length) avisos.push(`«${mia.title}»: otra persona también la había cambiado; se ha guardado tu versión de esa parte.`);
          resultado.push(mezcla);
        } else {
          resultado.push(mia);
        }
        continue;
      }
      if (borrar.has(receta.id)) {
        if (!bases[receta.id] || mismaReceta(receta, bases[receta.id])) continue;
        avisos.push(`«${receta.title}» no se ha eliminado: alguien la había cambiado después.`);
      }
      resultado.push(receta);
    }
    return { lista: [...[...pendientes.values()].reverse(), ...nuevas, ...resultado], avisos };
  }

  // Coloca los pasos editados en la preparación sin mover de sitio las fotos ni los encabezados:
  // cada uno sigue detrás del mismo paso que tenía delante.
  function ajustarPreparacion(bloques, pasos) {
    if (!Array.isArray(bloques) || !bloques.length) return [];
    const extras = [];
    let ultimo = null;
    let posicion = 0;
    for (const bloque of bloques) {
      if (bloque?.type === "step") {
        ultimo = bloque.text;
        posicion += 1;
      } else if (bloque) {
        extras.push({ bloque, ultimo, posicion });
      }
    }
    const huecos = Array.from({ length: pasos.length + 1 }, () => []);
    let minimo = 0;
    for (const { bloque, ultimo: texto, posicion: antigua } of extras) {
      const encontrado = texto === null ? -1 : pasos.indexOf(texto);
      let hueco = texto === null ? 0 : encontrado >= 0 ? encontrado + 1 : Math.min(antigua, pasos.length);
      hueco = Math.max(hueco, minimo);
      minimo = hueco;
      huecos[hueco].push(bloque);
    }
    const resultado = [...huecos[0]];
    pasos.forEach((text, i) => resultado.push({ type: "step", text }, ...huecos[i + 1]));
    return resultado;
  }

  const api = { aplicar, mezclar, iguales, mismaReceta, ajustarPreparacion };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.RecetarioCambios = api;
})(typeof window !== "undefined" ? window : globalThis);

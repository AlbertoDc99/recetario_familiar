# Redactar una tanda

Recetario familiar en español. Lee antes `docs/guia-estilo-recetas.md` y síguela.

**Entrada:** `herramientas/revision/trabajo/todo/lote-NN.json`. Cada receta trae `ingredientSections`, `preparation`, `notes`, `servings` y `soloEnWord`: líneas del documento Word original que no están tal cual en la web. Ahí puede haber datos que se perdieron al importar (raciones, molde, velocidades, pasos cortados): recupéralos. Ignora lo que sea claramente de otra receta.

**Salida:** `herramientas/revision/trabajo/todo/prop-NN.json`, un array con una entrada por receta, en el mismo orden:

- Si ya cumple la guía y no hay nada que recuperar: `{"id": "...", "sinCambios": true}`.
- Si no: `{"id", "ingredientSections": [{"title", "items": []}], "preparation": [bloques], "notes": "", "servings": "", "doubts": []}`.
  Los bloques son `{"type":"step","text"}`, `{"type":"heading","text"}` y `{"type":"image","src"}`. Las fotos se conservan todas, con el mismo `src` y junto al paso al que acompañan.

`doubts`: en español, frases cortas, solo lo que una persona tenga que decidir de verdad. Nada inventado: ni cantidades, ni tiempos, ni pasos.

No leas el resto del repositorio ni modifiques otros archivos. No hagas commits.

**Comprobación:** `node herramientas/revision/validar.js todo/lote-NN.json todo/prop-NN.json`. Corrige lo que salga con ✗ salvo que sea correcto (p. ej. una cifra de un texto de blog que se quita a propósito).

**Informe final:** una sola línea: cuántas cambiadas, cuántas sin cambios y los ids que sigan con ✗ y por qué.

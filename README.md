# Recetario familiar

Web estática personal/familiar para consultar recetas de cocina extraídas desde documentos Word. Funciona como una pequeña aplicación sin backend: `index.html` carga los datos desde `assets/data/recipes.json` y `assets/js/main.js` genera el listado, filtros, tarjetas y vista detalle.

La web está pensada para publicarse gratis en GitHub Pages.

## Estructura del proyecto

```text
.
├── index.html
├── admin.html
├── README.md
├── robots.txt
├── .gitignore
├── assets/
│   ├── css/
│   │   ├── sorpresa.css
│   │   └── styles.css
│   ├── data/
│   │   └── recipes.json
│   ├── img/
│   │   ├── placeholder.jpg
│   │   └── recetas/
│   └── js/
│       ├── admin.js
│       ├── main.js
│       └── sorpresa.js
├── docs/
│   └── guia-git-github-pages.md
├── source-docs/
│   └── .gitkeep
└── tools/
    ├── README.md
    └── extract_recipes.py
```

No hay `package.json` porque la web final usa solo HTML, CSS y JavaScript vanilla. El extractor tampoco necesita dependencias externas de Python.

Cada receta mantiene una estructura de tres niveles:

- `category`: `Salado`, `Dulce` o `Tapas`.
- `subcategory`: bloque amplio, por ejemplo `Primeros`, `Segundos`, `Sencillos` o `Elaborados`.
- `type`: tipo mas concreto, por ejemplo `Sopas y cremas`, `Arroces`, `Pasta`, `Pescados`, `Bizcochos`, `Tartas y pasteles` o `Galletas`.

## Cómo probar la web localmente

Desde la raíz del proyecto:

```bash
python -m http.server 8000
```

Abre en el navegador:

```text
http://localhost:8000
```

También puedes abrir el editor amable en:

```text
http://localhost:8000/admin.html
```

## Cómo extraer recetas desde Word

Puedes dejar los documentos `.docx` en la raíz del proyecto o moverlos a `source-docs/`. Están ignorados por Git para evitar subirlos por error.

Ejecuta:

```bash
python tools/extract_recipes.py
```

El script genera:

```text
assets/data/recipes.json
```

Tambien intenta extraer las imagenes incrustadas en los Word y guardarlas en:

```text
assets/img/recetas/
```

Este archivo si debe subirse a GitHub, porque es el que necesita la web publicada.

La extracción es semiautomática. Detecta títulos, ingredientes, preparación, notas y clasifica con reglas heurísticas. Cuando algo no está claro marca:

```json
"needsReview": true
```

## Cómo revisar recetas extraídas

Abre `assets/data/recipes.json` en VS Code y busca:

```text
"needsReview": true
```

Revisa especialmente:

- `title`
- `category`
- `subcategory`
- `type`
- `ingredients`
- `ingredientSections`, si existe
- `steps`
- `preparation`, si existe
- `notes`
- `reviewNotes`

Si una subcategoría no está clara, el extractor usa `Sin clasificar`.

## Cómo editar una receta

Cada receta es un objeto JSON. No tienes que crear HTML nuevo.

Ejemplo:

```json
{
  "id": "tarta-de-queso",
  "title": "Tarta de queso",
  "category": "Dulce",
  "subcategory": "Elaborados",
  "type": "Tartas y pasteles",
  "image": "assets/img/recetas/tarta-de-queso.jpg",
  "images": [
    "assets/img/recetas/tarta-de-queso.jpg",
    "assets/img/recetas/tarta-de-queso-2.jpg"
  ],
  "time": "45 minutos",
  "difficulty": "Fácil",
  "servings": "6 personas",
  "ingredients": ["500 g de queso crema", "3 huevos"],
  "ingredientSections": [
    { "title": "Base", "items": ["500 g de queso crema", "3 huevos"] }
  ],
  "steps": ["Mezclar los ingredientes.", "Hornear hasta que cuaje."],
  "preparation": [
    { "type": "step", "text": "Mezclar los ingredientes." },
    { "type": "image", "src": "assets/img/recetas/tarta-de-queso-2.jpg" },
    { "type": "step", "text": "Hornear hasta que cuaje." }
  ],
  "notes": "Queda mejor de un día para otro.",
  "tags": ["Dulce", "Horno"],
  "source": "DULCES.docx",
  "menuCandidate": false,
  "featured": false,
  "needsReview": false,
  "needsImageReview": false
}
```

Mantén el `id` único. Si cambias un título, no es obligatorio cambiar el `id`, pero conviene que siga siendo legible.

## Cómo editar recetas sin tocar JSON

Abre `admin.html` (botón «Editar» de la web, «＋ Receta» para una nueva o «✏️ Editar receta» dentro de una receta). Desde ahí puedes:

- buscar, editar, duplicar y eliminar recetas;
- cambiar categoría, subcategoría y tipo, ingredientes, pasos y notas;
- añadir fotos desde el móvil o el ordenador (se reducen solas) y elegir la principal;
- marcar una receta como habitual, destacada, por revisar o con imagen dudosa;
- crear recetas nuevas.

### Publicación automática (recomendado)

Si el dispositivo tiene activada la publicación automática (ver [docs/conectar-publicacion.md](docs/conectar-publicacion.md)), el botón **Guardar y publicar** guarda el cambio directamente en GitHub y aparece en la web en 1 o 2 minutos. No hace falta descargar nada ni avisar a nadie. Las estrellas de favoritas también se sincronizan entre dispositivos conectados.

### Sin publicación automática

Sin esa activación, los cambios solo se guardan en el navegador. Desde «Más opciones» se puede **descargar una copia** de todas las recetas (`recipes.json`) y publicarla a mano:

```bash
git add assets/data/recipes.json assets/img/recetas/
git commit -m "Actualizar recetas"
git push
```

En Windows puedes usar el ayudante:

```powershell
powershell -ExecutionPolicy Bypass -File tools/publicar_cambios.ps1 -Message "Actualizar recetas"
```

## Asistente de ingredientes

La página principal incluye un asistente con apariencia de chat. No usa IA externa ni cuesta dinero: compara los ingredientes escritos con las recetas del JSON y sugiere las mejores coincidencias.

También muestra ingredientes que quizá falten para cada receta sugerida.

## Favoritas, destacadas y habituales

La estrella de cada receta marca una favorita. Sin publicación automática se guarda solo en ese navegador (`localStorage`); en los dispositivos con publicación automática se guarda también en `assets/data/favoritos.json` y se sincroniza entre ellos.

Para destacar una receta para todos, abre `admin.html`, marca `Marcar como destacada` y pulsa `Guardar y publicar`. Las recetas destacadas aparecen con una etiqueta y se pueden filtrar desde `Mostrar`.

Para el menú semanal, usa mejor `Comida habitual para menú semanal`. Esa marca se guarda en `recipes.json` y la ve toda la familia.

La página principal muestra una zona de `Comidas habituales` para tener a mano las recetas marcadas como habituales.

## Modo cocina

En la vista detalle de una receta puedes activar `Modo cocina`. Aumenta la comodidad de lectura y muestra casillas para ir marcando pasos como hechos mientras cocinas.

## Revisión de imágenes

Algunas fotos extraídas desde Word pueden quedar dudosas o faltar. El campo `needsImageReview` permite localizarlas desde el filtro `Revisar imagen` en la web o en `admin.html`. Las recetas sin foto también se pueden encontrar con el filtro `Sin foto`.

## Planificador de menús

La página principal incluye un planificador semanal de primeros y segundos.

Por defecto usa recetas marcadas como habituales, destacadas o favoritas. Si quieres evitar sugerencias raras entre las más de 800 recetas, marca como `Comida habitual para menú semanal` las recetas de uso normal desde `admin.html` y publica el JSON.

Si todavía no hay suficientes habituales, el planificador avisará. Puedes activar `Completar con otras recetas saladas si faltan habituales`, pero esa opción puede meter recetas menos rutinarias.

## Cómo cambiar imágenes

Guarda las fotos en:

```text
assets/img/recetas/
```

Recomendación: usa el mismo nombre que el `id` de la receta para la foto principal y sufijos numerados para fotos de preparación:

```text
assets/img/recetas/tarta-de-queso.jpg
assets/img/recetas/tarta-de-queso-2.jpg
assets/img/recetas/tarta-de-queso-3.jpg
```

Luego edita `image` para la foto principal y `images` para la galería completa:

```json
"image": "assets/img/recetas/tarta-de-queso.jpg",
"images": [
  "assets/img/recetas/tarta-de-queso.jpg",
  "assets/img/recetas/tarta-de-queso-2.jpg"
]
```

Si la receta tiene fotos dentro de la preparación, el extractor añade también `preparation`. Ese campo conserva el orden de pasos e imágenes para que la web muestre las fotos junto al paso correspondiente. Si editas a mano una receta sencilla, puedes dejar solo `steps`; `preparation` es opcional.

Si `image` e `images` están vacíos, la web usa automáticamente:

```text
assets/img/placeholder.jpg
```

Puedes ir sustituyendo fotos poco a poco sin romper la web.

Si vuelves a ejecutar el extractor, no sobrescribe fotos existentes salvo que uses:

```bash
python tools/extract_recipes.py --overwrite-images
```

Para regenerar solo datos sin extraer imagenes:

```bash
python tools/extract_recipes.py --no-images
```

## Sorpresa de cumpleaños

`assets/js/sorpresa.js` + `assets/css/sorpresa.css` muestran una felicitación con confeti, globos y la foto `assets/img/sorpresa.jpg` cada **11 de diciembre**, sola hasta 3 veces por dispositivo y año (`MAX_AUTO_SHOWS`). Ese día aparece además un botón 🎉 en la cabecera para volver a verla cuando se quiera. La felicitación termina con el botón «Ver novedades», que abre la guía de 4 tarjetas (`assets/js/novedades.js`); esa guía también se abre con el botón ✨ de la cabecera o el enlace del pie.

- Para verla cuando quieras: añade `?sorpresa` a la dirección (`index.html?sorpresa`).
- Para cambiar la fecha: `BIRTHDAY_MONTH` y `BIRTHDAY_DAY` al inicio de `sorpresa.js` (el mes empieza en 0).
- Para cambiar la foto o los textos: sustituye `assets/img/sorpresa.jpg` y edita `buildOverlay()`.

## Privacidad

La web ya no tiene contraseña: cualquiera con el enlace puede verla. Se mantienen `robots.txt` con `Disallow: /` y los metatags `noindex, nofollow` para que los buscadores no la indexen, pero no protegen nada: no subas datos personales, teléfonos, direcciones ni fotos familiares privadas.

## Qué subir a GitHub

Sube:

- `index.html`
- `admin.html`
- `README.md`
- `robots.txt`
- `.gitignore`
- `assets/css/styles.css`
- `assets/js/admin.js`
- `assets/js/main.js`
- `assets/data/recipes.json`
- `assets/img/placeholder.jpg`
- las fotos que quieras publicar dentro de `assets/img/recetas/`
- `tools/`
- `docs/`
- `source-docs/.gitkeep`

En esta extracción, `assets/img/recetas/` pesa aproximadamente 189 MB porque incluye fotos principales y algunas fotos de preparación. Funciona, pero si GitHub tarda mucho convendra reducir o recomprimir imagenes.

## Qué NO subir a GitHub

No subas:

- `DULCES.docx`
- `RECETAS DE EVERNOTE.docx`
- otros `.docx` originales
- contenido real de `source-docs/`
- fotos familiares privadas
- datos personales sensibles

La regla de `.gitignore` ya ignora `*.docx` y el contenido de `source-docs/`.

## Git y GitHub Pages

Tienes una guía completa en:

```text
docs/guia-git-github-pages.md
```

Resumen rápido:

```bash
git init
git status
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin URL_DEL_REPOSITORIO
git push -u origin main
```

En GitHub:

```text
Settings > Pages > Deploy from a branch > main > /root
```

La URL será parecida a:

```text
https://TU_USUARIO.github.io/NOMBRE_DEL_REPOSITORIO/
```

## Cómo actualizar la web en el futuro

Después de editar recetas, imágenes o estilos:

```bash
git status
git add .
git commit -m "Actualizar recetas"
git push
```

GitHub Pages suele tardar unos minutos en actualizarse.

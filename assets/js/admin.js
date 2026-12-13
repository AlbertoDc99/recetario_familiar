(() => {
  "use strict";

  const DATA_URL = "assets/data/recipes.json";
  const DATA_PATH = "assets/data/recipes.json";
  const CHANGES_KEY = "recetario_editor_changes_v4";
  const PLACEHOLDER_IMAGE = "assets/img/placeholder.jpg";
  const IMAGE_DIR = "assets/img/recetas";
  const MAX_IMAGE_SIDE = 1400;
  const TEMP_ID = "receta-nueva-sin-guardar";
  const Formato = window.RecetarioFormato;
  const Cambios = window.RecetarioCambios;
  const Fotos = window.RecetarioFotos;
  const CATEGORIES = ["Salado", "Dulce", "Tapas"];
  const SUBCATEGORIES = ["Primeros", "Segundos", "Sencillos", "Elaborados", "Tapas", "Sin clasificar"];
  const TYPES = [
    "Sopas y cremas",
    "Arroces",
    "Pasta",
    "Legumbres",
    "Verduras y hortalizas",
    "Ensaladas",
    "Guisos y potajes",
    "Huevos y tortillas",
    "Salsas y bases",
    "Pollo y aves",
    "Carnes",
    "Albóndigas y rellenos",
    "Pescados",
    "Mariscos",
    "Asados",
    "Canapés",
    "Croquetas y fritos",
    "Montaditos y pinchos",
    "Empanadillas y hojaldres",
    "Aperitivos",
    "Bizcochos",
    "Tartas y pasteles",
    "Galletas",
    "Flanes y natillas",
    "Cremas y mousses",
    "Helados",
    "Magdalenas y muffins",
    "Brownies y chocolate",
    "Masas dulces",
    "Postres de fruta",
    "Bebidas dulces",
    "Repostería frita",
    "Sin clasificar",
  ];

  const Sync = window.RecetarioSync;

  // Modelo de datos:
  //  - base: recetas tal y como están publicadas.
  //  - changes: lo que se ha cambiado y aún no está publicado (pequeño, se guarda en el navegador).
  //  - recipes: base + changes (lo que se ve en pantalla).
  const state = {
    base: [],
    changes: { upserts: {}, deletes: [], bases: {} },
    recipes: [],
    unsaved: null,
    selectedId: "",
    filter: "all",
    publishing: false,
    pendingImages: new Map(), // ruta -> { base64 } (fotos nuevas aún sin subir)
    previews: new Map(), // ruta -> URL local para verlas antes de que estén publicadas
  };

  const el = {};

  function qs(selector) {
    return document.querySelector(selector);
  }

  function normalize(value) {
    return String(value || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function slugify(value) {
    return normalize(value).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "receta";
  }

  function uniqueSlug(title, currentId = "") {
    const base = slugify(title);
    let candidate = base;
    let index = 2;
    const ids = new Set(state.recipes.filter((recipe) => recipe.id !== currentId).map((recipe) => recipe.id));
    while (ids.has(candidate)) {
      candidate = `${base}-${index}`;
      index += 1;
    }
    return candidate;
  }

  function optionList(values, active) {
    const all = values.includes(active) ? values : [active, ...values].filter(Boolean);
    return all.map((value) => `<option value="${escapeHtml(value)}"${value === active ? " selected" : ""}>${escapeHtml(value)}</option>`).join("");
  }

  function normalizeRecipe(recipe) {
    return { ...recipe, needsImageReview: Boolean(recipe.needsImageReview || !recipe.image) };
  }

  // ---------- Cambios pendientes ----------
  function pendingCount() {
    return Object.keys(state.changes.upserts).length + state.changes.deletes.length;
  }

  function isPending(id) {
    return Object.hasOwn(state.changes.upserts, id);
  }

  // Devuelve false si el navegador no ha podido guardar (sin espacio, modo privado…).
  function persistChanges() {
    try {
      localStorage.setItem(CHANGES_KEY, JSON.stringify(state.changes));
      return true;
    } catch (error) {
      return false;
    }
  }

  function loadStoredChanges() {
    try {
      const stored = JSON.parse(localStorage.getItem(CHANGES_KEY) || "null");
      if (stored && typeof stored.upserts === "object" && Array.isArray(stored.deletes)) {
        return { upserts: stored.upserts, deletes: stored.deletes, bases: stored.bases || {} };
      }
    } catch (error) {
      // Datos dañados: se ignoran.
    }
    return { upserts: {}, deletes: [], bases: {} };
  }

  // Apunta cómo estaba publicada la receta la primera vez que se toca, para no pisar cambios ajenos.
  function rememberBase(id) {
    if (!Object.hasOwn(state.changes.bases, id)) {
      state.changes.bases[id] = state.base.find((recipe) => recipe.id === id) || null;
    }
  }

  // Quita de los pendientes lo que ya coincide con lo publicado (p. ej. si se publicó desde otro dispositivo).
  function pruneChanges() {
    const baseById = new Map(state.base.map((recipe) => [recipe.id, recipe]));
    Object.keys(state.changes.upserts).forEach((id) => {
      const published = baseById.get(id);
      if (published && Cambios.mismaReceta(published, state.changes.upserts[id])) {
        delete state.changes.upserts[id];
      }
    });
    state.changes.deletes = state.changes.deletes.filter((id) => baseById.has(id));
    forgetBases();
  }

  function forgetBases() {
    Object.keys(state.changes.bases).forEach((id) => {
      if (!state.changes.upserts[id] && !state.changes.deletes.includes(id)) {
        delete state.changes.bases[id];
      }
    });
  }

  function recompute() {
    const list = Cambios.aplicar(state.base, state.changes).lista;
    state.recipes = state.unsaved ? [state.unsaved, ...list] : list;
  }

  // ---------- Carga ----------
  async function loadPublished() {
    if (Sync?.isConnected()) {
      try {
        const published = await Sync.readJson(DATA_PATH);
        if (published && Array.isArray(published.data)) {
          return published.data;
        }
      } catch (error) {
        // Sin acceso a la API: se usa la copia publicada en la web.
      }
    }
    const response = await fetch(DATA_URL, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("No se pudo leer el recetario.");
    }
    return response.json();
  }

  async function loadRecipes() {
    state.base = (await loadPublished()).map(normalizeRecipe);
    state.changes = loadStoredChanges();
    for (const [path, base64] of await Fotos.todas()) {
      state.pendingImages.set(path, { base64 });
      state.previews.set(path, `data:image/jpeg;base64,${base64}`);
    }
    pruneChanges();
    persistChanges();
    recompute();
    state.selectedId = state.recipes[0]?.id || "";
    renderAll();
    routeFromHash();
  }

  function routeFromHash() {
    const hash = decodeURIComponent(window.location.hash || "");
    if (hash === "#nueva") {
      if (confirmDiscard()) {
        newRecipe();
      }
    } else if (hash.startsWith("#editar/")) {
      const id = hash.slice("#editar/".length);
      if (state.recipes.some((recipe) => recipe.id === id) && confirmDiscard()) {
        state.unsaved = null;
        recompute();
        state.selectedId = id;
        renderAll();
        el.form.scrollIntoView({ block: "start" });
      }
    }
  }

  // ---------- Interfaz ----------
  function renderAll() {
    el.editorCount.textContent = `${state.recipes.length} recetas`;
    renderList();
    renderForm();
    renderSync();
  }

  function recipeMatches(recipe, query) {
    if (!query) {
      return true;
    }
    const text = normalize([
      recipe.title,
      recipe.category,
      recipe.subcategory,
      recipe.type,
      recipe.menuCandidate ? "habitual menu semanal" : "",
      recipe.featured ? "destacada" : "",
      recipe.notes,
      ...(recipe.ingredients || []),
      ...((recipe.ingredientSections || []).flatMap((section) => [section.title, ...(section.items || [])])),
      ...(recipe.steps || []),
      ...((recipe.preparation || []).map((block) => block.text || "")),
      ...(recipe.tags || []),
    ].join(" "));
    return text.includes(query);
  }

  function renderList() {
    const query = normalize(el.search.value.trim());
    const matches = state.recipes.filter((recipe) => recipeMatches(recipe, query) && recipeMatchesFilter(recipe));
    const signature = `${query}|${el.filter?.value || ""}`;
    if (signature !== state.listSignature) {
      state.listSignature = signature;
      state.listLimit = 120;
    }
    const visible = matches.slice(0, state.listLimit);
    el.sidebarStatus.textContent = `${matches.length} recetas en este filtro`;
    el.recipeList.innerHTML = visible.map((recipe) => `
      <button class="admin-recipe-item${recipe.id === state.selectedId ? " active" : ""}" type="button" data-recipe-id="${escapeHtml(recipe.id)}">
        <strong>${escapeHtml(recipe.title || "Receta nueva")}</strong>
        <span>${escapeHtml([
          recipe === state.unsaved ? "Nueva, sin guardar" : "",
          isPending(recipe.id) ? "Sin publicar" : "",
          recipe.menuCandidate ? "Habitual" : "",
          recipe.featured ? "Destacada" : "",
          recipe.needsReview ? "Por revisar" : "",
          recipe.needsImageReview ? "Revisar imagen" : "",
          !hasRealImage(recipe) ? "Sin foto" : "",
          recipe.category,
          recipe.subcategory,
          recipe.type
        ].filter(Boolean).join(" · "))}</span>
      </button>
    `).join("") + (matches.length > visible.length
      ? `<button class="ghost-button admin-more" type="button" data-more>Ver más (quedan ${matches.length - visible.length})</button>`
      : "");
  }

  function selectedRecipe() {
    return state.recipes.find((recipe) => recipe.id === state.selectedId);
  }

  function setFieldValue(id, value) {
    qs(id).value = value || "";
  }

  function compactList(values) {
    return values.filter((value) => value && String(value).trim());
  }

  function imageList(recipe) {
    const values = [];
    if (recipe.image && recipe.image.trim()) {
      values.push(recipe.image.trim());
    }
    if (Array.isArray(recipe.images)) {
      recipe.images.forEach((image) => {
        if (image && String(image).trim()) {
          values.push(String(image).trim());
        }
      });
    }
    return [...new Set(values)];
  }

  function hasRealImage(recipe) {
    return Boolean(recipe.image && String(recipe.image).trim());
  }

  function recipeMatchesFilter(recipe) {
    if (state.filter === "routine") {
      return Boolean(recipe.menuCandidate);
    }
    if (state.filter === "featured") {
      return Boolean(recipe.featured);
    }
    if (state.filter === "review") {
      return Boolean(recipe.needsReview);
    }
    if (state.filter === "imageReview") {
      return Boolean(recipe.needsImageReview);
    }
    if (state.filter === "noImage") {
      return !hasRealImage(recipe);
    }
    if (state.filter === "unpublished") {
      return isPending(recipe.id) || recipe === state.unsaved;
    }
    return true;
  }

  function renderForm() {
    const recipe = selectedRecipe();
    if (!recipe) {
      return;
    }

    el.editorTitle.textContent = recipe.title || "Receta nueva";
    el.category.innerHTML = optionList(CATEGORIES, recipe.category || "Salado");
    renderClassification(recipe.subcategory || "Sin clasificar", recipe.type || "Sin clasificar");

    setFieldValue("#field-title", recipe.title);
    setFieldValue("#field-id", recipe.id === TEMP_ID ? "" : recipe.id);
    setFieldValue("#field-time", recipe.time);
    setFieldValue("#field-difficulty", recipe.difficulty);
    setFieldValue("#field-servings", recipe.servings);
    setFieldValue("#field-image", recipe.image);
    setFieldValue("#field-images", imageList(recipe).join("\n"));
    setFieldValue("#field-ingredients", Formato.ingredientesATexto(recipe.ingredientSections, recipe.ingredients));
    setFieldValue("#field-steps", (recipe.steps || []).join("\n"));
    setFieldValue("#field-notes", recipe.notes);
    setFieldValue("#field-tags", (recipe.tags || []).join(", "));
    setFieldValue("#field-source", recipe.source);
    el.menuCandidate.checked = Boolean(recipe.menuCandidate);
    el.featured.checked = Boolean(recipe.featured);
    el.review.checked = Boolean(recipe.needsReview);
    el.imageReview.checked = Boolean(recipe.needsImageReview);
    renderPhotos();
    state.rendered = { ingredients: el.ingredients.value, steps: el.steps.value };
    state.dirty = false;
  }

  // Antes de cambiar de receta: no perder lo que se haya escrito sin guardar.
  function confirmDiscard() {
    if (!state.dirty) {
      return true;
    }
    const ok = window.confirm("Hay cambios sin guardar en esta receta. ¿Descartarlos?");
    if (ok) {
      state.dirty = false;
    }
    return ok;
  }

  // Cada desplegable ofrece solo lo que encaja con el anterior. Un valor antiguo que no encaje
  // se conserva al abrir la receta, para no cambiarlo sin querer.
  function renderClassification(subcategory, type, strict = false) {
    const category = el.category.value;
    let subcategories = Formato.subcategoriasDe(category);
    if (!subcategories.includes(subcategory)) {
      if (strict) {
        subcategory = subcategories.length === 2 ? subcategories[0] : "Sin clasificar";
      } else {
        subcategories = [subcategory, ...subcategories];
      }
    }
    el.subcategory.innerHTML = optionList(subcategories, subcategory);

    let types = Formato.tiposDe(category, subcategory);
    if (!types.includes(type)) {
      if (strict) {
        type = "Sin clasificar";
      } else {
        types = [type, ...types];
      }
    }
    el.type.innerHTML = optionList(types, type);
  }

  function srcFor(path) {
    return state.previews.get(path) || path;
  }

  function formImages() {
    const gallery = linesFromTextarea(el.images.value);
    const main = el.image.value.trim() || gallery[0] || "";
    return { main, all: [...new Set(compactList([main, ...gallery]))] };
  }

  function renderPhotos() {
    const { main, all } = formImages();
    el.imagePreview.src = main ? srcFor(main) : PLACEHOLDER_IMAGE;
    el.photoStrip.innerHTML = all.map((path) => `
      <figure class="photo-thumb${path === main ? " is-main" : ""}">
        <img src="${escapeHtml(srcFor(path))}" alt="" loading="lazy" onerror="this.src='${PLACEHOLDER_IMAGE}'">
        <figcaption>
          ${path === main ? "<span>Principal</span>" : `<button type="button" data-photo-main="${escapeHtml(path)}">Hacer principal</button>`}
          <button type="button" data-photo-remove="${escapeHtml(path)}" aria-label="Quitar esta foto">✕</button>
        </figcaption>
      </figure>
    `).join("");
  }

  function linesFromTextarea(value) {
    return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  }

  function tagsFromInput(value) {
    return value.split(/[,;\n]+/).map((tag) => tag.trim()).filter(Boolean);
  }

  function formRecipe() {
    const current = selectedRecipe() || {};
    const title = el.title.value.trim();
    const id = uniqueSlug(el.id.value.trim() || title, current.id === TEMP_ID ? "" : current.id);
    const { main: mainImage, all: images } = formImages();
    // Lo que no se ha tocado se conserva tal cual estaba.
    const keepIngredients = state.rendered && el.ingredients.value === state.rendered.ingredients;
    const { ingredients, ingredientSections } = keepIngredients
      ? { ingredients: current.ingredients || [], ingredientSections: current.ingredientSections || [] }
      : Formato.textoAIngredientes(el.ingredients.value);
    const keepSteps = state.rendered && el.steps.value === state.rendered.steps;
    const steps = keepSteps ? current.steps || [] : Formato.limpiarLineas(linesFromTextarea(el.steps.value));
    return {
      ...current,
      id,
      title,
      category: el.category.value,
      subcategory: el.subcategory.value,
      type: el.type.value,
      image: mainImage,
      images,
      time: el.time.value.trim(),
      difficulty: el.difficulty.value.trim(),
      servings: el.servings.value.trim(),
      ingredients,
      ingredientSections,
      steps,
      preparation: keepSteps ? current.preparation || [] : Cambios.ajustarPreparacion(current.preparation, steps),
      notes: el.notes.value.trim(),
      tags: tagsFromInput(el.tags.value),
      source: el.source.value.trim() || "Edición manual",
      menuCandidate: el.menuCandidate.checked,
      featured: el.featured.checked,
      needsReview: el.review.checked,
      needsImageReview: !mainImage || el.imageReview.checked,
    };
  }

  // Guarda la receta del formulario en la lista de cambios. Devuelve false si falta algo.
  function saveCurrent() {
    if (!el.title.value.trim()) {
      Sync?.toast("Ponle un nombre a la receta antes de guardarla.", "error");
      el.title.focus();
      return false;
    }

    const previousId = state.selectedId;
    const updated = normalizeRecipe(formRecipe());
    const wasNew = state.unsaved && state.unsaved.id === previousId;
    const before = JSON.stringify(state.changes);

    if (updated.id !== previousId && !wasNew) {
      delete state.changes.upserts[previousId];
      if (state.base.some((recipe) => recipe.id === previousId) && !state.changes.deletes.includes(previousId)) {
        rememberBase(previousId);
        state.changes.deletes.push(previousId);
      }
    }
    rememberBase(updated.id);
    state.changes.deletes = state.changes.deletes.filter((id) => id !== updated.id);
    state.changes.upserts[updated.id] = updated;
    if (!persistChanges()) {
      state.changes = JSON.parse(before);
      Sync?.toast("No se ha podido guardar en este navegador. No cierres la página y avisa a Alberto.", "error");
      return false;
    }
    state.unsaved = null;
    state.selectedId = updated.id;
    recompute();
    renderAll();
    return true;
  }

  function newRecipe() {
    state.dirty = false;
    state.unsaved = {
      id: TEMP_ID,
      title: "",
      category: "Salado",
      subcategory: "Sin clasificar",
      type: "Sin clasificar",
      image: "",
      images: [],
      time: "",
      difficulty: "",
      servings: "",
      ingredients: [],
      steps: [],
      notes: "",
      tags: [],
      source: "Edición manual",
      menuCandidate: false,
      featured: false,
      needsReview: false,
      needsImageReview: true,
    };
    recompute();
    state.selectedId = state.unsaved.id;
    renderAll();
    el.form.scrollIntoView({ block: "start" });
    el.title.focus();
  }

  function duplicateRecipe() {
    const recipe = selectedRecipe();
    if (!recipe || !confirmDiscard()) {
      return;
    }
    state.unsaved = {
      ...JSON.parse(JSON.stringify(recipe)),
      id: uniqueSlug(`${recipe.title} copia`),
      title: `${recipe.title} copia`,
      menuCandidate: false,
      featured: false,
      needsReview: true,
      needsImageReview: true,
    };
    recompute();
    state.selectedId = state.unsaved.id;
    renderAll();
    el.title.focus();
  }

  async function deleteRecipe() {
    const recipe = selectedRecipe();
    if (!recipe) {
      return;
    }
    const isUnsaved = recipe === state.unsaved;
    const question = isUnsaved
      ? "¿Descartar esta receta nueva?"
      : `¿Eliminar «${recipe.title}»? Desaparecerá de la web para toda la familia.`;
    if (!window.confirm(question)) {
      return;
    }

    if (isUnsaved) {
      state.unsaved = null;
    } else {
      delete state.changes.upserts[recipe.id];
      if (state.base.some((item) => item.id === recipe.id) && !state.changes.deletes.includes(recipe.id)) {
        rememberBase(recipe.id);
        state.changes.deletes.push(recipe.id);
      }
      persistChanges();
    }
    recompute();
    state.selectedId = state.recipes[0]?.id || "";
    renderAll();
    if (!isUnsaved) {
      await publish(`Eliminar receta: ${recipe.title}`);
    }
  }

  // ---------- Fotos ----------
  async function resizeImage(file) {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return { base64: window.btoa(binary), url: URL.createObjectURL(blob) };
  }

  async function handleImageFiles(event) {
    const files = [...(event.target.files || [])];
    event.target.value = "";
    if (!files.length) {
      return;
    }

    const recipeId = state.selectedId;
    const stamp = Date.now().toString(36);
    el.saveButton.disabled = true;
    Sync?.toast("Preparando las fotos…");
    const baseName = slugify(el.title.value.trim() || el.id.value.trim() || "receta");
    const paths = [];
    for (const [index, file] of files.entries()) {
      try {
        const image = await resizeImage(file);
        const path = `${IMAGE_DIR}/${baseName}-${stamp}${index + 1}.jpg`;
        state.pendingImages.set(path, { base64: image.base64 });
        state.previews.set(path, image.url);
        await Fotos.guardar(path, image.base64);
        paths.push(path);
      } catch (error) {
        Sync?.toast(`No se pudo leer la foto «${file.name}».`, "error");
      }
    }
    el.saveButton.disabled = state.publishing;
    if (!paths.length) {
      return;
    }
    if (state.selectedId !== recipeId) {
      Sync?.toast("Las fotos no se han añadido porque cambiaste de receta. Vuelve a ella y añádelas.", "error");
      return;
    }
    state.dirty = true;

    const gallery = linesFromTextarea(el.images.value);
    if (!el.image.value.trim()) {
      el.image.value = paths[0];
    }
    el.images.value = [...new Set([...gallery, ...paths])].join("\n");
    renderPhotos();
    if (!Sync?.isConnected()) {
      Sync?.toast("Las fotos se publican cuando la publicación automática está activada.", "error");
    }
  }

  function handlePhotoClick(event) {
    const makeMain = event.target.closest("[data-photo-main]");
    const remove = event.target.closest("[data-photo-remove]");
    if (makeMain) {
      el.image.value = makeMain.dataset.photoMain;
    } else if (remove) {
      const path = remove.dataset.photoRemove;
      const rest = formImages().all.filter((item) => item !== path);
      if (el.image.value.trim() === path) {
        el.image.value = rest[0] || "";
      }
      el.images.value = rest.join("\n");
    } else {
      return;
    }
    state.dirty = true;
    renderPhotos();
  }

  // ---------- Publicar ----------
  function describeChanges() {
    const titles = Object.values(state.changes.upserts).map((recipe) => recipe.title).filter(Boolean);
    const removed = state.changes.deletes.length;
    const parts = [];
    if (titles.length) {
      parts.push(`Actualizar ${titles.slice(0, 3).join(", ")}${titles.length > 3 ? ` y ${titles.length - 3} más` : ""}`);
    }
    if (removed) {
      parts.push(`eliminar ${removed} receta${removed === 1 ? "" : "s"}`);
    }
    return `${parts.join("; ") || "Actualizar recetas"} (desde la web)`;
  }

  function usedImagePaths() {
    const used = new Set();
    Object.values(state.changes.upserts).forEach((recipe) => {
      imageList(recipe).forEach((path) => used.add(path));
      (recipe.preparation || []).forEach((block) => block.src && used.add(block.src));
    });
    return used;
  }

  // Freno de seguridad: en el uso normal se publica una receta cada vez.
  const MAX_UPSERTS = 25;
  const MAX_DELETES = 5;

  function confirmBatch() {
    const changed = Object.values(state.changes.upserts).map((recipe) => recipe.title);
    const removed = state.changes.deletes.map((id) => state.base.find((recipe) => recipe.id === id)?.title || id);
    if (changed.length > MAX_UPSERTS || removed.length > MAX_DELETES) {
      Sync.toast(`Hay demasiados cambios de golpe (${changed.length} recetas y ${removed.length} borrados). No se publica nada: avisa a Alberto.`, "error");
      return false;
    }
    if (changed.length + removed.length <= 1) {
      return true;
    }
    const lines = [
      ...changed.slice(0, 10).map((title) => `• Guardar: ${title}`),
      ...removed.map((title) => `• ELIMINAR: ${title}`),
      ...(changed.length > 10 ? [`… y ${changed.length - 10} recetas más`] : []),
    ];
    return window.confirm(`Se van a publicar estos cambios:\n\n${lines.join("\n")}\n\n¿Publicar?`);
  }

  async function publish(customMessage) {
    if (state.publishing) {
      return false;
    }
    if (!Sync?.isConnected()) {
      renderSync();
      Sync?.toast("Guardado en este navegador. Falta activar la publicación automática (lo hace Alberto una vez).", "error");
      return false;
    }
    if (!pendingCount()) {
      Sync.toast("No hay nada nuevo que publicar.");
      return true;
    }

    if (!confirmBatch()) {
      return false;
    }

    state.publishing = true;
    renderSync();
    const snapshot = JSON.parse(JSON.stringify(state.changes));
    let notices = [];
    const message = customMessage ? `${customMessage} (desde la web)` : describeChanges();

    try {
      const used = usedImagePaths();
      for (const [path, image] of [...state.pendingImages]) {
        if (used.has(path)) {
          await Sync.putBinary(path, image.base64, "Añadir foto de receta (desde la web)");
          state.pendingImages.delete(path);
          await Fotos.borrar(path);
        }
      }

      const result = await Sync.updateJson(DATA_PATH, (remote) => {
        // Si no se puede leer el recetario actual, mejor no escribir nada que dejarlo a medias.
        if (!Array.isArray(remote) || !remote.length) {
          throw new Error("El recetario publicado no se ha podido leer.");
        }
        const merged = Cambios.aplicar(remote, snapshot);
        notices = merged.avisos;
        return merged.lista;
      }, message);
      state.base = result.data.map(normalizeRecipe);
      // Quita solo lo que se acaba de publicar (por si se guardó algo más mientras tanto).
      Object.keys(snapshot.upserts).forEach((id) => {
        if (JSON.stringify(state.changes.upserts[id]) === JSON.stringify(snapshot.upserts[id])) {
          delete state.changes.upserts[id];
        } else if (state.changes.upserts[id]) {
          // Se volvió a guardar mientras subía: lo recién publicado pasa a ser el punto de partida.
          state.changes.bases[id] = snapshot.upserts[id];
        }
      });
      state.changes.deletes = state.changes.deletes.filter((id) => !snapshot.deletes.includes(id));
      forgetBases();
      persistChanges();
      recompute();
      state.publishing = false;
      // Si mientras tanto se ha seguido escribiendo, no se toca el formulario.
      if (state.dirty) {
        renderList();
        renderSync();
      } else {
        renderAll();
      }
      Sync.toast(["✅ Publicado. En unos minutos lo verá toda la familia en la web.", ...notices].join(" "));
      return true;
    } catch (error) {
      state.publishing = false;
      renderSync();
      if (error.status === 401 || error.status === 403) {
        Sync.toast("La conexión con GitHub ha caducado. Pídele a Alberto un enlace nuevo; tus cambios siguen guardados.", "error");
      } else if (error.status) {
        Sync.toast(`GitHub no ha aceptado el cambio (${error.status}). Tus cambios siguen guardados; prueba otra vez en un momento.`, "error");
      } else {
        Sync.toast("No hay conexión a internet. Tus cambios siguen guardados; pulsa «Publicar ahora» cuando vuelva.", "error");
      }
      return false;
    }
  }

  function renderSync() {
    const connected = Boolean(Sync?.isConnected()) && !state.expired;
    const count = pendingCount();
    let text;

    if (state.publishing) {
      text = "⏳ Publicando… no cierres la página.";
    } else if (state.expired) {
      text = "⚠️ La llave de publicación ha caducado o ya no vale. Pide a Alberto un enlace nuevo; tus cambios siguen guardados.";
    } else if (connected && count) {
      text = count === 1
        ? "⚠️ Hay 1 cambio guardado en este navegador que todavía no está publicado."
        : `⚠️ Hay ${count} cambios guardados en este navegador que todavía no están publicados.`;
    } else if (connected) {
      text = "✅ Publicación automática activada: al pulsar «Guardar y publicar», tu cambio llega a la web en 1 o 2 minutos.";
    } else {
      text = "⚠️ La publicación automática no está activada en este dispositivo: los cambios solo se guardan aquí.";
    }

    el.syncStatus.textContent = text;
    el.syncPanel.classList.toggle("is-warning", !connected || Boolean(count));
    el.publishNow.hidden = !(connected && count) || state.publishing;
    el.syncConnect.hidden = connected;
    el.disconnectButton.hidden = !connected;
    el.saveButton.disabled = state.publishing;
    el.saveButton.textContent = connected ? "Guardar y publicar" : "Guardar cambio";
    el.pendingCount.hidden = !count;
    el.pendingCount.textContent = count === 1 ? "1 sin publicar" : `${count} sin publicar`;
    el.editorHelper.textContent = connected
      ? "Se guarda y se publica en un solo paso. Lo que cambies aquí lo verá toda la familia."
      : "Sin publicación automática, los cambios quedan en este navegador. Puedes descargar una copia desde «Más opciones».";
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(state.recipes, null, 2) + "\n"], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "recipes.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function discardChanges() {
    if (!pendingCount() && !state.unsaved) {
      Sync?.toast("No hay cambios sin publicar.");
      return;
    }
    if (!window.confirm("¿Descartar los cambios que todavía no están publicados y volver a lo que hay en la web?")) {
      return;
    }
    state.changes = { upserts: {}, deletes: [], bases: {} };
    state.unsaved = null;
    state.dirty = false;
    for (const path of state.pendingImages.keys()) {
      await Fotos.borrar(path);
    }
    state.pendingImages.clear();
    persistChanges();
    recompute();
    state.selectedId = state.recipes[0]?.id || "";
    renderAll();
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (state.publishing || !saveCurrent()) {
      return;
    }
    if (Sync?.isConnected()) {
      await publish();
    } else {
      Sync?.toast("Guardado en este navegador (aún sin publicar).");
    }
  }

  async function onConnect(event) {
    event.preventDefault();
    const token = el.syncToken.value;
    try {
      await Sync.connect(token);
      el.syncToken.value = "";
      Sync.toast("✅ Publicación automática activada.");
    } catch (error) {
      Sync.toast(error.message, "error");
    }
  }

  function selectRecipe(id) {
    if (id === state.selectedId) {
      el.form.scrollIntoView({ block: "start" });
      return;
    }
    if (state.unsaved && id !== state.unsaved.id) {
      if (!window.confirm("La receta nueva todavía no está guardada. ¿Descartarla?")) {
        return;
      }
      state.unsaved = null;
      state.dirty = false;
      recompute();
    } else if (!confirmDiscard()) {
      return;
    }
    state.selectedId = id;
    renderAll();
    // En el móvil el formulario queda debajo de la lista: hay que bajar hasta él.
    if (window.matchMedia("(max-width: 900px)").matches) {
      el.form.scrollIntoView({ block: "start" });
    }
  }

  function bindEvents() {
    el.search.addEventListener("input", renderList);
    el.filter.addEventListener("change", (event) => {
      state.filter = event.target.value;
      renderList();
    });
    el.recipeList.addEventListener("click", (event) => {
      if (event.target.closest("[data-more]")) {
        state.listLimit += 120;
        renderList();
        return;
      }
      const button = event.target.closest("[data-recipe-id]");
      if (button) {
        selectRecipe(button.dataset.recipeId);
      }
    });
    el.form.addEventListener("submit", onSubmit);
    ["input", "change"].forEach((name) => el.form.addEventListener(name, () => {
      state.dirty = true;
    }));
    window.addEventListener("beforeunload", (event) => {
      if (state.dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
    // Si se guarda algo en otra pestaña, esta se entera.
    window.addEventListener("storage", (event) => {
      if (event.key === CHANGES_KEY) {
        state.changes = loadStoredChanges();
        recompute();
        renderList();
        renderSync();
      }
    });
    el.newButton.addEventListener("click", newRecipe);
    el.duplicateButton.addEventListener("click", duplicateRecipe);
    el.deleteButton.addEventListener("click", deleteRecipe);
    el.exportButton.addEventListener("click", exportJson);
    el.discardDraftButton.addEventListener("click", discardChanges);
    el.publishNow.addEventListener("click", () => publish());
    el.syncForm.addEventListener("submit", onConnect);
    el.disconnectButton.addEventListener("click", () => {
      if (window.confirm("¿Desactivar la publicación automática en este dispositivo?")) {
        Sync.disconnect();
      }
    });
    el.image.addEventListener("input", renderPhotos);
    el.images.addEventListener("input", renderPhotos);
    el.imageFile.addEventListener("change", handleImageFiles);
    el.category.addEventListener("change", () => renderClassification(el.subcategory.value, el.type.value, true));
    el.subcategory.addEventListener("change", () => renderClassification(el.subcategory.value, el.type.value, true));
    el.photoStrip.addEventListener("click", handlePhotoClick);
    el.title.addEventListener("blur", () => {
      if (!el.id.value.trim() && el.title.value.trim()) {
        el.id.value = uniqueSlug(el.title.value);
      }
    });
    window.addEventListener("hashchange", routeFromHash);
    ["recetario:sync-connected", "recetario:sync-disconnected", "recetario:sync-expired"].forEach((name) => {
      window.addEventListener(name, () => {
        state.expired = name === "recetario:sync-expired";
        renderSync();
      });
    });
  }

  function cacheElements() {
    el.editorCount = qs("#editor-count");
    el.search = qs("#admin-search");
    el.filter = qs("#admin-filter");
    el.sidebarStatus = qs("#admin-sidebar-status");
    el.recipeList = qs("#admin-recipe-list");
    el.editorTitle = qs("#editor-title");
    el.pendingCount = qs("#pending-count");
    el.form = qs("#recipe-form");
    el.newButton = qs("#new-recipe-button");
    el.duplicateButton = qs("#duplicate-button");
    el.deleteButton = qs("#delete-button");
    el.exportButton = qs("#export-button");
    el.discardDraftButton = qs("#discard-draft-button");
    el.disconnectButton = qs("#disconnect-button");
    el.saveButton = qs("#save-button");
    el.syncPanel = qs("#sync-panel");
    el.syncStatus = qs("#sync-status");
    el.publishNow = qs("#publish-now-button");
    el.syncConnect = qs("#sync-connect");
    el.syncForm = qs("#sync-form");
    el.syncToken = qs("#sync-token");
    el.title = qs("#field-title");
    el.id = qs("#field-id");
    el.category = qs("#field-category");
    el.subcategory = qs("#field-subcategory");
    el.type = qs("#field-type");
    el.time = qs("#field-time");
    el.difficulty = qs("#field-difficulty");
    el.servings = qs("#field-servings");
    el.image = qs("#field-image");
    el.images = qs("#field-images");
    el.imageFile = qs("#field-image-file");
    el.imagePreview = qs("#image-preview");
    el.photoStrip = qs("#photo-strip");
    el.ingredients = qs("#field-ingredients");
    el.steps = qs("#field-steps");
    el.notes = qs("#field-notes");
    el.tags = qs("#field-tags");
    el.source = qs("#field-source");
    el.menuCandidate = qs("#field-menu-candidate");
    el.featured = qs("#field-featured");
    el.review = qs("#field-review");
    el.imageReview = qs("#field-image-review");
    el.editorHelper = qs("#editor-helper");
  }

  function start() {
    cacheElements();
    bindEvents();
    renderSync();
    loadRecipes().catch(() => {
      qs(".admin-editor").innerHTML = '<div class="load-error">No se han podido cargar las recetas.</div>';
    });
  }

  document.addEventListener("DOMContentLoaded", start);
})();

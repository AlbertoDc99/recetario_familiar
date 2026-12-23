(() => {
  "use strict";

  const DATA_URL = "assets/data/recipes.json";
  const Formato = window.RecetarioFormato;
  const PAGE_SIZE = 30;
  const PLACEHOLDER_IMAGE = "assets/img/placeholder.jpg";
  const RELOAD_KEY = "recetario_recarga";
  const HELPER_KEY = "recetario_ayudante_visto";
  // Lo más corriente en estas recetas, para elegir tocando.
  const COMMON_INGREDIENTS = ["Pollo", "Huevos", "Patatas", "Arroz", "Pasta", "Tomate", "Queso", "Jamón", "Carne picada", "Cerdo", "Ternera", "Salmón", "Atún", "Gambas", "Merluza", "Calabacín", "Berenjena", "Pimiento", "Zanahoria", "Puerro", "Champiñones", "Espinacas", "Nata", "Yogur", "Limón", "Manzana", "Naranja", "Chocolate"];
  const SAUCES = "Salsas y bases"; // no son un plato: no se proponen para el menú
  const PLAN_KEY = "recetario_menu_v1";
  const HABITUAL_KEY = "recetario_habituales_v1";
  // Lo que ya se ha publicado se sigue aplicando un rato, hasta que la web se actualiza.
  const HABITUAL_MEMORY_MS = 30 * 60 * 1000;
  const HABITUAL_ICON = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a2 2 0 0 0 4 0V3M8 3v18M18 21V3c-2.2 1-3.5 4-3.5 7.5 0 2 .9 3 3.5 3"/></svg>';
  const FAVORITES_KEY = "recetario_favorites_v1";
  const FAVORITES_PATH = "assets/data/favoritos.json";
  const FAVORITES_DIRTY_KEY = "recetario_favorites_dirty_v1";
  const FAVORITES_SEEDED_KEY = "recetario_favorites_seeded_v1";
  const Sync = window.RecetarioSync;
  const QUICK_OPTIONS = ["Todas", "Habituales", "Destacadas", "Favoritas", "Por revisar", "Revisar imagen", "Sin foto"];
  const CATEGORY_ORDER = ["Todas", "Salado", "Dulce", "Tapas"];
  const SUBCATEGORY_ORDER = ["Todas", "Primeros", "Segundos", "Sencillos", "Elaborados", "Tapas", "Sin clasificar"];
  const MENU_DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  const TYPE_ORDER = [
    "Todas",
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
  const STOPWORDS = new Set([
    "a",
    "al",
    "con",
    "de",
    "del",
    "el",
    "en",
    "la",
    "las",
    "lo",
    "los",
    "para",
    "por",
    "sin",
    "un",
    "una",
    "unas",
    "unos",
    "y",
    "o",
  ]);
  const PANTRY_BASICS = new Set([
    "aceite",
    "agua",
    "azucar",
    "pimienta",
    "sal",
  ]);
  // Lo que hay en cualquier cocina, y las palabras que lo acompañan, no se anuncia como que falta.
  const PANTRY_WORDS = new Set([...PANTRY_BASICS, "oliva", "virgen", "extra", "girasol", "suave", "gusto", "molida", "negra", "blanca", "recien", "par", "poco", "pizca", "chorrito", "cantidad", "cocer", "cocerla", "freir", "sopera", "caliente", "fria", "tibia", "fina", "gorda"]);
  const LOW_VALUE_INGREDIENTS = new Set([
    "aceite",
    "agua",
    "ajo",
    "azucar",
    "cebolla",
    "harina",
    "huevo",
    "huevos",
    "leche",
    "mantequilla",
    "nata",
    "pimienta",
    "sal",
  ]);

  const state = {
    recipes: [],
    filtered: [],
    favoriteIds: new Set(),
    loaded: false,
    listScrollY: 0,
    filters: {
      quick: "Todas",
      search: "",
      category: "Todas",
      subcategory: "Todas",
      type: "Todas",
    },
  };

  const elements = {};

  function qs(selector) {
    return document.querySelector(selector);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalize(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  }

  function imageFor(recipe) {
    const images = imageList(recipe);
    return images[0] || PLACEHOLDER_IMAGE;
  }

  function hasRealImage(recipe) {
    return Boolean(recipe.image && String(recipe.image).trim());
  }

  function miniFor(recipe) {
    const image = imageFor(recipe);
    return image === PLACEHOLDER_IMAGE ? image : `assets/img/mini/${image.split("/").pop()}.webp`;
  }

  function thumbnail(recipe, className = "") {
    return `<img class="${className}" src="${escapeHtml(miniFor(recipe))}" data-full="${escapeHtml(imageFor(recipe))}" alt="" loading="lazy" decoding="async" onerror="this.src=this.dataset.full||'${PLACEHOLDER_IMAGE}';this.dataset.full=''">`;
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

  function compactList(values) {
    return values.filter((value) => value && String(value).trim());
  }

  const searchCache = new WeakMap();

  function recipeText(recipe) {
    if (!searchCache.has(recipe)) {
      searchCache.set(recipe, buildRecipeText(recipe));
    }
    return searchCache.get(recipe);
  }

  function buildRecipeText(recipe) {
    return normalize([
      recipe.title,
      recipe.category,
      recipe.subcategory,
      recipe.type,
      recipe.time,
      recipe.difficulty,
      recipe.servings,
      recipe.notes,
      recipe.source,
      recipe.menuCandidate ? "habitual menu semanal" : "",
      recipe.featured ? "destacada" : "",
      ...(recipe.ingredients || []),
      ...((recipe.ingredientSections || []).flatMap((section) => [section.title, ...(section.items || [])])),
      ...(recipe.steps || []),
      ...((recipe.preparation || []).map((block) => block.text || "")),
      ...(recipe.tags || []),
    ].join(" "));
  }

  function singularPlural(count) {
    return count === 1 ? "1 receta" : `${count} recetas`;
  }

  function loadFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      state.favoriteIds = new Set(Array.isArray(saved) ? saved : []);
    } catch {
      state.favoriteIds = new Set();
    }
  }

  function saveFavorites() {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...state.favoriteIds]));
  }

  function isFavorite(recipeOrId) {
    const id = typeof recipeOrId === "string" ? recipeOrId : recipeOrId?.id;
    return Boolean(id && state.favoriteIds.has(id));
  }

  function toggleFavorite(id) {
    const add = !state.favoriteIds.has(id);
    if (add) {
      state.favoriteIds.add(id);
    } else {
      state.favoriteIds.delete(id);
    }
    saveFavorites();
    scheduleFavoritesPush(id, add);
  }

  // ---- Favoritas sincronizadas entre dispositivos (solo si la publicación automática está activada) ----
  let favoritesTimer = null;

  // Cambios de este dispositivo aún sin subir: {id: true (marcada) | false (quitada)}.
  function pendingFavorites() {
    try {
      const saved = JSON.parse(localStorage.getItem(FAVORITES_DIRTY_KEY) || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  }

  function withPending(ids, pending) {
    const result = new Set(ids);
    Object.entries(pending).forEach(([id, add]) => (add ? result.add(id) : result.delete(id)));
    return result;
  }

  function scheduleFavoritesPush(id, add) {
    if (!Sync?.isConnected()) {
      return;
    }
    localStorage.setItem(FAVORITES_DIRTY_KEY, JSON.stringify({ ...pendingFavorites(), [id]: add }));
    window.clearTimeout(favoritesTimer);
    favoritesTimer = window.setTimeout(pushFavorites, 2500);
  }

  async function pushFavorites() {
    const sent = pendingFavorites();
    try {
      await Sync.updateJson(FAVORITES_PATH, (remote) => ({
        ids: [...withPending(remote?.ids || [], sent)].sort(),
        updated: new Date().toISOString(),
      }), "Actualizar recetas favoritas (desde la web)");
      // Lo que se haya tocado mientras subía queda pendiente.
      const rest = Object.fromEntries(Object.entries(pendingFavorites()).filter(([id, add]) => sent[id] !== add));
      if (Object.keys(rest).length) {
        localStorage.setItem(FAVORITES_DIRTY_KEY, JSON.stringify(rest));
      } else {
        localStorage.removeItem(FAVORITES_DIRTY_KEY);
      }
    } catch (error) {
      // Se reintenta en la próxima visita; mientras tanto siguen guardadas en este dispositivo.
    }
  }

  async function syncFavoritesOnStart() {
    if (!Sync?.isConnected()) {
      return;
    }
    try {
      const remote = await Sync.readJson(FAVORITES_PATH);
      const remoteIds = new Set(Array.isArray(remote?.data?.ids) ? remote.data.ids : []);
      const firstTime = !localStorage.getItem(FAVORITES_SEEDED_KEY);
      // La primera vez en este dispositivo se unen las favoritas locales con las guardadas; después manda lo guardado.
      const merged = withPending(firstTime ? [...remoteIds, ...state.favoriteIds] : remoteIds, pendingFavorites());
      localStorage.setItem(FAVORITES_SEEDED_KEY, "1");
      const changedHere = merged.size !== state.favoriteIds.size || [...merged].some((id) => !state.favoriteIds.has(id));
      state.favoriteIds = merged;
      saveFavorites();
      if (changedHere) {
        applyFilters();
        route();
      }
      if (merged.size !== remoteIds.size || [...merged].some((id) => !remoteIds.has(id))) {
        const changes = Object.fromEntries([...merged].filter((id) => !remoteIds.has(id)).map((id) => [id, true]));
        localStorage.setItem(FAVORITES_DIRTY_KEY, JSON.stringify({ ...changes, ...pendingFavorites() }));
        await pushFavorites();
      }
    } catch (error) {
      // Sin conexión o sin permiso: se siguen usando las favoritas de este dispositivo.
    }
  }

  function habitualChanges() {
    try {
      const saved = JSON.parse(localStorage.getItem(HABITUAL_KEY) || "{}");
      return saved && typeof saved === "object" ? saved : {};
    } catch {
      return {};
    }
  }

  function saveHabitualChanges(changes) {
    try {
      localStorage.setItem(HABITUAL_KEY, JSON.stringify(changes));
    } catch {
      // Sin espacio: la marca dura lo que la visita.
    }
  }

  function applyHabitualChanges() {
    const changes = habitualChanges();
    Object.entries(changes).forEach(([id, change]) => {
      if (change.sent && Date.now() - change.sent > HABITUAL_MEMORY_MS) {
        delete changes[id];
        return;
      }
      const recipe = state.recipes.find((item) => item.id === id);
      if (recipe) {
        recipe.menuCandidate = change.value;
      }
    });
    saveHabitualChanges(changes);
    if (Object.values(changes).some((change) => !change.sent)) {
      pushHabituales();
    }
  }

  let habitualTimer = null;

  function toggleHabitual(recipe) {
    recipe.menuCandidate = !recipe.menuCandidate;
    searchCache.delete(recipe);
    saveHabitualChanges({ ...habitualChanges(), [recipe.id]: { value: recipe.menuCandidate, sent: 0 } });
    window.clearTimeout(habitualTimer);
    habitualTimer = window.setTimeout(pushHabituales, 2500);
  }

  async function pushHabituales() {
    if (!Sync?.isConnected()) {
      return;
    }
    const pending = Object.fromEntries(Object.entries(habitualChanges()).filter(([, change]) => !change.sent));
    if (!Object.keys(pending).length) {
      return;
    }
    try {
      await Sync.updateJson(DATA_URL, (remote) => {
        if (!Array.isArray(remote) || !remote.length) {
          throw new Error("El recetario publicado no se ha podido leer.");
        }
        return remote.map((recipe) => (Object.hasOwn(pending, recipe.id) ? { ...recipe, menuCandidate: pending[recipe.id].value } : recipe));
      }, "Actualizar comidas habituales (desde la web)");
      const changes = habitualChanges();
      Object.entries(pending).forEach(([id, change]) => {
        if (changes[id]?.value === change.value) {
          changes[id].sent = Date.now();
        }
      });
      saveHabitualChanges(changes);
    } catch (error) {
      // Se reintenta en la próxima visita; mientras tanto queda marcada en este dispositivo.
    }
  }

  function habitualButton(recipe, variant) {
    const active = Boolean(recipe.menuCandidate);
    const label = active ? "Quitar de habituales" : "Marcar como habitual";
    const text = variant === "detail" ? '<span class="action-label">Habitual</span>' : "";
    return `
      <button class="favorite-button habitual-button ${variant === "detail" ? "detail-favorite" : ""}" type="button" data-habitual-id="${escapeHtml(recipe.id)}" aria-pressed="${active}" aria-label="${label}" title="${label}">
        ${HABITUAL_ICON}${text}
      </button>
    `;
  }

  function recipePriority(recipe) {
    return (recipe.menuCandidate ? 4 : 0) + (isFavorite(recipe.id) ? 2 : 0) + (recipe.featured ? 1 : 0);
  }

  async function loadRecipes() {
    if (state.loaded) {
      return;
    }

    try {
      const response = await fetch(DATA_URL, { cache: "no-cache" });
      if (!response.ok) {
        throw new Error(`No se pudo leer ${DATA_URL}`);
      }

      const data = await response.json();
      const recipes = Array.isArray(data) ? data : data.recipes;
      state.recipes = (recipes || []).map((recipe) => ({
        id: recipe.id,
        title: recipe.title || "Receta sin título",
        category: recipe.category || "Sin clasificar",
        subcategory: recipe.subcategory || "Sin clasificar",
        type: recipe.type || "Sin clasificar",
        image: recipe.image || "",
        images: Array.isArray(recipe.images) ? recipe.images : [],
        preparation: Array.isArray(recipe.preparation)
          ? recipe.preparation.map((block) => (block?.type === "step" ? { ...block, text: Formato.limpiarLinea(block.text) } : block))
          : [],
        time: recipe.time || "",
        difficulty: recipe.difficulty || "",
        servings: recipe.servings || "",
        ingredients: Formato.limpiarLineas(recipe.ingredients),
        ingredientSections: Array.isArray(recipe.ingredientSections)
          ? recipe.ingredientSections.map((section) => ({ ...section, items: Formato.limpiarLineas(section?.items) }))
          : [],
        steps: Formato.limpiarLineas(recipe.steps),
        notes: recipe.notes || "",
        tags: Array.isArray(recipe.tags) ? recipe.tags : [],
        source: recipe.source || "",
        menuCandidate: Boolean(recipe.menuCandidate),
        featured: Boolean(recipe.featured),
        needsReview: Boolean(recipe.needsReview),
        needsImageReview: Boolean(recipe.needsImageReview || !recipe.image),
      }));
      loadFavorites();
      state.loaded = true;
      renderFilters();
      applyFilters();
      applyHabitualChanges();
      applyFilters();
      renderTodayCard();
      restoreWeeklyPlan();
      route();
      syncFavoritesOnStart();
    } catch (error) {
      recover(error);
    }
  }

  // Justo después de publicar, el navegador puede juntar la página que tenía guardada con el código nuevo.
  // Se vuelve a pedir la página saltándose lo guardado y se recarga, una sola vez para no entrar en bucle.
  async function recover(error) {
    console.error(error);
    try {
      const last = Number(window.sessionStorage.getItem(RELOAD_KEY) || 0);
      if (Date.now() - last > 5 * 60 * 1000) {
        window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
        await reloadFresh();
        return;
      }
    } catch {
      // Sin conexión o sin almacenamiento: se enseña el aviso.
    }
    const box = document.createElement("div");
    box.className = "load-error";
    box.innerHTML = "<p>No se han podido cargar las recetas. Comprueba que tienes internet.</p>";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary-button";
    button.textContent = "Volver a intentarlo";
    button.addEventListener("click", () => reloadFresh().catch(() => window.location.reload()));
    box.append(button);
    document.querySelector("#recipe-grid")?.replaceChildren(box);
  }

  async function reloadFresh() {
    await fetch(window.location.pathname + window.location.search, { cache: "reload" });
    window.location.reload();
  }

  function getSubcategoriesForCurrentCategory() {
    const categories = state.filters.category === "Todas"
      ? state.recipes
      : state.recipes.filter((recipe) => recipe.category === state.filters.category);

    const available = new Set(categories.map((recipe) => recipe.subcategory || "Sin clasificar"));
    return SUBCATEGORY_ORDER.filter((subcategory) => subcategory === "Todas" || available.has(subcategory));
  }

  function getTypesForCurrentFilters() {
    const recipes = state.recipes.filter((recipe) => {
      const matchesCategory = state.filters.category === "Todas" || recipe.category === state.filters.category;
      const matchesSubcategory = state.filters.subcategory === "Todas" || recipe.subcategory === state.filters.subcategory;
      return matchesCategory && matchesSubcategory;
    });
    const available = new Set(recipes.map((recipe) => recipe.type || "Sin clasificar"));
    const ordered = TYPE_ORDER.filter((type) => type === "Todas" || available.has(type));
    const extra = [...available].filter((type) => !TYPE_ORDER.includes(type)).sort();
    return [...ordered, ...extra];
  }

  function renderFilters() {
    renderQuickFilters();
    renderCategoryFilters();
    renderSubcategoryFilters();
    renderTypeFilters();
  }

  function renderQuickFilters() {
    elements.quickSelect.innerHTML = QUICK_OPTIONS.map((option) => selectOption(option, state.filters.quick)).join("");
  }

  function renderCategoryFilters() {
    elements.categoryFilters.innerHTML = CATEGORY_ORDER.map((category) => filterButton(category, "category")).join("");
  }

  function renderSubcategoryFilters() {
    const subcategories = getSubcategoriesForCurrentCategory();
    if (!subcategories.includes(state.filters.subcategory)) {
      state.filters.subcategory = "Todas";
    }

    elements.subcategorySelect.innerHTML = subcategories.map((subcategory) => selectOption(subcategory, state.filters.subcategory)).join("");
  }

  function renderTypeFilters() {
    const types = getTypesForCurrentFilters();
    if (!types.includes(state.filters.type)) {
      state.filters.type = "Todas";
    }

    elements.typeSelect.innerHTML = types.map((type) => selectOption(type, state.filters.type)).join("");
  }

  function filterButton(label, type) {
    const pressed = state.filters[type] === label ? "true" : "false";
    return `<button type="button" data-filter-type="${type}" data-filter-value="${escapeHtml(label)}" aria-pressed="${pressed}">${escapeHtml(label)}</button>`;
  }

  function selectOption(label, activeValue) {
    const selected = label === activeValue ? " selected" : "";
    return `<option value="${escapeHtml(label)}"${selected}>${escapeHtml(label)}</option>`;
  }

  function applyFilters() {
    // Cada palabra por separado: «pollo limón» encuentra «pollo al limón».
    const words = normalize(state.filters.search).split(/\s+/).filter(Boolean);

    state.filtered = state.recipes.filter((recipe) => {
      const matchesSearch = words.every((word) => recipeText(recipe).includes(word));
      const matchesCategory = state.filters.category === "Todas" || recipe.category === state.filters.category;
      const matchesSubcategory = state.filters.subcategory === "Todas" || recipe.subcategory === state.filters.subcategory;
      const matchesType = state.filters.type === "Todas" || recipe.type === state.filters.type;
      const matchesQuick =
        state.filters.quick === "Todas" ||
        (state.filters.quick === "Habituales" && recipe.menuCandidate) ||
        (state.filters.quick === "Destacadas" && recipe.featured) ||
        (state.filters.quick === "Favoritas" && isFavorite(recipe.id)) ||
        (state.filters.quick === "Por revisar" && recipe.needsReview) ||
        (state.filters.quick === "Revisar imagen" && recipe.needsImageReview) ||
        (state.filters.quick === "Sin foto" && !hasRealImage(recipe));
      return matchesSearch && matchesQuick && matchesCategory && matchesSubcategory && matchesType;
    }).sort((left, right) => recipePriority(right) - recipePriority(left));

    // Solo se vuelve al principio de la lista cuando cambian los filtros, no al marcar una favorita.
    const signature = JSON.stringify(state.filters);
    if (signature !== state.filterSignature) {
      state.filterSignature = signature;
      state.visible = PAGE_SIZE;
    }

    renderCategoryFilters();
    renderSubcategoryFilters();
    renderTypeFilters();
    renderDailyRecipes();
    renderList();
    const filtering = words.length > 0 || Object.entries(state.filters).some(([key, value]) => key !== "search" && value !== "Todas");
    elements.listView.classList.toggle("is-filtering", filtering);
  }

  function renderList() {
    elements.visibleCount.textContent = singularPlural(state.recipes.length);
    const summary = summaryText();
    elements.activeSummary.textContent = summary ? `${singularPlural(state.filtered.length)} · ${summary}` : "Todas las recetas";
    elements.clearFilters.hidden = !summary;
    const extra = ["quick", "subcategory", "type"].filter((key) => state.filters[key] !== "Todas").length;
    const open = elements.controls.classList.contains("is-open");
    elements.filtersToggle.textContent = open ? "Menos filtros" : `Más filtros${extra ? ` (${extra})` : ""}`;
    elements.emptyState.hidden = state.filtered.length > 0;
    elements.recipeGrid.innerHTML = state.filtered.slice(0, state.visible).map(renderCard).join("");
    updateMoreButton();
  }

  // Las recetas se van pintando por tandas: con cientos de golpe el móvil iba a tirones.
  function updateMoreButton() {
    const remaining = state.filtered.length - state.visible;
    elements.moreButton.hidden = remaining <= 0;
    elements.moreButton.textContent = `Ver más recetas (quedan ${Math.max(remaining, 0)})`;
  }

  function showMore() {
    if (state.visible >= state.filtered.length) {
      return;
    }
    const next = state.filtered.slice(state.visible, state.visible + PAGE_SIZE);
    state.visible += PAGE_SIZE;
    elements.recipeGrid.insertAdjacentHTML("beforeend", next.map(renderCard).join(""));
    updateMoreButton();
  }

  function setupMoreButton() {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost-button more-button";
    button.hidden = true;
    button.addEventListener("click", showMore);
    elements.recipeGrid.after(button);
    elements.moreButton = button;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !elements.listView.hidden) {
          showMore();
        }
      }, { rootMargin: "600px" }).observe(button);
    }
  }

  function summaryText() {
    const parts = [];
    if (state.filters.quick !== "Todas") {
      parts.push(state.filters.quick);
    }
    if (state.filters.category !== "Todas") {
      parts.push(state.filters.category);
    }
    if (state.filters.subcategory !== "Todas") {
      parts.push(state.filters.subcategory);
    }
    if (state.filters.type !== "Todas") {
      parts.push(state.filters.type);
    }
    if (state.filters.search.trim()) {
      parts.push(`«${state.filters.search.trim()}»`);
    }
    return parts.join(" · ");
  }

  function clearFilters() {
    Object.assign(state.filters, { quick: "Todas", search: "", category: "Todas", subcategory: "Todas", type: "Todas" });
    elements.searchInput.value = "";
    state.listScrollY = 0;
    renderQuickFilters();
    applyFilters();
    if (window.location.hash === "#favoritas") {
      window.location.hash = "#listado";
    }
  }

  // Muchos títulos vienen en MAYÚSCULAS del Word: se muestran con mayúscula inicial.
  function displayTitle(title) {
    const text = String(title || "").trim();
    const letters = text.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "");
    if (letters.length > 3 && text === text.toUpperCase()) {
      const lower = text.toLowerCase();
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    }
    return text;
  }

  function categorySlug(category) {
    const slug = String(category || "").toLowerCase().normalize("NFD").replace(/[^a-z]/g, "");
    return slug || "salado";
  }

  function renderCard(recipe) {
    const preview = compactList(recipe.ingredients).slice(0, 3).join(" · ");
    const meta = compactList([recipe.subcategory, recipe.type]).map((item) => `<span class="pill">${escapeHtml(item)}</span>`).join("");
    const menuCandidate = recipe.menuCandidate ? '<span class="pill routine">Habitual</span>' : "";
    const featured = recipe.featured ? '<span class="pill featured">Destacada</span>' : "";
    const review = recipe.needsReview ? '<span class="pill review">Por revisar</span>' : "";
    const imageReview = recipe.needsImageReview ? '<span class="pill review">Revisar imagen</span>' : "";
    const noImage = hasRealImage(recipe) ? "" : '<span class="pill review">Sin foto</span>';

    return `
      <article class="recipe-card cat-${categorySlug(recipe.category)}${isFavorite(recipe.id) ? " is-favorite" : ""}">
        ${favoriteButton(recipe, "card")}
        ${habitualButton(recipe, "card")}
        <a class="card-link" href="#receta/${encodeURIComponent(recipe.id)}">
          <div class="card-photo">
            ${thumbnail(recipe, "card-image")}
            ${recipe.category ? `<span class="card-badge">${escapeHtml(recipe.category)}</span>` : ""}
          </div>
          <div class="card-body">
            <h2 class="card-title">${escapeHtml(displayTitle(recipe.title))}</h2>
            <div class="card-meta">${menuCandidate}${featured}${meta}${review}${imageReview}${noImage}</div>
            <p class="card-preview">${escapeHtml(preview || recipe.source || "Receta familiar")}</p>
          </div>
        </a>
      </article>
    `;
  }

  function renderDailyRecipes() {
    const habitual = state.recipes
      .filter((recipe) => recipe.menuCandidate)
      .sort((left, right) => recipePriority(right) - recipePriority(left) || left.title.localeCompare(right.title, "es"));
    const daily = habitual;
    const scrolled = elements.dailyGrid?.scrollLeft || 0;

    if (!elements.dailyShell) {
      return;
    }

    if (!daily.length) {
      elements.dailyStatus.textContent = "Pulsa los cubiertos en las recetas de diario para tenerlas aquí.";
      elements.dailyGrid.innerHTML = "";
      elements.dailyShell.hidden = false;
      return;
    }

    elements.dailyStatus.textContent = "";
    elements.dailyGrid.innerHTML = daily.map((recipe) => `
      <a class="daily-card" href="#receta/${encodeURIComponent(recipe.id)}">
        ${thumbnail(recipe)}
        <span>
          <strong>${escapeHtml(displayTitle(recipe.title))}</strong>
          <small>${escapeHtml(recipe.type)}</small>
        </span>
      </a>
    `).join("");
    elements.dailyGrid.scrollLeft = scrolled;
  }

  function favoriteButton(recipe, variant) {
    const active = isFavorite(recipe.id);
    const label = active ? "Quitar de favoritas" : "Marcar como favorita";
    const text = variant === "detail" ? '<span class="action-label">Favorita</span>' : "";
    return `
      <button class="favorite-button ${variant === "detail" ? "detail-favorite" : ""}" type="button" data-favorite-id="${escapeHtml(recipe.id)}" aria-pressed="${active}" aria-label="${label}" title="${label}">
        <span aria-hidden="true">${active ? "&#9733;" : "&#9734;"}</span>${text}
      </button>
    `;
  }

  let wakeLock = null;

  function setCookingMode(active) {
    document.body.classList.toggle("cooking-mode", active);
    keepScreenOn(active);
    const button = elements.detailView.querySelector("[data-cooking-mode]");
    if (button) {
      button.textContent = active ? "Salir" : "Modo cocina";
      updateCookingStep(false);
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  function updateCookingStep(follow) {
    const steps = [...elements.detailView.querySelectorAll(".preparation-step")];
    const next = steps.findIndex((step) => !step.classList.contains("is-done"));
    steps.forEach((step, index) => step.classList.toggle("is-current", index === next));
    elements.detailView.querySelector(".cooking-progress").textContent = !steps.length ? "" : next < 0 ? "¡Listo! 🎉" : `Paso ${next + 1} de ${steps.length}`;
    if (follow && next >= 0 && document.body.classList.contains("cooking-mode")) {
      steps[next].scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }

  async function keepScreenOn(active) {
    const previous = wakeLock;
    wakeLock = null;
    previous?.release().catch(() => {});
    if (!active || !navigator.wakeLock) {
      return;
    }
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (document.body.classList.contains("cooking-mode") && !wakeLock) {
        wakeLock = lock;
      } else {
        lock.release().catch(() => {});
      }
    } catch {
      // Batería baja o navegador antiguo: la pantalla se apagará como siempre.
    }
  }

  function route() {
    state.planDrag?.cancelar();
    if (elements.helper.open) {
      elements.helper.close();
    }
    if (elements.planDialog.open) {
      elements.planDialog.close();
    }
    // El modo cocina es de la receta abierta: al salir de ella se apaga.
    setCookingMode(false);
    let hash = window.location.hash || "#listado";
    try {
      hash = decodeURIComponent(hash);
    } catch {
      hash = "#listado";
    }
    if (hash.startsWith("#receta/")) {
      const id = hash.replace("#receta/", "");
      const recipe = state.recipes.find((item) => item.id === id);
      if (recipe) {
        renderDetail(recipe);
        return;
      }
    }

    showList(hash);
  }

  function showList(hash) {
    const view = hash === "#menu-semanal" ? "menu" : hash === "#favoritas" ? "favoritas" : "recetas";
    const fromDetail = !elements.detailView.hidden;
    const top = fromDetail && state.view === view ? state.listScrollY || 0 : 0;

    if (view === "favoritas" && state.view !== "favoritas") {
      Object.assign(state.filters, { quick: "Favoritas", search: "", category: "Todas", subcategory: "Todas", type: "Todas" });
      elements.searchInput.value = "";
    } else if (view === "recetas" && state.view === "favoritas" && state.filters.quick === "Favoritas") {
      state.filters.quick = "Todas";
    }
    const filtersChanged = JSON.stringify(state.filters) !== state.filterSignature;
    state.view = view;
    elements.listView.dataset.view = view;
    markCurrentSection();
    elements.detailView.hidden = true;
    elements.listView.hidden = false;
    document.body.classList.remove("in-detail");
    if (filtersChanged) {
      renderQuickFilters();
      applyFilters();
    }
    window.requestAnimationFrame(() => window.scrollTo({ top, behavior: "instant" }));
  }

  function markCurrentSection() {
    document.querySelectorAll("[data-nav]").forEach((link) => {
      if (link.dataset.nav === state.view) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function renderDetail(recipe) {
    // La clasificación va solo encima del título; abajo, únicamente los datos que aportan algo más.
    const classification = [...new Set(compactList([recipe.category, recipe.subcategory, recipe.type]))]
      .filter((item) => item !== "Sin clasificar");
    const metaItems = compactList([recipe.time, recipe.difficulty, recipe.servings]);
    const extraTags = compactList(recipe.tags || []).filter(
      (tag) => !classification.some((item) => normalize(item) === normalize(tag)),
    );
    const menuCandidate = recipe.menuCandidate ? '<span class="pill routine">Habitual</span>' : "";
    const featured = recipe.featured ? '<span class="pill featured">Destacada</span>' : "";
    const review = recipe.needsReview ? '<span class="pill review">Por revisar</span>' : "";
    const imageReview = recipe.needsImageReview ? '<span class="pill review">Revisar imagen</span>' : "";

    elements.listView.hidden = true;
    elements.detailView.hidden = false;
    document.body.classList.add("in-detail");
    window.scrollTo({ top: 0, behavior: "instant" });
    elements.detailView.innerHTML = `
      <div class="detail-actions">
        <button class="back-button" type="button" data-back-to-list>← Volver</button>
        ${favoriteButton(recipe, "detail")}
        ${habitualButton(recipe, "detail")}
        <button class="ghost-button cooking-toggle" type="button" data-cooking-mode>Modo cocina</button>
        <span class="cooking-progress" aria-live="polite"></span>
        <a class="ghost-button edit-link" href="admin.html#editar/${encodeURIComponent(recipe.id)}" aria-label="Editar receta">✏️ <span class="action-label">Editar</span></a>
      </div>
      <article class="detail-layout">
        <div>
          <img class="detail-image" src="${escapeHtml(imageFor(recipe))}" style="background-image:url('${escapeHtml(encodeURI(miniFor(recipe)))}')" alt="" onerror="this.src='${PLACEHOLDER_IMAGE}'">
          ${renderImageGallery(recipe)}
        </div>
        <div class="detail-content">
          <p class="detail-kicker">${escapeHtml(classification.join(" · "))}</p>
          <h1>${escapeHtml(displayTitle(recipe.title))}</h1>
          <div class="detail-meta">
            ${menuCandidate}
            ${featured}
            ${metaItems.map((item) => `<span class="pill">${escapeHtml(item)}</span>`).join("")}
            ${review}
            ${imageReview}
          </div>
          ${renderIngredients(recipe)}
          ${renderPreparation(recipe)}
          ${renderNotes(recipe.notes)}
          ${renderTags(extraTags)}
        </div>
      </article>
    `;
  }

  function preparationBlocks(recipe) {
    if (!Array.isArray(recipe.preparation)) {
      return [];
    }

    return recipe.preparation.filter((block) => {
      if (!block || typeof block !== "object") {
        return false;
      }
      if (block.type === "step") {
        return Boolean(block.text && String(block.text).trim());
      }
      if (block.type === "image") {
        return Boolean(block.src && String(block.src).trim());
      }
      if (block.type === "heading") {
        return Boolean(block.text && String(block.text).trim());
      }
      return false;
    });
  }

  function preparationImageSet(recipe) {
    return new Set(
      preparationBlocks(recipe)
        .filter((block) => block.type === "image")
        .map((block) => String(block.src).trim())
    );
  }

  function renderImageGallery(recipe) {
    const preparationImages = preparationImageSet(recipe);
    const images = imageList(recipe).filter((image) => image !== imageFor(recipe) && !preparationImages.has(image));
    if (!images.length) {
      return "";
    }

    return `
      <section class="image-gallery" aria-label="Fotos de preparación">
        <h2>Fotos de preparación</h2>
        <div class="gallery-grid">
          ${images.map((image, index) => `
            <a href="${escapeHtml(image)}" target="_blank" rel="noopener">
              <img src="${escapeHtml(image)}" alt="Foto de preparación ${index + 1}" loading="lazy" onerror="this.closest('a').remove()">
            </a>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderPreparation(recipe) {
    const richBlocks = preparationBlocks(recipe);
    const blocks = richBlocks.length
      ? richBlocks
      : compactList(recipe.steps || []).map((step) => ({ type: "step", text: step }));

    if (!blocks.length) {
      return `
        <section class="recipe-section">
          <h2>Preparación</h2>
          <p>Sin pasos detectados.</p>
        </section>
      `;
    }

    let stepNumber = 0;
    return `
      <section class="recipe-section preparation-section">
        <h2>Preparación</h2>
        <div class="preparation-flow">
          ${blocks.map((block) => {
            if (block.type === "heading") {
              return `<h3 class="preparation-heading">${escapeHtml(block.text)}</h3>`;
            }

            if (block.type === "image") {
              const src = String(block.src).trim();
              return `
                <figure class="preparation-photo">
                  <a href="${escapeHtml(src)}" target="_blank" rel="noopener">
                    <img src="${escapeHtml(src)}" alt="Foto de preparación" loading="lazy" onerror="this.closest('figure').remove()">
                  </a>
                </figure>
              `;
            }

            stepNumber += 1;
            return `
              <div class="preparation-step">
                <label class="step-check">
                  <input type="checkbox" data-step-check aria-label="Paso ${stepNumber} hecho">
                  <span>Hecho</span>
                </label>
                <span class="preparation-number">${stepNumber}</span>
                <p>${escapeHtml(block.text)}</p>
              </div>
            `;
          }).join("")}
        </div>
      </section>
    `;
  }

  function ingredientSections(recipe) {
    if (!Array.isArray(recipe.ingredientSections)) {
      return [];
    }

    return recipe.ingredientSections
      .map((section) => ({
        title: section?.title || "",
        items: compactList(section?.items || []),
      }))
      .filter((section) => section.items.length)
      .map((section, index) => (index === 0 && section.title === "Otros" ? { ...section, title: "" } : section));
  }

  // Cada ingrediente se puede tachar según se va sacando.
  function ingredientItem(item) {
    return `<li><label class="ingredient-check"><input type="checkbox"><span>${escapeHtml(item)}</span></label></li>`;
  }

  function renderIngredients(recipe) {
    const sections = ingredientSections(recipe);
    if (!sections.length) {
      return renderRecipeSection("Ingredientes", recipe.ingredients, "ul");
    }

    return `
      <section class="recipe-section ingredient-section">
        <h2>Ingredientes</h2>
        ${sections.map((section) => `
          <div class="ingredient-group">
            ${section.title ? `<h3>${escapeHtml(section.title)}</h3>` : ""}
            <ul>
              ${section.items.map(ingredientItem).join("")}
            </ul>
          </div>
        `).join("")}
      </section>
    `;
  }

  function renderRecipeSection(title, items, listType) {
    const values = compactList(items || []);
    const tag = listType === "ol" ? "ol" : "ul";
    const emptyText = title === "Ingredientes" ? "Sin ingredientes detectados." : "Sin pasos detectados.";

    if (!values.length) {
      return `
        <section class="recipe-section${title === "Ingredientes" ? " ingredient-section" : ""}">
          <h2>${title}</h2>
          <p>${emptyText}</p>
        </section>
      `;
    }

    return `
      <section class="recipe-section${title === "Ingredientes" ? " ingredient-section" : ""}">
        <h2>${title}</h2>
        <${tag}>
          ${values.map((item) => (title === "Ingredientes" ? ingredientItem(item) : `<li>${escapeHtml(item)}</li>`)).join("")}
        </${tag}>
      </section>
    `;
  }

  function renderNotes(notes) {
    if (!notes || !notes.trim()) {
      return "";
    }

    return `
      <section class="recipe-section">
        <h2>Notas</h2>
        <p class="notes-box">${escapeHtml(notes)}</p>
      </section>
    `;
  }

  function renderTags(tags) {
    const values = compactList(tags || []);
    if (!values.length) {
      return "";
    }

    return `
      <section class="recipe-section">
        <h2>Etiquetas</h2>
        <div class="tag-list">${values.map((tag) => `<span class="pill">${escapeHtml(tag)}</span>`).join("")}</div>
      </section>
    `;
  }

  function isMenuTrusted(recipe) {
    return recipe.menuCandidate || recipe.featured || isFavorite(recipe.id);
  }

  function matchesPlannerSource(recipe, source) {
    if (source === "routine") {
      return recipe.menuCandidate;
    }
    if (source === "favorites") {
      return isFavorite(recipe.id);
    }
    if (source === "featured") {
      return recipe.featured;
    }
    return isMenuTrusted(recipe);
  }

  function plannerBasePool(subcategory) {
    return state.recipes.filter((recipe) => recipe.category === "Salado" && recipe.subcategory === subcategory && recipe.type !== SAUCES);
  }

  function plannerTrustedPool(subcategory, source) {
    return plannerBasePool(subcategory).filter((recipe) => matchesPlannerSource(recipe, source));
  }

  function plannerPool(subcategory, source, allowFallback) {
    const base = plannerBasePool(subcategory);
    const trusted = plannerTrustedPool(subcategory, source);
    // Primero las de la base elegida; las de relleno solo ocupan los huecos.
    const others = allowFallback && trusted.length < MENU_DAYS.length ? base.filter((recipe) => !trusted.includes(recipe)) : [];
    return [...shuffleRecipes(trusted), ...shuffleRecipes(others)].slice(0, MENU_DAYS.length);
  }

  function shuffleRecipes(recipes) {
    const items = [...recipes].sort((left, right) => recipePriority(right) - recipePriority(left) || left.title.localeCompare(right.title));
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
    return items.sort((left, right) => recipePriority(right) - recipePriority(left));
  }

  function renderPlannerRecipe(recipe, course) {
    return `
      <a class="plan-dish" href="#receta/${encodeURIComponent(recipe.id)}">
        ${thumbnail(recipe, "plan-thumb")}
        <span class="plan-text">
          <small>${course}</small>
          <strong>${escapeHtml(displayTitle(recipe.title))}</strong>
          <em>${escapeHtml(recipe.type || "")}${isFavorite(recipe.id) ? ' <span class="plan-star" title="Favorita">★</span>' : ""}</em>
        </span>
      </a>
    `;
  }

  function sourceLabel(source) {
    if (source === "routine") {
      return "habituales";
    }
    if (source === "favorites") {
      return "favoritas";
    }
    if (source === "featured") {
      return "destacadas";
    }
    return "habituales, destacadas y favoritas";
  }

  function dishFamily(recipe) {
    const title = normalize(recipe?.title);
    if (recipe?.type === "Arroces" || /\b(arroz|paella|risotto|fideua)\b/.test(title)) {
      return "arroz";
    }
    if (recipe?.type === "Pasta" || /\b(espaguetis?|macarrones|tallarines|noodles|fideos|lasana|canelones|noquis|raviolis)\b/.test(title)) {
      return "pasta";
    }
    if (recipe?.type === "Legumbres" || /\b(lentejas|garbanzos|alubias|fabes)\b/.test(title)) {
      return "legumbre";
    }
    return "";
  }

  // Se prueban muchas semanas y se queda la que menos repite.
  function buildWeek(source, allowFallback) {
    let best = null;
    for (let attempt = 0; attempt < 400; attempt += 1) {
      const firsts = randomOrder(plannerPool("Primeros", source, allowFallback));
      const seconds = randomOrder(plannerPool("Segundos", source, allowFallback));
      let score = 0;
      for (let day = 0; day < MENU_DAYS.length; day += 1) {
        if (dishFamily(firsts[day]) && dishFamily(seconds[day])) {
          score += 100;
        }
        [firsts, seconds].forEach((list) => {
          const family = dishFamily(list[day]);
          if (day && family && family === dishFamily(list[day - 1])) {
            score += 1;
          }
        });
      }
      if (!best || score < best.score) {
        best = { firsts, seconds, score };
      }
      if (!score) {
        break;
      }
    }
    // Si no hay forma de evitarlo, mejor dejar el hueco que poner dos arroces.
    best.seconds = best.seconds.map((recipe, day) => (isWholeMeal(best.firsts[day]) || (dishFamily(recipe) && dishFamily(best.firsts[day])) ? null : recipe));
    return best;
  }

  function randomOrder(items) {
    const list = [...items];
    for (let index = list.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [list[index], list[swap]] = [list[swap], list[index]];
    }
    return list;
  }

  function generateWeeklyPlan() {
    if (state.plan?.edited && !window.confirm("Has cambiado cosas de este menú. ¿Crear otro y perder esos cambios?")) {
      return;
    }
    const source = elements.plannerSource.value;
    const allowFallback = elements.plannerAllowFallback.checked;
    const trustedFirstCount = plannerTrustedPool("Primeros", source).length;
    const trustedSecondCount = plannerTrustedPool("Segundos", source).length;
    const { firsts, seconds } = buildWeek(source, allowFallback);
    const firstsEnough = firsts.filter(Boolean).length >= MENU_DAYS.length;
    const secondsEnough = seconds.filter((recipe, day) => recipe || isWholeMeal(firsts[day])).length >= MENU_DAYS.length;
    const usedFallback = allowFallback && (trustedFirstCount < MENU_DAYS.length || trustedSecondCount < MENU_DAYS.length);

    const days = MENU_DAYS.map((_, day) => compactDishes([firsts[day], seconds[day]]));
    saveWeeklyPlan(days);
    renderWeeklyPlan(days);
    describeWeeklyPlan(source, allowFallback, { firstsEnough, secondsEnough, usedFallback });
  }

  // El menú es una lista de platos por día, los que se quieran.
  // El nombre y el orden (aperitivo, primero, segundo, postre) salen de cada receta.
  const KINDS = {
    Aperitivos: { label: "Aperitivo", order: 0 },
    Primeros: { label: "Primero", order: 1 },
    Segundos: { label: "Segundo", order: 2 },
    Postres: { label: "Postre", order: 3 },
  };
  const MAX_DISHES = 5;

  function kindOf(recipe) {
    if (recipe.category === "Tapas") {
      return "Aperitivos";
    }
    if (recipe.category === "Dulce") {
      return "Postres";
    }
    return recipe.subcategory === "Segundos" ? "Segundos" : "Primeros";
  }

  function isMain(recipe) {
    return ["Primeros", "Segundos"].includes(kindOf(recipe));
  }

  function isWholeMeal(recipe) {
    return /\b(cocido|fabada|puchero)\b/.test(normalize(recipe?.title));
  }

  function compactDishes(dishes) {
    return dishes.filter(Boolean).sort((left, right) => KINDS[kindOf(left)].order - KINDS[kindOf(right)].order);
  }

  function dishLabel(recipe, dishes) {
    return isMain(recipe) && dishes.filter(isMain).length === 1 ? "Plato único" : KINDS[kindOf(recipe)].label;
  }

  function saveWeeklyPlan(days, edited = false) {
    state.planOld = false;
    try {
      localStorage.setItem(PLAN_KEY, JSON.stringify({ days: days.map((dishes) => dishes.map((recipe) => recipe.id)), edited, saved: Date.now() }));
    } catch {
      // Sin espacio: el menú dura lo que la visita.
    }
  }

  function restoreWeeklyPlan() {
    try {
      const saved = JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
      if (!saved) {
        return;
      }
      const find = (id) => state.recipes.find((recipe) => recipe.id === id);
      state.planOld = Boolean(saved.saved) && Date.now() - saved.saved > 8 * 24 * 60 * 60 * 1000;
      // Los menús guardados antes tenían siempre un primero y un segundo.
      const days = saved.days || MENU_DAYS.map((_, day) => [saved.firsts[day], saved.seconds[day]]);
      renderWeeklyPlan(days.map((ids) => compactDishes(ids.map(find))), Boolean(saved.edited));
      elements.plannerStatus.textContent = "Este es el último menú que creaste.";
    } catch {
      // Menú guardado ilegible: se ignora.
    }
  }

  function renderWeeklyPlan(days, edited = false) {
    state.plan = { days, edited };
    const today = (new Date().getDay() + 6) % 7;
    elements.weeklyPlan.innerHTML = MENU_DAYS.map((day, index) => `
      <article class="day-card${index === today ? " is-today" : ""}" data-day="${index}">
        <div class="day-head">
          <h3>${day}${index === today ? ' <span class="plan-today">Hoy</span>' : ""}</h3>
          ${days[index].length < MAX_DISHES ? `<button class="plan-add" type="button" data-plan-day="${index}" aria-label="Añadir un plato al ${day.toLowerCase()}">＋ Añadir</button>` : ""}
        </div>
        <div class="day-dishes">
          ${days[index].map((recipe, position) => renderPlanSlot(recipe, index, position)).join("") || '<p class="day-empty">Sin nada pensado</p>'}
        </div>
      </article>
    `).join("");
    elements.generatePlanButton.textContent = "Crear otro menú";
    elements.planHint.hidden = false;
    renderTodayCard();
  }

  // Un menú de hace más de una semana ya no es «el de hoy».
  function renderTodayCard() {
    const today = (new Date().getDay() + 6) % 7;
    if (!state.plan || state.planOld) {
      elements.todayCard.innerHTML = '<div class="today-header"><h2>¿Qué comemos esta semana?</h2><a class="primary-button" href="#menu-semanal">Hacer el menú</a></div>';
      return;
    }
    const shown = state.shownDay ?? today;
    const dishes = state.plan.days[shown];
    elements.todayCard.innerHTML = `
      <div class="today-header">
        <h2>${shown === today ? "Hoy, " : ""}${shown === today ? MENU_DAYS[shown].toLowerCase() : MENU_DAYS[shown]}</h2>
        <a href="#menu-semanal">Cambiar el menú</a>
      </div>
      <div class="today-days" role="group" aria-label="Día de la semana">
        ${MENU_DAYS.map((day, index) => `<button type="button" data-show-day="${index}" aria-pressed="${index === shown}" aria-label="${day}"${index === today ? ' class="is-today"' : ""}>${day.slice(0, 3)}</button>`).join("")}
      </div>
      <div class="today-dishes">${dishes.map((recipe) => renderPlannerRecipe(recipe, dishLabel(recipe, dishes))).join("") || '<p class="day-empty">Sin nada pensado</p>'}</div>
    `;
  }

  const SUGGESTIONS = 4;

  function renderPlanSlot(recipe, day, position) {
    const label = dishLabel(recipe, state.plan.days[day]);
    return `
      <div class="plan-slot" data-day="${day}" data-position="${position}" data-drag="dish">
        <span class="plan-grip" aria-hidden="true">⠿</span>
        ${renderPlannerRecipe(recipe, label)}
        <button class="plan-change" type="button" data-plan-day="${day}" data-plan-position="${position}" aria-label="Cambiar ${escapeHtml(displayTitle(recipe.title))}, ${MENU_DAYS[day].toLowerCase()}">
          <span aria-hidden="true">✎</span>Cambiar
        </button>
      </div>
    `;
  }

  // Sugerencias de un tipo: sin repetir platos de la semana ni juntar dos arroces o pastas.
  function suggestionsFor(day, position, kind) {
    const used = new Set(state.plan.days.flat().map((recipe) => recipe.id));
    const others = state.plan.days[day].filter((_, index) => index !== position);
    const pool = state.recipes.filter((recipe) => kindOf(recipe) === kind && recipe.category !== "Sin clasificar" && recipe.type !== SAUCES && !used.has(recipe.id)
      && !(dishFamily(recipe) && others.some(dishFamily)));
    const source = elements.plannerSource.value;
    const trusted = pool.filter((recipe) => matchesPlannerSource(recipe, source));
    return [...randomOrder(trusted), ...randomOrder(pool.filter((recipe) => !trusted.includes(recipe)))];
  }

  function renderOption(recipe) {
    const marks = [recipe.type, recipe.menuCandidate ? "Habitual" : "", isFavorite(recipe.id) ? "★" : ""];
    return `
      <button class="plan-option" type="button" data-pick="${escapeHtml(recipe.id)}">
        ${thumbnail(recipe)}
        <span><strong>${escapeHtml(displayTitle(recipe.title))}</strong><small>${escapeHtml(compactList(marks).join(" · "))}</small></span>
      </button>
    `;
  }

  function renderDayChoices(current) {
    return MENU_DAYS.map((day, index) => (index === current ? "" : `<button type="button" data-swap="${index}">${day}</button>`)).join("");
  }

  function renderSuggestions() {
    const { queue, offset } = state.picker;
    const words = normalize(elements.planSearch.value).split(/\s+/).filter(Boolean);
    let list = queue.slice(offset, offset + SUGGESTIONS);
    if (words.length) {
      list = state.recipes
        .filter((recipe) => words.every((word) => normalize(recipe.title).includes(word)))
        .slice(0, 12);
    }
    elements.planOptions.innerHTML = list.map(renderOption).join("") || '<p class="plan-empty">No hay ninguna receta así.</p>';
    elements.planMore.hidden = words.length > 0 || queue.length <= SUGGESTIONS;
  }

  // Sin «position» se añade un plato; con ella, se cambia ese.
  function openPlanDialog(day, position = -1) {
    const dishes = state.plan.days[day];
    const recipe = dishes[position];
    const kinds = dishes.map(kindOf);
    const missing = ["Primeros", "Segundos", "Aperitivos"].find((kind) => !kinds.includes(kind)) || "Postres";
    state.picker = { day, position };
    elements.planDialogTitle.textContent = recipe ? `${MENU_DAYS[day]} · ${dishLabel(recipe, dishes)}` : `Añadir al ${MENU_DAYS[day].toLowerCase()}`;
    elements.planDialogCurrent.textContent = recipe ? `Ahora: ${displayTitle(recipe.title)}` : "";
    elements.planSwap.hidden = !recipe;
    elements.planRemove.hidden = !recipe;
    setPlanScope(false);
    elements.planDays.innerHTML = renderDayChoices(day);
    elements.planSearch.value = "";
    setPlanKind(recipe ? kindOf(recipe) : missing);
    elements.planDialog.showModal();
    elements.planDialog.scrollTop = 0;
  }

  function setPlanKind(kind) {
    Object.assign(state.picker, { kind, offset: 0, queue: suggestionsFor(state.picker.day, state.picker.position, kind) });
    elements.planKinds.innerHTML = Object.keys(KINDS).map((name) => `<button type="button" data-plan-kind="${name}" aria-pressed="${name === kind}">${name}</button>`).join("");
    renderSuggestions();
  }

  function setPlanScope(wholeDay) {
    state.picker.wholeDay = wholeDay;
    elements.planSwapTitle.textContent = wholeDay ? "O cambia el día entero por el…" : "O llévalo a otro día";
    elements.planScope.querySelectorAll("[data-scope]").forEach((button) => {
      button.setAttribute("aria-pressed", String((button.dataset.scope === "day") === wholeDay));
    });
  }

  function swapDays(day, target) {
    const { days } = state.plan;
    changePlan(() => {
      [days[day], days[target]] = [days[target], days[day]];
    }, `Cambiados el ${MENU_DAYS[day].toLowerCase()} y el ${MENU_DAYS[target].toLowerCase()}`);
  }

  // Encima de otro plato, se cambian; en otro día sin señalar plato, se lleva allí.
  function moveDish(from, to) {
    const { days } = state.plan;
    const recipe = days[from.day][from.position];
    const other = days[to.day][to.position];
    changePlan(() => {
      if (other) {
        days[from.day][from.position] = other;
        days[to.day][to.position] = recipe;
      } else {
        days[from.day].splice(from.position, 1);
        days[to.day].push(recipe);
      }
    }, other ? `Cambiados: ${displayTitle(recipe.title)} y ${displayTitle(other.title)}` : `${displayTitle(recipe.title)}, al ${MENU_DAYS[to.day].toLowerCase()}`);
  }

  // Todo cambio pasa por aquí: se guarda y se puede deshacer.
  function changePlan(change, message, action) {
    const before = { days: state.plan.days.map((dishes) => [...dishes]), edited: state.plan.edited };
    change();
    const days = state.plan.days.map(compactDishes);
    saveWeeklyPlan(days, true);
    renderWeeklyPlan(days, true);
    elements.planDialog.close();
    elements.plannerStatus.textContent = "Tu menú, con los cambios guardados.";
    showPlanToast(message, [
      ...(action ? [action] : []),
      ["Deshacer", () => {
        saveWeeklyPlan(before.days, before.edited);
        renderWeeklyPlan(before.days, before.edited);
      }],
    ]);
  }

  let planToastTimer = null;

  function showPlanToast(message, actions) {
    const box = elements.planToast;
    box.innerHTML = `<span>${escapeHtml(message)}</span>`;
    actions.forEach(([label, run]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        box.hidden = true;
        run();
      });
      box.append(button);
    });
    box.hidden = false;
    window.clearTimeout(planToastTimer);
    planToastTimer = window.setTimeout(() => {
      box.hidden = true;
    }, 7000);
  }

  function pickDish(recipe) {
    const { day, position } = state.picker;
    const dishes = state.plan.days[day];
    const others = dishes.filter((_, index) => index !== position);
    const extraMain = isWholeMeal(recipe) && others.some(isMain);
    const clash = dishFamily(recipe) && others.some(dishFamily);
    changePlan(() => {
      if (position < 0) {
        dishes.push(recipe);
      } else {
        dishes[position] = recipe;
      }
    }, `${displayTitle(recipe.title)}, el ${MENU_DAYS[day].toLowerCase()}${clash ? ". Ojo, ya hay otro plato de arroz, pasta o legumbre" : ""}`,
    extraMain ? ["Solo ese plato", () => {
      changePlan(() => {
        state.plan.days[day] = state.plan.days[day].filter((dish) => dish.id === recipe.id || !isMain(dish));
      }, `${displayTitle(recipe.title)}, de plato único`);
    }] : null);
  }

  function onPlanDialogClick(event) {
    // Tocar fuera de la ventana la cierra.
    if (event.target === elements.planDialog || event.target.closest("[data-plan-close]")) {
      elements.planDialog.close();
      return;
    }
    const { day, position, queue } = state.picker;
    const option = event.target.closest("[data-pick]");
    if (option) {
      pickDish(state.recipes.find((item) => item.id === option.dataset.pick));
      return;
    }
    const kind = event.target.closest("[data-plan-kind]");
    if (kind) {
      elements.planSearch.value = "";
      setPlanKind(kind.dataset.planKind);
      return;
    }
    const scope = event.target.closest("[data-scope]");
    if (scope) {
      setPlanScope(scope.dataset.scope === "day");
      return;
    }
    const swap = event.target.closest("[data-swap]");
    if (swap) {
      const target = Number(swap.dataset.swap);
      if (state.picker.wholeDay) {
        swapDays(day, target);
      } else {
        // Se cambia por el del mismo tipo; si ese día no lo hay, se añade.
        const kindThere = state.plan.days[target].findIndex((dish) => kindOf(dish) === kindOf(state.plan.days[day][position]));
        moveDish({ day, position }, { day: target, position: kindThere });
      }
      return;
    }
    if (event.target.closest("#plan-more")) {
      state.picker.offset = state.picker.offset + SUGGESTIONS < queue.length ? state.picker.offset + SUGGESTIONS : 0;
      renderSuggestions();
      return;
    }
    if (event.target.closest("#plan-remove")) {
      const recipe = state.plan.days[day][position];
      changePlan(() => state.plan.days[day].splice(position, 1), `Quitado: ${displayTitle(recipe.title)}`);
    }
  }

  function setupPlanEditing() {
    elements.weeklyPlan.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-plan-day]");
      if (button) {
        openPlanDialog(Number(button.dataset.planDay), Number(button.dataset.planPosition ?? -1));
      }
    });
    elements.planDialog.addEventListener("click", onPlanDialogClick);
    elements.planSearch.addEventListener("input", renderSuggestions);
    state.planDrag = window.RecetarioArrastrar.activar(elements.weeklyPlan, moveDish);
  }

  function describeWeeklyPlan(source, allowFallback, counts) {
    const { firstsEnough, secondsEnough, usedFallback } = counts;
    const status = [];
    if (!firstsEnough || !secondsEnough) {
      status.push(allowFallback
        ? "No hay recetas saladas suficientes para llenar la semana."
        : "Faltan platos para llenar la semana: marca más recetas como habituales o favoritas, o activa «Completar huecos».");
    } else {
      status.push(usedFallback ? "He rellenado los huecos con otras recetas saladas." : `Menú hecho con vuestras recetas ${sourceLabel(source)}.`);
    }
    elements.plannerStatus.textContent = status.join(" ");
  }

  function parseIngredientInput(value) {
    let chunks = value
      .split(/[,;]+|\s+y\s+/i)
      .map((item) => item.trim())
      .filter(Boolean);

    // Sin comas, las palabras sueltas son ingredientes distintos, salvo que juntas sean uno conocido.
    if (chunks.length <= 1 && !isKnownIngredient(value)) {
      const words = tokenizeIngredient(value);
      chunks = words.length > 1 ? words : chunks;
    }

    const labels = chunks
      .map((label) => ({
        raw: label,
        tokens: tokenizeIngredient(label),
      }))
      .filter((label) => label.tokens.length);
    const terms = new Set();

    labels.forEach((label) => {
      label.tokens.forEach((token) => terms.add(token));
    });

    return {
      labels,
      terms: [...terms],
    };
  }

  function isKnownIngredient(value) {
    const phrase = normalize(value).trim();
    return phrase.includes(" ") && state.recipes.some((recipe) => (recipe.ingredients || []).some((item) => normalize(item).includes(phrase)));
  }

  function singularize(word) {
    if (word.endsWith("s") && word.length > 4) {
      return word.slice(0, -1);
    }
    return word;
  }

  function tokenizeIngredient(value) {
    return normalize(value)
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/\b\d+([.,/]\d+)?\b/g, " ")
      .split(/[^a-z0-9]+/)
      .map((word) => singularize(word.trim()))
      .filter((word) => word.length > 2 && !STOPWORDS.has(word));
  }

  function tokenMatches(token, candidate) {
    return token === candidate || (token.length >= 5 && candidate.length >= 5 && (token.includes(candidate) || candidate.includes(token)));
  }

  function containsToken(tokens, token) {
    return tokens.some((candidate) => tokenMatches(token, candidate));
  }

  function labelWeight(label) {
    const importantTokens = label.tokens.filter((token) => !LOW_VALUE_INGREDIENTS.has(token));
    if (importantTokens.length >= 2) {
      return 3;
    }
    if (importantTokens.length === 1) {
      return 2;
    }
    return 0.45;
  }

  function labelMatchesTokens(label, tokens, mode = "strict") {
    const importantTokens = label.tokens.filter((token) => !LOW_VALUE_INGREDIENTS.has(token));
    const tokensToMatch = importantTokens.length ? importantTokens : label.tokens;

    if (!tokensToMatch.length) {
      return false;
    }

    if (mode === "loose" && importantTokens.length >= 2) {
      return tokensToMatch.some((token) => containsToken(tokens, token));
    }

    return tokensToMatch.every((token) => containsToken(tokens, token));
  }

  function splitIngredientLine(value) {
    return cleanIngredientName(value)
      .split(/[,;]+/)
      .map((item) => item.trim())
      .filter((item) => item.length > 2 && !/^https?:/i.test(item) && !/^(para\b|preparacion|ingredientes|como se elabora)/i.test(item));
  }

  function recipeIngredientParts(recipe) {
    return (recipe.ingredients || []).flatMap(splitIngredientLine);
  }

  const tokenCache = new WeakMap();

  function recipeTokens(recipe) {
    if (!tokenCache.has(recipe)) {
      const parts = recipeIngredientParts(recipe);
      tokenCache.set(recipe, {
        parts: parts
          .map((part) => ({ name: cleanIngredientName(part), tokens: tokenizeIngredient(part) }))
          .filter(({ tokens }) => tokens.length && !tokens.every((token) => PANTRY_WORDS.has(token))),
        ingredients: tokenizeIngredient(parts.join(" ")),
        title: tokenizeIngredient([recipe.title, recipe.type, ...(recipe.tags || [])].join(" ")),
      });
    }
    return tokenCache.get(recipe);
  }

  function recipeMatchesLabel(recipe, label) {
    const { ingredients: ingredientTokens, title: titleTokens } = recipeTokens(recipe);

    if (labelMatchesTokens(label, ingredientTokens)) {
      return "ingredients";
    }

    const isPorkLoin = label.tokens.includes("lomo") && label.tokens.includes("cerdo");
    const looksLikeMeatRecipe = recipe.type === "Carnes";
    if (isPorkLoin && looksLikeMeatRecipe && (containsToken(ingredientTokens, "lomo") || containsToken(titleTokens, "lomo"))) {
      return "ingredients";
    }

    if (labelWeight(label) >= 2 && labelMatchesTokens(label, titleTokens)) {
      return "title";
    }

    return "";
  }

  function cleanIngredientName(value) {
    return String(value || "")
      .replace(/\([^)]*\)/g, "")
      .replace(/^[\s\-*•·▪️]+/, "")
      .replace(/^\d+([.,/]\d+)?\s*/g, "")
      .replace(/\b(grs|gr|g|kg|ml|cl|dl|l|litro|litros|cucharada|cucharadas|cucharadita|cucharaditas|cda|cdas|taza|tazas|vaso|vasos|sobre|sobres)\b\.?/gi, "")
      .replace(/^\s*(de|del)\s+/i, "")
      .replace(/\s+/g, " ")
      .replace(/^[,.;:\s]+|[,.;:\s]+$/g, "")
      .trim();
  }

  function scoreRecipeByIngredients(recipe, parsed) {
    const matched = parsed.labels
      .map((label) => {
        const source = recipeMatchesLabel(recipe, label);
        return source ? { label: label.raw, weight: labelWeight(label), source } : null;
      })
      .filter(Boolean);
    const uniqueMatches = [...new Map(matched.map((item) => [normalize(item.label), item])).values()];
    const matchWeight = uniqueMatches.reduce((total, item) => total + item.weight, 0);
    const coverage = parsed.labels.length ? uniqueMatches.length / parsed.labels.length : 0;
    const hasStrongMatch = uniqueMatches.some((item) => item.weight >= 2);
    const missing = recipeTokens(recipe).parts
      .filter(({ tokens }) => !parsed.labels.some((label) => labelMatchesTokens(label, tokens, "loose")))
      .map(({ name }) => name);
    const weakOnlyPenalty = hasStrongMatch ? 0 : 12;
    const score =
      matchWeight * 14 +
      coverage * 10 +
      (coverage === 1 ? 8 : 0) +
      (coverage === 1 && !missing.length ? 6 : 0) -
      Math.min(missing.length, 10) * 1.2 +
      (recipe.menuCandidate || isFavorite(recipe.id) ? 3 : 0) -
      weakOnlyPenalty -
      (recipe.needsReview ? 2 : 0);

    return {
      recipe,
      score,
      coverage,
      hasStrongMatch,
      matches: uniqueMatches.map((item) => item.label),
      missing,
    };
  }

  function openHelper() {
    try {
      window.localStorage.setItem(HELPER_KEY, "1");
    } catch {
      // Sin almacenamiento: el globo volverá a salir.
    }
    elements.helperBubble.hidden = true;
    renderHelper();
    elements.helper.showModal();
  }

  function renderHelper() {
    const { selected, extra, kind } = state.helper;
    const names = state.helper.all ? COMMON_INGREDIENTS : COMMON_INGREDIENTS.filter((name, index) => index < 12 || selected.has(name));
    elements.helperChips.innerHTML = [...extra, ...names].map((name) => `
      <button type="button" data-ingredient="${escapeHtml(name)}" aria-pressed="${selected.has(name)}">${escapeHtml(name)}</button>
    `).join("") + `<button class="helper-more" type="button" data-helper-more>${state.helper.all ? "Menos" : "Más…"}</button>`;
    elements.helperKinds.querySelectorAll("[data-kind]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
    });
    renderHelperResults();
  }

  function helperPool() {
    return state.recipes.filter((recipe) => state.helper.kind === "Todas" || recipe.category === state.helper.kind || (state.helper.kind === "Salado" && recipe.category === "Tapas"));
  }

  function renderHelperResults() {
    const labels = [...state.helper.selected].map((raw) => ({ raw, tokens: tokenizeIngredient(raw) })).filter((label) => label.tokens.length);
    if (!labels.length) {
      elements.helperResults.innerHTML = "";
      return;
    }
    const results = helperPool()
      .map((recipe) => scoreRecipeByIngredients(recipe, { labels }))
      .filter(({ matches, hasStrongMatch }) => matches.length === labels.length || hasStrongMatch)
      .sort((left, right) => right.score - left.score || left.missing.length - right.missing.length)
      .slice(0, 12);
    elements.helperResults.innerHTML = results.length
      ? `<h3>Puedes hacer</h3>${results.map(renderHelperRecipe).join("")}`
      : "<p>No encuentro nada con esa mezcla. Prueba a quitar alguno.</p>";
  }

  function renderHelperRecipe({ recipe, matches, missing }) {
    const shown = missing
      .slice(0, 3)
      .map((name) => name.toLowerCase().replace(/^(un|una)\s+(par|cuarto|poco|trozo|trocito|chorro|chorrito|puñado|pizca)\s+(de\s+)+/, "").replace(/^(de|al)\s+/, "").replace(/\s+al gusto$/, ""))
      .join(", ");
    const rest = missing.length > 3 ? ` y ${missing.length - 3} más` : "";
    const lines = [
      matches.length < state.helper.selected.size ? `<small>Lleva ${escapeHtml(matches.join(", ").toLowerCase())}</small>` : "",
      missing.length ? `<small>Además: ${escapeHtml(shown + rest)}</small>` : "<small class=\"helper-all\">¡Lo tienes todo!</small>",
    ];
    return helperLink(recipe, lines.join(""));
  }

  function helperLink(recipe, details) {
    return `
      <a class="plan-option" href="#receta/${encodeURIComponent(recipe.id)}">
        ${thumbnail(recipe)}
        <span><strong>${escapeHtml(displayTitle(recipe.title))}</strong>${details}</span>
      </a>
    `;
  }

  // Al azar entre lo que se cocina en casa y, si no hay bastante, entre todo.
  function surprise() {
    const pool = helperPool();
    const known = pool.filter((recipe) => recipe.menuCandidate || isFavorite(recipe.id));
    const options = (known.length > 3 ? known : pool).filter((recipe) => recipe.id !== state.helper.last);
    const recipe = options[Math.floor(Math.random() * options.length)];
    if (!recipe) {
      return;
    }
    state.helper.last = recipe.id;
    state.helper.selected.clear();
    renderHelper();
    elements.helperResults.innerHTML = `<h3>¿Y si haces esto?</h3>${helperLink(recipe, `<small>${escapeHtml(recipe.type)}</small>`)}`;
  }

  function addHelperIngredients(text) {
    parseIngredientInput(text).labels.forEach(({ raw }) => {
      const clean = raw.replace(/^(tengo|hay|me quedan?|un poco de|algo de)\s+/i, "").trim();
      const known = [...COMMON_INGREDIENTS, ...state.helper.extra].find((name) => normalize(name) === normalize(clean));
      const name = known || clean.charAt(0).toUpperCase() + clean.slice(1);
      if (!known) {
        state.helper.extra.unshift(name);
      }
      state.helper.selected.add(name);
    });
    renderHelper();
  }

  function setupHelper() {
    state.helper = { selected: new Set(), extra: [], kind: "Todas", last: "" };
    elements.helperBall.addEventListener("click", openHelper);
    elements.helper.addEventListener("click", (event) => {
      if (event.target === elements.helper || event.target.closest("[data-helper-close]")) {
        elements.helper.close();
        return;
      }
      const chip = event.target.closest("[data-ingredient]");
      if (chip) {
        const { selected } = state.helper;
        const name = chip.dataset.ingredient;
        if (!selected.delete(name)) {
          selected.add(name);
        }
        chip.setAttribute("aria-pressed", String(selected.has(name)));
        renderHelperResults();
        return;
      }
      if (event.target.closest("[data-helper-more]")) {
        state.helper.all = !state.helper.all;
        renderHelper();
        return;
      }
      const kind = event.target.closest("[data-kind]");
      if (kind) {
        state.helper.kind = kind.dataset.kind;
        renderHelper();
        return;
      }
      if (event.target.closest("[data-helper-surprise]")) {
        surprise();
      }
    });
    elements.helperForm.addEventListener("submit", (event) => {
      event.preventDefault();
      addHelperIngredients(elements.helperInput.value);
      elements.helperInput.value = "";
    });
    // Hasta que se abre por primera vez, un globo cuenta para qué sirve.
    try {
      elements.helperBubble.hidden = Boolean(window.localStorage.getItem(HELPER_KEY));
    } catch {
      elements.helperBubble.hidden = true;
    }
  }

  function bindEvents() {
    elements.searchInput.addEventListener("input", (event) => {
      state.filters.search = event.target.value;
      state.listScrollY = 0;
      applyFilters();
    });

    elements.quickSelect.addEventListener("change", (event) => {
      state.filters.quick = event.target.value;
      state.listScrollY = 0;
      applyFilters();
    });

    elements.subcategorySelect.addEventListener("change", (event) => {
      state.filters.subcategory = event.target.value;
      state.filters.type = "Todas";
      state.listScrollY = 0;
      applyFilters();
    });

    elements.typeSelect.addEventListener("change", (event) => {
      state.filters.type = event.target.value;
      state.listScrollY = 0;
      applyFilters();
    });

    setupHelper();

    elements.generatePlanButton.addEventListener("click", generateWeeklyPlan);
    setupPlanEditing();

    document.addEventListener("click", (event) => {
      const habitual = event.target.closest("[data-habitual-id]");
      if (habitual) {
        event.preventDefault();
        const recipe = state.recipes.find((item) => item.id === habitual.dataset.habitualId);
        toggleHabitual(recipe);
        Sync?.toast(recipe.menuCandidate ? "Habitual: podrá salir en el menú semanal" : "Quitada de habituales", "ok", 2200);
        // Solo se repinta esa tarjeta o ese botón: reordenar la lista la haría saltar de sitio.
        const card = habitual.closest(".recipe-card");
        if (card) {
          card.outerHTML = renderCard(recipe);
        } else {
          habitual.outerHTML = habitualButton(recipe, "detail");
          // La lista (ahora oculta) también tiene que enterarse.
          applyFilters();
        }
        renderDailyRecipes();
        return;
      }

      const favorite = event.target.closest("[data-favorite-id]");
      if (favorite) {
        event.preventDefault();
        const id = favorite.dataset.favoriteId;
        toggleFavorite(id);
        Sync?.toast(isFavorite(id) ? "Guardada en favoritas" : "Quitada de favoritas", "ok", 2200);
        applyFilters();
        // En la ficha solo se cambia el botón: rehacerla apagaba el modo cocina y borraba los pasos marcados.
        if (!elements.detailView.hidden && favorite.classList.contains("detail-favorite")) {
          const recipe = state.recipes.find((item) => item.id === id);
          favorite.outerHTML = favoriteButton(recipe, "detail");
        }
        return;
      }

      const filter = event.target.closest("[data-filter-type]");
      if (filter) {
        const type = filter.dataset.filterType;
        state.filters[type] = filter.dataset.filterValue;
        state.listScrollY = 0;
        if (type === "category") {
          state.filters.subcategory = "Todas";
          state.filters.type = "Todas";
        }
        if (type === "subcategory") {
          state.filters.type = "Todas";
        }
        applyFilters();
        if (type === "quick") {
          renderQuickFilters();
          elements.recipeGrid.scrollIntoView({ block: "start" });
        }
        return;
      }

      // Se recuerda por dónde iba la lista al abrir cualquier receta (tarjeta, menú o asistente).
      if (event.target.closest('a[href^="#receta/"]') && !elements.listView.hidden) {
        state.listScrollY = window.scrollY;
        state.cameFromList = true;
        return;
      }

      if (event.target.closest("[data-back-to-list]")) {
        if (state.cameFromList) {
          window.history.back();
        } else {
          window.location.hash = "#listado";
        }
        return;
      }

      const cookingButton = event.target.closest("[data-cooking-mode]");
      if (cookingButton) {
        const active = !document.body.classList.contains("cooking-mode");
        setCookingMode(active);
        return;
      }

      const showDay = event.target.closest("[data-show-day]");
      if (showDay) {
        state.shownDay = Number(showDay.dataset.showDay);
        renderTodayCard();
        return;
      }

      if (event.target.closest("[data-clear-filters]")) {
        clearFilters();
        return;
      }

      if (event.target.closest("#filters-toggle")) {
        const open = elements.controls.classList.toggle("is-open");
        elements.filtersToggle.setAttribute("aria-expanded", String(open));
        renderList();
        return;
      }

      // Pulsar la sección en la que ya se está sube al principio.
      const nav = event.target.closest("[data-nav]");
      if (nav && nav.dataset.nav === state.view && elements.detailView.hidden) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // Cocinando, con las manos ocupadas, vale tocar en cualquier parte del paso.
      const step = event.target.closest(".cooking-mode .preparation-step");
      if (step && !event.target.closest("label")) {
        step.querySelector("[data-step-check]").click();
      }
    });

    document.addEventListener("change", (event) => {
      const stepCheck = event.target.closest("[data-step-check]");
      if (stepCheck) {
        stepCheck.closest(".preparation-step")?.classList.toggle("is-done", stepCheck.checked);
        updateCookingStep(stepCheck.checked);
      }
    });

    window.addEventListener("hashchange", route);
    // Al volver de otra aplicación hay que pedir otra vez que no se apague.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && document.body.classList.contains("cooking-mode")) {
        keepScreenOn(true);
      }
    });
  }

  function cacheElements() {
    elements.listView = qs("#list-view");
    elements.detailView = qs("#detail-view");
    elements.recipeGrid = qs("#recipe-grid");
    elements.emptyState = qs("#empty-state");
    elements.visibleCount = qs("#visible-count");
    elements.activeSummary = qs("#active-summary");
    elements.clearFilters = qs("#clear-filters");
    elements.controls = qs(".controls-band");
    elements.filtersToggle = qs("#filters-toggle");
    elements.todayCard = qs("#today-card");
    elements.dailyShell = qs("#daily-shell");
    elements.dailyStatus = qs("#daily-status");
    elements.dailyGrid = qs("#daily-grid");
    elements.searchInput = qs("#search-input");
    elements.quickSelect = qs("#quick-select");
    elements.categoryFilters = qs("#category-filters");
    elements.subcategorySelect = qs("#subcategory-select");
    elements.typeSelect = qs("#type-select");
    elements.helperBall = qs("#helper-ball");
    elements.helperBubble = qs("#helper-bubble");
    elements.helper = qs("#helper");
    elements.helperChips = qs("#helper-chips");
    elements.helperForm = qs("#helper-form");
    elements.helperInput = qs("#helper-input");
    elements.helperKinds = qs("#helper-kinds");
    elements.helperResults = qs("#helper-results");
    elements.plannerSource = qs("#planner-source");
    elements.plannerAllowFallback = qs("#planner-allow-fallback");
    elements.generatePlanButton = qs("#generate-plan-button");
    elements.plannerStatus = qs("#planner-status");
    elements.weeklyPlan = qs("#weekly-plan");
    elements.planDialog = qs("#plan-dialog");
    elements.planDialogTitle = qs("#plan-dialog-title");
    elements.planDialogCurrent = qs("#plan-dialog-current");
    elements.planOptions = qs("#plan-options");
    elements.planMore = qs("#plan-more");
    elements.planSearch = qs("#plan-search");
    elements.planScope = qs("#plan-scope");
    elements.planSwap = qs("#plan-swap");
    elements.planKinds = qs("#plan-kinds");
    elements.planToast = qs("#plan-toast");
    elements.planHint = qs("#plan-hint");
    elements.planSwapTitle = qs("#plan-swap-title");
    elements.planDays = qs("#plan-days");
    elements.planRemove = qs("#plan-remove");
  }

  function startApp() {
    try {
      cacheElements();
      setupMoreButton();
      bindEvents();
    } catch (error) {
      recover(error);
      return;
    }
    loadRecipes();
  }

  document.addEventListener("DOMContentLoaded", startApp);
})();

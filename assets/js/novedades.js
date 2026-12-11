(() => {
  "use strict";

  // Guía rápida de novedades: unas pocas tarjetas que explican qué hay de nuevo.
  // Sale una sola vez (justo después de la felicitación si es el cumpleaños).
  // Para volver a mostrarla a todo el mundo, sube el número de VERSION.
  const VERSION = "2026-12";
  const SEEN_KEY = "recetario_novedades_vistas";

  const SLIDES = [
    {
      icon: "✨",
      title: "La web estrena look",
      text: "Mismas recetas de siempre, con colores más cálidos, fotos más grandes y etiquetas por categoría. Todo está donde estaba, y ahora se entra directamente, sin contraseña.",
    },
    {
      icon: "✏️",
      title: "Ahora puedes editar tú",
      text: "Con «+ Receta» añades una receta nueva, y con «✏️ Editar receta» corriges cualquiera. Se guarda y se publica con un solo botón, sin mandar archivos a nadie.",
      target: ".header-actions a[href^='admin.html#nueva']",
    },
    {
      icon: "📷",
      title: "Fotos y favoritas",
      text: "Añade fotos desde el móvil: se reducen solas. Y marca con la ⭐ tus recetas favoritas para encontrarlas enseguida desde «Mostrar».",
    },
    {
      icon: "👩‍🍳",
      title: "Más cómodo en la cocina",
      text: "«Modo cocina» agranda la letra y deja tachar los pasos según avanzas. Cada receta se imprime limpia, y el botón ↑ te devuelve arriba en las listas largas.",
    },
  ];

  let root = null;
  let index = 0;

  function wasSeen() {
    try {
      return window.localStorage.getItem(SEEN_KEY) === VERSION;
    } catch (error) {
      return false;
    }
  }

  function markSeen() {
    try {
      window.localStorage.setItem(SEEN_KEY, VERSION);
    } catch (error) {
      // Sin almacenamiento: se volverá a mostrar en la próxima visita.
    }
  }

  function build() {
    const element = document.createElement("div");
    element.className = "tour";
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-modal", "true");
    element.setAttribute("aria-labelledby", "tour-title");
    element.innerHTML = `
      <div class="tour-ring" aria-hidden="true"></div>
      <section class="tour-card">
        <button class="tour-skip" type="button">Saltar</button>
        <div class="tour-icon" aria-hidden="true"></div>
        <p class="tour-step"></p>
        <h2 class="tour-title" id="tour-title"></h2>
        <p class="tour-text"></p>
        <div class="tour-dots" aria-hidden="true">${SLIDES.map(() => "<span></span>").join("")}</div>
        <div class="tour-actions">
          <button class="ghost-button tour-prev" type="button">Atrás</button>
          <button class="primary-button tour-next" type="button">Siguiente</button>
        </div>
      </section>
    `;
    return element;
  }

  function placeRing(selector) {
    const ring = root.querySelector(".tour-ring");
    const target = selector ? document.querySelector(selector) : null;
    const rect = target?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) {
      root.classList.remove("has-ring");
      return;
    }
    const pad = 6;
    Object.assign(ring.style, {
      left: `${rect.left - pad}px`,
      top: `${rect.top - pad}px`,
      width: `${rect.width + pad * 2}px`,
      height: `${rect.height + pad * 2}px`,
    });
    root.classList.add("has-ring");
  }

  function render() {
    const slide = SLIDES[index];
    const card = root.querySelector(".tour-card");
    card.classList.remove("is-changing");
    void card.offsetWidth; // reinicia la animación
    card.classList.add("is-changing");

    root.querySelector(".tour-icon").textContent = slide.icon;
    root.querySelector(".tour-step").textContent = `Novedad ${index + 1} de ${SLIDES.length}`;
    root.querySelector(".tour-title").textContent = slide.title;
    root.querySelector(".tour-text").textContent = slide.text;
    root.querySelectorAll(".tour-dots span").forEach((dot, i) => dot.classList.toggle("is-active", i === index));
    root.querySelector(".tour-prev").hidden = index === 0;
    root.querySelector(".tour-next").textContent = index === SLIDES.length - 1 ? "¡Entendido!" : "Siguiente";
    root.querySelector(".tour-skip").hidden = index === SLIDES.length - 1;
    placeRing(slide.target);
  }

  function go(step) {
    const next = index + step;
    if (next < 0) {
      return;
    }
    if (next >= SLIDES.length) {
      close();
      return;
    }
    index = next;
    render();
  }

  function onKeydown(event) {
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowRight") {
      go(1);
    } else if (event.key === "ArrowLeft") {
      go(-1);
    }
  }

  function close() {
    if (!root) {
      return;
    }
    const closing = root;
    root = null;
    markSeen();
    document.removeEventListener("keydown", onKeydown);
    window.removeEventListener("resize", onResize);
    document.body.classList.remove("tour-open");
    closing.classList.remove("is-visible");
    window.setTimeout(() => closing.remove(), 350);
  }

  function onResize() {
    if (root) {
      placeRing(SLIDES[index].target);
    }
  }

  function open() {
    if (root) {
      return;
    }
    index = 0;
    root = build();
    document.body.appendChild(root);
    document.body.classList.add("tour-open");
    root.querySelector(".tour-next").addEventListener("click", () => go(1));
    root.querySelector(".tour-prev").addEventListener("click", () => go(-1));
    root.querySelector(".tour-skip").addEventListener("click", close);
    document.addEventListener("keydown", onKeydown);
    window.addEventListener("resize", onResize);
    render();
    window.requestAnimationFrame(() => {
      root.classList.add("is-visible");
      root.querySelector(".tour-next").focus({ preventScroll: true });
    });
  }

  function maybeOpen() {
    if (!wasSeen()) {
      open();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-open-novedades]")) {
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "auto" });
        open();
      }
    });

    // Si hoy sale la felicitación, la guía aparece cuando se cierre; si no, enseguida.
    if (window.RecetarioSorpresa?.pending) {
      window.addEventListener("recetario:sorpresa-cerrada", () => window.setTimeout(maybeOpen, 700));
    } else {
      window.setTimeout(maybeOpen, 900);
    }
  });
})();

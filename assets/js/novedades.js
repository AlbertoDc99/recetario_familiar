(() => {
  "use strict";

  // Guía rápida de novedades: unas pocas tarjetas que explican qué hay de nuevo.
  // Sale una sola vez (después de la felicitación si es el cumpleaños) y se puede abrir
  // cuando se quiera con el botón ✨ de la cabecera, el enlace del pie o «Ver novedades».
  // Para volver a mostrarla a todo el mundo, sube el número de VERSION.
  const VERSION = "2026-12-b";
  const SEEN_KEY = "recetario_novedades_vistas";

  const SLIDES = [
    {
      icon: "🧭",
      title: "Todo más a mano",
      text: "Recetas, Favoritas, Menú y Nueva están ahora siempre a un toque.",
      tone: "sun",
      target: ".tab-bar, .header-actions", // la primera de la lista que se vea
    },
    {
      icon: "📅",
      title: "El menú, a tu gusto",
      text: "Cambia el plato que no te apetezca o arrástralo por ⠿ a otro día. En la portada verás qué toca hoy.",
      tone: "sea",
      target: ".tab-bar [data-nav='menu'], .header-actions [data-nav='menu']",
    },
    {
      icon: "🍴",
      title: "Tus platos de diario",
      text: "Pulsa los cubiertos en una receta y podrá salir en el menú de la semana.",
      tone: "berry",
    },
    {
      icon: "👩‍🍳",
      title: "Cocina paso a paso",
      text: "En modo cocina, toca un paso para tacharlo y se marca el siguiente. Así siempre sabes por dónde vas.",
      tone: "clay",
    },
  ];

  let root = null;
  let index = 0;
  let touchStartX = null;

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
        <div class="tour-hero">
          <button class="tour-skip" type="button">Saltar</button>
          <div class="tour-icon" aria-hidden="true"></div>
        </div>
        <div class="tour-body">
          <p class="tour-step"></p>
          <h2 class="tour-title" id="tour-title"></h2>
          <p class="tour-text"></p>
          <div class="tour-dots" aria-hidden="true">${SLIDES.map(() => "<span></span>").join("")}</div>
          <div class="tour-actions">
            <button class="tour-prev" type="button">Atrás</button>
            <button class="tour-next" type="button">Siguiente</button>
          </div>
        </div>
      </section>
    `;
    return element;
  }

  function placeRing(selector) {
    const ring = root.querySelector(".tour-ring");
    // Según la pantalla, el botón está arriba o en la barra de abajo: se señala el que se vea.
    const rect = (selector ? selector.split(", ").map((part) => document.querySelector(part)).filter(Boolean) : [])
      .map((element) => element.getBoundingClientRect())
      .find((box) => box.width && box.height);
    root.classList.toggle("ring-bottom", Boolean(rect) && rect.top > window.innerHeight / 2);
    if (!rect) {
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
    card.dataset.tone = slide.tone;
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

  let previousFocus = null;

  function onKeydown(event) {
    if (event.key === "Tab" && root) {
      const items = [...root.querySelectorAll("button:not([disabled]), a[href]")].filter((item) => item.offsetParent !== null);
      const at = items.indexOf(document.activeElement);
      const next = at < 0 ? 0 : (at + (event.shiftKey ? -1 : 1) + items.length) % items.length;
      event.preventDefault();
      items[next]?.focus();
    } else if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowRight") {
      go(1);
    } else if (event.key === "ArrowLeft") {
      go(-1);
    }
  }

  function onTouchStart(event) {
    touchStartX = event.touches[0].clientX;
  }

  // Deslizar el dedo a izquierda/derecha cambia de tarjeta.
  function onTouchEnd(event) {
    if (touchStartX === null) {
      return;
    }
    const delta = event.changedTouches[0].clientX - touchStartX;
    touchStartX = null;
    if (Math.abs(delta) > 50) {
      go(delta < 0 ? 1 : -1);
    }
  }

  function onResize() {
    if (root) {
      placeRing(SLIDES[index].target);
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
    previousFocus?.focus?.();
  }

  function open() {
    if (root) {
      return;
    }
    index = 0;
    previousFocus = document.activeElement;
    root = build();
    document.body.appendChild(root);
    document.body.classList.add("tour-open");
    root.querySelector(".tour-next").addEventListener("click", () => go(1));
    root.querySelector(".tour-prev").addEventListener("click", () => go(-1));
    root.querySelector(".tour-skip").addEventListener("click", close);
    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchend", onTouchEnd, { passive: true });
    document.addEventListener("keydown", onKeydown);
    window.addEventListener("resize", onResize);
    render();
    window.requestAnimationFrame(() => {
      root?.classList.add("is-visible");
      root?.querySelector(".tour-next").focus({ preventScroll: true });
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
        open();
      }
    });

    // Al cerrar la felicitación: con «Ver novedades» se abre siempre; con cualquier otra salida,
    // solo si todavía no se había visto.
    window.addEventListener("recetario:sorpresa-cerrada", (event) => {
      window.setTimeout(event.detail?.openGuide ? open : maybeOpen, 450);
    });

    // Si hoy no sale la felicitación, la guía sale sola (una vez) un momento después de cargar.
    if (!window.RecetarioSorpresa?.pending) {
      window.setTimeout(maybeOpen, 900);
    }
  });
})();

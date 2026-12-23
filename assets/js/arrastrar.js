// Arrastrar los platos del menú semanal, de uno en uno.
// Ratón: se arrastra sin más. Dedo: desde el asa ⠿ al momento, o dejando el dedo quieto sobre el plato.
(() => {
  "use strict";
  const HOLD_MS = 350;
  const SLOP = 10;
  const TOP_EDGE = 130; // la cabecera fija tapa la parte de arriba
  const BOTTOM_EDGE = 130; // y la barra de secciones, la de abajo

  function activar(container, onDrop) {
    let drag = null;
    let ignoreClickUntil = 0;

    // Otro plato (se cambian) o, si no se señala ninguno, el día entero (se lleva allí).
    function targetAt(x, y) {
      const element = document.elementFromPoint(x, y);
      const card = element?.closest(".day-card");
      if (!card || !container.contains(card) || Number(card.dataset.day) === drag.day) return null;
      return element.closest("[data-drag]") || card;
    }

    function mark(target) {
      if (drag.target === target) return;
      drag.target?.classList.remove("is-drop");
      target?.classList.add("is-drop");
      drag.target = target;
    }

    function follow() {
      drag.ghost.style.transform = `translate(${drag.x - drag.dx}px, ${drag.y - drag.dy}px)`;
      mark(targetAt(drag.x, drag.y));
    }

    // Al acercarse al borde la página se desplaza sola, para llegar a los días que no se ven.
    function scrollNearEdges() {
      if (!drag?.active) return;
      const step = drag.y < TOP_EDGE ? -14 : drag.y > window.innerHeight - BOTTOM_EDGE ? 14 : 0;
      if (step && drag.moved) {
        window.scrollBy({ top: step, behavior: "instant" });
        mark(targetAt(drag.x, drag.y));
      }
      drag.frame = window.requestAnimationFrame(scrollNearEdges);
    }

    function lift() {
      window.clearTimeout(drag.timer);
      const rect = drag.source.getBoundingClientRect();
      drag.active = true;
      drag.dx = drag.startX - rect.left;
      drag.dy = drag.startY - rect.top;
      drag.ghost = drag.source.cloneNode(true);
      drag.ghost.removeAttribute("data-drag");
      drag.ghost.classList.add("plan-ghost");
      drag.ghost.style.width = `${rect.width}px`;
      document.body.appendChild(drag.ghost);
      drag.source.classList.add("is-dragged");
      document.body.classList.add("is-dragging");
      follow();
      scrollNearEdges();
    }

    function finish(drop) {
      if (!drag) return;
      const { active, target, source, ghost, day, position } = drag;
      window.clearTimeout(drag.timer);
      window.cancelAnimationFrame(drag.frame);
      ghost?.remove();
      target?.classList.remove("is-drop");
      source.classList.remove("is-dragged");
      document.body.classList.remove("is-dragging");
      drag = null;
      if (!active) return;
      // Al soltar no se debe abrir la receta.
      ignoreClickUntil = Date.now() + 400;
      if (drop && target) onDrop({ day, position }, { day: Number(target.dataset.day), position: Number(target.dataset.position ?? -1) });
    }

    container.addEventListener("pointerdown", (event) => {
      const source = event.target.closest("[data-drag]");
      if (!source || event.button > 0 || event.target.closest("button")) return;
      finish(false);
      drag = {
        source,
        day: Number(source.dataset.day),
        position: Number(source.dataset.position),
        pointer: event.pointerId,
        touch: event.pointerType !== "mouse",
        handle: Boolean(event.target.closest(".plan-grip")),
        startX: event.clientX,
        startY: event.clientY,
        x: event.clientX,
        y: event.clientY,
        active: false,
        moved: false,
      };
      if (drag.touch && !drag.handle) drag.timer = window.setTimeout(lift, HOLD_MS);
    });

    window.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.pointer) return;
      drag.x = event.clientX;
      drag.y = event.clientY;
      const far = Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > SLOP;
      if (far) drag.moved = true;
      if (drag.active) follow();
      else if (!far) return;
      else if (drag.touch && !drag.handle) finish(false); // está desplazando la página
      else lift();
    });
    window.addEventListener("pointerup", (event) => {
      if (event.pointerId === drag?.pointer) finish(true);
    });
    window.addEventListener("pointercancel", (event) => {
      if (event.pointerId === drag?.pointer) finish(false);
    });
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") finish(false);
    });
    // Mientras se arrastra con el dedo, la página no se desplaza.
    document.addEventListener("touchmove", (event) => {
      if (drag && (drag.active || drag.handle)) event.preventDefault();
    }, { passive: false });
    container.addEventListener("click", (event) => {
      if (Date.now() < ignoreClickUntil && event.target.closest("a")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    container.addEventListener("dragstart", (event) => event.preventDefault());
    container.addEventListener("contextmenu", (event) => {
      if (drag?.touch) event.preventDefault();
    });

    return { cancelar: () => finish(false) };
  }

  window.RecetarioArrastrar = { activar };
})();

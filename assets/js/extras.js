(() => {
  "use strict";

  // Botón flotante para volver arriba en listados largos.
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector("#to-top");
    if (!button) {
      return;
    }

    const update = () => {
      button.classList.toggle("is-shown", window.scrollY > 700);
    };

    window.addEventListener("scroll", update, { passive: true });
    button.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    update();
  });
})();

(() => {
  "use strict";

  // Sorpresa de cumpleaños: aparece sola cada 11 de diciembre, hasta MAX_AUTO_SHOWS veces por dispositivo
  // y año. Después sigue el botón 🎉 de la cabecera (ese día), y también se puede ver con ?sorpresa.
  const BIRTHDAY_MONTH = 11; // diciembre (los meses empiezan en 0)
  const BIRTHDAY_DAY = 11;
  const MAX_AUTO_SHOWS = 3;
  const PHOTO_SRC = "assets/img/sorpresa.jpg";
  const COLORS = ["#a85f3d", "#e0a526", "#66724a", "#d9577a", "#3f8f9b", "#fffdf8", "#f2c14e", "#8e5fb0"];

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const now = new Date();
  const isBirthday = now.getMonth() === BIRTHDAY_MONTH && now.getDate() === BIRTHDAY_DAY;
  const forced = new URLSearchParams(window.location.search).has("sorpresa");

  const COUNT_KEY = `recetario_sorpresa_veces_${now.getFullYear()}`;

  function autoShowsSoFar() {
    try {
      return Number.parseInt(window.localStorage.getItem(COUNT_KEY) || "0", 10) || 0;
    } catch (error) {
      return 0;
    }
  }

  function countAutoShow() {
    try {
      window.localStorage.setItem(COUNT_KEY, String(autoShowsSoFar() + 1));
    } catch (error) {
      // Sin almacenamiento no se puede contar: saldrá siempre ese día.
    }
  }

  const autoShow = isBirthday && autoShowsSoFar() < MAX_AUTO_SHOWS;

  let overlay = null;

  // Para que la guía de novedades sepa que tiene que esperar a que se cierre la felicitación.
  window.RecetarioSorpresa = { pending: autoShow || forced };

  // ---------- Confeti (canvas propio, sin librerías) ----------
  const confetti = {
    canvas: null,
    ctx: null,
    particles: [],
    running: false,
    rainRate: 0,
    width: 0,
    height: 0,
  };

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    confetti.width = window.innerWidth;
    confetti.height = window.innerHeight;
    confetti.canvas.width = confetti.width * ratio;
    confetti.canvas.height = confetti.height * ratio;
    confetti.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function ensureCanvas() {
    if (confetti.canvas) {
      return;
    }
    confetti.canvas = document.createElement("canvas");
    confetti.canvas.className = "surprise-confetti";
    confetti.canvas.setAttribute("aria-hidden", "true");
    confetti.ctx = confetti.canvas.getContext("2d");
    document.body.appendChild(confetti.canvas);
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
  }

  function makeParticle(x, y, angle, speed) {
    const round = Math.random() < 0.25;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 6 + Math.random() * 7,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      round,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.35,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.05 + Math.random() * 0.08,
      life: 0,
    };
  }

  function burst(x, y, count, spread = Math.PI * 2, direction = -Math.PI / 2, power = 13) {
    ensureCanvas();
    const total = reducedMotion ? Math.round(count / 4) : count;
    for (let i = 0; i < total; i += 1) {
      const angle = direction + (Math.random() - 0.5) * spread;
      const speed = power * (0.35 + Math.random() * 0.85);
      confetti.particles.push(makeParticle(x, y, angle, speed));
    }
    startLoop();
  }

  function rain(amount) {
    ensureCanvas();
    for (let i = 0; i < amount; i += 1) {
      const particle = makeParticle(
        Math.random() * confetti.width,
        -12,
        Math.PI / 2 + (Math.random() - 0.5) * 0.6,
        1 + Math.random() * 2.5,
      );
      confetti.particles.push(particle);
    }
  }

  function startLoop() {
    if (confetti.running) {
      return;
    }
    confetti.running = true;
    window.requestAnimationFrame(tick);
  }

  function tick() {
    const { ctx, particles } = confetti;
    ctx.clearRect(0, 0, confetti.width, confetti.height);

    if (confetti.rainRate > 0 && !reducedMotion) {
      const whole = Math.floor(confetti.rainRate);
      rain(whole + (Math.random() < confetti.rainRate - whole ? 1 : 0));
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life += 1;
      p.vx *= 0.985;
      p.vy = Math.min(p.vy * 0.992 + 0.22, 6.5);
      p.wobble += p.wobbleSpeed;
      p.x += p.vx + Math.sin(p.wobble) * 0.9;
      p.y += p.vy;
      p.rotation += p.spin;

      if (p.y > confetti.height + 30) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      // El "giro" en 3D del confeti: se aplasta y se estira al ondear.
      ctx.scale(1, Math.max(0.25, Math.abs(Math.cos(p.wobble))));
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      ctx.restore();
    }

    if (particles.length || confetti.rainRate > 0) {
      window.requestAnimationFrame(tick);
    } else {
      confetti.running = false;
      ctx.clearRect(0, 0, confetti.width, confetti.height);
    }
  }

  function celebrate() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    // Dos cañones de confeti desde las esquinas de abajo.
    burst(w * 0.04, h * 0.95, 130, 0.9, -Math.PI / 2 + 0.55, 24);
    burst(w * 0.96, h * 0.95, 130, 0.9, -Math.PI / 2 - 0.55, 24);
    window.setTimeout(() => burst(w / 2, h * 0.4, 150, Math.PI * 2, -Math.PI / 2, 15), 700);
    window.setTimeout(() => burst(w * 0.15, h * 0.7, 90, 1.2, -Math.PI / 2 + 0.4, 20), 1500);
    window.setTimeout(() => burst(w * 0.85, h * 0.7, 90, 1.2, -Math.PI / 2 - 0.4, 20), 1500);

    // Lluvia suave mientras se ve la felicitación.
    confetti.rainRate = 1.4;
    window.setTimeout(() => {
      if (overlay) {
        confetti.rainRate = 0.5;
      }
    }, 6000);
  }

  // ---------- Felicitación ----------
  function titleLetters(text) {
    let index = 0;
    return text
      .split(" ")
      .map((word) => {
        const letters = [...word]
          .map((char) => {
            index += 1;
            return `<span class="surprise-letter" style="--i:${index}">${char}</span>`;
          })
          .join("");
        index += 1;
        return `<span class="surprise-word">${letters}</span>`;
      })
      .join(" ");
  }

  function buildOverlay() {
    const balloons = Array.from({ length: 9 }, (_, i) => `<span class="surprise-balloon b${i + 1}"></span>`).join("");
    const element = document.createElement("div");
    element.className = "surprise";
    element.setAttribute("role", "dialog");
    element.setAttribute("aria-modal", "true");
    element.setAttribute("aria-labelledby", "surprise-title");
    element.innerHTML = `
      <div class="surprise-balloons" aria-hidden="true">${balloons}</div>
      <div class="surprise-stage">
        <h2 class="surprise-title" id="surprise-title" aria-label="¡Feliz cumpleaños mamá!">
          <span aria-hidden="true">${titleLetters("¡Feliz cumpleaños mamá!")}</span>
        </h2>
        <figure class="surprise-photo">
          <img src="${PHOTO_SRC}" alt="Toda la familia felicitando con una tarta de chocolate decorada con lacasitos">
          <figcaption>Con todo nuestro cariño</figcaption>
        </figure>
        <p class="surprise-message">Gracias por cada receta, por cada comida en familia y por hacer de casa el mejor sitio del mundo. Te queremos mucho.</p>
        <div class="surprise-actions">
          <button class="surprise-news" type="button">Ver novedades <span aria-hidden="true">✨</span></button>
          <button class="surprise-skip" type="button">Ir directamente al recetario</button>
        </div>
      </div>
    `;
    return element;
  }

  function onKeydown(event) {
    if (event.key === "Escape") {
      closeSurprise(false);
    }
  }

  function closeSurprise(openGuide = false) {
    if (!overlay) {
      return;
    }
    const closing = overlay;
    overlay = null;
    document.removeEventListener("keydown", onKeydown);
    document.body.classList.remove("surprise-open");
    closing.classList.add("is-closing");
    confetti.rainRate = 0;
    burst(window.innerWidth / 2, window.innerHeight * 0.55, 160, Math.PI * 2, -Math.PI / 2, 16);
    window.setTimeout(() => closing.remove(), 650);
    window.dispatchEvent(new CustomEvent("recetario:sorpresa-cerrada", { detail: { openGuide } }));
  }

  function showSurprise() {
    if (overlay) {
      return;
    }
    overlay = buildOverlay();
    document.body.appendChild(overlay);
    document.body.classList.add("surprise-open");
    document.addEventListener("keydown", onKeydown);

    const newsButton = overlay.querySelector(".surprise-news");
    newsButton.addEventListener("click", () => closeSurprise(true));
    overlay.querySelector(".surprise-skip").addEventListener("click", () => closeSurprise(false));
    // Tocar en cualquier parte lanza un poco más de confeti.
    overlay.addEventListener("pointerdown", (event) => {
      if (event.target.closest(".surprise-actions")) {
        return;
      }
      burst(event.clientX, event.clientY, 60, Math.PI * 2, -Math.PI / 2, 10);
    });

    const shown = overlay;
    window.requestAnimationFrame(() => {
      if (!overlay || overlay !== shown) {
        return;
      }
      overlay.classList.add("is-visible");
      newsButton.focus({ preventScroll: true });
    });
    celebrate();
  }

  function showWhenPhotoReady() {
    // Esperamos a que la foto cargue para que la aparición salga limpia.
    const photo = new Image();
    let done = false;
    const go = () => {
      if (!done) {
        done = true;
        showSurprise();
      }
    };
    photo.onload = go;
    photo.onerror = go;
    photo.src = PHOTO_SRC;
    window.setTimeout(go, 2500);
  }

  function addReplayButton() {
    const actions = document.querySelector(".header-actions");
    if (!actions || actions.querySelector(".party-button")) {
      return;
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ghost-button party-button";
    button.setAttribute("aria-label", "Ver la sorpresa de cumpleaños otra vez");
    button.title = "Ver la sorpresa otra vez";
    button.textContent = "🎉";
    button.addEventListener("click", showSurprise);
    actions.prepend(button);
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!isBirthday && !forced) {
      return;
    }
    if (isBirthday) {
      addReplayButton();
    }
    if (forced || autoShow) {
      if (!forced) {
        countAutoShow();
      }
      showWhenPhotoReady();
    }
  });
})();

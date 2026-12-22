(() => {
  "use strict";

  // Publicación directa: guarda cambios en el repositorio de GitHub desde el navegador,
  // sin descargar archivos ni pasar por nadie. Necesita un "token" (llave) de acceso
  // limitado a este repositorio, que se instala una sola vez en cada dispositivo
  // (ver docs/conectar-publicacion.md).
  const OWNER = "AlbertoDc99";
  const REPO = "recetario_familiar";
  const BRANCH = "main";
  const TOKEN_KEY = "recetario_sync_token_v1";
  const API_KEY = "recetario_sync_api"; // solo para pruebas locales
  const MAGIC_PREFIX = "#conectar=";

  function apiBase() {
    return (window.localStorage.getItem(API_KEY) || "https://api.github.com").replace(/\/$/, "");
  }

  function getToken() {
    try {
      return window.localStorage.getItem(TOKEN_KEY) || "";
    } catch (error) {
      return "";
    }
  }

  function isConnected() {
    return Boolean(getToken());
  }

  // ---------- Avisos en pantalla ----------
  let toastTimer = null;

  function toast(text, kind = "ok", ms = kind === "error" ? 10000 : 6000) {
    let box = document.querySelector("#sync-toast");
    if (!box) {
      box = document.createElement("div");
      box.id = "sync-toast";
      box.className = "toast";
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      document.body.appendChild(box);
    }
    box.textContent = text;
    box.className = `toast is-${kind} is-shown`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => box.classList.remove("is-shown"), ms);
  }

  // ---------- Llamadas a la API de GitHub ----------
  async function request(method, path, body, token = getToken()) {
    const response = await fetch(`${apiBase()}/repos/${OWNER}/${REPO}${path}`, {
      method,
      cache: "no-store",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok) {
      const error = new Error(`GitHub ${response.status}`);
      error.status = response.status;
      try {
        error.detail = (await response.json()).message;
      } catch (parseError) {
        error.detail = "";
      }
      if (response.status === 401) {
        window.dispatchEvent(new CustomEvent("recetario:sync-expired"));
      }
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }

  function encodePath(path) {
    return path.split("/").map(encodeURIComponent).join("/");
  }

  function textToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return window.btoa(binary);
  }

  function base64ToText(base64) {
    const binary = window.atob(base64.replace(/\s/g, ""));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  async function getMeta(path) {
    try {
      return await request("GET", `/contents/${encodePath(path)}?ref=${BRANCH}`);
    } catch (error) {
      if (error.status === 404) {
        return null;
      }
      throw error;
    }
  }

  // Lee un JSON del repositorio (siempre la última versión). Devuelve { data, sha } o null si no existe.
  async function readJson(path) {
    const meta = await getMeta(path);
    if (!meta) {
      return null;
    }
    const blob = await request("GET", `/git/blobs/${meta.sha}`);
    return { data: JSON.parse(base64ToText(blob.content)), sha: meta.sha };
  }

  async function putFile(path, base64, message, sha) {
    const result = await request("PUT", `/contents/${encodePath(path)}`, {
      message,
      content: base64,
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    });
    return { sha: result.content.sha };
  }

  // Sube un archivo binario (foto) nuevo. Si ya existe con ese nombre, no hace nada.
  async function putBinary(path, base64, message) {
    try {
      return await putFile(path, base64, message);
    } catch (error) {
      // 422: ya hay un archivo con ese nombre. Solo vale si de verdad está subido.
      if (error.status === 422 && (await getMeta(path))) {
        return { sha: "" };
      }
      throw error;
    }
  }

  // Lee, transforma y vuelve a escribir un JSON. Si alguien lo cambió mientras tanto, lo reintenta
  // sobre la versión más reciente, así nunca se pisan cambios de otra persona.
  async function updateJson(path, mutate, message, attempts = 3) {
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      const current = await readJson(path);
      const next = mutate(current ? current.data : null);
      try {
        const result = await putFile(path, textToBase64(`${JSON.stringify(next, null, 2)}\n`), message, current?.sha);
        return { data: next, sha: result.sha };
      } catch (error) {
        const conflict = error.status === 409 || error.status === 422;
        if (!conflict || attempt === attempts) {
          throw error;
        }
      }
    }
    return null;
  }

  // ---------- Conexión ----------
  async function connect(token) {
    const clean = String(token || "").trim();
    if (!clean) {
      throw new Error("Falta la llave de acceso.");
    }
    let repo;
    try {
      repo = await request("GET", "", null, clean);
    } catch (error) {
      if (error.status === 401 || error.status === 403 || error.status === 404) {
        throw new Error("GitHub no acepta esa llave. Puede estar mal copiada o haber caducado.");
      }
      throw new Error("No se pudo contactar con GitHub. Revisa la conexión a internet.");
    }
    if (!repo?.permissions?.push) {
      throw new Error("La llave es válida, pero no tiene permiso para modificar el recetario (Contents: Read and write).");
    }
    window.localStorage.setItem(TOKEN_KEY, clean);
    window.dispatchEvent(new CustomEvent("recetario:sync-connected"));
  }

  function disconnect() {
    window.localStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new CustomEvent("recetario:sync-disconnected"));
  }

  // Enlace de activación: https://…/admin.html#conectar=LLAVE
  // Se lee, se guarda en el dispositivo y se borra de la dirección enseguida.
  async function captureMagicLink() {
    if (!window.location.hash.startsWith(MAGIC_PREFIX)) {
      return;
    }
    const token = decodeURIComponent(window.location.hash.slice(MAGIC_PREFIX.length));
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    try {
      await connect(token);
      toast("✅ Listo: la publicación automática está activada en este dispositivo.");
    } catch (error) {
      toast(error.message, "error");
    }
  }

  window.RecetarioSync = {
    isConnected,
    connect,
    disconnect,
    readJson,
    updateJson,
    putBinary,
    toast,
    textToBase64,
  };

  // Debe ir antes de que main.js/admin.js lean la dirección (#...).
  captureMagicLink();
  window.addEventListener("hashchange", captureMagicLink);
})();

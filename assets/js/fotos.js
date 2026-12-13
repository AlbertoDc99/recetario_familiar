// Fotos añadidas pero aún sin publicar: se guardan en el navegador para que no se pierdan al recargar.
(() => {
  "use strict";
  let apertura = null;

  function abrir() {
    apertura ||= new Promise((resolve, reject) => {
      const peticion = window.indexedDB.open("recetario_fotos", 1);
      peticion.onupgradeneeded = () => peticion.result.createObjectStore("fotos");
      peticion.onsuccess = () => resolve(peticion.result);
      peticion.onerror = () => reject(peticion.error);
    });
    return apertura;
  }

  async function operar(modo, accion) {
    try {
      const db = await abrir();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction("fotos", modo);
        const resultado = accion(tx.objectStore("fotos"));
        tx.oncomplete = () => resolve(resultado?.result ?? true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (error) {
      return false; // Sin almacén (modo privado, sin espacio): las fotos viven solo mientras la página.
    }
  }

  window.RecetarioFotos = {
    guardar: (ruta, base64) => operar("readwrite", (s) => s.put(base64, ruta)),
    borrar: (ruta) => operar("readwrite", (s) => s.delete(ruta)),
    async todas() {
      const rutas = await operar("readonly", (s) => s.getAllKeys());
      const datos = await operar("readonly", (s) => s.getAll());
      return Array.isArray(rutas) && Array.isArray(datos) ? rutas.map((ruta, i) => [ruta, datos[i]]) : [];
    },
  };
})();

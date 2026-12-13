// Reglas comunes de formato de las recetas. Lo usan la web, el editor y las herramientas de revisión.
(function (global) {
  "use strict";

  // Qué subcategorías tiene cada categoría y qué tipos cada subcategoría.
  const DULCES = [
    "Bizcochos", "Tartas y pasteles", "Galletas", "Flanes y natillas", "Cremas y mousses", "Helados",
    "Magdalenas y muffins", "Brownies y chocolate", "Masas dulces", "Postres de fruta", "Bebidas dulces",
    "Reposteria frita",
  ];
  const TAXONOMIA = {
    Salado: {
      Primeros: [
        "Sopas y cremas", "Arroces", "Pasta", "Legumbres", "Verduras y hortalizas", "Ensaladas",
        "Guisos y potajes", "Huevos y tortillas", "Salsas y bases",
      ],
      Segundos: ["Pollo y aves", "Carnes", "Albondigas y rellenos", "Pescados", "Mariscos", "Asados"],
    },
    Dulce: { Sencillos: DULCES, Elaborados: DULCES },
    Tapas: { Tapas: ["Canapes", "Croquetas y fritos", "Montaditos y pinchos", "Aperitivos"] },
  };
  const SIN = "Sin clasificar";

  function subcategoriasDe(categoria) {
    return [...Object.keys(TAXONOMIA[categoria] || {}), SIN];
  }

  function tiposDe(categoria, subcategoria) {
    const grupos = TAXONOMIA[categoria] || {};
    const lista = grupos[subcategoria] || Object.values(grupos).flat();
    return [...new Set(lista), SIN];
  }

  // Quita numeritos en emoji, dibujos, viñetas y numeración escrita a mano: la web ya numera sola.
  function limpiarLinea(linea) {
    return String(linea ?? "")
      .replace(/(?:[0-9#*]\uFE0F?\u20E3|\u{1F51F})/gu, " ")
      .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0E\uFE0F\u200D\u20E3]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^(?:[•·▪●◦*]+\s*|[-–—]+(?:\s+|(?=[^\d\s])))/u, "")
      .replace(/^(?:paso\s+)?\d{1,2}\s*(?:[.)]|-(?=\s))\s*(?=[^\d\s])/iu, "")
      .trim();
  }

  function limpiarLineas(lineas) {
    return (lineas || []).map(limpiarLinea).filter(Boolean);
  }

  const api = { TAXONOMIA, subcategoriasDe, tiposDe, limpiarLinea, limpiarLineas };
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.RecetarioFormato = api;
  }
})(typeof window !== "undefined" ? window : globalThis);

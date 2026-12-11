# Publicar desde la web (sin descargar ni mandar archivos)

Con esto, cuando alguien de la familia pulsa **«Guardar y publicar»** en el editor (`admin.html`), el cambio se guarda directamente en GitHub y aparece en la web en 1 o 2 minutos. Las fotos nuevas se reducen y se suben solas. Las **favoritas** también se guardan y se sincronizan entre los dispositivos conectados.

Solo hay que hacerlo **una vez por dispositivo**, y lo hace Alberto (hace falta su cuenta de GitHub).

## 1. Crear la llave de acceso (una vez)

1. Entra en <https://github.com/settings/personal-access-tokens/new> (cuenta `AlbertoDc99`).
2. **Token name**: `Recetario - publicar desde la web`.
3. **Expiration**: la más larga que permita (1 año). Cuando caduque, se repite este paso.
4. **Repository access** → *Only select repositories* → `recetario_familiar`.
5. **Permissions** → *Repository permissions* → **Contents: Read and write**. (Lo demás se queda en *No access*; *Metadata: Read* se añade solo.)
6. **Generate token** y copia el texto que empieza por `github_pat_...` (solo se ve una vez).

La llave solo puede leer y modificar archivos de ese repositorio: no puede tocar otros repositorios ni la cuenta.

## 2. Activarla en el móvil/ordenador de tu madre

Manda por WhatsApp (o similar) este enlace **cambiando `LLAVE` por el texto copiado**:

```text
https://albertodc99.github.io/recetario_familiar/admin.html#conectar=LLAVE
```

Al abrirlo, la página guarda la llave en ese dispositivo, borra la llave de la dirección y muestra «Listo: la publicación automática está activada». Después conviene **borrar el mensaje** del chat.

Si prefieres hacerlo a mano: abre `admin.html`, despliega «Activar la publicación automática» y pega la llave.

Hay que repetirlo en cada dispositivo (móvil, tablet, ordenador). Se puede usar la misma llave en todos.

## Cómo se usa (para la familia)

- **Añadir una receta:** botón «＋ Receta» de la cabecera. Título, ingredientes (uno por línea), pasos (uno por línea), fotos con «📷 Añadir fotos» y **Guardar y publicar**.
- **Editar una receta:** en la receta, botón «✏️ Editar receta».
- **Eliminar:** botón «Eliminar» del editor.
- **Favoritas:** la estrella de cada receta; se sincronizan solas.

Si se va internet al publicar, los cambios quedan guardados en el navegador y aparece el botón **«Publicar ahora»**.

## Problemas habituales

| Síntoma | Causa y solución |
|---|---|
| «La conexión con GitHub ha caducado» | La llave caducó o se borró. Crear otra (paso 1) y mandar el enlace de nuevo. |
| «GitHub no acepta esa llave» | Mal copiada. Revisar que no falten caracteres o espacios. |
| «Tiene permiso, pero no puede modificar…» | Falta el permiso *Contents: Read and write* o el repositorio no está seleccionado. |
| Los cambios no aparecen | Esperar 1 o 2 minutos y recargar con Ctrl+F5. |

## Desactivar o revocar

- En un dispositivo: editor → «Más opciones» → «Desactivar publicación en este dispositivo».
- En todos a la vez: borrar el token en <https://github.com/settings/personal-access-tokens>.

## Cómo funciona por dentro

`assets/js/sync.js` habla con la API de GitHub desde el navegador y escribe `assets/data/recipes.json`, las fotos en `assets/img/recetas/` y `assets/data/favoritos.json`. Antes de escribir vuelve a leer la última versión y aplica solo los cambios de esa sesión, de modo que si se edita a la vez desde `git` no se pisan cambios. La llave se guarda en el `localStorage` del dispositivo, nunca en el repositorio.

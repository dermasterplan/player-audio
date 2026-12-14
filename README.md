# Resumime esto

Pegá un texto (o compartilo desde otra app), resumilo con IA y escuchalo en voz alta: el resumen o el texto completo. Tiene modo día y modo noche, recuerda dónde quedó la lectura y manda el resumen por WhatsApp.

## Archivos

| Archivo | Qué hace |
|---|---|
| `index.html` | Pantallas y estilos (día / noche) |
| `app.js` | Lógica de la app: resumen, reproductor, historial, ajustes |
| `api.js` | **El enchufe de proveedores.** Acá se cambia de dónde salen el resumen y la voz |
| `manifest.webmanifest` | Hace que se instale como app y aparezca en "Compartir" de Android |
| `sw.js` | Guarda la app para que abra rápido y sin conexión |
| `icons/` | Íconos de la app |

## Publicarla en GitHub Pages

1. Creá un repo nuevo en GitHub (por ejemplo `resumime`). Puede ser público.
2. Subí todos los archivos respetando la carpeta `icons/` (Add file → Upload files, arrastrás todo).
3. En el repo: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save**.
4. En uno o dos minutos queda en `https://TU-USUARIO.github.io/resumime/`.
5. Abrila en el celular:
   - **Android (Chrome):** menú ⋮ → *Instalar app*. Después aparece en el menú *Compartir* de otras apps.
   - **iPhone (Safari):** botón compartir → *Agregar a inicio*.

## Configuración inicial

En la app, tocá ⚙ (arriba a la izquierda):

- **Clave de la API de Claude:** creala en [console.anthropic.com](https://console.anthropic.com/settings/keys) y poné un límite de gasto mensual bajo. Queda guardada solo en tu dispositivo, nunca en GitHub.
- **Voz:** elegí una voz en español (si tu celular tiene una de Argentina, va por defecto).

## Cómo funciona hoy (fase 1)

- **Resumen:** API de Claude (`claude-haiku-5-5`) llamada directo desde el navegador con tu clave. Sirve para uso personal; para compartir la app con otros, pasá a la fase 2.
- **Voz:** la del navegador (Web Speech API). Gratis y sin clave, pero suele cortarse con la pantalla bloqueada y no genera archivo de audio. La app recuerda la frase donde quedó.
- **Links:** todavía no se abren; se pega el texto. Se resuelve con el Worker.

## Próximos pasos (fase 2)

1. **Cloudflare Worker** que guarde las claves, haga el resumen y abra los links. Después se pega su URL en `config.workerUrl` dentro de `api.js`.
2. **Voz en la nube (Azure / Google / OpenAI)** desde el Worker → devuelve MP3: se puede seguir escuchando con la pantalla apagada, descargar y mandar por WhatsApp.

## Actualizar la app

Cuando cambies archivos, subí el número de `VERSION` en `sw.js` (por ejemplo `resumime-v2`) para que el celular baje la versión nueva.

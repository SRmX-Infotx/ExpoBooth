# Control de Vacaciones (v2.1.3)

App web estática para llevar el control de los días de vacaciones de cada empleado.

## Publicar en GitHub Pages
1. Crea un repositorio privado (nombre sugerido: `vt-k7m3q9x2`) y sube todos los archivos de esta carpeta a la raíz.
2. Settings → Pages → Deploy from a branch → `main` / root.
3. Abre la URL en Safari y usa Compartir → "Agregar a pantalla de inicio".
4. Comparte la dirección solo por correo o Teams.

## Notas
- Los datos se guardan solo en el dispositivo (localStorage). Usa Ajustes → Exportar respaldo.
- `index.html` incluye `noindex, nofollow` para que la app no aparezca en buscadores.
- `config.js` (solo el dueño del repo lo cambia):
  - `vacation`: días del primer año, incremento anual, validez y acumulación proporcional.
  - `approval.hrEmail`: correo de RH para "Enviar a aprobación".
  - `holidays`: festivos oficiales de México (automáticos) y festivos propios de la empresa.
  - `absenceTypes`: tipos de ausencia (solo los que tienen `deducts: true` descuentan vacaciones).
  - `form`: encabezado, pie y textos del formato M2 VL 002.
- Los PDF firmados se guardan en el dispositivo (IndexedDB) y se incluyen en el respaldo.
- `pdf-form.js`: dibuja el formato PDF; `vendor/pdf-lib.min.js` (licencia MIT) permite generarlo sin conexión.
- El logo no va en el repositorio: cada empleado lo elige en Ajustes.
- Al publicar una nueva versión, sube `APP_VERSION` y agrega notas en `RELEASES` (index.html)
  y cambia el nombre de `CACHE` en `sw.js`.
- Para mudarla a Cloudflare más adelante, usa los archivos del paquete v1.2.0
  (`wrangler.jsonc`, `.assetsignore` y `GUIA-CLOUDFLARE.md`).

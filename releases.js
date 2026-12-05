/*
  Release notes of the app, newest first. They are shown in Settings -> Version and release notes.
  The first entry is the installed version number (VERSION in app.js).

  To publish a new version, add an entry AT THE TOP:
    { v: '1.8.0', en: ['What changed, in English'], es: ['Qué cambió, en español'] },
  (patch number = fix, minor number = new feature)
*/

const RELEASES = [
  {
    v: '1.13.1',
    en: [
      'Backup reminder: now only a notice on the Reports tab (the buttons are in Settings → Security backup). It appears only when the reports were changed and the last backup is 7 or more days old, or when no backup was ever made.',
    ],
    es: [
      'Recordatorio de respaldo: ahora es solo un aviso en la pestaña Reportes (los botones están en Ajustes → Respaldo de seguridad). Aparece solo cuando los reportes se modificaron y el último respaldo tiene 7 días o más, o cuando nunca se ha hecho un respaldo.',
    ],
  },
  {
    v: '1.13.0',
    en: [
      'Backup reminder: the Reports tab shows a notice when there is no security backup in the last 7 days (or none yet), with a button to create it. "Later" hides it for one day.',
      'The app asks the browser to keep its data even when the device is low on space (persistent storage). Settings → Security backup shows whether the storage is protected on this device.',
    ],
    es: [
      'Recordatorio de respaldo: la pestaña Reportes muestra un aviso cuando no hay respaldo de seguridad en los últimos 7 días (o ninguno), con un botón para crearlo. "Más tarde" lo oculta por un día.',
      'La app le pide al navegador conservar sus datos aunque el dispositivo tenga poco espacio (almacenamiento persistente). Ajustes → Respaldo de seguridad indica si el almacenamiento está protegido en este dispositivo.',
    ],
  },
  {
    v: '1.12.4',
    en: ['PDF header date now uses the day.month.year format: 04.12.2026.'],
    es: ['La fecha del encabezado del PDF ahora usa el formato día.mes.año: 04.12.2026.'],
  },
  {
    v: '1.12.3',
    en: ['Document date in the PDF header changed to 12.04.2026 (config.js).'],
    es: ['La fecha del documento en el encabezado del PDF cambió a 12.04.2026 (config.js).'],
  },
  {
    v: '1.12.2',
    en: [
      'Exported PDF: thinner header box (same data and alignment). Document date in the header: 11.12.2026 (config.js).',
    ],
    es: [
      'PDF exportado: caja del encabezado más delgada (mismos datos y alineación). Fecha del documento en el encabezado: 11.12.2026 (config.js).',
    ],
  },
  {
    v: '1.12.1',
    en: ['Exported PDF: the "Total (amount + tips)" line is now centered on the page.'],
    es: [
      'PDF exportado: el renglón "Total (importe + propinas)" ahora está centrado en la página.',
    ],
  },
  {
    v: '1.12.0',
    en: [
      'The Account field was removed from "This report" (and from the PDF).',
      'Exported PDF: the total (amount + tips) is shown on its own line under the table.',
      'Expenses and documents: the amount of an expense that was already added can be corrected.',
      'An expense can now have its only ticket removed, but then the PDF and the ZIP cannot be exported until a ticket is added again. The expense shows "No ticket" and a warning.',
    ],
    es: [
      'Se retiró el campo Cuenta de "Este reporte" (y del PDF).',
      'PDF exportado: el total (importe + propinas) se muestra en su propio renglón debajo de la tabla.',
      'Gastos y documentos: se puede corregir el importe de un gasto ya agregado.',
      'Ahora se puede quitar el único ticket de un gasto, pero entonces no se pueden exportar el PDF ni el ZIP hasta agregar un ticket de nuevo. El gasto muestra "Sin ticket" y un aviso.',
    ],
  },
  {
    v: '1.11.0',
    en: [
      'Merge a report changed on two devices: the app compares each expense and its files, lists the expenses and files that only the file has, and lets you choose which ones to add to the report on this device. Works when opening a single file and when importing a ZIP or backup.',
    ],
    es: [
      'Combinar un reporte modificado en dos dispositivos: la app compara cada gasto y sus archivos, muestra los gastos y archivos que solo tiene el archivo y te deja elegir cuáles agregar al reporte de este dispositivo. Funciona al abrir un archivo y al importar un ZIP o respaldo.',
    ],
  },
  {
    v: '1.10.0',
    en: [
      'Reports with the same number created separately on two devices are detected when importing: the imported one can get the next free number, or both can keep the same number.',
      "A report changed on both devices since they were last in sync is detected and never replaced automatically: you choose which version to keep, or keep both (the file's copy gets a new number). In a ZIP or backup, this device's version is kept and the file's copy is added with a new number.",
    ],
    es: [
      'Al importar se detectan los reportes con el mismo número creados por separado en dos dispositivos: al importado se le puede asignar el siguiente número libre, o ambos pueden conservar el mismo número.',
      'Un reporte modificado en ambos dispositivos desde la última sincronización se detecta y nunca se reemplaza automáticamente: eliges qué versión conservar, o conservas ambas (la copia del archivo recibe un número nuevo). En un ZIP o respaldo se conserva la versión de este dispositivo y la copia del archivo se agrega con un número nuevo.',
    ],
  },
  {
    v: '1.9.0',
    en: [
      'New Security backup in Settings: "Create backup (ZIP)" saves every report (open and archived) with tickets and invoices, plus the settings. "Restore from backup" brings them back on any device.',
      'Update now first checks that the New expense form has no ticket or data that was not added, and offers to create a security backup before updating.',
    ],
    es: [
      'Nuevo Respaldo de seguridad en Ajustes: "Crear respaldo (ZIP)" guarda todos los reportes (abiertos y archivados) con tickets y facturas, más los ajustes. "Restaurar desde respaldo" los recupera en cualquier dispositivo.',
      'Actualizar ahora primero revisa que el formulario Nuevo gasto no tenga un ticket o datos sin agregar, y ofrece crear un respaldo de seguridad antes de actualizar.',
    ],
  },
  {
    v: '1.8.1',
    en: [
      'PDF invoices can now be previewed too: tap the file name in the New expense form, in the expense list or in an archived report.',
    ],
    es: [
      'Ahora también se pueden ver las facturas en PDF: toca el nombre del archivo en el formulario Nuevo gasto, en la lista de gastos o en un reporte archivado.',
    ],
  },
  {
    v: '1.8.0',
    en: [
      'PDF tickets can now be previewed: tap the file name, both in the New expense form and in the expenses already added (also in archived reports).',
    ],
    es: [
      'Ahora se pueden ver los tickets en PDF: toca el nombre del archivo, tanto en el formulario Nuevo gasto como en los gastos ya agregados (también en reportes archivados).',
    ],
  },
  {
    v: '1.7.2',
    en: [
      'Internal change: the release notes are now kept in their own file (releases.js). No visible changes.',
    ],
    es: [
      'Cambio interno: las notas de versión ahora están en su propio archivo (releases.js). Sin cambios visibles.',
    ],
  },
  {
    v: '1.7.1',
    en: [
      'The "report archived" message now disappears by itself after a few seconds instead of staying on the screen.',
    ],
    es: [
      'El mensaje "reporte archivado" ahora desaparece solo después de unos segundos en lugar de quedarse en la pantalla.',
    ],
  },
  {
    v: '1.7.0',
    en: [
      'Every report now has a version number and the date of its last change. It goes up when the report is changed and is shown in the report list.',
      'Archived tab: "Export all archived reports (ZIP)" saves each archived report as its own .json file inside one ZIP.',
      '"Open reports from file" accepts a .json or a .zip. Before importing, each report\'s version is compared with the one on the device: new and newer reports are imported, out-of-date files are flagged and skipped.',
    ],
    es: [
      'Cada reporte ahora tiene número de versión y la fecha de su último cambio. Sube cuando el reporte se modifica y se muestra en la lista de reportes.',
      'Pestaña Archivados: "Exportar todos los reportes archivados (ZIP)" guarda cada reporte archivado como su propio archivo .json dentro de un ZIP.',
      '"Abrir reportes desde archivo" acepta un .json o un .zip. Antes de importar se compara la versión de cada reporte con la del dispositivo: se importan los nuevos y los más recientes; los archivos desactualizados se marcan y se omiten.',
    ],
  },
  {
    v: '1.5.6',
    en: [
      'No visible changes. The user guide (English and Spanish, with screenshots) is distributed separately as PDF files.',
    ],
    es: [
      'Sin cambios visibles. La guía de usuario (inglés y español, con capturas de pantalla) se distribuye por separado en archivos PDF.',
    ],
  },
  {
    v: '1.5.5',
    en: [
      'Fixed the Different currency and Tip fields looking squeezed on narrow screens: they now keep their size and wrap to a second line.',
    ],
    es: [
      'Se corrigieron los campos Otra moneda y Propina que se veían comprimidos en pantallas angostas: ahora conservan su tamaño y pasan a una segunda línea.',
    ],
  },
  {
    v: '1.5.4',
    en: [
      'Fixed controls out of alignment in the expense list: buttons, tags and checkboxes now line up and have the same height.',
    ],
    es: [
      'Se corrigieron controles desalineados en la lista de gastos: botones, etiquetas y casillas ahora quedan alineados y con la misma altura.',
    ],
  },
  {
    v: '1.5.3',
    en: ['The whole Version and release notes section in Settings now starts collapsed.'],
    es: ['Toda la sección Versión y notas de la versión en Configuración ahora aparece contraída.'],
  },
  {
    v: '1.5.2',
    en: ['Release notes in Settings now start collapsed; tap a version to see its notes.'],
    es: [
      'Las notas de versión en Configuración ahora aparecen contraídas; toca una versión para ver sus notas.',
    ],
  },
  {
    v: '1.5.1',
    en: [
      'Expenses are always listed in date order (oldest first) and numbered in that order, including reports opened from a file and archived reports.',
    ],
    es: [
      'Los gastos siempre se listan por fecha (del más antiguo al más reciente) y se numeran en ese orden, incluidos los reportes abiertos desde un archivo y los archivados.',
    ],
  },
  {
    v: '1.5.0',
    en: [
      'Continue a report on another device: "Save report to file" saves the whole report (fields, expenses, tickets and invoices) and "Open report from file" opens it on any device.',
    ],
    es: [
      'Continuar un reporte en otro dispositivo: "Guardar reporte en archivo" guarda todo el reporte (campos, gastos, tickets y facturas) y "Abrir reporte desde archivo" lo abre en cualquier dispositivo.',
    ],
  },
  {
    v: '1.4.1',
    en: [
      'ZIP: ticket files are now named with the expense number + description + type (for example "01-Walmart Lunch.jpg") instead of always "meal ticket".',
    ],
    es: [
      'ZIP: los archivos de ticket ahora se llaman con número de gasto + descripción + tipo (por ejemplo "01-Walmart Comida.jpg") en lugar de siempre "meal ticket".',
    ],
  },
  {
    v: '1.4.0',
    en: [
      'New button "Export all (PDF + files) and share": creates one ZIP with the report PDF plus the tickets and invoices, ready to share or save. Also available for archived reports.',
    ],
    es: [
      'Nuevo botón "Exportar todo (PDF + archivos) y compartir": crea un solo ZIP con el PDF del reporte más los tickets y facturas, listo para compartir o guardar. También disponible en reportes archivados.',
    ],
  },
  {
    v: '1.3.5',
    en: [
      'PDF header: the title box is no longer filled black; it is now white with a black title.',
    ],
    es: [
      'Encabezado del PDF: la caja del título ya no va rellena de negro; ahora es blanca con título en negro.',
    ],
  },
  {
    v: '1.3.4',
    en: [
      'Fix: new versions now always load. Files are requested with the version number, and the offline copy is refreshed on every update.',
    ],
    es: [
      'Corrección: las versiones nuevas ahora siempre cargan. Los archivos se piden con el número de versión y la copia sin conexión se renueva en cada actualización.',
    ],
  },
  {
    v: '1.3.3',
    en: ['PDF header color changed from blue to black (set in config.js).'],
    es: ['El color del encabezado del PDF cambió de azul a negro (se define en config.js).'],
  },
  {
    v: '1.3.2',
    en: [
      'Fix: the Update now button now refreshes every app file before reloading, so the new version really installs.',
    ],
    es: [
      'Corrección: el botón Actualizar ahora renueva todos los archivos de la app antes de recargar, para que la nueva versión sí se instale.',
    ],
  },
  {
    v: '1.3.1',
    en: [
      'ZIP: invoice files are now named "01-Description invoice.pdf" and "01-Description xml.xml".',
    ],
    es: [
      'ZIP: los archivos de factura ahora se llaman "01-Descripción invoice.pdf" y "01-Descripción xml.xml".',
    ],
  },
  {
    v: '1.3.0',
    en: [
      'Cleaner, more stylish PDF header: aligned cells and a single accent bar.',
      'Code split into index.html, styles.css, app.js and translations.js (easier to maintain).',
      'Version number and release notes in Settings.',
    ],
    es: [
      'Encabezado del PDF más limpio y elegante: celdas alineadas y una sola barra de color.',
      'Código separado en index.html, styles.css, app.js y translations.js (más fácil de mantener).',
      'Número de versión y notas de la versión en Configuración.',
    ],
  },
  {
    v: '1.2.0',
    en: [
      'PDF header in the company document format, set by the owner in config.js, with a fixed logo.',
      'Account field, Hotel/Flight start and end dates, advance payment form.',
      'Different currency per expense, with separate totals.',
    ],
    es: [
      'Encabezado del PDF con el formato de documento de la empresa, definido por el dueño en config.js, con logo fijo.',
      'Campo Cuenta, fechas de inicio y fin para Hotel/Vuelo, formulario de anticipo.',
      'Moneda distinta por gasto, con totales separados.',
    ],
  },
  {
    v: '1.1.0',
    en: [
      'Spanish version, colors, custom expense types and currencies in Settings.',
      'Tips with amount and separate total; archived reports tab; check for updates.',
      'PDF preview with Save / Share.',
    ],
    es: [
      'Versión en español, colores, tipos de gasto y monedas personalizados en Configuración.',
      'Propinas con monto y total separado; pestaña de reportes archivados; buscar actualizaciones.',
      'Vista previa del PDF con Guardar / Compartir.',
    ],
  },
  {
    v: '1.0.0',
    en: [
      'Numbered expense reports, expenses with tickets and invoices (PDF + XML).',
      'PDF export for approval and ZIP of tickets and invoices.',
      'Works offline; install on the home screen.',
    ],
    es: [
      'Reportes de gastos numerados, gastos con tickets y facturas (PDF + XML).',
      'Exportación a PDF para aprobación y ZIP de tickets y facturas.',
      'Funciona sin conexión; se instala en la pantalla de inicio.',
    ],
  },
];

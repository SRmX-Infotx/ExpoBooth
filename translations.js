/*
  Spanish translations. The app is written in English; when the language is Spanish,
  tr() in app.js looks each text up in ES, then tries the patterns in RULES.

  To fix or add a translation:
    - Fixed texts: add  'English text': 'Texto en español'  to ES.
    - Texts with variable parts: add  [pattern, 'Texto con $1 y $2']  to RULES,
      where $1, $2 are the captured parts of the pattern.
*/

const ES = {
  'Expenses Report': 'Reporte de gastos',
  'Several reports can be open at once. Pick the one you are working on.':
    'Puedes tener varios reportes abiertos a la vez. Elige el que estás trabajando.',
  Reports: 'Reportes',
  Settings: 'Ajustes',
  'My reports': 'Mis reportes',
  '+ New report': '+ Nuevo reporte',
  'Archive this report': 'Archivar este reporte',
  'Delete this report': 'Eliminar este reporte',
  'Employee details': 'Datos del empleado',
  'Employee name': 'Nombre del empleado',
  'User ID (e.g. SR3)': 'ID de usuario (p. ej. SR3)',
  Approver: 'Aprobador',
  'Next report no.': 'Siguiente no. de reporte',
  'This report': 'Este reporte',
  Period: 'Periodo',
  'Reason for the expenses report': 'Motivo del reporte de gastos',
  'e.g. On-site support for client X, 12-16 Nov': 'p. ej. Soporte en sitio al cliente X, 12-16 nov',
  'This report belongs to an advance payment': 'Este reporte pertenece a un pago anticipado',
  'Advance payment form': 'Formulario de pago anticipado',
  'Name of the form you submitted for the advance':
    'Nombre del formulario que presentaste para el anticipo',
  'New expense': 'Nuevo gasto',
  '📷 Scan ticket': '📷 Escanear ticket',
  '🖼 Photos from gallery': '🖼 Fotos de la galería',
  '📄 PDF tickets': '📄 Tickets en PDF',
  'Add one or more ticket files': 'Agrega uno o más archivos de ticket',
  Date: 'Fecha',
  Description: 'Descripción',
  'e.g. Lunch during site visit': 'p. ej. Comida durante visita a sitio',
  'Amount without tip (': 'Importe sin propina (',
  Type: 'Tipo',
  'Expense currency': 'Moneda del gasto',
  'This expense includes a tip': 'Este gasto incluye propina',
  'Tip amount (': 'Importe de la propina (',
  '🧾 Attach invoice files (PDF + XML)': '🧾 Adjuntar archivos de factura (PDF + XML)',
  'Add expense': 'Agregar gasto',
  'Expenses vs. documents': 'Gastos y documentos',
  expenses: 'gastos',
  'ticket files': 'archivos de ticket',
  invoices: 'facturas',
  'tips included': 'propinas incluidas',
  'Export PDF for approval': 'Exportar PDF para aprobación',
  'Download tickets & invoices (ZIP)': 'Descargar tickets y facturas (ZIP)',
  'Export all (PDF + files) and share': 'Exportar todo (PDF + archivos) y compartir',
  'Archived reports': 'Reportes archivados',
  'No archived reports yet. Use "Archive this report" in the Reports tab to move a finished report here.':
    'Aún no hay reportes archivados. Usa "Archivar este reporte" en la pestaña Reportes para mover aquí un reporte terminado.',
  'Report currency': 'Moneda del reporte',
  'The report and its total are in this currency. Enter every amount in this currency, as charged by the bank. An expense paid in another currency can note that currency and amount: those amounts are totaled separately and never added to the report total.':
    'El reporte y su total están en esta moneda. Captura cada importe en esta moneda, tal como lo cobró el banco. Un gasto pagado en otra moneda puede indicar esa moneda y ese importe: se suman por separado y nunca se agregan al total del reporte.',
  'Different currency': 'Otra moneda',
  'Amount in that currency': 'Importe en esa moneda',
  'Other curr.': 'Otra mon.',
  'Other currencies (reference, not included in the total): ':
    'Otras monedas (referencia, no incluidas en el total): ',
  'Enter the currency and the amount in that currency.':
    'Captura la moneda y el importe en esa moneda.',
  'Currency code': 'Código de moneda',
  'Expense types': 'Tipos de gasto',
  'These appear in the Type list when you add an expense. The default types can only be moved up or down. Types you add can also be renamed or removed. Changes do not affect expenses already saved.':
    'Aparecen en la lista Tipo al agregar un gasto. Los tipos predeterminados solo se pueden subir o bajar. Los tipos que agregues también se pueden renombrar o quitar. Los cambios no afectan los gastos ya guardados.',
  'New type, e.g. Taxi': 'Nuevo tipo, p. ej. Taxi',
  'Add type': 'Agregar tipo',
  'Restore default types': 'Restaurar tipos predeterminados',
  'PDF logo': 'Logo del PDF',
  'Optional. The logo appears in the upper right corner of the PDF report. It is stored on this device only.':
    'Opcional. El logo aparece en la esquina superior derecha del reporte en PDF. Se guarda solo en este dispositivo.',
  'Logo preview': 'Vista previa del logo',
  '🖼 Choose logo': '🖼 Elegir logo',
  'Remove logo': 'Quitar logo',
  'App updates': 'Actualizaciones de la app',
  'Save report to file': 'Guardar reporte en archivo',
  'Open report from file': 'Abrir reporte desde archivo',
  'Security backup': 'Respaldo de seguridad',
  'Saves all your reports (open and archived) with their tickets and invoices, plus your settings, in one ZIP file. Keep it outside the phone: Files, iCloud Drive, OneDrive or email. To restore it on any device, use Restore from backup.':
    'Guarda todos tus reportes (abiertos y archivados) con sus tickets y facturas, más tus ajustes, en un archivo ZIP. Guárdalo fuera del teléfono: Archivos, iCloud Drive, OneDrive o correo. Para restaurarlo en cualquier dispositivo, usa Restaurar desde respaldo.',
  'Create backup (ZIP)': 'Crear respaldo (ZIP)',
  'Create backup': 'Crear respaldo',
  'Restore from backup': 'Restaurar desde respaldo',
  'Could not open the file.': 'No se pudo abrir el archivo.',
  'Open reports from file (.json / .zip)': 'Abrir reportes desde archivo (.json / .zip)',
  'Export all archived reports (ZIP)': 'Exportar todos los reportes archivados (ZIP)',
  'This file is not a saved report from this app.':
    'Este archivo no es un reporte guardado de esta app.',
  Replace: 'Reemplazar',
  'Updating...': 'Actualizando...',
  'Version and release notes': 'Versión y notas de la versión',
  Installed: 'Instalada',
  'Check for updates': 'Buscar actualizaciones',
  'Update now': 'Actualizar ahora',
  Currencies: 'Monedas',
  'MXN, CHF, USD and EUR are always available and cannot be changed. You can add other currencies.':
    'MXN, CHF, USD y EUR siempre están disponibles y no se pueden cambiar. Puedes agregar otras monedas.',
  'New currency code, e.g. GBP': 'Nuevo código de moneda, p. ej. GBP',
  'Add currency': 'Agregar moneda',
  'Remove currency': 'Quitar moneda',
  'Enter a 3-letter currency code.': 'Captura un código de moneda de 3 letras.',
  'That currency already exists.': 'Esa moneda ya existe.',
  'The report currency cannot be removed.': 'La moneda del reporte no se puede quitar.',
  Account: 'Cuenta',
  'e.g. BBVA Nomina': 'p. ej. BBVA Nómina',
  'PDF header': 'Encabezado del PDF',
  'These values appear in the header box at the top of the exported PDF (document format).':
    'Estos valores aparecen en el recuadro de encabezado en la parte superior del PDF exportado (formato del documento).',
  'Document title': 'Título del documento',
  'Area / code': 'Área / código',
  Department: 'Departamento',
  'Document date': 'Fecha del documento',
  Version: 'Versión',
  Initials: 'Iniciales',
  'Reset header': 'Restablecer encabezado',
  'Name:': 'Nombre:',
  'Account:': 'Cuenta:',
  'Report:': 'Reporte:',
  'User ID:': 'ID de usuario:',
  'Period:': 'Periodo:',
  'Approver:': 'Aprobador:',
  'Currency:': 'Moneda:',
  'Start date': 'Fecha de inicio',
  'End date': 'Fecha de fin',
  'Enter the start and end dates.': 'Captura las fechas de inicio y fin.',
  'The end date cannot be before the start date.':
    'La fecha de fin no puede ser anterior a la de inicio.',
  Close: 'Cerrar',
  'Save / Share': 'Guardar / Compartir',
  Cancel: 'Cancelar',
  'Share...': 'Compartir...',
  Download: 'Descargar',
  'Type name': 'Nombre del tipo',
  'Move up': 'Subir',
  'Remove type': 'Quitar tipo',
  'Remove file': 'Quitar archivo',
  Remove: 'Quitar',
  'Reason:': 'Motivo:',
  'Advance payment form:': 'Formulario de pago anticipado:',
  '← Archived reports': '← Reportes archivados',
  'Export PDF': 'Exportar PDF',
  'Restore report': 'Restaurar reporte',
  'Delete report': 'Eliminar reporte',
  Expenses: 'Gastos',
  'This report has no expenses.': 'Este reporte no tiene gastos.',
  View: 'Ver',
  Restore: 'Restaurar',
  Delete: 'Eliminar',
  Archive: 'Archivar',
  'Invoice PDF ✓': 'Factura PDF ✓',
  'Invoice PDF missing': 'Factura PDF: falta',
  'XML missing': 'XML: falta',
  'No invoice': 'Sin factura',
  '+ Ticket files': '+ Archivos de ticket',
  '+ Invoice files (PDF + XML)': '+ Archivos de factura (PDF + XML)',
  Tip: 'Propina',
  'No expenses in this report yet. Scan your first ticket above.':
    'Aún no hay gastos en este reporte. Escanea arriba tu primer ticket.',
  'Add one or more ticket files (photos or PDFs)':
    'Agrega uno o más archivos de ticket (fotos o PDF)',
  'Some files were skipped: choose PDFs or photos.':
    'Se omitieron algunos archivos: elige PDF o fotos.',
  'Some files were skipped: choose PDF, XML or photo.':
    'Se omitieron algunos archivos: elige PDF, XML o foto.',
  'Add at least one ticket file first.': 'Primero agrega al menos un archivo de ticket.',
  'Date, description and amount are required.': 'Fecha, descripción e importe son obligatorios.',
  'Enter the tip amount.': 'Captura el importe de la propina.',
  'Choose an image file (PNG or JPG).': 'Elige un archivo de imagen (PNG o JPG).',
  'Storage is full: export a report and delete it.':
    'El almacenamiento está lleno: exporta un reporte y elimínalo.',
  'Could not download the file.': 'No se pudo descargar el archivo.',
  'The share menu could not open. Use Download instead.':
    'No se pudo abrir el menú de compartir. Usa Descargar.',
  'The ZIP tool did not load. Check your connection and reload the page.':
    'La herramienta ZIP no cargó. Revisa tu conexión y recarga la página.',
  'PDF library did not load. Check your connection.':
    'La herramienta de PDF no cargó. Revisa tu conexión.',
  'Preparing ZIP...': 'Preparando ZIP...',
  'Preparing preview...': 'Preparando vista previa...',
  'Checking...': 'Buscando...',
  'Type names must be unique and not empty.':
    'Los nombres de tipo deben ser únicos y no estar vacíos.',
  'Keep at least one type.': 'Conserva al menos un tipo.',
  'That type already exists.': 'Ese tipo ya existe.',
  'You have the latest version.': 'Tienes la versión más reciente.',
  'Could not check for updates. Connect to the internet and try again.':
    'No se pudo buscar actualizaciones. Conéctate a internet e inténtalo de nuevo.',
  'Remove the logo from the PDF reports?': '¿Quitar el logo de los reportes en PDF?',
  'Restore the default types and their order? Types you added are kept. Expenses already saved keep their type.':
    '¿Restaurar los tipos predeterminados y su orden? Los tipos que agregaste se conservan. Los gastos ya guardados conservan su tipo.',
  Colors: 'Colores',
  'Accent color': 'Color de acento',
  Appearance: 'Apariencia',
  Automatic: 'Automático',
  Light: 'Claro',
  Dark: 'Oscuro',
  'Reset colors': 'Restablecer colores',
  'Move down': 'Bajar',
  /* PDF and file names */
  'Report no.': 'No. de reporte',
  Employee: 'Empleado',
  'User ID': 'ID de usuario',
  'Reporting currency': 'Moneda del reporte',
  'Reason: ': 'Motivo: ',
  Amount: 'Importe',
  'Total ': 'Total ',
  Currency: 'Moneda',
  Invoice: 'Factura',
  'PDF+XML': 'PDF+XML',
  'XML only': 'Solo XML',
  'PDF only': 'Solo PDF',
  'TOTAL ': 'TOTAL ',
  'Total (amount + tips): ': 'Total (importe + propinas): ',
  Amount: 'Importe',
  'Amount without tip': 'Importe sin propina',
  'No ticket': 'Sin ticket',
  'Enter an amount greater than 0.': 'Escribe un importe mayor que 0.',
  'Amounts are in ': 'Los importes están en ',
  ', as charged by the bank. Total = amount + tip. Tips total: ':
    ', tal como los cobró el banco. Total = importe + propina. Total de propinas: ',
  'Employee signature': 'Firma del empleado',
  'Approved by: ': 'Aprobado por: ',
  'Accounting personnel': 'Personal de contabilidad',
  'meal ticket': 'ticket de comida',
};
const RULES = [
  [/^Last updated: (.*)$/, 'Última actualización: $1'],
  [/^Installed version: (.*)$/, 'Versión instalada: $1'],
  [/^Archived \((\d+)\)$/, 'Archivados ($1)'],
  [
    /^(Reporte de Gastos \S+ · \S+ · )(\d+) exp\.( · v\d+)?( · exported)?$/,
    (m) => `${m[1]}${m[2]} gastos${m[3] || ''}${m[4] ? ' · exportado' : ''}`,
  ],
  [
    /^(\S+) · (\d+) expense\(s\) · ([\d.]+) (\S+)( · v\d+)?( · exported| · not exported)$/,
    (m) =>
      `${m[1]} · ${m[2]} gasto(s) · ${m[3]} ${m[4]}${m[5] || ''} · ${m[6].includes('not') ? 'no exportado' : 'exportado'}`,
  ],
  [
    /^Period: (.*) · (exported|not exported)$/,
    (m) => `Periodo: ${m[1]} · ${m[2] === 'exported' ? 'exportado' : 'no exportado'}`,
  ],
  [/^(\d{4}-\d{2}-\d{2})(.*) · tip ([\d.]+)$/, '$1$2 · propina $3'],
  [/^Different currency: (.*)$/, 'Otra moneda: $1'],
  [
    /^Totals in other currencies \(not included in the total\): (.*)$/,
    'Totales en otras monedas (no incluidos en el total): $1',
  ],
  [/^incl\. tip ([\d.]+)$/, 'incluye propina $1'],
  [
    /^(\d+) expense\(s\) have no invoice \(#(.*)\)\. You can still export the PDF; these will be marked "No invoice"\.$/,
    '$1 gasto(s) no tienen factura (#$2). Aún puedes exportar el PDF; se marcarán como "Sin factura".',
  ],
  [
    /^(\d+) expense\(s\) have an incomplete invoice \(PDF and XML expected\): #(.*)\.$/,
    '$1 gasto(s) tienen la factura incompleta (se esperan PDF y XML): #$2.',
  ],
  [
    /^Also required before export: (.*)\.$/,
    (m) =>
      'También se requiere para exportar: ' +
      m[1]
        .split(' and ')
        .map(
          (x) =>
            ({
              'user ID': 'ID de usuario',
              reason: 'motivo',
              'advance payment form': 'formulario de pago anticipado',
            })[x] || x,
        )
        .join(' y ') +
      '.',
  ],
  [
    /^(\d+) ticket file\(s\) added\. Add more if the expense has several tickets or vouchers\.$/,
    '$1 archivo(s) de ticket agregado(s). Agrega más si el gasto tiene varios tickets o vouchers.',
  ],
  [
    /^Delete (.+) with its (\d+) expense\(s\) and all their ticket and invoice files\? This cannot be undone\. Export the PDF and ZIP first if you still need them\.$/,
    '¿Eliminar $1 con sus $2 gasto(s) y todos sus archivos de ticket y factura? No se puede deshacer. Exporta primero el PDF y el ZIP si aún los necesitas.',
  ],
  [
    /^Delete (.+) with its (\d+) expense\(s\) and all their files\? This cannot be undone\.$/,
    '¿Eliminar $1 con sus $2 gasto(s) y todos sus archivos? No se puede deshacer.',
  ],
  [
    /^(.+) archived\. Find it in the Archived tab\.$/,
    '$1 archivado. Encuéntralo en la pestaña Archivados.',
  ],
  [/^(.+) restored\.$/, '$1 restaurado.'],
  [
    /^(.+) has not been exported yet\. Archive it anyway\? You can restore it later\.$/,
    '$1 aún no se ha exportado. ¿Archivarlo de todos modos? Puedes restaurarlo después.',
  ],
  [
    /^Remove this ticket file from expense #(\S+)\? It will be deleted\. This cannot be undone\.$/,
    '¿Quitar este archivo de ticket del gasto #$1? Se eliminará. No se puede deshacer.',
  ],
  [
    /^Remove invoice file "([\s\S]*)" from expense #(\S+)\?$/,
    '¿Quitar el archivo de factura "$1" del gasto #$2?',
  ],
  [
    /^Delete expense #(\S+) "([\s\S]*)" \((.*)\)\? Its ticket and invoice files will be deleted too, and the remaining expenses will be renumbered\. This cannot be undone\.$/,
    '¿Eliminar el gasto #$1 "$2" ($3)? También se eliminarán sus archivos de ticket y factura, y los demás gastos se renumerarán. No se puede deshacer.',
  ],
  [
    /^Remove the type "([\s\S]*)"\? Expenses already saved with this type keep it\.$/,
    '¿Quitar el tipo "$1"? Los gastos ya guardados con este tipo lo conservan.',
  ],
  [/^Download started: (.*)$/, 'Descarga iniciada: $1'],
  [/^Shared: (.*)$/, 'Compartido: $1'],
  [/^(.*) is ready \(([\d.]+) MB\)\.$/, '$1 está listo ($2 MB).'],
  [/^Could not create the ZIP: (.*)$/, 'No se pudo crear el ZIP: $1'],
  [/^Could not create the file: (.*)$/, 'No se pudo crear el archivo: $1'],
  [/^Report opened: (.*)$/, 'Reporte abierto: $1'],
  [/^Preview (.+)$/, 'Ver $1'],
  [
    /^(.+) already exists on this device\. Replace it with the version in this file\?$/,
    '$1 ya existe en este dispositivo. ¿Reemplazarlo con la versión de este archivo?',
  ],
  [
    /^Enter the amount in (\S+) as charged by the bank\.$/,
    'Captura el importe en $1 tal como lo cobró el banco.',
  ],
  [
    /^Remove the currency "([\s\S]*)"\? Expenses already saved with this currency keep it\.$/,
    '¿Quitar la moneda "$1"? Los gastos ya guardados con esta moneda la conservan.',
  ],
  [
    /^A new version is available \(updated (.*)\)\. Your reports and files are kept\.$/,
    'Hay una versión nueva (actualizada $1). Tus reportes y archivos se conservan.',
  ],
];

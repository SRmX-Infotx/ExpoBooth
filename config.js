/* =====================================================================
   Configuración del dueño del repositorio.
   Los empleados NO pueden cambiar estos valores desde la app.
   ===================================================================== */
window.APP_CONFIG = {
  // Reglas de acumulación de vacaciones por antigüedad
  vacation: {
    firstYearDays: 15,    // días al cumplir el primer año (el empleado puede ajustarlo según su contrato)
    yearlyIncrement: 1,   // días que se suman en cada aniversario
    maxDays: null,        // tope de días por año (null = sin tope)
    validityMonths: 12,   // meses de validez de cada periodo a partir del aniversario
    proportional: true    // true = los días del año en curso se acumulan día a día y se pueden solicitar
  },

  // Envío a aprobación: el correo del jefe lo captura cada empleado; el de RH es el mismo para todos
  approval: {
    hrEmail: '',                 // p. ej. 'rh@empresa.com' (vacío = solo se envía al jefe)
    hrName: 'Recursos Humanos'
  },

  // Días festivos que no cuentan como días hábiles
  holidays: {
    mexico: true,                // festivos oficiales de la Ley Federal del Trabajo (art. 74), calculados cada año
    company: [                   // festivos propios de la empresa, cada año (formato 'MM-DD')
      // { date: '12-31', es: 'Fin de año', en: "New Year's Eve" },
    ]
  },

  // Tipos de ausencia. Solo los que tienen deducts: true descuentan días de vacaciones.
  // pdf: true = genera el formato M2 VL 002.
  absenceTypes: [
    { id: 'vacation', es: 'Vacaciones',                 en: 'Vacation',                 color: '#0f766e', deducts: true, pdf: true },
    { id: 'paid',     es: 'Permiso con goce de sueldo', en: 'Paid leave',               color: '#1d4ed8' },
    { id: 'unpaid',   es: 'Permiso sin goce de sueldo', en: 'Unpaid leave',             color: '#7c3aed' },
    { id: 'sick',     es: 'Incapacidad',                en: 'Sick leave',               color: '#be123c' },
    { id: 'training', es: 'Capacitación',               en: 'Training',                 color: '#b45309' },
    { id: 'other',    es: 'Otro',                       en: 'Other',                    color: '#475569' }
  ],
  // Encabezado y textos del formato PDF de solicitud de vacaciones
  form: {
    code: 'M2 VL 002',
    title: 'Solicitud de Vacaciones',
    area: 'M2',
    department: 'Personal',
    date: '28.05.24',
    version: 'V1.0',
    initials: 'PG',
    footerLeft: 'ITA MX Personal',
    legal: 'Estoy de acuerdo con lo establecido en este documento y hago constar que se ha dado cumplimiento a lo señalado en los artículos 76 al 79 de la Ley Federal del Trabajo vigente y he disfrutado de las vacaciones señaladas.',
    policiesTitle: 'Políticas y Condiciones:',
    policies: 'Recuerda imprimir este formato, firmarlo de forma autógrafa, solicitar la firma del jefe directo y entregar a R.H. al menos con dos semanas previas a los días solicitados.'
  }
};

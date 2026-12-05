/*
  OWNER SETTINGS - edit this file in the GitHub repository.
  Employees cannot change these values from the app.
  After you commit a change, devices pick it up the next time they open the app with internet.
*/
window.APP_CONFIG = {
  // Header box at the top of the exported PDF
  pdfHeader: {
    title: 'U4 VL 007 Expenses Report', // left cell
    area:  'U4',                         // first small cell, top row
    dept:  'Administration',             // second small cell, top row
    date:  '04.12.2026',                 // document date, bottom row (DD.MM.YYYY: day first, then month)
    ver:   'V1.1',                       // document version, bottom row
    code:  'PG',                         // initials / code, bottom row
    color: '#000000'                     // accent color of the header (hex, e.g. #2B4BA0)
  }
};

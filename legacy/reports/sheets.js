/**
 * Google Sheets reporter
 *
 * Agrega filas a la hoja activa (una pestaña por fecha YYYY-MM-DD).
 * Prerequisito: archivo credentials/google-credentials.json con service account.
 * La cuenta de servicio debe tener permiso de Editor en el spreadsheet.
 *
 * Variables de entorno requeridas:
 *   GOOGLE_SHEET_ID — ID del spreadsheet (parte de la URL de Google Sheets)
 */

require('dotenv').config();
const { google } = require('googleapis');
const dayjs = require('dayjs');
const path = require('path');

const CREDENTIALS_PATH = path.join(__dirname, '..', 'credentials', 'google-credentials.json');
const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

const HEADERS = [
  'Fecha', 'Sitio', 'Marca', 'Medida', 'Precio COP',
  'Promo', 'Precio Original', 'Título', 'URL', 'Método',
];

async function getAuth() {
  const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: SCOPES,
  });
  return auth.getClient();
}

/**
 * Escribe todos los ítems normalizados en Google Sheets.
 * Crea la pestaña del día si no existe.
 * @param {object[]} items  ítems normalizados
 */
async function writeToSheets(items) {
  if (!process.env.GOOGLE_SHEET_ID) {
    console.warn('  [Sheets] GOOGLE_SHEET_ID no configurado — saltando');
    return;
  }
  if (items.length === 0) {
    console.log('  [Sheets] Sin datos para escribir');
    return;
  }

  const auth = await getAuth();
  const sheets = google.sheets({ version: 'v4', auth });
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  const sheetName = dayjs().format('YYYY-MM-DD');

  // Verificar si la pestaña ya existe
  const meta = await sheets.spreadsheets.get({ spreadsheetId });
  const exists = meta.data.sheets.some((s) => s.properties.title === sheetName);

  if (!exists) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId,
      requestBody: {
        requests: [{ addSheet: { properties: { title: sheetName } } }],
      },
    });
    // Escribe cabeceras
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${sheetName}!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [HEADERS] },
    });
  }

  // Construye filas
  const rows = items.map((item) => [
    item.scrapedAt,
    item.siteName,
    item.brand,
    item.size,
    item.price,
    item.promo ? 'Sí' : 'No',
    item.promoPrice || '',
    item.title,
    item.url,
    item.method,
  ]);

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${sheetName}!A1`,
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: rows },
  });

  console.log(`  [Sheets] ✓ ${rows.length} filas escritas en pestaña "${sheetName}"`);
}

module.exports = { writeToSheets };

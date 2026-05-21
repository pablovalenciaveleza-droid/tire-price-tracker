/**
 * Gmail reporter — envía reporte HTML por correo usando Gmail API (OAuth2)
 *
 * Prerequisito: archivo credentials/google-credentials.json con service account
 * configurado con Domain-Wide Delegation, O usar OAuth2 client credentials.
 *
 * Variables de entorno requeridas:
 *   GMAIL_RECIPIENT — dirección de correo destinataria
 *   GOOGLE_SHEET_ID — para incluir el link al sheet en el email
 */

require('dotenv').config();
const { google } = require('googleapis');
const path = require('path');
const dayjs = require('dayjs');

const CREDENTIALS_PATH = path.join(__dirname, '..', 'credentials', 'google-credentials.json');

async function getGmailClient() {
  const auth = new google.auth.GoogleAuth({
    keyFile: CREDENTIALS_PATH,
    scopes: ['https://www.googleapis.com/auth/gmail.send'],
  });
  const client = await auth.getClient();
  return google.gmail({ version: 'v1', auth: client });
}

function formatCOP(n) {
  if (!n) return '—';
  return `$${Number(n).toLocaleString('es-CO')}`;
}

function buildHtml({ items, priceAlerts, promoAlerts, size }) {
  const date = dayjs().format('DD/MM/YYYY HH:mm');
  const sheetLink = process.env.GOOGLE_SHEET_ID
    ? `https://docs.google.com/spreadsheets/d/${process.env.GOOGLE_SHEET_ID}`
    : null;

  const alertSection =
    priceAlerts.length === 0 && promoAlerts.length === 0
      ? '<p style="color:#16a34a">✅ Sin alertas en este run.</p>'
      : `
        ${priceAlerts.length > 0 ? `
          <h3 style="color:#dc2626">🚨 Alertas de Precio</h3>
          <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%">
            <tr style="background:#fee2e2">
              <th>Sitio</th><th>Marca</th><th>Medida</th>
              <th>Precio Competidor</th><th>Precio Interllantas</th><th>Diferencia</th>
            </tr>
            ${priceAlerts.map((a) => `
              <tr>
                <td><a href="${a.url}">${a.site}</a></td>
                <td>${a.brand}</td>
                <td>${a.size}</td>
                <td style="color:#dc2626;font-weight:bold">${formatCOP(a.competitorPrice)}</td>
                <td>${formatCOP(a.interlllantasPrice)}</td>
                <td>-${a.savingPct}%</td>
              </tr>`).join('')}
          </table>` : ''}

        ${promoAlerts.length > 0 ? `
          <h3 style="color:#d97706">🏷️ Alertas de Promoción</h3>
          <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%">
            <tr style="background:#fef3c7">
              <th>Sitio</th><th>Marca</th><th>Medida</th><th>Precio</th><th>Precio Original</th>
            </tr>
            ${promoAlerts.map((a) => `
              <tr>
                <td><a href="${a.url}">${a.site}</a></td>
                <td>${a.brand}</td>
                <td>${a.size}</td>
                <td style="color:#d97706;font-weight:bold">${formatCOP(a.price)}</td>
                <td><s>${formatCOP(a.promoPrice)}</s></td>
              </tr>`).join('')}
          </table>` : ''}
      `;

  const tableRows = items
    .sort((a, b) => (a.price || 0) - (b.price || 0))
    .map((item) => `
      <tr>
        <td>${item.siteName}</td>
        <td>${item.brand}</td>
        <td>${item.size}</td>
        <td>${formatCOP(item.price)}</td>
        <td>${item.promo ? `<span style="color:#d97706">Sí (orig: ${formatCOP(item.promoPrice)})</span>` : 'No'}</td>
        <td style="font-size:11px">${item.title}</td>
      </tr>`).join('');

  return `
    <!DOCTYPE html>
    <html>
    <body style="font-family:Arial,sans-serif;max-width:900px;margin:auto;padding:20px">
      <h2>Reporte de Precios — Llantas ${size}</h2>
      <p style="color:#6b7280">Generado el ${date}</p>
      ${sheetLink ? `<p><a href="${sheetLink}">Ver datos completos en Google Sheets →</a></p>` : ''}

      <h3>Resumen de Alertas</h3>
      ${alertSection}

      <h3>Todos los precios encontrados</h3>
      <table border="1" cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:13px">
        <tr style="background:#f3f4f6">
          <th>Sitio</th><th>Marca</th><th>Medida</th><th>Precio</th><th>Promo</th><th>Título</th>
        </tr>
        ${tableRows || '<tr><td colspan="6">Sin resultados</td></tr>'}
      </table>

      <p style="color:#9ca3af;font-size:11px;margin-top:20px">
        Enviado automáticamente por Tire Price Tracker — Interllantas Colombia
      </p>
    </body>
    </html>`;
}

/**
 * Codifica el mensaje en base64url (formato requerido por Gmail API)
 */
function encodeMessage(to, subject, htmlBody) {
  const message = [
    `To: ${to}`,
    'Content-Type: text/html; charset=utf-8',
    'MIME-Version: 1.0',
    `Subject: ${subject}`,
    '',
    htmlBody,
  ].join('\n');

  return Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Envía el reporte por email.
 * @param {object[]} items        ítems normalizados
 * @param {object[]} priceAlerts
 * @param {object[]} promoAlerts
 * @param {string}   size         medida rastreada
 */
async function sendReport({ items, priceAlerts, promoAlerts, size }) {
  const recipient = process.env.GMAIL_RECIPIENT;
  if (!recipient) {
    console.warn('  [Email] GMAIL_RECIPIENT no configurado — saltando');
    return;
  }

  const hasAlerts = priceAlerts.length > 0 || promoAlerts.length > 0;
  const subjectPrefix = hasAlerts ? '🚨 ALERTA' : '📊 Reporte';
  const subject = `${subjectPrefix} Precios Llantas ${size} — ${dayjs().format('DD/MM/YYYY')}`;

  const html = buildHtml({ items, priceAlerts, promoAlerts, size });

  try {
    const gmail = await getGmailClient();
    const raw = encodeMessage(recipient, subject, html);
    await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
    console.log(`  [Email] ✓ Reporte enviado a ${recipient}`);
  } catch (err) {
    console.error(`  [Email] Error enviando email: ${err.message}`);
  }
}

module.exports = { sendReport };

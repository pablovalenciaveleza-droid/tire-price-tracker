# Tire Price Tracker — Interllantas Colombia

Scraper de precios de llantas para los 5 principales retailers colombianos.

## Setup rápido

```bash
cd C:/Users/pvalencia/SCRAPING/tire-price-tracker
npm install
cp .env.example .env        # completar con credenciales reales
node index.js --dry-run     # probar sin escribir a Sheets ni email
node index.js               # run completo
```

## Variables de entorno (.env)

| Variable           | Descripción |
|--------------------|-------------|
| `GOOGLE_SHEET_ID`  | ID del spreadsheet (en la URL de Google Sheets) |
| `GMAIL_RECIPIENT`  | Email que recibe los reportes |
| `APIFY_TOKEN`      | Token de Apify (fallback scraper) |
| `ANTHROPIC_API_KEY`| Key de Claude API (fallback Vision) |

## Credenciales de Google

1. Crear Service Account en Google Cloud Console
2. Activar Google Sheets API y Gmail API
3. Descargar JSON de la cuenta → guardar en `credentials/google-credentials.json`
4. Compartir el spreadsheet con el email de la Service Account (rol Editor)
5. Para Gmail: activar Domain-Wide Delegation e impersonar la cuenta remitente

## Agregar una nueva medida

Editar [config/sizes.js](config/sizes.js):
```js
const SIZES = ['185/60R14', '195/65R15'];  // agregar aquí
```

## Agregar una nueva categoría de marcas

Editar [config/brands.js](config/brands.js):
```js
const BRANDS = {
  premium: ['Falken', 'Yokohama', 'Bridgestone'],
  midrange: ['Kumho', 'Hankook'],  // nueva categoría
};
```

## Ajustar selectores de un sitio

Si un sitio cambia su estructura HTML, actualizar los selectores en [config/sites.js](config/sites.js).
Cada sitio tiene `selectors: { container, price, promoPrice, promoFlag, brand, size }`.

Para depurar un sitio específico:
```js
const { scrape } = require('./scrapers/virtualllantas');
scrape('185/60R14', ['Falken']).then(console.log);
```

## Estrategia de scraping (3 intentos)

1. **Puppeteer Stealth** — headless Chrome con evasión de bot-detection
2. **Apify** — actor `apify~web-scraper` vía REST API (requiere `APIFY_TOKEN`)
3. **Claude Vision** — screenshot + `claude-sonnet-4-6` con prompt estructurado (requiere `ANTHROPIC_API_KEY`)

## Lógica de alertas

- **Alerta de precio**: competidor ≥10% más barato que interllantas.com para la misma marca+medida
- **Alerta de promo**: cualquier precio tachado o badge de oferta detectado

El umbral se puede ajustar en [alerts/index.js](alerts/index.js) → `PRICE_THRESHOLD`.

## Estructura del proyecto

```
config/         — marcas, medidas, sitios y selectores
scrapers/       — un archivo por sitio + base-scraper.js
normalizer/     — estandarización a formato común
alerts/         — motor de alertas
reports/        — Google Sheets y Gmail
credentials/    — google-credentials.json (gitignored)
index.js        — orquestador principal
```

## Dashboard (Looker Studio)

Conectar Looker Studio al spreadsheet de Google Sheets.
Usar la pestaña del día como fuente de datos y crear:
- Tabla comparativa de precios por sitio/marca
- Línea de tiempo de precios (historial)
- Tarjetas KPI: precio mínimo, sitio más barato, # de promociones activas

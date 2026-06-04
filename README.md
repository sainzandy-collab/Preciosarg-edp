# Senigalia — Análisis de Precios
App de análisis de competencia con actualización automática de precios.

## Estructura
```
senigalia/
├── api/
│   └── scrape.js       ← Función serverless (Pigmento, Simplicity, MeLi)
├── public/
│   └── index.html      ← Frontend completo
├── vercel.json         ← Configuración de Vercel
└── README.md
```

## Deploy en Vercel (paso a paso)

### 1. Subir a GitHub
1. Andá a github.com → "New repository"
2. Nombre: `senigalia-precios`
3. Privado ✓ → "Create repository"
4. Subí todos estos archivos (arrastrá la carpeta o usá GitHub Desktop)

### 2. Conectar con Vercel
1. Andá a vercel.com → "Add New Project"
2. Importá el repo `senigalia-precios`
3. Framework Preset: **Other**
4. Root Directory: (dejalo vacío)
5. Click "Deploy" → ¡listo!

### 3. Actualizar la URL en index.html
Una vez deployado, Vercel te da una URL tipo `senigalia-precios.vercel.app`.
Abrí `public/index.html`, buscá esta línea:
```
: 'https://senigalia.vercel.app'
```
Reemplazá por tu URL real, hacé commit y Vercel se actualiza solo.

## Uso
- **🔄 Actualizar Precios** — sincroniza Pigmento, Simplicity y Mercado Libre
- **🔍 Buscar Mercado** — búsqueda manual en tiempo real
- Asociá cada precio de competencia a una fragancia Senigalia para el análisis comparativo

## Fuentes soportadas
| Fuente | Método | Descripción |
|--------|--------|-------------|
| Pigmento | VTEX API | Top ventas + búsqueda |
| Simplicity | VTEX API | Fragancias + búsqueda |
| Mercado Libre | API oficial | Búsqueda por keyword |

## Endpoints API
- `GET /api/scrape?source=pigmento` — todos los perfumes más vendidos
- `GET /api/scrape?source=pigmento&q=sauvage` — búsqueda específica
- `GET /api/scrape?source=simplicity` — fragancias femeninas
- `GET /api/scrape?source=mercadolibre&q=club+de+nuit` — búsqueda MeLi

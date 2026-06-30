# CODEX CHECKPOINT - Pedidos Del Bosque

## 1. Objetivo general del proyecto Del Bosque

Aplicacion web de pedidos por campana para Del Bosque - Tienda Boliviana. El objetivo es permitir que clientes reserven productos artesanales por campanas limitadas, confirmen por WhatsApp y que el administrador pueda revisar pedidos, cambiar estados, ver estadisticas y planear entregas.

## 2. Funcionalidades ya implementadas

- Landing publica con campana activa, productos, contador de cierre, cupos y total del pedido.
- Modal de datos del cliente para guardar pedido antes de abrir WhatsApp.
- Selector de direccion con mapa. Usa Google Maps si existe `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`; si no, usa Leaflet/OpenStreetMap.
- Guardado opcional de coordenadas exactas `addressLat` y `addressLng` para pedidos nuevos.
- Mensaje automatico de WhatsApp con datos del pedido.
- Panel administrador con login por cookie firmada.
- Creacion y activacion/desactivacion de campanas.
- Listado de pedidos con cliente, celular, direccion abrible en Google Maps, productos, unidades, total, delivery, campana, estado y fecha de WhatsApp.
- Acciones de pedido: aceptar, rechazar y marcar entregado.
- Estadisticas por campana: generados, aceptados, rechazados, entregados, unidades, estimado, clicks WhatsApp, tasa de aceptacion y producto mas vendido.
- Clientes recurrentes.
- Ruta de entregas para pedidos aceptados, empezando desde la ubicacion inicial `-17.384809, -66.061117`.
- Planeador de ruta por cercania estimada usando coordenadas guardadas o geocodificacion.
- Boton para abrir la ruta ordenada en Google Maps.
- Fecha de entrega se maneja visualmente como dia, sin hora.

## 3. Archivos principales creados o modificados

- `app/page.tsx`: carga campana activa y productos para la landing.
- `app/layout.tsx`: metadata global, favicon y estilos.
- `app/globals.css`: Tailwind y estilos base.
- `components/LandingPage.tsx`: UI publica, productos, modal y envio de pedido.
- `components/AddressMapPickerInput.tsx`: selector de direccion con Google Maps o Leaflet.
- `components/AdminDashboard.tsx`: panel admin, pedidos, campanas, estadisticas, estados y ruta de entregas.
- `components/BrandLogo.tsx`: logo reutilizable.
- `lib/business.ts`: reglas de campana, formato de fechas, WhatsApp y mapas.
- `lib/auth.ts`: cookies firmadas de administrador.
- `lib/config.ts`: configuracion de WhatsApp y sesion.
- `lib/prisma.ts`: Prisma Client compartido.
- `app/api/orders/route.ts`: crea pedidos publicos.
- `app/api/campaigns/active/route.ts`: datos publicos de campana activa.
- `app/api/admin/login/route.ts`: login admin.
- `app/api/admin/logout/route.ts`: logout admin.
- `app/api/admin/campaigns/route.ts`: listar y crear campanas.
- `app/api/admin/campaigns/[id]/route.ts`: activar/desactivar campanas.
- `app/api/admin/orders/route.ts`: listar pedidos admin.
- `app/api/admin/orders/[id]/route.ts`: actualizar estado de pedidos.
- `app/api/admin/stats/route.ts`: estadisticas admin.
- `app/api/admin/delivery/route.ts`: datos de delivery/ruta.
- `app/api/admin/geocode/route.ts`: geocodificacion admin para planeacion de ruta.
- `prisma/schema.prisma`: modelos de base de datos.
- `prisma/migrations/20260629142000_init_supabase/migration.sql`: migracion inicial.
- `prisma/migrations/20260630023000_customer_coordinates/migration.sql`: columnas de coordenadas.
- `prisma/apply-migration.ts`: aplica migracion inicial en Supabase.
- `prisma/apply-coordinate-migration.ts`: aplica columnas `addressLat/addressLng`.
- `prisma/seed-pg.ts`: seed en Supabase/PostgreSQL.
- `prisma/check-db.ts`: chequeo de conteos.
- `prisma/check-campaigns.ts`: chequeo de campanas.

## 4. Modelos de base de datos existentes

- `Admin`: administrador con email unico y hash de contrasena.
- `Campaign`: campanas de pedidos con fechas, cupos, estado activo y pedidos relacionados.
- `Customer`: clientes con nombre, celular, direccion, coordenadas opcionales y referencia.
- `Product`: productos disponibles con nombre, precio y estado activo.
- `Order`: pedido asociado a campana y cliente, con estado, unidades, total, delivery gratis y click de WhatsApp.
- `OrderItem`: items del pedido con producto, cantidad, precio unitario y subtotal.
- `OrderStatus`: enum con `pendiente_confirmacion`, `aceptado`, `rechazado`, `entregado`.

## 5. Rutas publicas existentes

- `GET /`: landing publica.
- `GET /api/campaigns/active`: campana activa, productos, cupos y estado abierto/cerrado.
- `POST /api/orders`: crea pedido y devuelve URL de WhatsApp.
- Assets publicos:
  - `/logoDelBosque.jpg`
  - `/logo-del-bosque.svg`
  - `/Galletas de chocolate.jpg`
  - `/Galletas de avena.jpg`

## 6. Rutas/admin existentes

- `GET /admin`: panel administrador.
- `POST /api/admin/login`: login.
- `POST /api/admin/logout`: logout.
- `GET /api/admin/campaigns`: listar campanas.
- `POST /api/admin/campaigns`: crear campana.
- `PATCH /api/admin/campaigns/[id]`: activar/desactivar campana.
- `GET /api/admin/orders`: listar pedidos.
- `PATCH /api/admin/orders/[id]`: cambiar estado del pedido.
- `GET /api/admin/stats`: estadisticas.
- `GET /api/admin/delivery`: pedidos de delivery y URL de ruta.
- `POST /api/admin/geocode`: geocodificar direccion para ruta.

## 7. Que falta implementar

- Agregar `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` real en `.env` para usar Google Maps en el selector de direccion.
- Reiniciar el servidor despues de agregar esa clave.
- Verificar en navegador el flujo completo de Google Maps: autocompletado, pin, reverse geocoding y guardado de coordenadas.
- Actualizar pedidos antiguos sin coordenadas si se quiere precision completa en la ruta.
- Definir el dominio real y restringir la API key de Google Maps por dominio.
- Preparar variables de entorno para produccion.
- Agregar UI para editar direccion/coordenadas de un pedido desde admin.
- Agregar control de presupuesto/alertas en Google Cloud si se usa Maps Platform.

## 8. Errores o bugs pendientes

- Sin `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, el selector usa OpenStreetMap/Leaflet y puede ser menos preciso.
- Los pedidos antiguos no tienen `addressLat/addressLng`; la ruta depende de geocodificacion textual para esos casos.
- La distancia en la tabla de ruta es aproximada en linea recta entre puntos, no distancia real por calles.
- Google Maps calcula la ruta por calles al abrir el enlace, pero puede reordenar o interpretar paradas segun sus reglas.
- Hay texto con caracteres mal codificados en algunas cadenas antiguas del proyecto, por ejemplo `CampaÃ±a`.
- El endpoint admin actualmente devuelve `401` tambien cuando hay errores internos en algunos `catch`, lo que puede ocultar errores reales.
- `DATABASE_URL` usa `connection_limit=1`; por eso las llamadas admin se cargan en secuencia. Si se vuelve a paralelizar puede reaparecer timeout de pool.

## 9. Comandos utiles

Instalar dependencias:

```bash
npm install
```

Generar Prisma Client:

```bash
npx prisma generate
```

Aplicar migracion inicial:

```bash
npm run db:apply
```

Aplicar columnas de coordenadas:

```bash
npx tsx prisma/apply-coordinate-migration.ts
```

Ejecutar seed:

```bash
npm run db:seed
```

Levantar proyecto en desarrollo:

```bash
npm run dev
```

Verificar TypeScript:

```bash
npx tsc --noEmit
```

Chequear base de datos:

```bash
npx tsx prisma/check-db.ts
```

Chequear campanas:

```bash
npx tsx prisma/check-campaigns.ts
```

## 10. Proximo paso recomendado

Crear una API key de Google Maps Platform, habilitar `Maps JavaScript API`, `Places API` y `Geocoding API`, agregarla como `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` en `.env`, reiniciar `npm run dev` y probar un pedido nuevo seleccionando el pin exacto. Luego verificar en admin que ese pedido aparezca en la ruta usando coordenadas guardadas.

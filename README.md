# Pedidos Del Bosque

Landing de pedidos por campaña para **Del Bosque - Tienda Boliviana**, con panel administrador, pedidos por WhatsApp y base de datos Supabase/PostgreSQL usando Prisma Client.

## Requisitos

- Node.js 20 o superior.
- npm.

## Configuración

1. Instala dependencias:

```bash
npm install
```

2. Crea el archivo `.env`:

```bash
cp .env.example .env
```

3. Usa el proyecto Supabase `delbosque-web`:

- Project ref: `tvmchtmplvvnizwrqvsu`
- Project URL: `https://tvmchtmplvvnizwrqvsu.supabase.co`

Configura las cadenas de conexión:

```env
DATABASE_URL="postgresql://postgres.tvmchtmplvvnizwrqvsu:TU_PASSWORD_DE_SUPABASE@POOLER_HOST_DE_SUPABASE:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres:TU_PASSWORD_DE_SUPABASE@db.tvmchtmplvvnizwrqvsu.supabase.co:5432/postgres"
ADMIN_EMAIL="admin@delbosque.bo"
ADMIN_PASSWORD="cambia-esta-clave"
ADMIN_SESSION_SECRET="cambia-este-secreto-largo"
WHATSAPP_NUMBER="59165345962"
```

Usa `DATABASE_URL` con el pooler de Supabase para la app. Usa `DIRECT_URL` con la conexión directa para migraciones de Prisma.

Para cambiar el número de WhatsApp, edita `WHATSAPP_NUMBER` usando formato internacional sin `+`.

La selección de dirección usa OpenStreetMap y Leaflet, por lo que no necesita API key ni cuenta de pago.

## Base de datos

Genera Prisma Client y ejecuta migraciones contra Supabase:

```bash
npm run prisma:generate
npm run db:apply
```

Luego carga datos iniciales:

```bash
npm run seed
```

El seed crea:

- Admin único con las credenciales del `.env`.
- Galletas de Chocolate con Almendra - Bs 45.
- Galletas de Avena con chispas de chocolate - Bs 45.

## Desarrollo

```bash
npm run dev
```

Rutas principales:

- Landing pública: `http://localhost:3000`
- Panel admin: `http://localhost:3000/admin`

## Crear el proyecto en Supabase

1. Entra a Supabase y crea un proyecto nuevo.
2. Ve a Project Settings > Database.
3. Copia la cadena pooler/transaccional para `DATABASE_URL`.
4. Copia la cadena directa para `DIRECT_URL`.
5. Reemplaza `POOLER_HOST_DE_SUPABASE` y `TU_PASSWORD_DE_SUPABASE` en `.env`.
6. Ejecuta `npm run db:apply` y `npm run seed`.

## Uso del administrador

1. Entra a `/admin`.
2. Inicia sesión con `ADMIN_EMAIL` y `ADMIN_PASSWORD`.
3. Crea una campaña indicando nombre, fechas, entrega, máximo de pedidos y si estará activa.
4. Solo puede haber una campaña activa; al activar una, las demás se desactivan.
5. Revisa pedidos en la tabla.
6. Usa los botones para aceptar, rechazar o marcar como entregado.
7. Cuando la campaña termina, aparece la sección Delivery con pedidos aceptados y botón para abrir ruta en Google Maps.

## Flujo de pedido

El cliente selecciona cantidades, completa nombre, celular y dirección. Antes de abrir WhatsApp, el pedido se guarda con estado `pendiente_confirmacion` y `whatsappClickedAt`. Luego se abre `https://wa.me/...` con el mensaje automático.

El pedido no se acepta automáticamente. El administrador debe revisarlo y cambiar el estado manualmente.

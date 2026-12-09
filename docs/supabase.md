# Conectar Supabase (login + colección en la nube)

Sin Supabase la app funciona en local (IndexedDB, sin login). Con Supabase cada colega entra
con **usuario y contraseña que le das tú**, y su colección se guarda en la nube.

La CLI de Supabase está como dependencia de desarrollo (`npx supabase …`, en PowerShell
`npx.cmd supabase …`).

## 1. Crear el proyecto (gratis)

1. Entra en <https://supabase.com> → **New project**. Región: *West EU (Ireland)* o la más cercana.
2. Inicia sesión en la CLI (abre el navegador) y enlaza el repo con el proyecto
   (el *project ref* es lo que va antes de `.supabase.co`):

   ```powershell
   npx.cmd supabase login
   npx.cmd supabase link --project-ref <ref>
   ```

3. Aplica las migraciones de `supabase/migrations` y despliega la Edge Function:

   ```powershell
   npx.cmd supabase db push --remote
   npx.cmd supabase functions deploy admin-users --no-verify-jwt --use-api
   ```

   Sin `--remote` la CLI apunta a una base local (Docker). `--no-verify-jwt`: la función
   valida ella misma el JWT y el rol (el chequeo de la pasarela no va bien con las claves
   nuevas `sb_publishable_…`). `--use-api` empaqueta en Supabase sin Docker.

   **Ojo:** los proyectos nuevos no dan privilegios por defecto sobre `public` a la Data API.
   Cada tabla nueva necesita su `grant … to authenticated` en la misma migración
   (ver `20261128020000_table_grants.sql`); sin él PostgREST responde `42501 permission denied`.

   Si el dominio de los usuarios no es `tcg-booster.app`:
   `npx.cmd supabase secrets set USERNAME_DOMAIN=<dominio>` (el mismo que `environment.ts → auth.usernameDomain`).

## 2. Cerrar el registro (solo entra quien tú digas)

**Authentication → Sign In / Providers → Email**:

- **Allow new users to sign up**: desactivado.
- **Confirm email**: desactivado (los emails son ficticios, nadie los va a confirmar).

Proyecto actual: `xxxpsyadtaanalfksosb` (organización "cafor", eu-west-1).

## 3. Tu usuario (admin)

Si creas usuarios en el panel **antes** de aplicar las migraciones no tendrán perfil;
la migración `20261128010000_backfill_profiles.sql` lo arregla al hacer `db push`.

**Authentication → Users → Add user → Create new user**:

| Campo | Valor |
| --- | --- |
| Email | `raul@tcg-booster.app` |
| Password | la tuya |
| Auto Confirm User | ✔ |

Y hazte admin (SQL Editor, o `npx.cmd supabase db query --remote "<sql>"`):

```sql
update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
 where email = 'raul@tcg-booster.app';
```

El rol viaja en el JWT (`app_metadata.role`): si ya tenías la sesión abierta, sal y vuelve a entrar.
`app_metadata` solo se puede escribir con la service key, así que nadie se puede hacer admin desde la app.

## 4. Cuentas para los colegas

Con tu cuenta de admin: **Estadísticas → Usuarios** (`/admin`). Desde ahí creas cuentas
(usuario + contraseña generada, con botón para copiar y enviárselas), cambias contraseñas y
borras cuentas. La pantalla llama a la Edge Function `admin-users`
(`supabase/functions/admin-users`), que comprueba tu JWT y tu rol y es la única que usa la
service key: la key nunca llega al navegador.

Tu colega solo escribe `dani` y su contraseña: la app añade `@tcg-booster.app` sola. El nombre
que se muestra es lo que va antes de la `@`; los emails no tienen que existir de verdad.

## 5. Conectar la app

**Project Settings → API**: copia *Project URL* y la clave *anon / publishable*, y en
`src/environments/environment.ts`:

```ts
collectionBackend: 'supabase',
supabase: {
  url: 'https://xxxx.supabase.co',
  anonKey: 'eyJ...',
},
```

La anon key es pública por diseño: la seguridad la dan las políticas RLS
(cada uno solo modifica lo suyo; entre amigos todos pueden ver las colecciones de los demás;
el nombre de usuario no se puede cambiar desde el cliente).

## Colección local → cuenta (primer login)

La primera vez que alguien inicia sesión en un dispositivo, la colección que tenía en local
(IndexedDB, de antes de tener cuenta) se sube a su cuenta (`core/collection/local-import.ts`):

- Las cartas se **suman** a lo que ya haya en la cuenta (se conserva la fecha más antigua) y
  se añade el histórico de sobres. Aparece un aviso "Colección guardada en tu cuenta".
- Es atómica e idempotente: la función `import_local_collection` registra
  `(usuario, dispositivo)` en `local_imports` dentro de la misma transacción, así que un
  reintento tras un corte no duplica nada.
- Solo una vez por dispositivo: queda marcado en la tabla `meta` de IndexedDB y no se sube
  a otra cuenta que entre después en ese mismo móvil.
- Si falla (sin red) no bloquea la carga y se reintenta en el siguiente arranque.
- La copia local no se borra.

## Avisos push (cambios y racha)

Ya están la tabla `push_subscriptions`, la Edge Function `notify` y el interruptor en Estadísticas → Ajustes.
Falta activarlos (una vez):

1. Generar las claves VAPID de la app:

   ```powershell
   npx.cmd web-push generate-vapid-keys
   ```

2. Guardarlas como secretos de Supabase (la privada **nunca** en el repo) junto con un secreto para la tarea diaria
   (cualquier texto largo aleatorio):

   ```powershell
   npx.cmd supabase secrets set VAPID_PUBLIC_KEY=<pública> VAPID_PRIVATE_KEY=<privada> VAPID_SUBJECT=mailto:admin@tcg-booster.app CRON_SECRET=<aleatorio>
   ```

3. Pegar la clave **pública** en `src/environments/environment.ts → push.vapidPublicKey`.

4. Programar el recordatorio de racha (SQL Editor; cron va en UTC: 19:00 UTC = 20:00 en invierno en España):

   ```sql
   create extension if not exists pg_cron;
   create extension if not exists pg_net;
   select cron.schedule('tcg-racha', '0 19 * * *', $$
     select net.http_post(
       url := 'https://xxxpsyadtaanalfksosb.supabase.co/functions/v1/notify',
       headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
       body := '{"kind":"streak"}'::jsonb
     );
   $$);
   ```

Los avisos solo funcionan con el build de producción (service worker) servido por HTTPS o `localhost`; en
iPhone, solo con la app añadida a la pantalla de inicio. Al activarlos llega un aviso de prueba.

## Pendiente

- Ver las colecciones de los amigos (fase social).

### Avisos de eventos (09-12-2026)

`notify` con `{ kind: 'events' }` (secreto `CRON_SECRET`) avisa a todos los que tienen avisos cuando empieza la hora de
hits (fin de semana y fiestas, copia de `HITS_HOURS`/`HOLIDAY_HITS` de `core/economy/events.ts`), el Miércoles
flashback (10:00 hora de España) o una hora x2 del admin (`hit_boosts`, al llegar su `starts_at`). Mira la hora de
España, así que no hay que tocar nada con el cambio de horario. Programado en producción el 09-12-2026 (tarea `tcg-eventos`, cada 5 minutos; reutiliza la cabecera de `tcg-racha`):

```sql
select cron.schedule('tcg-eventos', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://xxxpsyadtaanalfksosb.supabase.co/functions/v1/notify',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', '<CRON_SECRET>'),
    body := '{"kind":"events"}'::jsonb
  );
$$);
```

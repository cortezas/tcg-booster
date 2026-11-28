# Conectar Supabase (login + colección en la nube)

Sin Supabase la app funciona en local (IndexedDB, sin login). Con Supabase cada colega entra
con **usuario y contraseña que le das tú**, y su colección se guarda en la nube.

## 1. Crear el proyecto (gratis)

1. Entra en <https://supabase.com> → **New project**. Región: *West EU (Ireland)* o la más cercana.
2. Cuando termine de crearse: **SQL Editor → New query**, pega el contenido de
   `supabase/migrations/20261127000000_initial_schema.sql` y pulsa **Run**.

## 2. Cerrar el registro (solo entra quien tú digas)

**Authentication → Sign In / Providers → Email**:

- **Allow new users to sign up**: desactivado.
- **Confirm email**: desactivado (los emails son ficticios, nadie los va a confirmar).

## 3. Crear usuarios

**Authentication → Users → Add user → Create new user**:

| Campo | Valor |
| --- | --- |
| Email | `<usuario>@tcg-booster.app` (p. ej. `raul@tcg-booster.app`) |
| Password | la que le vayas a dar |
| Auto Confirm User | ✔ |

En la app tu colega solo escribe `raul` y su contraseña: la app añade `@tcg-booster.app` sola
(se configura en `environment.ts → auth.usernameDomain`). El nombre que se muestra es lo que va
antes de la `@`. Los emails no tienen que existir de verdad.

Para cambiar una contraseña: **Users → (usuario) → ⋯ → Send password recovery** no sirve con emails
falsos; usa **⋯ → Update user** / bórralo y créalo de nuevo.

## 4. Conectar la app

**Project Settings → API** (o **Data API**): copia *Project URL* y la clave *anon / public*, y en
`src/environments/environment.ts`:

```ts
collectionBackend: 'supabase',
supabase: {
  url: 'https://xxxx.supabase.co',
  anonKey: 'eyJ...',
},
```

La anon key es pública por diseño: la seguridad la dan las políticas RLS de la migración
(cada uno solo modifica lo suyo; entre amigos todos pueden ver las colecciones de los demás).

## Pendiente

- Migrar la colección local (IndexedDB) a la cuenta en el primer login.
- Ver las colecciones de los amigos.

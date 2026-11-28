// Edge Function: gestión de usuarios para el administrador (Deno).
//
// La service key solo existe aquí (SUPABASE_SERVICE_ROLE_KEY la inyecta Supabase):
// el cliente manda su JWT y la función comprueba que su app_metadata.role sea 'admin'.
//
// POST { action: 'list' }
// POST { action: 'create', username, password }
// POST { action: 'set-password', userId, password }
// POST { action: 'delete', userId }
//
// Despliegue: npx supabase functions deploy admin-users
// Opcional: npx supabase secrets set USERNAME_DOMAIN=tcg-booster.app

import { createClient } from 'jsr:@supabase/supabase-js@2';

const DOMAIN = Deno.env.get('USERNAME_DOMAIN') ?? 'tcg-booster.app';
const MIN_PASSWORD = 6;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface AdminUser {
  id: string;
  username: string;
  isAdmin: boolean;
  createdAt: string;
  lastSignInAt: string | null;
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** "Raúl " → "raul". Mismas reglas que AuthService.toEmail en el cliente. */
function slugify(username: string): string {
  return username
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9._-]/g, '');
}

function checkPassword(password: unknown): string {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new HttpError(400, `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
  }
  return password;
}

function checkUserId(userId: unknown): string {
  if (typeof userId !== 'string' || !/^[0-9a-f-]{36}$/i.test(userId)) {
    throw new HttpError(400, 'Usuario no válido.');
  }
  return userId;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Método no permitido.' }, 405);

  try {
    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // ¿Quién llama? Validamos el JWT contra Auth (no nos fiamos del payload sin verificar).
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) throw new HttpError(401, 'Necesitas iniciar sesión.');
    const { data: caller, error: callerError } = await admin.auth.getUser(token);
    if (callerError || !caller.user) throw new HttpError(401, 'Sesión no válida. Vuelve a entrar.');
    if (caller.user.app_metadata?.['role'] !== 'admin') {
      throw new HttpError(403, 'Solo el administrador puede gestionar usuarios.');
    }

    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case 'list': {
        const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
        if (error) throw error;
        const users: AdminUser[] = data.users
          .map((u) => ({
            id: u.id,
            username: (u.user_metadata?.['username'] as string | undefined) ?? u.email?.split('@')[0] ?? '?',
            isAdmin: u.app_metadata?.['role'] === 'admin',
            createdAt: u.created_at,
            lastSignInAt: u.last_sign_in_at ?? null,
          }))
          .sort((a, b) => a.username.localeCompare(b.username, 'es'));
        return json({ users });
      }

      case 'create': {
        const display = typeof body.username === 'string' ? body.username.trim() : '';
        const slug = slugify(display);
        if (slug.length < 2 || slug.length > 32) {
          throw new HttpError(400, 'El usuario debe tener entre 2 y 32 letras o números.');
        }
        const password = checkPassword(body.password);
        const { data, error } = await admin.auth.admin.createUser({
          email: `${slug}@${DOMAIN}`,
          password,
          email_confirm: true,
          user_metadata: { username: slug },
        });
        if (error) {
          if (/already|exists|registered/i.test(error.message)) {
            throw new HttpError(409, `Ya existe el usuario "${slug}".`);
          }
          throw error;
        }
        return json({ user: { id: data.user.id, username: slug } }, 201);
      }

      case 'set-password': {
        const userId = checkUserId(body.userId);
        const password = checkPassword(body.password);
        const { error } = await admin.auth.admin.updateUserById(userId, { password });
        if (error) throw error;
        return json({ ok: true });
      }

      case 'delete': {
        const userId = checkUserId(body.userId);
        if (userId === caller.user.id) throw new HttpError(400, 'No puedes borrar tu propia cuenta.');
        const { error } = await admin.auth.admin.deleteUser(userId);
        if (error) throw error;
        return json({ ok: true });
      }

      default:
        throw new HttpError(400, 'Acción desconocida.');
    }
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Error inesperado del servidor.' }, 500);
  }
});

import { ref, readonly } from 'vue';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

interface AuthUser {
  id: string;
  email: string;
  username: string | null;
}

const token = ref<string | null>(localStorage.getItem('access_token'));
const user = ref<AuthUser | null>(null);

function parseToken(raw: string): AuthUser | null {
  try {
    const payload = JSON.parse(atob(raw.split('.')[1]));
    return { id: payload.sub, email: payload.email, username: payload.username ?? null };
  } catch {
    return null;
  }
}

async function hydrateUser(): Promise<void> {
  if (!token.value) return;
  // Pré-remplissage depuis le JWT pour un affichage immédiat
  user.value = parseToken(token.value);
  // Puis hydratation depuis l'API pour avoir le username à jour
  try {
    const res = await fetch(`${API_URL}/users/me`, {
      headers: { Authorization: `Bearer ${token.value}` },
    });
    if (res.ok) {
      const data: { id: string; email: string; username: string | null } = await res.json();
      user.value = { id: data.id, email: data.email, username: data.username };
    } else {
      // Token invalide ou expiré
      token.value = null;
      user.value = null;
      localStorage.removeItem('access_token');
    }
  } catch {
    // Réseau indisponible — on garde les données du JWT
  }
}

hydrateUser();

export function useAuth() {
  async function requestCode(email: string): Promise<void> {
    const res = await fetch(`${API_URL}/auth/request-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) throw new Error("Impossible d'envoyer le code, réessaie.");
  }

  async function verifyCode(email: string, code: string): Promise<{ isNewUser: boolean }> {
    const res = await fetch(`${API_URL}/auth/verify-code`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    if (!res.ok) throw new Error('Code invalide ou expiré.');
    const data: { access_token: string; is_new_user: boolean } = await res.json();
    token.value = data.access_token;
    localStorage.setItem('access_token', data.access_token);
    user.value = parseToken(data.access_token);
    return { isNewUser: data.is_new_user };
  }

  async function setUsername(username: string): Promise<void> {
    const res = await fetch(`${API_URL}/users/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.value}`,
      },
      body: JSON.stringify({ username }),
    });
    if (res.status === 409) throw new Error('Ce pseudo est déjà pris.');
    if (!res.ok) throw new Error('Erreur lors de la mise à jour.');
    if (user.value) user.value = { ...user.value, username };
  }

  function logout(): void {
    token.value = null;
    user.value = null;
    localStorage.removeItem('access_token');
  }

  return {
    token: readonly(token),
    user: readonly(user),
    requestCode,
    verifyCode,
    setUsername,
    logout,
  };
}

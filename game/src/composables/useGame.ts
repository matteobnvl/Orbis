import { ref, readonly } from 'vue';
import { useAuth } from './useAuth';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface Circle {
  id: string;
  userId: string;
  resource_type: 'rune' | 'lueur' | 'eclat' | 'obsidienne' | 'ether';
  seed: number;
  created_at: string;
}

const circle    = ref<Circle | null>(null);
const checking  = ref(false);

export function useGame() {
  const { token } = useAuth();

  function authHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    };
  }

  async function fetchCircle(): Promise<void> {
    if (!token.value) return;
    checking.value = true;
    try {
      const res = await fetch(`${API_URL}/game/me`, { headers: authHeaders() });
      circle.value = res.ok ? (await res.json()) as Circle | null : null;
    } catch {
      circle.value = null;
    } finally {
      checking.value = false;
    }
  }

  async function ensureCircle(): Promise<Circle> {
    if (circle.value) return circle.value;

    const create = await fetch(`${API_URL}/game/start`, {
      method: 'POST',
      headers: authHeaders(),
    });

    if (!create.ok) throw new Error('Impossible de créer le monde, réessaie.');

    circle.value = await create.json() as Circle;
    return circle.value;
  }

  return {
    circle:   readonly(circle),
    checking: readonly(checking),
    fetchCircle,
    ensureCircle,
  };
}

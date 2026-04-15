import { ref, readonly } from 'vue';
import { useAuth } from './useAuth';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// ─── Types (miroir du backend) ────────────────────────────────────────────────

export interface Quest {
  id:           string;
  title:        string;
  description:  string;
  status:       'active' | 'completed' | 'failed';
  startedAt:    string;
  completedAt?: string;
}

export interface GameStateData {
  chapter:        number;
  currentQuestId: string | null;
  quests:         Quest[];
  flags:          Record<string, boolean>;
  crystals?:      number;
}

export interface GameState {
  id:        string;
  userId:    string;
  data:      GameStateData;
  createdAt: string;
  updatedAt: string;
}

// ─── État partagé (singleton) ─────────────────────────────────────────────────

const gameState  = ref<GameState | null>(null);
const gsChecking = ref(false);
let updateQueue: Promise<void> = Promise.resolve();

// ─────────────────────────────────────────────────────────────────────────────

export function useGameState() {
  const { token } = useAuth();

  function authHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token.value}`,
    };
  }

  async function fetchGameState(): Promise<void> {
    if (!token.value) return;
    gsChecking.value = true;
    try {
      const res = await fetch(`${API_URL}/game/state`, { headers: authHeaders() });
      gameState.value = res.ok ? (await res.json()) as GameState | null : null;
    } catch {
      gameState.value = null;
    } finally {
      gsChecking.value = false;
    }
  }

  async function createGameState(): Promise<GameState> {
    const res = await fetch(`${API_URL}/game/state`, {
      method:  'POST',
      headers: authHeaders(),
    });
    if (!res.ok) throw new Error('Impossible de créer la partie, réessaie.');
    gameState.value = await res.json() as GameState;
    return gameState.value;
  }

  function updateGameState(patch: Partial<GameStateData>): Promise<void> {
    const promise = updateQueue.then(async () => {
      if (!gameState.value) return;
      const res = await fetch(`${API_URL}/game/state`, {
        method:  'PATCH',
        headers: authHeaders(),
        body:    JSON.stringify({ data: patch }),
      });
      if (res.ok) gameState.value = await res.json() as GameState;
    }).catch(err => {
      console.error('Erreur lors de la mise à jour de l\'état :', err);
    });
    
    updateQueue = promise;
    return promise;
  }

  /** Marque une quête comme terminée et retourne le state mis à jour. */
  async function completeQuest(questId: string): Promise<void> {
    const state = gameState.value?.data;
    if (!state) return;

    const updatedQuests = state.quests.map(q =>
      q.id === questId
        ? { ...q, status: 'completed' as const, completedAt: new Date().toISOString() }
        : q,
    );

    await updateGameState({
      quests:         updatedQuests,
      currentQuestId: null,
    });
  }

  return {
    gameState,
    gsChecking:  readonly(gsChecking),
    fetchGameState,
    createGameState,
    updateGameState,
    completeQuest,
  };
}

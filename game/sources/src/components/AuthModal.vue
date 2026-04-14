<script setup lang="ts">
import { ref } from 'vue';
import { useAuth } from '../composables/useAuth';

const emit = defineEmits<{ close: [] }>();

const { requestCode, verifyCode, setUsername } = useAuth();

type Step = 'email' | 'code' | 'username';

const step = ref<Step>('email');
const email = ref('');
const code = ref('');
const username = ref('');
const error = ref('');
const loading = ref(false);

async function submitEmail() {
  error.value = '';
  loading.value = true;
  try {
    await requestCode(email.value);
    step.value = 'code';
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Erreur inconnue.';
  } finally {
    loading.value = false;
  }
}

async function submitCode() {
  error.value = '';
  loading.value = true;
  try {
    const { isNewUser } = await verifyCode(email.value, code.value);
    if (isNewUser) {
      step.value = 'username';
    } else {
      emit('close');
    }
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Erreur inconnue.';
  } finally {
    loading.value = false;
  }
}

async function submitUsername() {
  error.value = '';
  loading.value = true;
  try {
    await setUsername(username.value);
    emit('close');
  } catch (e: unknown) {
    error.value = e instanceof Error ? e.message : 'Erreur inconnue.';
  } finally {
    loading.value = false;
  }
}

function handleCodeInput(e: Event) {
  const val = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6);
  code.value = val;
  (e.target as HTMLInputElement).value = val;
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')">
    <div class="modal">
      <button class="modal-close" @click="emit('close')">✕</button>

      <template v-if="step === 'email'">
        <h2>Connexion</h2>
        <p class="subtitle">Entre ton email pour recevoir un code.</p>
        <form @submit.prevent="submitEmail">
          <input
            v-model="email"
            type="email"
            placeholder="player@email.com"
            autocomplete="email"
            required
            autofocus
          />
          <p v-if="error" class="error">{{ error }}</p>
          <button type="submit" :disabled="loading">
            {{ loading ? 'Envoi...' : 'Recevoir le code' }}
          </button>
        </form>
      </template>

      <template v-else-if="step === 'username'">
        <h2>Choisis ton pseudo</h2>
        <p class="subtitle">Il sera visible par les autres joueurs.</p>
        <form @submit.prevent="submitUsername">
          <input
            v-model="username"
            type="text"
            placeholder="MonPseudo42"
            minlength="3"
            maxlength="32"
            pattern="[a-zA-Z0-9_\-]+"
            required
            autofocus
          />
          <p class="hint">3–32 caractères · lettres, chiffres, _ et -</p>
          <p v-if="error" class="error">{{ error }}</p>
          <button type="submit" :disabled="loading || username.length < 3">
            {{ loading ? 'Enregistrement...' : 'Commencer à jouer' }}
          </button>
        </form>
      </template>
        <template v-else>
            <h2>Vérifie ta boîte mail</h2>
            <p class="subtitle">Code envoyé à <strong>{{ email }}</strong></p>
            <form @submit.prevent="submitCode">
                <input
                    :value="code"
                    @input="handleCodeInput"
                    type="text"
                    inputmode="numeric"
                    placeholder="123456"
                    autocomplete="one-time-code"
                    required
                    autofocus
                    class="code-input"
                />
                <p v-if="error" class="error">{{ error }}</p>
                <button type="submit" :disabled="loading || code.length !== 6">
                    {{ loading ? 'Vérification...' : 'Se connecter' }}
                </button>
            </form>
            <button class="link" @click="step = 'email'">← Changer d'email</button>
        </template>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
}

.modal {
  background: #0f1923;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 16px;
  padding: 2.5rem;
  width: 100%;
  max-width: 400px;
  position: relative;
  color: #fff;
}

.modal-close {
  position: absolute;
  top: 1rem;
  right: 1rem;
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  font-size: 1rem;
  cursor: pointer;
  padding: 0.25rem 0.5rem;
  transition: color 0.2s;
}
.modal-close:hover { color: #fff; }

h2 {
  margin: 0 0 0.25rem;
  font-size: 1.5rem;
}

.subtitle {
  color: rgba(255,255,255,0.5);
  margin: 0 0 1.5rem;
  font-size: 0.9rem;
}

form {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

input {
  background: rgba(255,255,255,0.07);
  border: 1px solid rgba(255,255,255,0.15);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  color: #fff;
  font-size: 1rem;
  outline: none;
  transition: border-color 0.2s;
}
input:focus { border-color: rgba(255,255,255,0.4); }
input::placeholder { color: rgba(255,255,255,0.3); }

.code-input {
  font-size: 1.75rem;
  letter-spacing: 0.5rem;
  text-align: center;
}

button[type="submit"] {
  background: #fff;
  color: #0f1923;
  border: none;
  border-radius: 8px;
  padding: 0.75rem;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: opacity 0.2s;
}
button[type="submit"]:disabled { opacity: 0.4; cursor: not-allowed; }
button[type="submit"]:not(:disabled):hover { opacity: 0.85; }

.hint {
  color: rgba(255,255,255,0.3);
  font-size: 0.8rem;
  margin: 0;
}

.error {
  color: #ff6b6b;
  font-size: 0.85rem;
  margin: 0;
}

.link {
  background: none;
  border: none;
  color: rgba(255,255,255,0.4);
  font-size: 0.85rem;
  cursor: pointer;
  margin-top: 0.75rem;
  padding: 0;
  transition: color 0.2s;
}
.link:hover { color: #fff; }
</style>

import Pocketbase, { LocalAuthStore, ClientResponseError } from 'pocketbase';
import { toast } from 'sonner';

const AUTH_STORE_KEY = 'dbp__auth';
export const authStore = new LocalAuthStore(AUTH_STORE_KEY);

export const pbClient = new Pocketbase(
  import.meta.env.VITE_POCKETBASE_URL,
  authStore,
);
pbClient.autoCancellation(false);

if (!import.meta.env.PROD && typeof window !== 'undefined') {
  window['pbClient'] = pbClient;
}

if (authStore.isValid) {
  const token = authStore.token;
  // PocketBase tries to decode an empty JSON POST if its length is unknown.
  pbClient
    .collection('users')
    .authRefresh({ body: {} })
    .catch((error: unknown) => {
      if (
        error instanceof ClientResponseError &&
        !error.isAbort &&
        (error.status === 401 || error.status === 403) &&
        authStore.token === token
      ) {
        authStore.clear();
        toast.error('Your session has ended. Please log in again.');
      }
    });
} else if (authStore.token) {
  // The SDK sends stored tokens even on sign-in, where an expired one causes a 401.
  authStore.clear();
}

export function login(email: string, password: string) {
  return pbClient.collection('users').authWithPassword(email, password);
}

export function logout() {
  pbClient.authStore.clear();
}

export function passwordReset(email: string) {
  return pbClient.collection('users').requestPasswordReset(email);
}

export function register(data: FormData) {
  data.set('emailVisibility', 'true');
  return pbClient.collection('users').create(data);
}

export function requestVerification(email: string) {
  return pbClient.collection('users').requestVerification(email);
}

export function updateProfile(data: FormData) {
  const user = authStore.record;
  if (!user?.id) {
    throw new Error('Not authenticated');
  }
  return pbClient.collection('users').update(user.id, data);
}

export function updateEmail(newEmail: string) {
  return pbClient.collection('users').requestEmailChange(newEmail);
}

export function updatePassword(
  oldPassword: string,
  password: string,
  passwordConfirm: string,
) {
  const user = authStore.record;
  if (!user?.id) {
    throw new Error('Not authenticated');
  }
  return pbClient.collection('users').update(user.id, {
    oldPassword,
    password,
    passwordConfirm,
  });
}

import { toast } from 'sonner';
import { afterEach, expect, it, vi } from 'vitest';

const user = { id: 'user-a', collectionId: 'users', collectionName: 'users' };
const payload = btoa(
  JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }),
);
const saved = `test.${payload}.saved`;
const renewed = `test.${payload}.renewed`;

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function reload(fetch: typeof globalThis.fetch) {
  const { authStore } = await import('./pocketbase');
  authStore.save(saved, user);

  // Recreate the client with only the persisted session, as on a full reload.
  vi.resetModules();
  vi.stubGlobal('fetch', fetch);
  const error = vi.spyOn(toast, 'error').mockImplementation(() => 1);
  const client = await import('./pocketbase');
  await vi.dynamicImportSettled();
  expect(fetch).toHaveBeenCalledOnce();
  return { store: client.authStore, error };
}

it('allows password login after reloading with an expired session', async () => {
  const { authStore } = await import('./pocketbase');
  authStore.save(`test.${btoa(JSON.stringify({ exp: 1 }))}.expired`, user);
  vi.resetModules();

  const fetch = vi.fn<typeof globalThis.fetch>(async (_, options) => {
    // PocketBase rejects stale authorization before checking the password.
    if (new Headers(options?.headers).has('Authorization')) {
      return Response.json({}, { status: 401 });
    }
    return Response.json({ token: renewed, record: user });
  });
  vi.stubGlobal('fetch', fetch);
  const client = await import('./pocketbase');
  expect(fetch).not.toHaveBeenCalled();
  expect(client.authStore.record).toBeNull();

  await client.login('user@example.com', 'test-password');
  expect(fetch).toHaveBeenCalledOnce();
  expect(String(fetch.mock.calls[0][0])).toMatch(
    /\/users\/auth-with-password$/,
  );
  expect(client.authStore.token).toBe(renewed);
});

it('sends a JSON object and saves the refreshed session on reload', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValue(Response.json({ token: renewed, record: user }));
  const { store, error } = await reload(fetch);
  const [url, options] = fetch.mock.calls[0];
  expect(String(url)).toMatch(/\/api\/collections\/users\/auth-refresh$/);
  expect(options).toMatchObject({ method: 'POST', body: '{}' });
  expect(store.token).toBe(renewed);
  expect(error).not.toHaveBeenCalled();
});

it.each([400, 429, 503, 0])(
  'keeps the saved login after refresh failure %i',
  async (status) => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    if (status) fetch.mockResolvedValue(Response.json({}, { status }));
    else fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const { store, error } = await reload(fetch);
    expect(store.isValid).toBe(true);
    expect(store.record?.id).toBe(user.id);
    expect(error).not.toHaveBeenCalled();
  },
);

it.each([401, 403])(
  'signs out when refresh is denied with %i',
  async (status) => {
    const { store, error } = await reload(
      vi.fn().mockResolvedValue(Response.json({}, { status })),
    );
    expect(store.isValid).toBe(false);
    expect(store.record).toBeNull();
    expect(error).toHaveBeenCalledOnce();
  },
);

it('ignores a rejected refresh for a session that has since changed', async () => {
  const pending = Promise.withResolvers<Response>();
  const { store, error } = await reload(
    vi.fn().mockReturnValue(pending.promise),
  );
  store.save(renewed, user);
  pending.resolve(Response.json({}, { status: 401 }));
  await vi.dynamicImportSettled();
  expect(store.token).toBe(renewed);
  expect(error).not.toHaveBeenCalled();
});

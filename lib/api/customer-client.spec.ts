import {
  AUTH_INVALIDATED_EVENT,
  AUTH_NOTICE_STORAGE_KEY,
  customerFetch,
} from "./customer-client";

describe("customerFetch single-flight refresh & auth invalidation", () => {
  const originalFetch = global.fetch;
  const originalWindow = global.window;

  beforeEach(() => {
    const storage = new Map<string, string>();
    const dispatchedEvents: string[] = [];
    const replaceMock = jest.fn();

    const storageObj = {
      setItem: (k: string, v: string) => storage.set(k, v),
      getItem: (k: string) => storage.get(k) ?? null,
      removeItem: (k: string) => storage.delete(k),
    };
    Object.defineProperty(global, "sessionStorage", {
      configurable: true,
      writable: true,
      value: storageObj,
    });
    Object.defineProperty(global, "window", {
      configurable: true,
      writable: true,
      value: {
        location: { pathname: "/wallet", replace: replaceMock },
        sessionStorage: storageObj,
        dispatchEvent: (ev: { type: string }) => {
          dispatchedEvents.push(ev.type);
          return true;
        },
        __testStorage: storage,
        __testEvents: dispatchedEvents,
        __testReplace: replaceMock,
      },
    });
    if (typeof CustomEvent === "undefined") {
      (global as unknown as { CustomEvent: unknown }).CustomEvent = class {
        type: string;
        detail: unknown;
        constructor(type: string, init?: { detail?: unknown }) {
          this.type = type;
          this.detail = init?.detail;
        }
      };
    }
  });

  afterEach(() => {
    global.fetch = originalFetch;
    Object.defineProperty(global, "window", {
      configurable: true,
      writable: true,
      value: originalWindow,
    });
    jest.restoreAllMocks();
  });

  it("shares a single POST /auth/refresh call across parallel 401 responses and retries both requests", async () => {
    let refreshCount = 0;
    let firstWave = true;

    global.fetch = jest.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/auth/refresh")) {
        refreshCount += 1;
        await new Promise((r) => setTimeout(r, 15));
        firstWave = false;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      if (firstWave) {
        return new Response(JSON.stringify({ message: "Unauthorized" }), {
          status: 401,
        });
      }
      return new Response(JSON.stringify({ ok: true, url }), { status: 200 });
    }) as typeof fetch;

    const [r1, r2] = await Promise.all([
      customerFetch("/auth/me"),
      customerFetch("/wallet/summary"),
    ]);

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(refreshCount).toBe(1);
  });

  it("dispatches auth invalidation event, saves Arabic notice, and redirects to /login on 403 SECURITY_*", async () => {
    const win = global.window as unknown as {
      __testStorage: Map<string, string>;
      __testEvents: string[];
      __testReplace: jest.Mock;
    };

    global.fetch = jest.fn(async () => {
      return new Response(
        JSON.stringify({
          code: "SECURITY_ACCOUNT_LOCKED",
          message: "تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم",
        }),
        { status: 403 }
      );
    }) as typeof fetch;

    const res = await customerFetch("/wallet/summary");
    expect(res.status).toBe(403);
    expect(win.__testEvents).toContain(AUTH_INVALIDATED_EVENT);
    expect(win.__testStorage.get(AUTH_NOTICE_STORAGE_KEY)).toBe(
      "تم إيقاف حسابك مؤقتا لأسباب أمنية، تواصل مع الدعم"
    );
    expect(win.__testReplace).toHaveBeenCalledWith("/login");
  });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const program = readFileSync(new URL("../dist/v4.js", import.meta.url), "utf8");
const randomToken = (length: number) => randomBytes(length).toString("base64url");
const base = "https://loophole.network";
const site = "https://game.vercel.app";
const game = "node_1234567890abcdefab";
const marker = randomToken(18);
const token = randomToken(32);
const flush = () => new Promise<void>(resolve => setImmediate(resolve));
function pending() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}

// Run the actual IIFE against a fake game page, with no browser or network I/O.
function visit(url: string, config: {
  values?: Map<string, string>; status?: number; ok?: boolean; denied?: boolean;
  marker?: string; project?: string; src?: string; opaque?: boolean; prerender?: boolean;
  framed?: boolean; referrer?: string; ancestors?: string[]; grant?: string; recognitionStatus?: number; recognitionWait?: Promise<void>;
  opener?: boolean; events?: { event: string }[];
  play?: (body: Record<string, string>) => { status?: number; sharing?: boolean; wait?: Promise<void> };
} = {}) {
  const location = Object.assign(new URL(url), config.ancestors ? { ancestorOrigins: config.ancestors } : {});
  const calls: { url: string; options: RequestInit; body: Record<string, string> }[] = [];
  const listeners: Record<string, (event?: any) => void> = {};
  const addEventListener = (name: string, fn: (event: any) => void) => {
    const before = name in listeners && /^(visibilitychange|pageshow)$/.test(name) ? listeners[name] : undefined;
    listeners[name] = (event = {}) => { before?.(event); fn(event); };
  };
  const values = config.values ?? new Map<string, string>();
  const storage = (scope: string) => ({
    getItem(key: string) {
      if (config.denied) throw Error("No storage");
      return values.get(scope + key);
    },
    setItem(key: string, value: string) {
      if (config.denied) throw Error("No storage");
      values.set(scope + key, value);
    },
    removeItem(key: string) { values.delete(scope + key); }
  });
  const replies: string[] = [];
  const popup = { postMessage(data: {type: string}, origin: string) {
    assert.equal(origin, base);
    replies.push(data.type);
  } };
  let connect: URL | undefined;
  let tick = () => {};
  let poll = () => {};
  let interval = 0;
  let later = 0;
  const input = { isActive: false, pad: 0 };
  let nonceCount = 0;
  const window = {
    get top(): unknown { return config.framed ? {} : this; },
    origin: config.opaque ? "null" : location.origin,
    opener: config.opener ? popup : null,
    dataLayer: config.events ?? [],
    open(url: URL) { connect = url; return popup; },
    navigation: {addEventListener}, addEventListener, setTimeout,
    setInterval(fn: () => void, ms: number) {
      // The four-second check for activity runs beside the heartbeat.
      if (ms === 4_000) poll = fn;
      else { tick = fn; interval = ms; }
      return 1;
    }
  };
  const told: string[] = [];
  const frameWindow = { postMessage(data: {state: string}, origin: string) { assert.equal(origin, base); told.push(data.state); } };
  const element = (name = "") => ({
    name, style: { display: "", color: "", opacity: "" }, title: "", addEventListener, setAttribute() {},
    src: "", allow: "", textContent: "", onclick: undefined as undefined | ((event: object) => void),
    removed: false, remove() { this.removed = true; }, contentWindow: frameWindow,
    children: [] as { style: { color: string } }[],
    append(...nodes: { style: { color: string } }[]) { this.children.push(...nodes); },
    attachShadow: () => ({ append() {} })
  });
  const created: ReturnType<typeof element>[] = [];
  let host: ReturnType<typeof element> | undefined;
  const button = element();
  const document = {
    currentScript: {
      src: config.src ?? base + "/l/v4.js?game=" + game,
      dataset: { lhProject: config.project ?? game, lhToken: config.marker ?? (config.project === "kanso" ? undefined : marker) }
    },
    // The badge is the first button. The menu creates its own.
    createElement(name: string) {
      if (name === "button" && !created.some(node => node.name === name)) {
        created.push(Object.assign(element(name), { onclick: undefined }));
        return button;
      }
      const node = element(name);
      created.push(node);
      return node;
    },
    createElementNS: () => element(), getElementById: () => host, addEventListener, removeEventListener() {},
    body: { append(node: typeof host) { host = node; } },
    visibilityState: "visible", prerendering: config.prerender, referrer: config.referrer ?? ""
  };
  runInNewContext(program, {
    Date: { now: () => Date.now() + later },
    navigator: { userActivation: input, getGamepads: () => [input.pad ? { timestamp: input.pad } : null] },
    window, document, location, localStorage: storage("local:"), sessionStorage: storage("session:"),
    history: { replaceState(_state: unknown, _title: string, url: string) { location.href = new URL(url, location).href; } },
    URL, URLSearchParams, confirm: () => true, requestAnimationFrame: (run: () => void) => { run(); }, setTimeout, clearTimeout, clearInterval() {}, AbortController,
    crypto: { getRandomValues(buf: Uint8Array<ArrayBuffer>) { nonceCount++; return crypto.getRandomValues(buf); } },
    async fetch(url: string, options: RequestInit) {
      const body = JSON.parse(String(options.body));
      calls.push({ url, options, body });
      if (url.endsWith("/recognize")) {
        await config.recognitionWait;
        const status = config.recognitionStatus ?? (config.grant ? 200 : 204);
        if (!status) throw Error("Blocked");
        return { status, ok: status === 200, json: async () => ({ token: config.grant }) };
      }
      const play = url.endsWith("/play") ? config.play?.(body) : undefined;
      const status = url.endsWith("/install") ? config.status ?? 200 : play?.status ?? 200;
      if (status === 0) throw Error("Offline");
      return { status, ok: status === 200, json: async () => {
        await play?.wait;
        return { ok: config.ok ?? true, sharing: play?.sharing };
      } };
    }
  });
  return {
    calls, values, listeners, replies, popup, document, location, host, button, window,
    interval: () => interval, tick: () => tick(), poll: () => poll(), input,
    wait(minutes: number) { later += minutes * 60_000; }, nonceCount: () => nonceCount,
    click() { listeners.click({ stopPropagation() {} }); return connect!; },
    created, told,
    dots: () => created.filter(node => node.name === "iframe" && !node.removed && node.src.includes("/presence/menu/dot")),
    open: () => created.filter(node => node.name === "iframe" && !node.removed && !node.src.includes("/presence/menu/dot") && !created.some(box => box.removed && box.children.includes(node as never))),
    disconnect() {
      listeners.click({ stopPropagation() {} });
      created.filter(node => node.textContent === "Disconnect").at(-1)!.onclick!({ stopPropagation() {} });
    },
    menu(data: object, source: object = frameWindow, origin = base) {
      listeners.message({ source, origin, data: { type: "loophole:menu", ...data } });
    },
    pair(nonce?: string, source = popup, origin = base) {
      listeners.message({ source, origin, data: { type: "loophole:pair", nonce, token } });
    }
  };
}

test("v4 discovers an exact address once, without identifying the visitor", async () => {
  const page = visit(site + "/games/Foo/?q=private#secret");
  const [{url, options, body}] = page.calls;
  assert.equal(url, base + "/api/presence/install");
  assert.deepEqual(body, { game, path: "/games/Foo", marker });
  assert.equal(options.method, "POST");
  assert.equal(options.mode, "cors");
  assert.equal(options.credentials, "omit");
  assert.equal(options.redirect, "error");
  assert.equal(options.referrerPolicy, "no-referrer");
  assert.equal(new Headers(options.headers).get("content-type"), "text/plain");
  page.listeners.visibilitychange();
  page.listeners.pagehide();
  page.listeners.pageshow();
  page.listeners.popstate();
  await flush();
  assert.equal(page.calls.length, 1);
  assert.equal(page.nonceCount(), 0);
  assert.equal(page.values.size, 1);
  const [[key, expiry]] = page.values;
  assert.equal(key, "session:loophole.install:" + game + ":" + site + "/games/Foo");
  assert.ok(Math.abs(Number(expiry) - Date.now() - 600_000) < 5000);
  const values = page.values;
  assert.equal(visit(site + "/games/Foo?other=1", { values }).calls.length, 0);
  assert.equal(visit(site + "/games/foo", { values }).calls.length, 1);
  assert.equal(visit("https://preview.vercel.app/games/Foo", { values }).calls.length, 1);
  values.set(key, String(Date.now() - 1));
  assert.equal(visit(site + "/games/Foo", { values }).calls.length, 1);
});

test("v4 never registers local, opaque, invalid, or mismatched installations", async () => {
  for (const address of [
    "http://game.vercel.app", "https://localhost", "https://game.local", "https://dev.internal",
    "https://127.1", "https://10.1.1.1", "https://172.18.1.2", "https://169.254.169.254",
    "https://192.168.0.1", "https://[::1]", "https://[fd00::8080]"
  ]) assert.equal(visit(address).calls.length, 0, address);
  for (const config of [
    { opaque: true }, { marker: "" }, { marker: "0".repeat(23) }, { marker: "!".repeat(24) },
    { project: "invalid", src: base + "/l/v4.js" }, { project: "node_" + "a".repeat(18) },
    { src: "https://other.example/l/v4.js" }
  ]) assert.equal(visit(site, config).calls.length, 0);
  const page = visit(site, { prerender: true });
  assert.equal(page.calls.length, 0);
  page.document.prerendering = false;
  page.listeners.prerenderingchange();
  assert.equal(page.calls.length, 1);
  await flush();
  assert.equal(page.calls[1].url, base + "/api/presence/recognize");
});

test("v4 leaves Connect available after pending or failed discovery and never caches failure", async () => {
  for (const config of [{status: 202}, {ok: false}, {status: 503}, {status: 0}, {denied: true}]) {
    const page = visit(site, config);
    await flush();
    page.listeners.visibilitychange();
    assert.equal(page.values.size, 0);
    assert.equal(page.click().pathname, "/connect");
    assert.equal(page.calls.length, 1);
    assert.equal(visit(site, { values: page.values }).calls.length, 1);
  }
});

test("v4 binds consent to the popup and exact game, including background and SPA transitions", async () => {
  const page = visit(site + "/Play/?query=private#secret", { status: 202 });
  const url = page.click();
  assert.equal(url.origin + url.pathname, base + "/connect");
  assert.equal(url.searchParams.get("game"), game);
  assert.equal(url.searchParams.get("origin"), site);
  assert.equal(url.searchParams.get("path"), "/Play");
  assert.doesNotMatch(url.href, /private|secret/);
  assert.ok(!url.href.includes(marker));
  const nonce = url.searchParams.get("nonce")!;
  assert.match(nonce, /^[a-f0-9]{32}$/);
  page.pair("invalid");
  page.pair(nonce, { ...page.popup });
  page.pair(nonce, page.popup, "https://other.example");
  assert.equal(page.calls.length, 1);
  page.document.visibilityState = "hidden";
  page.pair(nonce);
  assert.deepEqual(page.replies, ["loophole:connected"]);
  assert.equal(page.values.get("session:loophole.v2:" + game + ":/Play"), token);
  assert.equal(page.interval(), 60_000);
  page.tick();
  page.document.visibilityState = "visible";
  page.listeners.visibilitychange();
  assert.equal(page.interval(), 30_000);
  page.location.pathname = "/play";
  page.listeners.currententrychange();
  assert.equal(page.host!.style.display, "none");
  page.tick();
  page.listeners.click({ stopPropagation() {} });
  page.location.pathname = "/Play";
  page.listeners.popstate();
  assert.equal(page.host!.style.display, "block");
  page.listeners.pagehide();
  page.listeners.pageshow();
  await flush();
  const plays = page.calls.slice(1);
  assert.deepEqual(plays.map(c => c.body.action), ["pause", "pause", "pulse", "stop", "pulse", "stop", "pulse"]);
  assert.ok(plays.every(({url, body, options}, index) =>
    url === base + "/api/presence/play" && body.game === game && body.token === token &&
    body.path === "/Play" && body.tab === plays[0].body.tab && Number(body.seq) === index + 1 &&
    options.credentials === "omit" && options.referrerPolicy === "no-referrer" && options.redirect === "error"));
  assert.equal(visit(site + "/play", { values: page.values }).calls.length, 1);
  assert.equal(visit(site + "/Play", { values: page.values }).calls[1].body.action, "pulse");
});

test("v4 rejects stale popup consent after navigating away and back", () => {
  const page = visit(site + "/game");
  const nonce = page.click().searchParams.get("nonce")!;
  page.location.pathname = "/other";
  page.listeners.currententrychange();
  page.location.pathname = "/game";
  page.listeners.popstate();
  page.pair(nonce);
  assert.equal(page.calls.length, 1);
  assert.equal(page.replies.length, 0);
});

test("v4 restores a v3 root grant for the same game and lets its owner disconnect", async () => {
  const key = "local:loophole.v2:" + game + ":/";
  const values = new Map([[key, token]]);
  const page = visit(site, { values });
  await flush();
  assert.equal(page.calls[0].url, base + "/api/presence/install");
  assert.deepEqual(page.calls[0].body, { game, path: "/", marker });
  assert.equal(page.calls[1].body.action, "pulse");
  assert.equal(page.calls[1].body.token, token);
  page.disconnect();
  assert.equal(page.calls[2].body.action, "disconnect");
  assert.equal(values.has(key), false);
  page.tick();
  assert.equal(page.calls.length, 3);
  const reload = visit(site, { values, grant: token });
  await flush();
  assert.equal(reload.calls.length, 0);
});

test("v4 recognizes a browser opt-in once after verification, then counts private play", async () => {
  let sharing = false;
  const page = visit(site + "/Play/?ignored=private#secret", {
    grant: token, play: () => ({ sharing })
  });
  assert.equal(page.calls.length, 1);
  await flush();
  const [install, recognize, play] = page.calls;
  assert.equal(install.options.credentials, "omit");
  assert.equal(recognize.url, base + "/api/presence/recognize");
  assert.equal(recognize.options.method, "POST");
  assert.equal(recognize.options.credentials, "include");
  assert.equal(recognize.options.mode, "cors");
  assert.equal(recognize.options.referrerPolicy, "no-referrer");
  assert.equal(recognize.options.redirect, "error");
  assert.equal(new Headers(recognize.options.headers).get("content-type"), "text/plain");
  assert.deepEqual(recognize.body, { game, path: "/Play", marker });
  assert.equal(play.options.credentials, "omit");
  assert.equal(play.body.token, token);
  assert.equal(play.body.action, "pulse");
  assert.equal(page.values.get("session:loophole.v2:" + game + ":/Play"), token);
  assert.match(page.button.title, /^Private\./);
  assert.equal(page.button.children[1].style.color, "#c8c1d6");
  page.document.visibilityState = "hidden";
  page.listeners.visibilitychange();
  await flush();
  assert.equal(page.calls[3].body.action, "pause");
  assert.match(page.button.title, /^Private\./);
  sharing = true;
  page.tick();
  await flush();
  assert.match(page.button.title, /^Live\./);
  assert.equal(page.button.children[1].style.color, "#5fff8f");
  assert.equal(page.calls.filter(c => c.options.credentials === "include").length, 1);
  assert.ok(Buffer.byteLength(program) < 14_750);
});

test("v4 stops the clock after five minutes without activity and starts it again on the next input", async () => {
  const page = visit(site + "/Play/", { grant: token, play: () => ({ sharing: true }) });
  await flush();
  const actions = () => page.calls.filter(call => call.url.endsWith("/play")).map(call => call.body.action);
  assert.deepEqual(actions(), ["pulse"]);
  page.poll();
  page.wait(4.9);
  page.poll();
  page.tick();
  await flush();
  assert.deepEqual(actions(), ["pulse", "pulse"]);

  // Input keeps it going, and so does a press inside a frame or on a controller. A page can't fake any of them.
  for (const active of [() => page.listeners.pointermove({ isTrusted: true }), () => { page.input.isActive = true; page.poll(); page.input.isActive = false; },
    () => { page.input.pad++; page.poll(); }]) {
    active();
    page.wait(4.9);
    page.poll();
    assert.match(page.button.title, /^Live\./);
  }
  page.listeners.keydown({ isTrusted: false });
  page.wait(0.2);
  page.poll();
  await flush();
  assert.deepEqual(actions(), ["pulse", "pulse", "stop"]);
  assert.match(page.button.title, /^Away\./);
  // Away tabs send nothing, until someone is back.
  page.tick();
  page.wait(60);
  page.poll();
  page.tick();
  await flush();
  assert.equal(actions().length, 3);
  page.listeners.keydown({ isTrusted: true, key: "w" });
  await flush();
  assert.deepEqual(actions().slice(3), ["pulse"]);
  assert.match(page.button.title, /^Live\./);
  assert.ok(page.calls.every(call => !JSON.stringify(call.body).includes("key")));

  // A tab left in the background stops too. Coming back to it counts as activity.
  page.document.visibilityState = "hidden";
  page.listeners.visibilitychange();
  page.wait(5.1);
  page.poll();
  await flush();
  assert.deepEqual(actions().slice(4), ["pause", "stop"]);
  page.document.visibilityState = "visible";
  page.listeners.visibilitychange();
  await flush();
  assert.deepEqual(actions().slice(6), ["pulse"]);
  const seqs = page.calls.filter(call => call.url.endsWith("/play")).map(call => Number(call.body.seq));
  assert.deepEqual(seqs, [...seqs].sort((a, b) => a - b));
  page.disconnect();
  await flush();
  page.wait(10);
  page.poll();
  assert.deepEqual(actions().slice(7), ["disconnect"]);
});

test("v4 skips recognition inside frames and keeps manual Connect when browser recognition is unavailable", async () => {
  const frame = visit(site, { framed: true, grant: token });
  await flush();
  assert.equal(frame.calls.length, 1);
  assert.equal(frame.calls[0].options.credentials, "omit");
  assert.equal(frame.click().pathname, "/connect");
  for (const config of [
    { recognitionStatus: 204 }, { recognitionStatus: 403, grant: token },
    { recognitionStatus: 0 }, { grant: "bad" }, { recognitionStatus: 200 }
  ]) {
    const page = visit(site, config);
    await flush();
    page.listeners.visibilitychange();
    page.listeners.pageshow();
    page.tick();
    await flush();
    assert.equal(page.calls.length, 2);
    assert.equal(page.values.size, 1); // Installation check only.
    assert.equal(page.nonceCount(), 0);
    const nonce = page.click().searchParams.get("nonce")!;
    page.pair(nonce);
    await flush();
    assert.equal(page.calls[2].body.action, "pulse");
    assert.deepEqual(page.replies, ["loophole:connected"]);
  }
});

test("v4 accepts cached verification and disconnect blocks recognition even if the browser is offline", async () => {
  const first = visit(site);
  await flush();
  const values = first.values;
  const key = "local:loophole.v2:" + game + ":/";
  const page = visit(site, { values, grant: token, play: body => ({status: body.action === "disconnect" ? 0 : 200}) });
  await flush();
  assert.equal(page.calls.length, 2);
  assert.equal(page.calls[0].url, base + "/api/presence/recognize");
  assert.equal(values.get(key), token);
  page.disconnect();
  await flush();
  assert.equal(page.calls[2].body.action, "disconnect");
  assert.equal(values.has(key), false);
  const reload = visit(site, { values, grant: token });
  await flush();
  assert.equal(reload.calls.length, 0);
  reload.pair(reload.click().searchParams.get("nonce")!);
  await flush();
  assert.equal(reload.calls[0].body.action, "pulse");
  assert.equal(values.get(key), token);
  assert.equal(values.has(key + ":off"), false);
});

test("v4 can replace a stale stored grant on 401 only once and respects revocation", async () => {
  const key = "local:loophole.v2:" + game + ":/";
  const stale = randomToken(32);
  for (const status of [200, 401, 403]) {
    const values = new Map([[key, stale]]);
    const page = visit(site, { values, grant: token, play: body => ({
      status: body.token === stale && status === 200 ? 401 : status
    }) });
    await flush();
    assert.equal(page.calls[1].body.token, stale);
    assert.equal(page.calls.length, status === 403 ? 2 : 4);
    if (status !== 403) {
      assert.equal(page.calls[2].url, base + "/api/presence/recognize");
      assert.equal(page.calls[3].body.token, token);
    }
    assert.equal(values.get(key), status === 200 ? token : undefined);
  }
  const revoked = visit(site, { values: new Map([[key, stale]]), play: () => ({ status: 401 }) });
  await flush();
  revoked.listeners.visibilitychange();
  revoked.tick();
  await flush();
  assert.equal(revoked.calls.length, 3);
  assert.equal(revoked.values.has(key), false);
  assert.equal(revoked.click().pathname, "/connect");
});

test("v4 discards late recognition when the user leaves, chooses a popup or changes grants in another tab", async () => {
  const key = "local:loophole.v2:" + game + ":/";
  for (const action of ["route", "hide", "popup", "storage"]) {
    const { promise, resolve } = pending();
    const page = visit(site, { grant: randomToken(32), recognitionWait: promise });
    await flush();
    const signal = page.calls[1].options.signal!;
    assert.equal(signal.aborted, false);
    if (action === "route") {
      page.location.pathname = "/elsewhere";
      page.listeners.currententrychange();
      page.location.pathname = "/";
      page.listeners.popstate();
    } else if (action === "hide") {
      page.listeners.pagehide();
      page.listeners.pageshow();
    } else if (action === "storage") {
      page.values.set(key, token);
      page.listeners.storage({ key: key.slice("local:".length) });
    } else {
      page.pair(page.click().searchParams.get("nonce")!);
    }
    assert.equal(signal.aborted, true, action);
    resolve();
    await flush();
    const paired = action === "popup" || action === "storage";
    assert.equal(page.values.get(key), paired ? token : undefined);
    assert.equal(page.calls.length, paired ? 3 : 2);
    if (paired) assert.equal(page.calls[2].body.token, token);
  }
});

test("v4 ignores older live responses once a more recent answer marks play private", async () => {
  const { promise, resolve } = pending();
  let first = true;
  const page = visit(site, { grant: token, play: () => ({ sharing: first, wait: first ? promise : undefined }) });
  await flush();
  first = false;
  page.tick();
  await flush();
  assert.match(page.button.title, /^Private\./);
  resolve();
  await flush();
  assert.match(page.button.title, /^Private\./);
});

const pilot = { project: "kanso", src: base + "/l/v4.js?game=kanso" };
const roots = ["https://kansogame.com/", "https://www.kansogame.com/"];
const playEvent = { event: "kanso_splash_play" };
const currentKey = "local:loophole.v2:kanso:/";
const priorKey = "local:loophole.kanso.v1";

test("Kansō is restricted to the two top-level HTTPS roots", async () => {
  const settings = { ...pilot, events: [playEvent], grant: token };
  for (const page of [
    visit(site, settings), visit("http://kansogame.com/", settings),
    visit("https://kansogame.com.example/", settings), visit("https://kansogame.com:8888/", settings),
    visit(roots[0] + "about/", settings), visit(roots[1], { ...settings, framed: true }),
    visit(roots[0], { ...settings, src: base + "/l/v4.js?game=" + game })
  ]) {
    await flush();
    assert.equal(page.host, undefined);
    assert.equal(page.calls.length, 0);
  }
});

test("Kansō recognizes a player only after Play, then pauses, stops and honors disconnect", async () => {
  for (const root of roots) {
    const events = [{ event: "other" }];
    const page = visit(root + "?private=value#secret", { ...pilot, grant: token, events, play: () => ({ sharing: false }) });
    page.tick();
    page.listeners.visibilitychange();
    await flush();
    assert.equal(page.calls.length, 0);
    assert.equal(page.values.size, 0);
    assert.deepEqual(events, [{ event: "other" }]);
    events.push(playEvent);
    page.tick();
    await flush();
    assert.equal(page.calls.length, 2);
    const [recognize, pulse] = page.calls;
    assert.equal(recognize.url, base + "/api/presence/recognize");
    assert.equal(recognize.options.credentials, "include");
    assert.deepEqual(recognize.body, { game: "kanso", path: "/", marker: "" });
    assert.equal(pulse.url, base + "/api/presence/play");
    assert.equal(pulse.options.credentials, "omit");
    assert.equal(pulse.body.game, "kanso");
    assert.equal(pulse.body.path, "/");
    assert.equal(page.values.get(currentKey), token);
    assert.match(page.button.title, /^Private\./);
    page.document.visibilityState = "hidden";
    page.listeners.visibilitychange();
    page.tick();
    page.listeners.pagehide();
    page.listeners.pageshow();
    page.disconnect();
    await flush();
    assert.deepEqual(page.calls.slice(1).map(c => c.body.action), ["pulse","pause","pause","stop","pause","disconnect"]);
    assert.deepEqual(events, [{ event: "other" }, playEvent]);
    assert.equal(page.values.has(currentKey), false);
    const reload = visit(root, { ...pilot, events, values: page.values, grant: token });
    await flush();
    assert.equal(reload.calls.length, 0);
    assert.equal(reload.click().searchParams.get("game"), "kanso");
  }
});

test("Kansō restores modern and legacy tokens and supports either pairing flow before Play", async () => {
  for (const root of roots) {
    const old = visit(root, { ...pilot, values: new Map([[priorKey, token]]) });
    const saved = visit(root, { ...pilot, values: new Map([[currentKey, token]]) });
    const paired = visit(root, pilot);
    paired.pair(paired.click().searchParams.get("nonce")!);
    assert.deepEqual(paired.replies, ["loophole:connected"]);
    const legacy = visit(root + "?keep=1#loophole-connect", { ...pilot, opener: true });
    assert.deepEqual(legacy.replies, ["loophole:ready"]);
    legacy.pair(undefined, { ...legacy.popup });
    legacy.pair(undefined, legacy.popup, site);
    assert.equal(legacy.values.size, 0);
    legacy.pair();
    assert.deepEqual(legacy.replies, ["loophole:ready","loophole:connected"]);
    assert.equal(legacy.window.opener, null);
    assert.equal(legacy.location.href, root + "?keep=1");
    for (const page of [old, saved, paired, legacy]) {
      const prior = page === old || page === legacy;
      assert.equal(page.values.get(prior ? priorKey : currentKey), token);
      page.tick();
      await flush();
      assert.equal(page.calls.length, 0);
      page.window.dataLayer.push(playEvent);
      page.tick();
      await flush();
      assert.match(page.button.title, /^Live\./);
      page.document.visibilityState = "hidden";
      page.listeners.visibilitychange();
      page.tick();
      page.listeners.pagehide();
      assert.deepEqual(page.calls.map(c => c.body.action), ["pulse","pause","pause","stop"]);
      assert.deepEqual(page.calls.map(c => c.body.seq), [1,2,3,4]);
      assert.ok(page.calls.every(c => c.url === base + (prior ? "/api/presence/kanso/play" : "/api/presence/play") &&
        c.body.token === token && c.options.credentials === "omit"));
      assert.equal(page.calls[0].body.game, prior ? undefined : "kanso");
      assert.equal(page.calls[0].body.path, prior ? undefined : "/");
    }
  }
});

test("Kansō skips automatic pairing on legacy setup and can disconnect a legacy grant", async () => {
  const setup = visit(roots[0] + "#loophole-connect", { ...pilot, opener: true, events: [playEvent], grant: token });
  await flush();
  assert.equal(setup.calls.length, 0);
  setup.pair();
  await flush();
  setup.disconnect();
  assert.equal(setup.calls[1].url, base + "/api/presence/kanso/play");
  assert.equal(setup.calls[1].body.action, "disconnect");
  assert.equal(setup.values.has(priorKey), false);
  const reload = visit(roots[0], { ...pilot, events: [playEvent], values: setup.values, grant: token });
  await flush();
  assert.equal(reload.calls.length, 0);
});

test("v4 opens Loophole's own menu on click and passes the page nothing about the visitor", async () => {
  const page = visit(site + "/Play/?q=private#secret", { values: new Map([["session:loophole.v2:" + game + ":/Play", token]]) });
  await flush();
  const requests = page.calls.length;
  assert.match(page.button.title, /Open the Loophole menu$/);
  page.listeners.click({ stopPropagation() {} });
  const [frame] = page.open();
  const url = new URL(frame.src);
  assert.equal(url.origin + url.pathname, base + "/presence/menu");
  assert.deepEqual(Object.fromEntries(url.searchParams), { game, origin: site, path: "/Play" });
  assert.ok(!frame.src.includes(token) && !frame.src.includes(marker));
  assert.equal(frame.allow, "display-capture; clipboard-write");
  assert.equal(page.calls.length, requests);

  // Only the menu's own frame on Loophole's origin can control it.
  page.menu({ state: "close" }, {});
  page.menu({ state: "close" }, undefined, "https://other.example");
  assert.equal(page.open().length, 1);
  page.menu({ state: "hide" }, undefined, "https://other.example");
  assert.notEqual(page.host!.style.opacity, "0");
  page.menu({ state: "hide" });
  assert.equal(page.host!.style.opacity, "0");
  assert.deepEqual(page.told, ["hidden"]);
  page.menu({ state: "show" });
  assert.equal(page.host!.style.opacity, "1");
  page.menu({ state: "close" });
  assert.equal(page.open().length, 0);
  page.listeners.click({ stopPropagation() {} });
  assert.equal(page.open().length, 1);
  page.listeners.click({ stopPropagation() {} });
  assert.equal(page.open().length, 0);
});

test("v4 hides its badge and menu for a capture from Loophole's separate window", async () => {
  const page = visit(site, { values: new Map([["local:loophole.v2:" + game + ":/", token]]) });
  await flush();
  page.listeners.click({ stopPropagation() {} });
  page.menu({ state: "window" });
  assert.equal(page.open().length, 0);
  // The window opens the menu too, and has no frame in this page.
  const replies: string[] = [];
  const separate = { postMessage(data: {state: string}, origin: string) { assert.equal(origin, base); replies.push(data.state); } };
  page.listeners.click({ stopPropagation() {} });
  page.menu({ state: "hide" }, separate);
  assert.equal(page.host!.style.opacity, "0");
  assert.deepEqual(replies, ["hidden"]);
  page.menu({ state: "show" }, separate);
  assert.equal(page.host!.style.opacity, "1");
  // Hiding is all it can do from there.
  page.menu({ state: "close" }, separate);
  assert.equal(page.open().length, 1);
  page.listeners.click({ stopPropagation() {} });
  assert.equal(page.open().length, 0);
});

test("v4 shows Loophole's notification dot only while connected and never reads it", async () => {
  const key = "session:loophole.v2:" + game + ":/Play";
  const page = visit(site + "/Play?private=1", { values: new Map([[key, token]]) });
  await flush();
  const [dot] = page.dots();
  const url = new URL(dot.src);
  assert.equal(url.origin + url.pathname, base + "/presence/menu/dot");
  assert.deepEqual(Object.fromEntries(url.searchParams), { game, origin: site, path: "/Play" });
  assert.match(dot.style.cssText, /pointer-events:none.*visibility:hidden/);
  // Shown only when Loophole's own frame says it loaded.
  page.listeners.message({ source: {}, origin: base, data: { type: "loophole:dot" } });
  page.listeners.message({ source: dot.contentWindow, origin: "https://other.example", data: { type: "loophole:dot" } });
  assert.equal((dot.style as { visibility?: string }).visibility, undefined);
  page.listeners.message({ source: dot.contentWindow, origin: base, data: { type: "loophole:dot" } });
  assert.equal((dot.style as { visibility?: string }).visibility, "visible");
  assert.equal(page.dots().length, 1);
  page.disconnect();
  await flush();
  assert.equal(page.dots().length, 0);
  const framed = visit(site, { framed: true, values: new Map([["local:loophole.v2:" + game + ":/", token]]) });
  await flush();
  assert.equal(framed.dots().length, 0);
  assert.equal(visit(site + "/Other").dots().length, 0);
});

test("v4 stays out of the way inside Loophole's own player, but not in other frames", async () => {
  for (const config of [{ framed: true, referrer: base + "/games/neon/play" }, { framed: true, ancestors: [base] }]) {
    const page = visit(site, config);
    await flush();
    assert.equal(page.calls.length, 0);
    assert.equal(page.host, undefined);
  }
  for (const config of [{ framed: true, referrer: "https://other.example/" }, { referrer: base + "/play" }]) {
    const page = visit(site, config);
    assert.equal(page.calls.length, 1);
    assert.ok(page.host);
  }
});

test("v4 flashes the page after a screenshot, only when its own menu asks", async () => {
  const page = visit(site + "/Play", { values: new Map([["session:loophole.v2:" + game + ":/Play", randomToken(32)]]) });
  await flush();
  page.listeners.click({ stopPropagation() {} });
  page.menu({ state: "ready" });
  const flashes = () => page.created.filter(node => node.name === "div" && (node.style as { cssText?: string }).cssText?.includes("background:#fff"));
  page.menu({ state: "flash" }, {});
  page.menu({ state: "flash" }, undefined, "https://other.example");
  assert.equal(flashes().length, 0);
  page.menu({ state: "flash" });
  assert.equal(flashes().length, 1);
});

// Installation and play requests omit cookies. Only recognition checks for a
// browser opt-in. No request includes the game page's query string or hash.
export {};
type Action = "pulse" | "pause" | "stop" | "disconnect";
const validToken = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{43}$/.test(s);
const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
const page = () => location.pathname.replace(/\/$/, "") || "/";
const tag = document.currentScript as HTMLScriptElement | null;

// The server additionally validates the origin's resolved IP addresses.
function publicPage() {
  const host = location.hostname.toLowerCase().replace(/\.$/, "");
  if (location.protocol !== "https:" || window.origin !== location.origin ||
      !host.includes(".") || /\.(localhost|localdomain|local|lan|internal|home|test|invalid|home\.arpa)$/.test(host)) return false;
  // Browsers normalize numeric IPv4 hosts before exposing location.hostname.
  if (!/^\d+(\.\d+){3}$/.test(host)) return true;
  const [a,b,c] = host.split(".").map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    a === 100 && b >= 64 && b <= 127 || a === 169 && b === 254 ||
    a === 172 && b >= 16 && b <= 31 || a === 192 && (b === 0 || b === 168) ||
    a === 198 && (b === 18 || b === 19 || b === 51 && c === 100) ||
    a === 203 && b === 0 && c === 113);
}

async function install(base: string, game: string, path: string, marker: string) {
  const key = "loophole.install:" + game + ":" + location.origin + path;
  try {
    const until = Number(sessionStorage.getItem(key));
    if (until > Date.now() && until <= Date.now() + 600_000) return true;
  } catch { /* A sandbox can deny storage. Verification remains available. */ }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(base + "/api/presence/install", {
      method: "POST", credentials: "omit", mode: "cors", referrerPolicy: "no-referrer",
      redirect: "error", signal: controller.signal, headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ game, path, marker })
    });
    if (response.status === 200 && (await response.json())?.ok === true) {
      sessionStorage.setItem(key, String(Date.now() + 600_000));
      return true;
    }
  } catch { /* No retries or tracking for visitors. Connect can verify later. */ }
  finally { clearTimeout(timeout); }
  return false;
}

function start() {
  try {
    if (!tag || !publicPage() || document.getElementById("loophole-presence")) return;
    const source = new URL(tag.src);
    const id = source.searchParams.get("game");
    const game = tag.dataset.lhProject || id;
    if (source.origin !== "https://loophole.network" || !game || (id && id !== game)) return;
    if (game === "kanso") {
      // The original pilot predates installation markers.
      if (window.top !== window || location.pathname !== "/" ||
          !["https://kansogame.com", "https://www.kansogame.com"].includes(location.origin)) return;
      boot(source.origin, game, "");
    } else if (/^node_[0-9a-f]{18}$/.test(game)) boot(source.origin, game, tag.dataset.lhToken);
  } catch { /* Game rendering must never depend on the plugin. */ }
}
if (document.body) start();
else document.addEventListener("DOMContentLoaded", start, { once: true });

function badge(base: string, activate: () => void) {
  const host = document.createElement("div");
  host.id = "loophole-presence";
  host.style.cssText = "all:initial;display:block;position:fixed;right:max(8px,env(safe-area-inset-right));bottom:max(6px,env(safe-area-inset-bottom));z-index:2147483000";
  const button = document.createElement("button");
  button.type = "button";
  const size = window.matchMedia?.("(pointer: coarse)").matches ? 40 : 32;
  button.style.cssText = `position:relative;display:flex;align-items:center;justify-content:center;gap:6px;height:${size}px;padding:0;box-sizing:border-box;cursor:pointer;border-radius:9px;border:1px solid #9380be8c;background:linear-gradient(120deg,#1e1537f7,#09061bf5);box-shadow:0 2px 9px #08051a40;font:600 11px/1.1 system-ui,sans-serif;white-space:nowrap;letter-spacing:.15px;touch-action:manipulation;color:#f1e7ff`;
  if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    button.style.transition = "border-color .15s,box-shadow .15s";
  }
  // Keep the mark legible if the host's image policy blocks the wordmark.
  const svg = (name: string) => document.createElementNS("http://www.w3.org/2000/svg", name);
  const logo = svg("svg");
  logo.setAttribute("viewBox", "0 0 60 60");
  logo.setAttribute("width", "19");
  logo.setAttribute("height", "19");
  logo.setAttribute("aria-hidden", "true");
  const gradient = svg("linearGradient");
  gradient.id = "lh-o";
  gradient.setAttribute("x1", "0%");
  gradient.setAttribute("y1", "100%");
  gradient.setAttribute("x2", "100%");
  gradient.setAttribute("y2", "0%");
  for (const [offset, color] of [["8%", "#ff3d8a"], ["92%", "#4de8ff"]]) {
    const stop = svg("stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", color);
    gradient.append(stop);
  }
  const mark = svg("path");
  mark.setAttribute("fill", "url(#lh-o)");
  mark.setAttribute("d", [[51,0],[15,5],[25,5],[35,5],[5,15],[5,25],[5,35],[45,15],[45,25],[45,35],[15,45],[25,45],[35,45],[0,51]]
    .map(([x,y]) => `M${x} ${y}h9v9h-9Z`).join(""));
  logo.append(gradient, mark);
  const crop = document.createElement("span");
  crop.style.cssText = "display:none;position:relative;overflow:hidden;height:20px;pointer-events:none";
  const image = document.createElement("img");
  image.alt = "";
  image.draggable = false;
  image.crossOrigin = "anonymous";
  image.referrerPolicy = "no-referrer";
  image.style.cssText = "position:absolute;display:block;max-width:none;height:auto";
  crop.append(image);
  const text = document.createElement("span");
  const led = document.createElement("span");
  led.style.cssText = "width:6px;height:6px;border-radius:50%;background:currentColor;box-shadow:0 0 6px currentColor";
  button.append(logo, crop, led, text);
  let hovered = false, keyboard = false, loaded = false;
  let label = "Loophole", color = "";
  function render() {
    const open = hovered || keyboard;
    button.style.width = open ? "auto" : size + "px";
    button.style.padding = open ? "0 9px" : "0";
    button.style.borderColor = open ? "#4de8ff" : "#9380be8c";
    button.style.boxShadow = open ? "0 0 12px #4de8ff32" : "0 2px 9px #08051a40";
    logo.style.display = loaded ? "none" : "block";
    crop.style.display = loaded ? "block" : "none";
    // The 2000 × 600 original has generous transparent margins. Reveal just
    // the dotted O at rest and the entire original wordmark on hover or focus.
    crop.style.width = open ? "90px" : "20px";
    image.style.width = open ? "106px" : "167px";
    image.style.left = open ? "-8.5px" : "-27.25px";
    image.style.top = open ? "-7px" : "-17.25px";
    led.style.display = color ? "block" : "none";
    led.style.position = open ? "static" : "absolute";
    led.style.right = led.style.bottom = "1px";
    led.style.color = color;
    text.textContent = label === "Loophole" && loaded ? "" : label;
    text.style.display = open && text.textContent ? "block" : "none";
  }
  image.onload = () => { loaded = true; render(); };
  // Anonymous CORS excludes cookies on game sites. Do not initiate an
  // authenticated image request in an internal same-origin preview.
  if (base !== location.origin) image.src = base + "/loophole_logo.png";
  for (const type of ["pointerdown", "touchstart", "mousedown", "keydown", "keyup"]) {
    button.addEventListener(type, event => event.stopPropagation());
  }
  button.addEventListener("click", event => { event.stopPropagation(); activate(); });
  button.onpointerenter = e => { hovered = e.pointerType !== "touch"; render(); };
  button.onpointerleave = () => { hovered = false; render(); };
  button.onfocus = () => {
    keyboard = button.matches(":focus-visible");
    if (keyboard) button.style.outline = "2px solid #4de8ff";
    render();
  };
  button.onblur = () => { keyboard = false; button.style.outline = ""; render(); };
  host.attachShadow({ mode: "open" }).append(button);
  document.body.append(host);
  function draw(status: string, title: string, dot?: string) {
    label = status;
    color = dot || "";
    button.title = status === "Loophole" ? title : status + ". " + title;
    button.setAttribute("aria-label", button.title);
    render();
  }
  return { draw, host };
}

function boot(base: string, game: string, marker?: string) {
  const origin = location.origin;
  const path = page();
  const pilot = game === "kanso";
  const here = () => onPage && location.origin === origin && path === (pilot ? location.pathname : page());
  const previous = "loophole.kanso.v1";
  let setup = pilot && location.hash === "#loophole-connect" ? window.opener as Window | null : null;
  let legacy = false;
  let started = !pilot;
  // Browser storage is already scoped to an exact origin. Preserve existing
  // grants for v2/v3 installs at the same game ID and case-sensitive path.
  const key = "loophole.v2:" + game + ":" + path;
  const disconnected = key + ":off";
  // Do not leave a persistent grant on a host shared by path-scoped games.
  const storage = () => path === "/" ? localStorage : sessionStorage;
  let tab = "";
  let token = "";
  let active = false;
  let paused = false;
  let onPage = true;
  let checked = false;
  let timer = 0;
  let version = 0;
  let popup: Window | null = null;
  let nonce = "";
  let verification: Promise<boolean> | undefined;
  let recognition: AbortController | undefined;

  function cancelRecognition() {
    verification = undefined;
    recognition?.abort();
  }

  // A valid stored grant takes priority. Consume the installation check only
  // once, even if the replacement grant is rejected or cookies are blocked.
  async function recognize() {
    if (!verification || token || window.top !== window || !here()) return;
    const installed = verification;
    verification = undefined;
    const controller = recognition = new AbortController();
    let timeout: number | undefined;
    try {
      const available = () => !controller.signal.aborted && here() && !popup && !token &&
        !storage().getItem(disconnected) && !validToken(storage().getItem(key)) &&
        !(pilot && validToken(storage().getItem(previous)));
      if (!await installed || !available()) return;
      timeout = window.setTimeout(() => controller.abort(), 8_000);
      const response = await fetch(base + "/api/presence/recognize", {
        method: "POST", credentials: "include", mode: "cors", referrerPolicy: "no-referrer",
        redirect: "error", signal: controller.signal, headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ game, path, marker })
      });
      if (response.status !== 200) return;
      const grant = (await response.json())?.token;
      if (!validToken(grant) || !available()) return;
      storage().setItem(key, grant);
      connect(grant);
      refresh();
    } catch { /* Manual Connect remains available when recognition is blocked. */ }
    finally { clearTimeout(timeout); }
  }

  const { draw, host } = badge(base, () => {
    if (!here()) return;
    if (token) {
      if (confirm("Disconnect Loophole and stop sharing this experience?")) {
        cancelRecognition();
        void send("disconnect");
        forget();
        // Honor the player's choice locally even if the request failed.
        try { storage().setItem(disconnected, "1"); } catch { /* Storage unavailable. */ }
      }
      return;
    }
    cancelRecognition();
    setup = null;
    try {
      if (popup && !popup.closed) return popup.focus();
      nonce = randomId();
      const url = new URL("/connect", base);
      url.search = new URLSearchParams({ game, origin, path, nonce }).toString();
      popup = window.open(url, "_blank", "popup,width=480,height=680");
      if (popup) return show("Loophole");
    } catch { /* Popup unavailable. Keep the button usable. */ }
    draw("Allow popups", "Allow popups to connect Loophole, then try again", "#ffc070");
  });

  function show(label: string, color?: string) {
    draw(label, token ? "Disconnect Loophole" : "Connect Loophole to share your live status", color);
  }

  function forget(remove = true) {
    try {
      const item = legacy ? previous : key;
      if (remove && token && storage().getItem(item) === token) storage().removeItem(item);
    } catch { /* The server can still revoke an unavailable grant. */ }
    ++version;
    token = "";
    active = paused = false;
    clearInterval(timer);
    timer = 0;
    show("Loophole");
  }

  async function send(action: Action) {
    const current = ++version;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await fetch(base + (legacy ? "/api/presence/kanso/play" : "/api/presence/play"), {
        method: "POST", credentials: "omit", mode: "cors", referrerPolicy: "no-referrer",
        keepalive: action !== "pulse", redirect: "error", signal: controller.signal,
        // A close can race a hidden heartbeat. Let the server order them by tab.
        body: JSON.stringify({ action, token, tab, seq: current, ...(!legacy && { game, path }) })
      });
      if (current !== version || !token) return;
      if (response.status === 401 || response.status === 403) {
        forget();
        if (response.status === 401) void recognize();
        else cancelRecognition();
        return;
      }
      if (!response.ok) throw Error();
      if (action === "pulse" || action === "pause") {
        const sharing = (await response.json()).sharing;
        if (current !== version || !token) return;
        if (sharing === false) show("Private", "#c8c1d6");
        else show("Live", "#5fff8f");
      }
    } catch {
      if (current === version && token && active) show("Retrying", "#ffc070");
    } finally { clearTimeout(timeout); }
  }

  function schedule(ms: number) {
    clearInterval(timer);
    timer = window.setInterval(() => refresh(true), ms);
  }

  function refresh(heartbeat = false) {
    if ((document as Document & { prerendering?: boolean }).prerendering) return;
    host.style.display = here() ? "block" : "none";
    if (!here()) {
      cancelRecognition();
      setup = popup = null;
      nonce = "";
      if (active || paused) void send("stop");
      active = paused = false;
      return;
    }
    if (!checked) {
      checked = true;
      if (setup) setup.postMessage({ type: "loophole:ready" }, base);
      else {
        if (pilot) verification = Promise.resolve(true);
        else if (marker && /^[A-Za-z0-9_-]{24}$/.test(marker)) verification = install(base, game, path, marker);
        restore();
      }
    }
    // Read the pilot's existing Play event without changing its analytics.
    // Neither recognition nor play requests run on the splash screen.
    if (!started) {
      const events = (window as Window & { dataLayer?: { event?: string }[] }).dataLayer;
      if (!Array.isArray(events) || !events.some(item => item?.event === "kanso_splash_play")) {
        if (!timer) schedule(1000);
        return;
      }
      started = true;
      clearInterval(timer);
    }
    if (!token) return void recognize();
    // "pause" is the original background heartbeat. Both signals keep the game clock running.
    const visible = document.visibilityState === "visible";
    const changed = visible ? !active : !paused;
    if (!active && !paused) show("Linking", "#4de8ff");
    if (changed) schedule(visible ? 30_000 : 60_000);
    active = visible;
    paused = !visible;
    if (changed || heartbeat) void send(visible ? "pulse" : "pause");
  }

  function connect(value: string, old = false) {
    token = value;
    legacy = old;
    tab = randomId();
    show("Linked", "#4de8ff");
  }
  function restore() {
    try {
      if (pilot && storage().getItem(disconnected)) return;
      const grant = storage().getItem(key);
      if (validToken(grant)) connect(grant);
      else if (pilot) {
        const old = storage().getItem(previous);
        if (validToken(old)) connect(old, true);
      }
    } catch { /* Pair on click only. */ }
  }

  document.addEventListener("visibilitychange", () => refresh());
  document.addEventListener("prerenderingchange", () => refresh());
  window.addEventListener("pagehide", () => { onPage = false; refresh(); });
  window.addEventListener("pageshow", () => { onPage = true; refresh(); });
  window.addEventListener("popstate", () => refresh());
  // Observe client-side route changes without wrapping the host's History API.
  (window as Window & { navigation?: EventTarget }).navigation?.addEventListener("currententrychange", () => refresh());
  window.addEventListener("storage", event => {
    if (event.key !== key && !(pilot && event.key === previous) && event.key !== null) return;
    cancelRecognition();
    if (token && started) void send("stop");
    // Another tab has already written the new grant. Do not delete it.
    forget(false);
    restore();
    refresh();
  });
  window.addEventListener("message", event => {
    if (event.origin !== base || event.data?.type !== "loophole:pair" ||
        !validToken(event.data.token) || !here() || token) return;
    const old = !!setup && setup === event.source && window.opener === setup && location.hash === "#loophole-connect";
    const target = old ? setup : popup;
    if (!target || event.source !== target || (!old && event.data.nonce !== nonce)) return;
    const result = old ? {} : { nonce };
    try {
      storage().setItem(old ? previous : key, event.data.token);
      storage().removeItem(disconnected);
      if (pilot) storage().removeItem(old ? key : previous);
      connect(event.data.token, old);
      refresh();
      target.postMessage({ type: "loophole:connected", ...result }, base);
    } catch { target.postMessage({ type: "loophole:storage-error", ...result }, base); }
    setup = popup = null;
    if (old) {
      window.opener = null;
      history.replaceState(history.state, "", location.pathname + location.search);
    }
  });
  show("Loophole");
  refresh();
}

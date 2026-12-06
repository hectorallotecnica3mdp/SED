// persistence.js — guardado local y compartición por URL
import { serializeState, hydrateState } from "./simulator.js?v=9";

const STORAGE_KEY = "casa-en-practica:state:v1";
const HASH_KEY = "s";

export function saveLocal(state) {
  try { localStorage.setItem(STORAGE_KEY, serializeState(state)); } catch {}
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? hydrateState(raw) : null;
  } catch { return null; }
}

export function clearLocal() {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
}

export function encodeHash(state) {
  const json = serializeState(state);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const byte of bytes) bin += String.fromCharCode(byte);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeHash(hash) {
  const clean = hash.replace(/-/g, "+").replace(/_/g, "/");
  const padded = clean + "=".repeat((4 - (clean.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = Uint8Array.from(bin, (char) => char.charCodeAt(0));
  return hydrateState(new TextDecoder().decode(bytes));
}

export function readHashState() {
  const raw = location.hash.replace(/^#/, "");
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const encoded = params.get(HASH_KEY);
  if (!encoded) return null;
  try { return decodeHash(encoded); } catch { return null; }
}

export function writeHashState(state) {
  history.replaceState(null, "", `#${HASH_KEY}=${encodeHash(state)}`);
}

export function shareUrlFor(state) {
  return `${location.origin}${location.pathname}#${HASH_KEY}=${encodeHash(state)}`;
}
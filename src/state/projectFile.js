// Project persistence: browser save, share link, export/import file.
// Every function stores the FULL configuration (schema-versioned) and loads
// through migrateConfig, so older saves still open.
import { migrateConfig, SCHEMA_VERSION } from '../engine/config.js';

export const STORAGE_KEY = 'hybridConfig';
export const MAX_SHARE_CHARS = 8000;

/** Serialise a configuration to a JSON string with save metadata. */
export function serialize(config) {
  return JSON.stringify({ ...config, schemaVersion: SCHEMA_VERSION, savedAt: new Date().toISOString() });
}

/** Parse and migrate a JSON string. @returns {{config, notices}} */
export function deserialize(text) {
  let raw;
  try { raw = JSON.parse(text); } catch { return migrateConfig(null); }
  const { savedAt, ...rest } = raw || {};
  return migrateConfig(rest);
}

// ---- base64url + deflate (native CompressionStream) ----
const toB64Url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64Url = (s) => {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

/** Encode a configuration as a compressed URL-safe string. */
export async function encodeShare(config) {
  const bytes = new TextEncoder().encode(serialize(config));
  return toB64Url(await pipe(bytes, new CompressionStream('deflate-raw')));
}

/** Decode a string from encodeShare. @returns {Promise<{config, notices}>} */
export async function decodeShare(s) {
  const bytes = await pipe(fromB64Url(s), new DecompressionStream('deflate-raw'));
  return deserialize(new TextDecoder().decode(bytes));
}

/**
 * Build a share URL (config in the #cfg= hash, never sent to a server).
 * @returns {Promise<{url:string, tooLong:boolean}>}
 */
export async function shareUrl(config, baseHref) {
  const enc = await encodeShare(config);
  const url = `${baseHref.split('#')[0].split('?')[0]}#cfg=${enc}`;
  return { url, tooLong: url.length > MAX_SHARE_CHARS };
}

/**
 * Read a configuration from a page location: #cfg= (current) or ?config= (v2.1
 * links: base64 of URI-encoded JSON). @returns {Promise<{config, notices}|null>}
 */
export async function fromLocation(loc) {
  const hash = (loc.hash || '').match(/#cfg=([A-Za-z0-9_-]+)/);
  if (hash) return decodeShare(hash[1]);
  const q = new URLSearchParams(loc.search || '').get('config');
  if (q) {
    try { return deserialize(decodeURIComponent(atob(q))); } catch { return migrateConfig(null); }
  }
  return null;
}

// ---- localStorage ----
export function saveLocal(config, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, serialize(config));
}
export function loadLocal(storage = globalThis.localStorage) {
  const s = storage?.getItem(STORAGE_KEY);
  return s ? deserialize(s) : null;
}

// ---- file export / import ----
export function exportFile(config) {
  const name = (config.projectInfo?.name || 'project').replace(/[^a-zA-Z0-9]+/g, '_');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(JSON.parse(serialize(config)), null, 2)], { type: 'application/json' }));
  a.download = `${name}_Rev${config.projectInfo?.revision || 'A'}.hybrid.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export async function importFile(file) {
  return deserialize(await file.text());
}

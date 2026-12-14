/* ---------- display-safe names (same list as src/server/display-name.ts) ---------- */

const MASK = ['fuck', 'shit', 'cunt', 'nigger', 'nigga', 'faggot', 'retard', 'porn', 'pussy', 'whore', 'slut', 'bitch'];
const DISGUISED = [...MASK, 'penis', 'fentanyl', 'cocaine', 'heroin'];
const FOLD = { '=': 'e', '3': 'e', '1': 'i', '!': 'i', '0': 'o', '@': 'a', '4': 'a', '$': 's', '5': 's', '7': 't' };
// eslint-disable-next-line no-control-regex
const UNSAFE = /[\u0000-\u001F\u007F-\u009F​-‏‪-‮⁠-⁩﻿�]/g;

/** A token name the site may show: control characters removed, obscene names masked ("P****"). */
export function safeName(s) {
  const clean = String(s || '').replace(UNSAFE, '').trim().slice(0, 24);
  if (!clean) return null;
  const folded = [...clean.toLowerCase()].map((c) => FOLD[c] || c).join('').replace(/[^a-z]/g, '');
  if (/8\s*[=~-]{2,}\s*[D>]/i.test(clean) || DISGUISED.some((w) => folded.includes(w))) return clean.charAt(0).toUpperCase() + '****';
  return clean;
}



const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
/** A Solana address is 32 decoded bytes, not merely 32–44 base58 characters. */
export function validChatAddress(s) {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(s || ''))) return false;
  let value = 0n;
  for (const ch of s) value = value * 58n + BigInt(BASE58.indexOf(ch));
  let bytes = (s.match(/^1+/)?.[0] || '').length;
  while (value > 0n) { bytes++; value >>= 8n; }
  return bytes === 32;
}

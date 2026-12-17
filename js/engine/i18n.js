/* Central i18n: English + Kurdish Sorani. RTL handled by <html dir>. */
import { STRINGS } from '../data/strings.js';
import { loadSave, saveNow } from './save.js';

let lang = 'en';

export function initI18n() {
  lang = loadSave().lang === 'ku' ? 'ku' : 'en';
  applyDir();
}

export function setLang(l) {
  lang = l === 'ku' ? 'ku' : 'en';
  loadSave().lang = lang;
  saveNow();
  applyDir();
  window.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
}

export function getLang() { return lang; }

function applyDir() {
  document.documentElement.lang = lang === 'ku' ? 'ckb' : 'en';
  document.documentElement.dir = lang === 'ku' ? 'rtl' : 'ltr';
}

/* t('hud.pause') -> translated string; falls back to English then key. */
export function t(key, ...args) {
  const table = STRINGS[lang] || STRINGS.en;
  let s = table[key];
  if (s === undefined) s = STRINGS.en[key];
  if (s === undefined) s = key;
  if (args.length) {
    let i = 0;
    s = s.replace(/\{(\d+)\}/g, () => String(args[i++]));
  }
  return s;
}

export function isRTL() { return lang === 'ku'; }

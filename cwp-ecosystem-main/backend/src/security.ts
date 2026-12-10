import { JSDOM } from 'jsdom';
import createDOMPurify from 'dompurify';

const win = new JSDOM('').window;
const DOMPurify = createDOMPurify(win as any);

export const validateEmail = (e: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

export const validatePhone = (p: string) =>
  /^[6-9]\d{9}$/.test(p.replace(/\D/g, '').slice(-10));

export const sanitizeHtml = (d: string) =>
  DOMPurify.sanitize(d, {
    ALLOWED_TAGS: ['b', 'i', 'ul', 'ol', 'li', 'p', 'br'],
    ALLOWED_ATTR: [],
  });

export const safeUrl = (i: string) => {
  try {
    const u = new URL(i);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString();
  } catch {
    return null;
  }
};

export function strongPassword(p: string) {
  return (
    p.length >= 8 &&
    /[A-Z]/.test(p) &&
    /[0-9]/.test(p) &&
    /[^A-Za-z0-9]/.test(p)
  );
}

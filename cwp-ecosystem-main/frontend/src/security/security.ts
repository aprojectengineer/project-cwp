import DOMPurify from 'dompurify';
export const validateEmail=(e:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());
export const validatePhone=(p:string)=>/^[6-9]\d{9}$/.test(p.replace(/\D/g,'').slice(-10));
export function sanitizeHtml(dirty:string){return DOMPurify.sanitize(dirty,{ALLOWED_TAGS:['b','i','ul','ol','li','p','br'],ALLOWED_ATTR:[]})}
export function safeUrl(input:string):string|null{try{const u=new URL(input);if(u.protocol!=='https:'&&u.protocol!=='http:')return null;return u.toString()}catch{return null}}
// DELETED: old hand-rolled sanitize() - misleading, did not stop javascript: / onerror. Use React escaping for plain text.

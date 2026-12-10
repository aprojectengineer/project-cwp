export interface JobAlert{id:string;keyword:string;city:string;channel:'whatsapp'|'email'|'both';phone?:string;active:boolean}
// FIX: Frontend NEVER calls WhatsApp API directly, NEVER sees token. Calls server proxy only.
export async function sendWhatsAppViaServer(phone:string,message:string){return fetch('/api/alerts/whatsapp',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({phone,message})})}
export function alertMessage(a:JobAlert){return `CWP Jobs Alert: New ${a.keyword} jobs in ${a.city}. Reply STOP to opt out.`}
// WhatsApp deep-link is built at runtime from validated phone, not hardcoded with token.

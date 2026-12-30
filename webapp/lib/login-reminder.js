import {normalizeEmail} from './portal-config.js';
// A verified secondary address can be used to remind a reader of their login.
// Never reveal the login if multiple different accounts may share the address.
export function resolveLoginReminder(requested,users,verifiedSecondaryRows){
 const email=normalizeEmail(requested);
 if(!email)return {status:'none'};
 const verifiedIds=new Set(verifiedSecondaryRows.filter(r=>normalizeEmail(r.additional_email)===email&&r.additional_email_verified_at).map(r=>r.user_id));
 const matches=new Map();
 for(const user of users){
  const login=normalizeEmail(user?.email);
  if(!user?.id||!user.email_confirmed_at||!login)continue;
  if(login===email||verifiedIds.has(user.id))matches.set(user.id,login);
 }
 if(matches.size===0)return {status:'none'};
 if(matches.size!==1)return {status:'ambiguous'};
 return {status:'matched',loginEmail:[...matches.values()][0]};
}

// Original mailing-list filters. Only values from the live distinct lists may
// be selected for job-title and individual club-match categories.
export const subscriptionTypes=[
 {id:'tgb-print',magazine:'tgb',medium:'print',label:'TGB — Print'},
 {id:'gk-print',magazine:'gk',medium:'print',label:'GK — Print'},
 {id:'tgb-digital',magazine:'tgb',medium:'digital',label:'TGB — Digital'},
 {id:'gk-digital',magazine:'gk',medium:'digital',label:'GK — Digital'}
];
export const emptySubscriberFilters={email:'',registered:'',jobs:[],club:'',subscriptions:[],subscriptionMode:'any'};
const validTypes=values=>subscriptionTypes.filter(t=>asArray(values).includes(t.id));
const yesNo=value=>['yes','no'].includes(value)?value:'';
const asArray=value=>Array.isArray(value)?value:typeof value==='string'?[value]:[];
export function parseSubscriberFilters(params={},options={},source='original'){
 const allowedJobs=new Set(asArray(options.jobs));
 const allowedMatches=new Set(asArray(options.matches).map(v=>'status:'+v));
 const club=['matched','unmatched'].includes(params.club)?params.club:allowedMatches.has(params.club)?params.club:'';
 const subscriptions=validTypes(params.subscription).map(t=>t.id);
 const subscriptionMode=source==='registered'&&subscriptions.length>1&&params.subscriptionMode==='all'?'all':'any';
 if(source==='registered')return {...emptySubscriberFilters,subscriptions,subscriptionMode};
 return {email:yesNo(params.email),registered:yesNo(params.registered),jobs:[...new Set(asArray(params.job).filter(v=>allowedJobs.has(v)))],club,subscriptions,subscriptionMode};
}
export function countSubscriberFilters(filters=emptySubscriberFilters){
 return Number(!!filters.email)+Number(!!filters.registered)+Number(!!filters.jobs?.length)+Number(!!filters.club)+Number(!!filters.subscriptions?.length);
}
export function appendSubscriberFilters(params,filters=emptySubscriberFilters){
 if(filters.email)params.set('email',filters.email);
 if(filters.registered)params.set('registered',filters.registered);
 for(const job of filters.jobs||[])params.append('job',job);
 if(filters.club)params.set('club',filters.club);
 for(const type of validTypes(filters.subscriptions))params.append('subscription',type.id);
 if(filters.subscriptionMode==='all'&&filters.subscriptions?.length>1)params.set('subscriptionMode','all');
 return params;
}
export function filterOriginalSubscribers(query,filters){
 if(filters.email)query=query.eq('has_email',filters.email==='yes');
 if(filters.registered)query=query.eq('is_registered',filters.registered==='yes');
 // Quoted PostgREST literals protect commas, parentheses and quotes in names.
 if(filters.jobs.length)query=query.filter('filter_job_title','in','('+filters.jobs.map(v=>JSON.stringify(v)).join(',')+')');
 if(filters.club==='matched'||filters.club==='unmatched')query=query.eq('club_matched',filters.club==='matched');
 else if(filters.club.startsWith('status:'))query=query.eq('filter_club_match',filters.club.slice(7));
 const types=validTypes(filters.subscriptions);
 if(types.length)query=query.or(subscriptionOr(types));
 return query;
}
const subscriptionOr=types=>types.map(t=>'and(magazine.eq.'+t.magazine+',medium.eq.'+t.medium+')').join(',');
// A separate inner embed filters the parent readers while the original embed
// still returns all of their subscriptions for the table/detail view.
export function registeredSubscriptionSelect(filters){
 const types=validTypes(filters.subscriptions);
 if(!types.length)return '';
 if(filters.subscriptionMode==='all')return types.map((_,i)=>',subscription_match_'+i+':portal_subscriptions!inner(magazine)').join('');
 return ',subscription_match:portal_subscriptions!inner(magazine)';
}
export function filterRegisteredSubscribers(query,filters){
 const types=validTypes(filters.subscriptions);
 if(!types.length)return query;
 if(filters.subscriptionMode==='all')return types.reduce((q,t,i)=>q.eq('subscription_match_'+i+'.magazine',t.magazine).eq('subscription_match_'+i+'.medium',t.medium),query);
 return query.or(subscriptionOr(types),{referencedTable:'subscription_match'});
}
export function filterRegisteredSamples(rows,filters){
 const types=validTypes(filters.subscriptions);
 if(!types.length)return rows;
 return rows.filter(row=>{
  const matches=t=>row.portal_subscriptions?.some(s=>s.magazine===t.magazine&&s.medium===t.medium);
  return filters.subscriptionMode==='all'?types.every(matches):types.some(matches);
 });
}
export function filterSubscriberSamples(rows,filters){
 return rows.filter(row=>{
  const hasEmail=!!String(row.email||'').trim(),registered=!!row.is_registered,clubMatched=!!String(row.suggested_club_uid||'').trim();
  const job=String(row.job_title||'').trim()||'Not specified';
  const status=String(row.club_match_status||'').trim()||'Not specified';
  return (!filters.email||hasEmail===(filters.email==='yes'))
   &&(!filters.registered||registered===(filters.registered==='yes'))
   &&(!filters.jobs.length||filters.jobs.includes(job))
   &&(!filters.club||(filters.club==='matched'?clubMatched:filters.club==='unmatched'?!clubMatched:filters.club==='status:'+status))
   &&(!filters.subscriptions?.length||validTypes(filters.subscriptions).some(t=>t.magazine===row.magazine&&t.medium===row.medium));
 });
}

// Original mailing-list filters. Only values from the live distinct lists may
// be selected for job-title and individual club-match categories.
export const emptySubscriberFilters={email:'',registered:'',jobs:[],club:''};
const yesNo=value=>['yes','no'].includes(value)?value:'';
const asArray=value=>Array.isArray(value)?value:typeof value==='string'?[value]:[];
export function parseSubscriberFilters(params={},options={}){
 const allowedJobs=new Set(asArray(options.jobs));
 const allowedMatches=new Set(asArray(options.matches).map(v=>'status:'+v));
 const club=['matched','unmatched'].includes(params.club)?params.club:allowedMatches.has(params.club)?params.club:'';
 return {email:yesNo(params.email),registered:yesNo(params.registered),jobs:[...new Set(asArray(params.job).filter(v=>allowedJobs.has(v)))],club};
}
export function countSubscriberFilters(filters=emptySubscriberFilters){
 return Number(!!filters.email)+Number(!!filters.registered)+Number(!!filters.jobs?.length)+Number(!!filters.club);
}
export function appendSubscriberFilters(params,filters=emptySubscriberFilters){
 if(filters.email)params.set('email',filters.email);
 if(filters.registered)params.set('registered',filters.registered);
 for(const job of filters.jobs||[])params.append('job',job);
 if(filters.club)params.set('club',filters.club);
 return params;
}
export function filterOriginalSubscribers(query,filters){
 if(filters.email)query=query.eq('has_email',filters.email==='yes');
 if(filters.registered)query=query.eq('is_registered',filters.registered==='yes');
 // Quoted PostgREST literals protect commas, parentheses and quotes in names.
 if(filters.jobs.length)query=query.filter('filter_job_title','in','('+filters.jobs.map(v=>JSON.stringify(v)).join(',')+')');
 if(filters.club==='matched'||filters.club==='unmatched')query=query.eq('club_matched',filters.club==='matched');
 else if(filters.club.startsWith('status:'))query=query.eq('filter_club_match',filters.club.slice(7));
 return query;
}
export function filterSubscriberSamples(rows,filters){
 return rows.filter(row=>{
  const hasEmail=!!String(row.email||'').trim(),registered=!!row.is_registered,clubMatched=!!String(row.suggested_club_uid||'').trim();
  const job=String(row.job_title||'').trim()||'Not specified';
  const status=String(row.club_match_status||'').trim()||'Not specified';
  return (!filters.email||hasEmail===(filters.email==='yes'))
   &&(!filters.registered||registered===(filters.registered==='yes'))
   &&(!filters.jobs.length||filters.jobs.includes(job))
   &&(!filters.club||(filters.club==='matched'?clubMatched:filters.club==='unmatched'?!clubMatched:filters.club==='status:'+status));
 });
}

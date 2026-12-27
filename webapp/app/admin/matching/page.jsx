import AdminShell from '../../../components/portal/AdminShell';
import ClubMatchForm from '../../../components/portal/ClubMatchForm';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import {validRecordId,validGroupId,validClubUid,clubFields,recordFields,mergeClubChoices} from '../../../lib/record-review';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Club matching | Putter Press',robots:{index:false,follow:false}};
const size=30;
const fmt=n=>Number(n??0).toLocaleString('en-GB');
const href=params=>'/admin/matching?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!=='')).toString();
const withSearch=(q,term,fields)=>term?q.or(fields.map(f=>f+'.ilike.*'+term+'*').join(',')):q;
const clubSearch=(db,term)=>withSearch(db.from('portal_facility_search').select(clubFields),term,['club_name','alias_names','postcode','uid','operator_group']).order('club_name').limit(30);
async function directoryFor(db,ids){
 const unique=[...new Set(ids.filter(validClubUid))];
 return unique.length?db.from('portal_facility_search').select(clubFields).in('uid',unique):{data:[],error:null};
}
function Search({params,q,placeholder='Search name or postcode',name='q'}){
 return <form className={styles.searchRow} action="/admin/matching">{Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!=='').map(([k,v])=><input key={k} type="hidden" name={k} value={v}/>)}<label htmlFor={name} className={styles.visuallyHidden}>{placeholder}</label><input id={name} name={name} defaultValue={q} placeholder={placeholder} maxLength={100}/><button className={styles.save}>Search</button></form>;
}
function Pages({page,count,params}){return <div className={styles.pagination}>{page>1&&<a href={href({...params,page:page-1})}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil(count/size))}</span>{page*size<count&&<a href={href({...params,page:page+1})}>Next →</a>}</div>}
function SourceTable({rows,guesses={},preferred}){
 return <div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Original club / organisation</th><th>Postcode</th><th>Mailing records</th><th>Match status</th><th>Review suggestion</th><th></th></tr></thead><tbody>{rows.map(r=><tr key={r.group_key}><td><strong>{r.club_name||'Not specified'}</strong></td><td>{r.postcode||'—'}</td><td>{r.record_count}<div className={styles.small}>TGB {r.tgb_count} · GK {r.gk_count}</div></td><td>{r.match_status}</td><td>{guesses[r.group_key]||'—'}</td><td><a className={styles.reviewLink} href={href({group:r.group_key,preferred})}>Review →</a></td></tr>)}</tbody></table></div>
}
export default async function MatchingPage({searchParams}){
 const account=await requireAdmin(), db=portalDb(), p=await searchParams;
 const side=p.side==='master'?'master':'source',q=searchTerm(p.q),page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1));
 const group=validGroupId(p.group)?p.group:null,record=validRecordId(p.record)?p.record:null,master=validClubUid(p.master)?p.master:null,preferred=validClubUid(p.preferred)?p.preferred:null;
 const term=searchTerm(p.clubSearch);
 let content;
 if(group||record){
  let query=db.from('portal_original_subscriber_list').select(recordFields,{count:'exact'});
  query=record?query.eq('id',record):query.eq('matching_group_key',group).eq('club_matched',false);
  const [rr,cc,ss]=await Promise.all([
   query.order('recipient_name').order('id').limit(100),
   record?db.from('portal_review_club_candidates').select('club_uid,candidate_rank,evidence').eq('legacy_subscription_id',record).order('candidate_rank').limit(20):db.from('portal_unmatched_club_candidates').select('club_uid,candidate_rank,evidence,record_count').eq('group_key',group).order('candidate_rank').limit(30),
   term?clubSearch(db,term):Promise.resolve({data:[],error:null})
  ]);
  const rows=rr.data||[],cands=cc.data||[];
  const dr=await directoryFor(db,[...cands.map(c=>c.club_uid),...rows.map(r=>r.suggested_club_uid),preferred]);
  const all=new Map([...(dr.data||[]),...(ss.data||[])].map(c=>[c.uid,c]));
  const selected=preferred||(record?rows[0]?.suggested_club_uid:null);
  const choices=mergeClubChoices(cands,[...all.values()],selected);
  content=<section className={styles.panel}><a className={styles.reviewLink} href={record?'/admin/subscribers/'+record:href({side:'source'})}>← {record?'Back to record':'Back to unmatched mailing records'}</a>
   {rr.error||cc.error||dr.error||ss.error?<p className={styles.error}>Unable to load matching records.</p>:!rows.length?<div className={styles.empty}>No records remain in this review group.</div>:<>
    <div className={styles.reviewTitle}><h2>{rows[0].club_name||'Unidentified club'} {rows[0].postcode&&<span>· {rows[0].postcode}</span>}</h2><p>{fmt(rr.count)} mailing record{rr.count===1?'':'s'} · {record?rows[0].club_match_status:'Review the suggestions or search the directory'}</p></div>
    {rr.count>rows.length&&<p className={styles.notebox}>The first 100 records are shown. Review these, then return for the remaining records.</p>}
    <Search params={{group,record,preferred}} q={term} name="clubSearch" placeholder="Search the full master directory (including aliases)"/><p className={styles.small}><a className={styles.reviewLink} href={'/admin/facilities?'+new URLSearchParams({q:rows[0].club_name||''})}>Search facility directory / add a missing facility →</a>{record&&<> · <a className={styles.reviewLink} href={'/admin/facilities?'+new URLSearchParams({add:'1',q:rows[0].club_name||'',record})}>Add new facility →</a></>}</p>
    <ClubMatchForm records={rows} clubs={choices} preferred={selected} returnRecord={record}/>
   </>}</section>;
 }else if(master){
  const [dr,cr]=await Promise.all([db.from('portal_facility_search').select(clubFields).eq('uid',master).maybeSingle(),db.from('portal_unmatched_club_candidates').select('group_key,candidate_rank,evidence').eq('club_uid',master).order('candidate_rank').limit(100)]);
  const keys=[...new Set((cr.data||[]).map(c=>c.group_key))];
  let rq;
  if(q)rq=await withSearch(db.from('portal_unmatched_club_groups').select('*',{count:'exact'}),q,['club_name','postcode']).order('club_name').order('group_key').range((page-1)*size,page*size-1);
  else rq=keys.length?await db.from('portal_unmatched_club_groups').select('*').in('group_key',keys).order('club_name'):{data:[],error:null};
  const evidence=Object.fromEntries((cr.data||[]).map(c=>[c.group_key,c.evidence]));
  const c=dr.data;
  content=<section className={styles.panel}><a className={styles.reviewLink} href={href({side:'master'})}>← Back to master clubs</a>
   {dr.error||cr.error||rq.error||!c?<p className={styles.error}>Unable to load club.</p>:<>
    <div className={styles.reviewTitle}><h2>{c.club_name}</h2><p>{[c.postcode,c.nation,c.uid].filter(Boolean).join(' · ')}</p><p>{c.address?.replaceAll(' | ', ', ')}</p></div>
    <h2>Possible original mailing records</h2><Search params={{side:'master',master}} q={q} placeholder="Search all unmatched mailing groups"/>
    {rq.data?.length?<SourceTable rows={rq.data} guesses={evidence} preferred={master}/>:<div className={styles.empty}>{q?'No matching mailing groups.':'No reliable suggestions for this club. Search the unmatched mailing groups above.'}</div>}
    {q&&<Pages page={page} count={rq.count||0} params={{side:'master',master,q}}/>}
   </>}</section>;
 }else if(side==='master'){
  const r=await withSearch(db.from('portal_unlinked_directory_clubs').select('uid,club_name,postcode,nation,candidate_groups',{count:'exact'}),q,['club_name','postcode','uid']).order('club_name').order('uid').range((page-1)*size,page*size-1);
  content=<section className={styles.panel}><Search params={{side}} q={q}/><p className={styles.small}>{fmt(r.count)} master clubs with no linked mailing record</p>
   {r.error?<p className={styles.error}>Unable to load directory.</p>:r.data?.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Master club</th><th>Postcode</th><th>Nation</th><th>Suggested mailing groups</th><th></th></tr></thead><tbody>{r.data.map(c=><tr key={c.uid}><td><strong>{c.club_name}</strong><div className={styles.small}>{c.uid}</div></td><td>{c.postcode||'—'}</td><td>{c.nation||'—'}</td><td>{c.candidate_groups}</td><td><a className={styles.reviewLink} href={href({side,master:c.uid})}>Review →</a></td></tr>)}</tbody></table></div>:<div className={styles.empty}>No matching master clubs.</div>}
   <Pages page={page} count={r.count||0} params={{side,q}}/></section>;
 }else{
  const r=await withSearch(db.from('portal_unmatched_club_groups').select('*',{count:'exact'}),q,['club_name','postcode']).order('club_name',{nullsFirst:false}).order('group_key').range((page-1)*size,page*size-1);
  const keys=(r.data||[]).map(g=>g.group_key);
  const cr=keys.length?await db.from('portal_unmatched_club_candidates').select('group_key,club_uid,candidate_rank').in('group_key',keys).order('candidate_rank').limit(1000):{data:[],error:null};
  const first=new Map();for(const c of cr.data||[])if(!first.has(c.group_key))first.set(c.group_key,c.club_uid);
  const dr=await directoryFor(db,[...first.values()]);
  const dmap=new Map((dr.data||[]).map(c=>[c.uid,c.club_name]));
  const guesses=Object.fromEntries([...first].map(([key,uid])=>[key,dmap.get(uid)]));
  content=<section className={styles.panel}><Search params={{side}} q={q}/><p className={styles.small}>{fmt(r.count)} unmatched mailing groups</p>
   {r.error||cr.error||dr.error?<p className={styles.error}>Unable to load unmatched records.</p>:r.data?.length?<SourceTable rows={r.data} guesses={guesses}/>:<div className={styles.empty}>No matching mailing groups.</div>}
   <Pages page={page} count={r.count||0} params={{side,q}}/></section>;
 }
 return <AdminShell account={account} active="Club matching"><div className={styles.pageHeading}><div><p className={styles.kicker}>Circulation reconciliation</p><h1>Club matching</h1><p>Review both sides of the circulation database and link records to the correct master club.</p></div></div>
  {typeof p.saved==='string'&&/^\d{1,3}$/.test(p.saved)&&<p className={styles.notebox} role="status">{Number(p.saved)} record{p.saved==='1'?'':'s'} updated.</p>}
  <div className={styles.matchTabs}><a className={side==='source'?styles.matchTabActive:''} href={href({side:'source'})}>Unmatched mailing groups</a><a className={side==='master'?styles.matchTabActive:''} href={href({side:'master'})}>Master clubs without subscribers</a></div>
  {content}</AdminShell>
}

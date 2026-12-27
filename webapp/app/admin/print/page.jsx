import AdminShell from '../../../components/portal/AdminShell';
import PrintDecisionForm from '../../../components/portal/PrintDecisionForm';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Print circulation | Putter Press',robots:{index:false,follow:false}};
const pageSize=40,fmt=value=>Number(value??0).toLocaleString('en-GB');
const href=params=>'/admin/print?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!=='')).toString();
const label={existing:'Existing delivery',club_vacancy:'First club copy',admin_exception:'Administrator exception'};
function CopyCount({copies,original,additional,candidates,vacant,suppressed}){
 if(suppressed)return <div className={styles.printCount}><span className={styles.printWarning}>Digital only</span>{Number(original)>0&&<small>{fmt(original)} original print record(s) suppressed</small>}</div>;
 return <div className={styles.printCount}><strong>{fmt(copies)}</strong>
  {Number(copies)>1?<span className={styles.printWarning}>Multiple copies</span>:Number(copies)===0?(vacant?<span className={styles.printVacant}>Potential first copy</span>:<span className={styles.printWarning}>Review first</span>):<span className={styles.status}>Allocated</span>}
  {Number(additional)>0&&<small>{fmt(original)} existing · {fmt(additional)} new</small>}
  {Number(candidates)>0&&<small>{fmt(candidates)} unresolved candidate{Number(candidates)===1?'':'s'}</small>}
 </div>
}
function Pagination({page,count,params}){return <div className={styles.pagination}>{page>1&&<a href={href({...params,page:page-1})}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil(count/pageSize))}</span>{page*pageSize<count&&<a href={href({...params,page:page+1})}>Next →</a>}</div>}
export default async function PrintPage({searchParams}){
 const account=await requireAdmin(),db=portalDb(),p=await searchParams;
 const tab=p.tab==='requests'?'requests':'coverage';
 const q=searchTerm(p.q),page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1));
 const filter=['multiple','vacant','review'].includes(p.filter)?p.filter:'all';
 const [pending,multiple,vacancies]=await Promise.all([
  db.from('portal_print_requests').select('id',{head:true,count:'exact'}).eq('state','pending'),
  db.from('portal_club_print_summary').select('uid',{head:true,count:'exact'}).eq('has_multiple',true),
  db.from('portal_club_print_summary').select('uid',{head:true,count:'exact'}).eq('has_vacancy',true)
 ]);
 let body;
 if(tab==='requests'){
  const state=['approved','declined'].includes(p.state)?p.state:'pending';
  const r=await db.from('portal_print_requests').select('id,recipient_name,mailing_address,postcode,magazine,club_uid,legacy_subscription_id,requested_at,state,approval_basis,decision_reason',{count:'exact'}).eq('state',state).order('requested_at',{ascending:false}).order('id').range((page-1)*pageSize,page*pageSize-1);
  const ids=[...new Set((r.data||[]).map(x=>x.club_uid).filter(Boolean))];
  const c=ids.length?await db.from('portal_club_print_summary').select('*').in('uid',ids):{data:[],error:null};
  const directory=new Map((c.data||[]).map(v=>[v.uid,v]));
  body=<section className={styles.panel}><div className={styles.tabs}>{[['pending','Awaiting review'],['approved','Approved'],['declined','Declined']].map(([s,t])=><a key={s} className={state===s?styles.tabActive:''} href={href({tab,state:s})}>{t}</a>)}</div>
    {r.error||c.error?<p className={styles.error}>Unable to load print requests.</p>:r.data?.length?<div className={styles.recordChoices}>{r.data.map(x=>{
     const club=directory.get(x.club_uid),copies=club?.[x.magazine+'_copies'],candidates=club?.[x.magazine+'_candidates'];
     return <div key={x.id} className={styles.printRequest}>
      <div className={styles.reviewSubhead}><h2>{x.recipient_name}</h2><span className={styles.status}>{x.magazine.toUpperCase()} · Print</span></div>
      <p>{club?.club_name||'No verified master club selected'}</p><p className={styles.small}>{x.mailing_address}{x.postcode?', '+x.postcode:''}</p>
      {club&&<p className={styles.notebox}>{fmt(copies)} print copies already allocated for this title{Number(candidates)>0?' · '+fmt(candidates)+' unresolved candidate records':''}.</p>}
      {x.legacy_subscription_id&&<p className={styles.small}>Existing delivery claim — must be verified before approval.</p>}
      {state==='pending'?<PrintDecisionForm requestId={x.id}/>:<p className={styles.small}>{label[x.approval_basis]||'Declined'} · {x.decision_reason}</p>}
     </div>})}</div>:<div className={styles.empty}><strong>{state==='pending'?'No print requests awaiting approval':'No '+state+' print requests'}</strong><p>Requests will appear once verified reader registration opens.</p></div>}
    <Pagination page={page} count={r.count||0} params={{tab,state}}/>
   </section>;
 }else{
  let query=db.from('portal_club_print_summary').select('*',{count:'exact'});
  if(q)query=query.or(['club_name','postcode','uid'].map(f=>f+'.ilike.*'+q+'*').join(','));
  if(filter!=='all')query=query.eq({multiple:'has_multiple',vacant:'has_vacancy',review:'has_unresolved'}[filter],true);
  const r=await query.order('club_name').order('uid').range((page-1)*pageSize,page*pageSize-1);
  body=<section className={styles.panel}><form action="/admin/print" className={styles.searchRow}>
   <label className={styles.visuallyHidden} htmlFor="print-search">Club name or postcode</label><input id="print-search" name="q" defaultValue={q} placeholder="Search club or postcode" maxLength={100}/>
   <label className={styles.visuallyHidden} htmlFor="print-filter">Coverage filter</label><select className={styles.printSelect} id="print-filter" name="filter" defaultValue={filter}><option value="all">All master clubs</option><option value="multiple">Multiple allocated copies</option><option value="vacant">Potential first copies</option><option value="review">Unresolved candidates</option></select><button className={styles.save}>Search</button><a className={styles.clearFilters} href="/admin/print">Clear filters</a><span>{fmt(r.count)} clubs</span></form>
   {r.error?<p className={styles.error}>Unable to load print coverage.</p>:r.data?.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Master club</th><th>Postcode</th><th>TGB print</th><th>GK print</th><th></th></tr></thead><tbody>{r.data.map(c=><tr key={c.uid}><td><strong>{c.club_name}</strong><div className={styles.small}>{c.uid}</div></td><td>{c.postcode||'—'}</td><td><CopyCount copies={c.tgb_copies} original={c.tgb_original} additional={c.tgb_additional} candidates={c.tgb_candidates} vacant={c.tgb_vacant} suppressed={c.print_suppressed}/></td><td><CopyCount copies={c.gk_copies} original={c.gk_original} additional={c.gk_additional} candidates={c.gk_candidates} vacant={c.gk_vacant} suppressed={c.print_suppressed}/></td><td><a className={styles.reviewLink} href={'/admin/subscribers?'+new URLSearchParams({source:'original',q:c.club_name})}>View records →</a></td></tr>)}</tbody></table></div>:<div className={styles.empty}>No matching clubs.</div>}
   <Pagination page={page} count={r.count||0} params={{tab,q,filter}}/>
  </section>;
 }
 return <AdminShell account={account} active="Print circulation"><div className={styles.pageHeading}><div><p className={styles.kicker}>Complimentary print allocation</p><h1>Print circulation</h1><p>One complimentary print copy per magazine per club, with existing deliveries protected.</p></div></div>
  <div className={styles.statGrid}><div className={styles.stat}><span>Clubs with multiple allocated copies</span><strong>{multiple.error?'—':fmt(multiple.count)}</strong><small>Existing copies are retained for review</small></div><div className={styles.stat}><span>Clubs with a potential vacancy</span><strong>{vacancies.error?'—':fmt(vacancies.count)}</strong><small>At least one title, subject to club confirmation</small></div><div className={styles.stat}><span>Requests awaiting approval</span><strong>{pending.error?'—':fmt(pending.count)}</strong><small>Additional copies need an administrator</small></div></div>
  <div className={styles.notebox} style={{marginBottom:18}}>A verified existing recipient keeps their copy. A new automatic free print allocation requires verified club membership, confirmation that the club does not receive that title, and no allocated or unresolved candidate copy in the database. New copies at administrator-added facilities require approval. Closed facilities are excluded from print mailing and can only receive digital copies. Other requests require administrator approval.</div>
  <div className={styles.matchTabs}><a className={tab==='coverage'?styles.matchTabActive:''} href={href({tab:'coverage'})}>Club print coverage</a><a className={tab==='requests'?styles.matchTabActive:''} href={href({tab:'requests'})}>Print requests {pending.count?('('+pending.count+')'):''}</a></div>{body}
 </AdminShell>
}

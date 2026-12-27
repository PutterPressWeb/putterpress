import AdminShell from '../../../components/portal/AdminShell';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Circulation clean-up | Putter Press',robots:{index:false,follow:false}};
const categories=['UK, CI & IOM club linked','Republic of Ireland club linked','UK, CI & IOM club — link needed','Republic of Ireland club — link needed','Overseas club linked','Overseas club — review','Closed facility — digital only','Other organisation — review','Unclassified'];
const fmt=n=>Number(n||0).toLocaleString('en-GB');
const href=(category,q='',page=1)=>'/admin/cleanup?'+new URLSearchParams({category,q,page:String(page)});
const rowSize=50;
export default async function CleanupPage({searchParams}){
 const account=await requireAdmin(),db=portalDb(),p=await searchParams;
 const category=categories.includes(p.category)?p.category:'Unclassified';
 const q=searchTerm(p.q),page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1));
 let query=db.from('portal_classified_subscribers').select('*',{count:'exact'}).eq('classification',category);
 if(q)query=query.or(['recipient_name','display_club_name','club_name','postcode'].map(field=>field+'.ilike.*'+q+'*').join(','));
 const [summary,result]=await Promise.all([db.from('portal_circulation_classification_summary').select('*'),query.order('display_club_name',{nullsFirst:false}).order('recipient_name').order('id').range((page-1)*rowSize,page*rowSize-1)]);
 const totals=new Map((summary.data||[]).map(r=>[r.classification,r]));
 const total=(summary.data||[]).reduce((sum,r)=>sum+Number(r.records),0);
 return <AdminShell active="Circulation clean-up" account={account}>
  <div className={styles.pageHeading}><div><p className={styles.kicker}>Circulation management</p><h1>Circulation clean-up</h1><p>Review original mailing records by club affiliation, not by the name of the original worksheet.</p></div></div>
  <section className={styles.panel}>
   <h2>Readership breakdown</h2><p className={styles.muted}>Original subscriptions, not unique people: someone receiving both magazines appears twice. Linked clubs are provisional master-directory matches. Review categories are suggestions, not verified affiliations or print entitlements.</p>
   {summary.error?<p className={styles.error}>Unable to load readership counts.</p>:<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Classification</th><th>All records</th><th>TGB</th><th>GK</th><th>Unique linked clubs</th><th></th></tr></thead><tbody>{categories.map(c=>{const r=totals.get(c)||{};return <tr key={c} style={category===c?{background:'#eef4ee'}:undefined}><td><strong>{c}</strong></td><td>{fmt(r.records)}</td><td>{fmt(r.tgb)}</td><td>{fmt(r.gk)}</td><td>{(c.endsWith('linked')||c==='Closed facility — digital only')?fmt(r.linked_clubs):'—'}</td><td><a className={styles.reviewLink} href={href(c)} aria-current={category===c?'page':undefined}>View records →</a></td></tr>})}<tr><td><strong>Total</strong></td><td><strong>{fmt(total)}</strong></td><td>{fmt((summary.data||[]).reduce((n,r)=>n+Number(r.tgb),0))}</td><td>{fmt((summary.data||[]).reduce((n,r)=>n+Number(r.gk),0))}</td><td>—</td><td></td></tr></tbody></table></div>}
   <p className={styles.small}>UK, CI & IOM includes the Channel Islands and Isle of Man for circulation reporting. Geographical country and the original golf-union designation are retained separately. Original mailing eligibility has not changed.</p>
  </section>
  <section className={styles.panel} style={{marginTop:24}}>
   <h2>{category}</h2>
   <form className={styles.searchRow} action="/admin/cleanup"><input name="category" type="hidden" value={category}/><label htmlFor="cleanup-search" className={styles.visuallyHidden}>Search name, club or postcode</label><input name="q" id="cleanup-search" defaultValue={q} placeholder="Search name, club or postcode" maxLength={100}/><button className={styles.save}>Search</button>{q&&<a className={styles.reviewLink} href={href(category)}>Clear search</a>}</form>
   <p className={styles.small}>{fmt(result.count)} mailing records · use Review to open the original record, or Match club to select its master club.</p>
   {result.error?<p className={styles.error}>Unable to load records.</p>:!result.data?.length?<div className={styles.empty}>No records in this category match your search.</div>:<div className={styles.tableScroll}><table className={styles.dataTable} style={{tableLayout:'fixed',minWidth:850}}><colgroup><col style={{width:'19%'}}/><col style={{width:'24%'}}/><col style={{width:'17%'}}/><col style={{width:'10%'}}/><col style={{width:'12%'}}/><col style={{width:'18%'}}/></colgroup><thead><tr><th>Recipient</th><th>Club / organisation</th><th>Original mailing country</th><th>Postcode</th><th>Magazine</th><th>Actions</th></tr></thead><tbody>{result.data.map(r=><tr key={r.id}><td><strong>{r.recipient_name||'—'}</strong></td><td>{r.display_club_name||'—'}{r.club_country&&<div className={styles.small}>{r.club_country}</div>}</td><td>{r.original_mailing_country||'Unknown'}</td><td>{r.postcode||'—'}</td><td>{r.magazine==='tgb'?'TGB':'GK'} · {r.medium==='print'?'Print':'Digital'}{r.print_delivery_status==='Suppressed — closed facility'&&<div className={styles.small}>Print suppressed</div>}</td><td><a className={styles.reviewLink} href={'/admin/subscribers/'+r.id}>Review</a>{!r.suggested_club_uid&&<> · <a className={styles.reviewLink} href={'/admin/matching?record='+r.id}>Match club</a></>}</td></tr>)}</tbody></table></div>}
   <div className={styles.pagination}>{page>1&&<a href={href(category,q,page-1)}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil((result.count||0)/rowSize))}</span>{page*rowSize<(result.count||0)&&<a href={href(category,q,page+1)}>Next →</a>}</div>
  </section>
 </AdminShell>
}

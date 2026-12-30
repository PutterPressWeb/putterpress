import AdminShell from '../../../../components/portal/AdminShell';
import {portalDb,requireAdmin} from '../../../../lib/portal-server';
import {readerMagazines} from '../../../../lib/reader-portal';
import styles from '../../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Paid print interest | Putter Press',robots:{index:false,follow:false}};
export default async function PaidRequests({searchParams}){
 const account=await requireAdmin(),db=portalDb(),p=await searchParams,page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1)),magazine=['tgb','gk'].includes(p.magazine)?p.magazine:'all';
 let query=db.from('portal_paid_print_interest').select('user_id,magazine,requested_at,portal_profiles(full_name,email,job_title)',{count:'exact'}).eq('state','interested');if(magazine!=='all')query=query.eq('magazine',magazine);
 const r=await query.order('requested_at',{ascending:false}).order('user_id').range((page-1)*50,page*50-1);
 const ids=[...new Set((r.data||[]).map(x=>x.user_id))],contacts=ids.length?await db.from('portal_reader_email_contacts').select('user_id,preferred_email').in('user_id',ids):{data:[],error:null};
 const emailMap=new Map((contacts.data||[]).map(c=>[c.user_id,c.preferred_email]));
 const href=n=>'/admin/reader-requests/paid?'+new URLSearchParams({magazine,page:String(n)});
 return <AdminShell account={account} active="Reader requests"><div className={styles.pageHeading}><div><a className={styles.reviewLink} href="/admin/reader-requests">← Reader requests</a><p className={styles.kicker} style={{marginTop:16}}>Print subscriptions</p><h1>Paid print interest</h1><p>Readers who would like information about a paid print subscription. These are expressions of interest, not orders or payments.</p></div></div><section className={styles.panel}><form className={styles.searchRow} method="get"><select className={styles.printSelect} name="magazine" defaultValue={magazine}><option value="all">Both magazines</option>{Object.entries(readerMagazines).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button className={styles.save}>Filter</button></form>
 {r.error||contacts.error?<p className={styles.error}>Unable to load paid print interest.</p>:r.data.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Reader</th><th>Job title</th><th>Contact email</th><th>Magazine</th><th>Requested</th></tr></thead><tbody>{r.data.map(x=><tr key={x.user_id+x.magazine}><td><strong>{x.portal_profiles?.full_name}</strong></td><td>{x.portal_profiles?.job_title||'—'}</td><td>{emailMap.get(x.user_id)||x.portal_profiles?.email}</td><td>{readerMagazines[x.magazine]}</td><td>{new Date(x.requested_at).toLocaleDateString('en-GB')}</td></tr>)}</tbody></table></div>:<div className={styles.empty}>No readers have registered interest yet.</div>}
 <div className={styles.pagination}>{page>1&&<a href={href(page-1)}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil((r.count||0)/50))}</span>{page*50<(r.count||0)&&<a href={href(page+1)}>Next →</a>}</div></section></AdminShell>
}

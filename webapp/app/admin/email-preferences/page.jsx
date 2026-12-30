import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import AdminShell from '../../../components/portal/AdminShell';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Reader email preferences | Putter Press',robots:{index:false,follow:false}};
const opts={newsletters:'Email newsletters',job_opportunities:'Job opportunities',breaking_news:'Major breaking news stories'};
export default async function EmailPreferences({searchParams}){
 const account=await requireAdmin(),db=portalDb(),p=await searchParams,q=searchTerm(p.q),category=Object.hasOwn(opts,p.category)?p.category:'all',page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1));
 let query=db.from('portal_reader_email_contacts').select('*',{count:'exact'});
 if(q)query=query.or(['full_name','business_email','personal_email','login_email'].map(k=>k+'.ilike.*'+q+'*').join(','));
 if(category!=='all')query=query.eq(category,true);
 const [r,...counts]=await Promise.all([query.order('full_name').order('user_id').range((page-1)*50,page*50-1),...Object.keys(opts).map(k=>db.from('portal_reader_email_contacts').select('user_id',{head:true,count:'exact'}).eq(k,true))]);
 const href=n=>'/admin/email-preferences?'+new URLSearchParams({q,category,page:String(n)});
 return <AdminShell account={account} active="Users & subscribers"><div className={styles.pageHeading}><div><a className={styles.reviewLink} href="/admin/subscribers">← Users &amp; subscribers</a><p className={styles.kicker} style={{marginTop:16}}>Reader communications</p><h1>Email preferences</h1><p>Reader-supplied contact details and independently selected communication preferences. Unverified additional addresses are not available for delivery.</p></div></div>
 <div className={styles.statGrid}>{Object.entries(opts).map(([k,label],i)=><div className={styles.stat} key={k}><span>{label}</span><strong>{counts[i].error?'—':(counts[i].count||0).toLocaleString('en-GB')}</strong><small>Opted-in readers</small></div>)}</div>
 <section className={styles.panel}><form method="get" className={styles.searchRow}><input name="q" defaultValue={q} placeholder="Search name or email" maxLength={100}/><select className={styles.printSelect} name="category" defaultValue={category}><option value="all">All readers</option>{Object.entries(opts).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><button className={styles.save}>Search</button><a className={styles.clearFilters} href="/admin/email-preferences">Clear filters</a></form>
 {r.error?<p className={styles.error}>Unable to load preferences.</p>:r.data.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Reader</th><th>Business email</th><th>Personal email</th><th>Preferred email</th><th>Newsletters</th><th>Jobs</th><th>Breaking news</th></tr></thead><tbody>{r.data.map(x=><tr key={x.user_id}><td><strong>{x.full_name}</strong><div className={styles.small}>{x.job_title}</div></td><td>{x.business_email||'—'}{x.business_email&&<div className={styles.small}>{x.business_verified?'Verified':'Unverified'}</div>}</td><td>{x.personal_email||'—'}{x.personal_email&&<div className={styles.small}>{x.personal_verified?'Verified':'Unverified'}</div>}</td><td>{x.preferred_email}</td>{Object.keys(opts).map(k=><td key={k}>{x[k]?'Yes':'—'}</td>)}</tr>)}</tbody></table></div>:<div className={styles.empty}>No matching readers.</div>}
 <div className={styles.pagination}>{page>1&&<a href={href(page-1)}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil((r.count||0)/50))}</span>{page*50<(r.count||0)&&<a href={href(page+1)}>Next →</a>}</div></section></AdminShell>
}

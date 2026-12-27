import AdminShell from '../../../components/portal/AdminShell';
import FacilityEditor,{AliasEditor} from '../../../components/portal/FacilityEditor';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import {validClubUid,validRecordId} from '../../../lib/record-review';
import {affiliationStatuses,operatingStatuses} from '../../../lib/facility-config';
import styles from '../../../components/portal/portal.module.css';
export const dynamic='force-dynamic';
export const metadata={title:'Facility directory | Putter Press',robots:{index:false,follow:false}};
const size=40,fmt=n=>Number(n||0).toLocaleString('en-GB');
const href=params=>'/admin/facilities?'+new URLSearchParams(Object.entries(params).filter(([,v])=>v!==undefined&&v!==null&&v!=='')).toString();
export default async function FacilityPage({searchParams}){
 const account=await requireAdmin(),db=portalDb(),p=await searchParams;
 const q=searchTerm(p.q),page=Math.max(1,Math.min(10000,parseInt(p.page,10)||1));
 const affiliation=affiliationStatuses.includes(p.affiliation)?p.affiliation:'';
 const status=operatingStatuses.includes(p.status)?p.status:'';
 const source=['National union import','Administrator added'].includes(p.source)?p.source:'';
 const edit=validClubUid(p.edit)?p.edit:null,add=p.add==='1',record=validRecordId(p.record)?p.record:'';
 let content;
 if(edit){
  const [result,aliases,coverage]=await Promise.all([db.from('portal_facility_search').select('*').eq('uid',edit).maybeSingle(),db.from('portal_facility_aliases').select('alias_name,alias_type,evidence').eq('facility_uid',edit).order('alias_name'),db.from('portal_club_print_summary').select('tgb_original,gk_original,tgb_suppressed,gk_suppressed,print_suppressed').eq('uid',edit).maybeSingle()]);
  const f=result.data;
  content=result.error||!f?<p className={styles.error}>Facility could not be loaded.</p>:<>
   <section className={styles.panel}><div className={styles.reviewSubhead}><div><h2>{f.club_name}</h2><p className={styles.small}>{f.uid} · {f.record_source}{f.source_union_nation?' · Original union list: '+f.source_union_nation:''}</p></div><a className={styles.reviewLink} href={'/admin/subscribers?'+new URLSearchParams({source:'original',q:f.club_name})}>View subscribers →</a></div>
    {p.saved&&<p className={styles.notebox} role="status">Saved successfully.</p>}
    {f.operating_status==='Closed'&&<p className={styles.error}>Closed facility — digital only. {coverage.data?fmt(Number(coverage.data.tgb_suppressed||0)+Number(coverage.data.gk_suppressed||0))+' original print record(s) excluded from future mailing.':''}</p>}
    <FacilityEditor key={f.revision_id||f.uid} facility={f}/>
    <p className={styles.small}>Evidence last checked: {f.verified_at?new Date(f.verified_at).toLocaleDateString('en-GB'):'Not independently verified'}. Original directory rows remain unchanged.</p>
   </section><section className={styles.panel} style={{marginTop:20}}><h2>Alternative names</h2><p className={styles.muted}>Save verified trading, historical and alternative names for this same facility. Do not create another UID just because its name has changed.</p>
   {aliases.error?<p className={styles.error}>Unable to load aliases.</p>:aliases.data?.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Name</th><th>Type</th><th>Evidence</th></tr></thead><tbody>{aliases.data.map(a=><tr key={a.alias_name}><td><strong>{a.alias_name}</strong></td><td>{a.alias_type}</td><td>{a.evidence}</td></tr>)}</tbody></table></div>:<p className={styles.small}>No alternative names yet.</p>}
   <AliasEditor uid={f.uid}/></section></>;
 }else if(add){
  content=<section className={styles.panel}><h2>Add a facility</h2><p className={styles.muted}>Search for the original or trading name before adding. A unique UID is allocated automatically. A matching name and postal code is rejected as a duplicate.</p><a href={href({q})} className={styles.reviewLink}>Search existing facilities →</a><FacilityEditor initialName={q} returnRecord={record}/></section>;
 }else{
  let query=db.from('portal_facility_search').select('uid,club_name,postcode,nation,country,facility_type,affiliation_status,national_union,operator_group,record_source,operating_status,alias_names',{count:'exact'});
  if(q)query=query.or(['club_name','alias_names','postcode','uid','operator_group'].map(f=>f+'.ilike.*'+q+'*').join(','));
  if(affiliation)query=query.eq('affiliation_status',affiliation);if(status)query=query.eq('operating_status',status);if(source)query=query.eq('record_source',source);
  const r=await query.order('club_name').order('uid').range((page-1)*size,page*size-1);
  content=<section className={styles.panel}><form action="/admin/facilities" className={styles.searchRow}>
   <label htmlFor="facility-q" className={styles.visuallyHidden}>Name, alias, operator or postcode</label><input id="facility-q" name="q" defaultValue={q} placeholder="Name, alias, operator or postcode" maxLength={100}/>
   <select name="affiliation" aria-label="Affiliation" className={styles.printSelect} defaultValue={affiliation}><option value="">All affiliations</option>{affiliationStatuses.map(a=><option key={a}>{a}</option>)}</select>
   <select name="status" aria-label="Operating status" className={styles.printSelect} defaultValue={status}><option value="">All statuses</option>{operatingStatuses.map(a=><option key={a}>{a}</option>)}</select>
   <select name="source" aria-label="Source" className={styles.printSelect} defaultValue={source}><option value="">All sources</option><option>National union import</option><option>Administrator added</option></select>
   <button className={styles.save}>Search</button><a className={styles.clearFilters} href="/admin/facilities">Clear</a>
   </form><p className={styles.small}>{fmt(r.count)} facilities · Affiliation on the original union list is not independent confirmation of current affiliation.</p>
   {r.error?<p className={styles.error}>Unable to load facilities.</p>:r.data?.length?<div className={styles.tableScroll}><table className={styles.dataTable}><thead><tr><th>Facility</th><th>Postcode / nation</th><th>Facility type</th><th>Affiliation</th><th>Operating status</th><th>Source</th><th></th></tr></thead><tbody>{r.data.map(f=><tr key={f.uid}><td><strong>{f.club_name}</strong><div className={styles.small}>{f.uid}</div>{f.alias_names&&<div className={styles.small}>{f.alias_names}</div>}{f.operator_group&&<div className={styles.small}>{f.operator_group}</div>}</td><td>{f.postcode||'—'}<div className={styles.small}>{f.nation}</div></td><td>{f.facility_type}</td><td>{f.affiliation_status}<div className={styles.small}>{f.national_union||'—'}</div></td><td>{f.operating_status==='Closed'?<strong style={{color:'#a33'}}>Closed · digital only</strong>:f.operating_status}</td><td>{f.record_source}</td><td><a className={styles.reviewLink} href={href({edit:f.uid})}>Review →</a></td></tr>)}</tbody></table></div>:<div className={styles.empty}>No matching facilities. Check the spelling or add a genuinely new establishment.</div>}
   <div className={styles.pagination}>{page>1&&<a href={href({q,affiliation,status,source,page:page-1})}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil((r.count||0)/size))}</span>{page*size<(r.count||0)&&<a href={href({q,affiliation,status,source,page:page+1})}>Next →</a>}</div></section>;
 }
 return <AdminShell active="Facility directory" account={account}><div className={styles.pageHeading}><div><h1>Facility directory</h1><p>One permanent UID per establishment, independent of union affiliation, ownership or trading name.</p></div><a className={styles.save} href={edit||add?'/admin/facilities':href({add:1,q})}>{edit||add?'Back to directory':'+ Add facility'}</a></div>{content}</AdminShell>
}

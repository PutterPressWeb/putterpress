import styles from './portal.module.css';
import {coverage, magazineNames} from '../../lib/portal-config';
const fmt=n=>n===null?'—':Number(n).toLocaleString('en-GB');
function Circle({value}){
 const p=value===null?0:Math.min(100,Math.max(0,value));
 return <div className={styles.donut} style={{'--coverage':p+'%'}} role="img" aria-label={value===null?'Coverage not available':value+' percent of original subscriptions verified'}><div><strong>{value===null?'—':value+'%'}</strong><small>{value===null?'Awaiting import':'Verified'}</small></div></div>
}
function JobChart({title,items,description}){
 const max=Math.max(1,...items.map(x=>Number(x.count)));
 return <section className={styles.panel}><h2>{title}</h2><p className={styles.muted}>{description}</p>{items.length?<div className={styles.bars}>{items.map((row,i)=><div key={row.title} className={styles.barRow}><div><span>{row.title}</span><strong>{fmt(row.count)}</strong></div><div className={styles.barTrack}><div style={{width:(Number(row.count)/max*100)+'%',background:i%2===0?'#2b6a58':'#94b3a5'}}/></div></div>)}</div>:<div className={styles.empty}>No job titles available yet.</div>}</section>
}
export default function DashboardView({summary}){
 const rows=summary.circulation||[];
 const loaded=rows.filter(r=>r.original!==null);
 const originalTotal=loaded.reduce((sum,r)=>sum+Number(r.original),0);
 const matched=loaded.reduce((sum,r)=>sum+Number(r.matched),0);
 const registered=rows.reduce((sum,r)=>sum+Number(r.registered),0);
 return <>
 <div className={styles.pageHeading}><div><p className={styles.kicker}>Circulation management</p><h1>Reader overview</h1><p>Track the transition from legacy mailing lists to verified reader accounts.</p></div></div>
 <div className={styles.statGrid}><article className={styles.stat}><span>Original subscriptions</span><strong>{loaded.length?fmt(originalTotal):'—'}</strong><small>{loaded.length===4?'Across both titles and formats':loaded.length?loaded.length+' of 4 mailing lists imported':'Awaiting source lists'}</small></article><article className={styles.stat}><span>Registered readers</span><strong>{fmt(summary.registered_users)}</strong><small>Unique registered reader accounts</small></article><article className={styles.stat}><span>Active subscriptions</span><strong>{fmt(registered)}</strong><small>Print and digital registrations</small></article><article className={styles.stat}><span>Original records verified</span><strong>{loaded.length?fmt(matched):'—'}</strong><small>{loaded.length?fmt(coverage(originalTotal,matched))+'% of imported subscriptions':'Import required'}</small></article></div>
 <div className={styles.sectionTitle}><h2>Magazine circulation</h2><p>Original subscription records versus registered subscriptions. The ring measures verified links to the original list, not new registrations.</p></div>
 <div className={styles.magazineGrid}>{['tgb','gk'].map(magazine=><section className={styles.magazinePanel} key={magazine}><div className={styles.magazineHead}><h3>{magazineNames[magazine]}</h3><span>PRINT & DIGITAL</span></div>{['print','digital'].map(medium=>{const r=rows.find(x=>x.magazine===magazine&&x.medium===medium)||{original:null,registered:0,matched:0};return <article className={styles.medium} key={medium}><div className={styles.mediumText}><h4>{medium==='print'?'Printed magazine':'Digital edition'}</h4><dl><div><dt>Original</dt><dd>{fmt(r.original)}</dd></div><div><dt>Registered</dt><dd>{fmt(r.registered)}</dd></div><div><dt>Verified original</dt><dd>{r.original===null?'—':fmt(r.matched)}</dd></div></dl>{r.original===null&&<p className={styles.small}>Original list not imported</p>}</div><Circle value={coverage(r.original,r.matched)}/></article>})}</section>)}</div>
 <div className={styles.sectionTitle}><h2>Job titles</h2><p>See who is receiving each publication and how the new reader community is growing.</p></div><div className={styles.chartGrid}><JobChart title="Registered readers" items={summary.job_titles||[]} description="Unique reader profiles"/><JobChart title="Original mailing lists" items={summary.original_job_titles||[]} description="Original subscription records, including multiple titles or formats"/></div>
 </>;
}

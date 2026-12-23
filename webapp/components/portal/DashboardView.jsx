import styles from './portal.module.css';
import {coverage, magazineNames} from '../../lib/portal-config';
const fmt=n=>n===null?'—':Number(n).toLocaleString('en-GB');
function Circle({value}){
 const p=value===null?0:Math.min(100,Math.max(0,value));
 return <div className={styles.donut} style={{'--coverage':p+'%'}} role="img" aria-label={value===null?'Coverage not available':value+' percent of original subscriptions verified'}><div><strong>{value===null?'—':value+'%'}</strong><small>{value===null?'No baseline':'Verified'}</small></div></div>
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
 const verifiedPercent=coverage(loaded.length?originalTotal:null,matched);
 return <>
 <div className={styles.pageHeading}><div><p className={styles.kicker}>Circulation management</p><h1>Reader overview</h1><p>Monitor how we move from the existing mailing lists to an up-to-date, reader-verified circulation database, without changing the original records.</p></div></div>
 <div className={styles.statGrid}><article className={styles.stat}><span>Original subscriptions</span><strong>{loaded.length?fmt(originalTotal):'—'}</strong><small>{loaded.length===4?'All four original title/format lists':loaded.length?loaded.length+' of 4 original lists imported':'Awaiting source lists'}</small></article><article className={styles.stat}><span>Registered readers</span><strong>{fmt(summary.registered_users)}</strong><small>One per reader account</small></article><article className={styles.stat}><span>Active subscriptions</span><strong>{fmt(registered)}</strong><small>Active print and digital subscriptions</small></article><article className={styles.stat}><span>Original records verified</span><strong>{loaded.length?fmt(matched):'—'}</strong><small>{verifiedPercent===null?'No baseline available':fmt(verifiedPercent)+'% of imported subscriptions'}</small></article></div>
 <div className={styles.sectionTitle}><h2>Magazine circulation</h2><p>Each original record represents a subscription or mailed copy, not necessarily a unique person. A reader may subscribe to more than one magazine or format. The ring shows the proportion of original records verified by registered readers; new subscriptions do not inflate this percentage.</p></div>
 <div className={styles.magazineGrid}>{['tgb','gk'].map(magazine=><section className={styles.magazinePanel} key={magazine}><div className={styles.magazineHead}><h3>{magazineNames[magazine]}</h3><span>PRINT & DIGITAL</span></div>{['print','digital'].map(medium=>{const r=rows.find(x=>x.magazine===magazine&&x.medium===medium)||{original:null,registered:0,matched:0};return <article className={styles.medium} key={medium}><div className={styles.mediumText}><h4>{medium==='print'?'Printed magazine':'Digital edition'}</h4><dl><div><dt>Original</dt><dd>{fmt(r.original)}</dd></div><div><dt>Registered</dt><dd>{fmt(r.registered)}</dd></div><div><dt>Verified original</dt><dd>{r.original===null?'—':fmt(r.matched)}</dd></div></dl>{r.original===null&&<p className={styles.small}>Original list not supplied</p>}</div><Circle value={coverage(r.original,r.matched)}/></article>})}</section>)}</div>
 <div className={styles.sectionTitle}><h2>Job titles</h2><p>Compare the roles supplied when readers register with the job titles explicitly recorded on the original mailing lists. Named recipients without a recorded role are shown as “Not specified”.</p></div><div className={styles.chartGrid}><JobChart title="Registered readers" items={summary.job_titles||[]} description="Unique reader profiles"/><JobChart title="Original mailing lists" items={summary.original_job_titles||[]} description="Mailing records by stated role; no roles inferred from names"/></div>
 </>;
}

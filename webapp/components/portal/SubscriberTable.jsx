'use client';
import {Fragment,useState} from 'react';
import styles from './portal.module.css';
import {magazineNames} from '../../lib/portal-config';
import {subscriberColumns,subscriberHref} from '../../lib/subscriber-list';

const formatDate=value=>value?new Date(value).toLocaleDateString('en-GB'):'—';
const publication=(s,withStatus=false)=>[magazineNames[s.magazine]||s.magazine,s.medium].filter(Boolean).join(' · ')+(withStatus&&s.status?' ('+s.status+')':'');
function displayValues(row,source){
 const original=source==='original',admins=source==='admins';
 return {
  name:row.full_name||row.recipient_name||row.display_name||'Not specified',
  email:row.email||'—',club:row.linked_club_name||row.club_name||'—',job:row.job_title||'—',
  address:row.address||row.postcode||'—',match:row.club_match_status||'—',
  publication:original?publication(row):row.portal_subscriptions?.length?row.portal_subscriptions.map(s=>publication(s,true)).join('; '):'—',
  status:!row.active?'Disabled':row.activated_at?'Active':'Pending setup',
  date:formatDate(row.registered_at||row.imported_at||row.invited_at)
 };
}
export default function SubscriberTable({rows,source,q,sort,dir,filters,preview}){
 const columns=subscriberColumns(source);
 const [expanded,setExpanded]=useState(null);
 const original=source==='original';
 return <div className={styles.tableScroll} tabIndex={0} aria-label="Subscriber records, scroll horizontally on smaller screens">
  <table className={styles.subscriberTable} style={{minWidth:columns.reduce((n,c)=>n+c.width,0)}}>
   <colgroup>{columns.map(c=><col key={c.key} style={{width:c.width}}/>)}</colgroup>
   <thead><tr>{columns.map(c=>{
    const active=sort===c.key;
    return <th key={c.key} scope="col" aria-sort={c.fields.length?(active?(dir==='asc'?'ascending':'descending'):'none'):undefined}>
     {c.fields.length?<a className={styles.sortHeader} href={subscriberHref({preview,source,q,filters,sort:c.key,dir:active&&dir==='asc'?'desc':'asc'})} title={'Sort by '+c.label+(active&&dir==='asc'?' descending':' ascending')}>
      <span>{c.label}</span><span aria-hidden="true" className={active?styles.sortActive:styles.sortIdle}>{active?(dir==='asc'?'↑':'↓'):'↕'}</span>
     </a>:c.label}
    </th>
   })}</tr></thead>
   <tbody>{rows.map((row,i)=>{
    const id=row.id||row.user_id||row.email||String(i);
    const open=expanded===id;
    const values=displayValues(row,source);
    return <Fragment key={id}>
     <tr className={open?styles.recordOpen:undefined}>{columns.map(c=><td key={c.key}>
      {c.key==='name'?<button type="button" className={styles.recordName} title={values.name+' — view full record'} aria-expanded={open} onClick={()=>setExpanded(open?null:id)}>
        <span className={styles.cellText}>{values.name}</span><span className={styles.recordChevron} aria-hidden="true">{open?'▾':'›'}</span>
       </button>:<span className={styles.cellText} title={values[c.key]}>{values[c.key]}</span>}
     </td>)}</tr>
     {open&&<tr className={styles.recordDetail}><td colSpan={columns.length}><dl>
      {columns.map(c=><div key={c.key}><dt>{original&&c.key==='match'?'Provisional club match':c.label}</dt><dd>{values[c.key]}</dd></div>)}
      {original&&<><div><dt>Registered</dt><dd>{row.is_registered?"Yes":"No"}</dd></div><div><dt>Postcode</dt><dd>{row.postcode||'—'}</dd></div><div><dt>Provisional club UID</dt><dd>{row.suggested_club_uid||'—'}</dd></div>{row.linked_club_name&&row.club_name!==row.linked_club_name&&<div><dt>Original mailing organisation</dt><dd>{row.club_name||'—'}</dd></div>}{row.linked_club_postcode&&<div><dt>Club postcode</dt><dd>{row.linked_club_postcode}</dd></div>}{row.match_evidence&&<div><dt>Match evidence</dt><dd>{row.match_evidence}{row.web_evidence_url&&<><br/><a className={styles.reviewLink} href={row.web_evidence_url} target="_blank" rel="noopener noreferrer">Research source ↗</a></>}</dd></div>}</>}
     </dl>{original&&!preview&&<div className={styles.editActions} style={{marginTop:16}}><a className={styles.reviewLink} href={'/admin/subscribers/'+row.id}>Edit record →</a><a className={styles.reviewLink} href={'/admin/matching?record='+row.id}>Review club match →</a></div>}</td></tr>}
    </Fragment>
   })}</tbody>
  </table>
 </div>
}

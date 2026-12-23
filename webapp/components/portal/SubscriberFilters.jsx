'use client';
import {useState,useRef} from 'react';
import styles from './portal.module.css';
export default function SubscriberFilters({filters,options,clearHref}){
 const [jobs,setJobs]=useState(filters.jobs);
 const [open,setOpen]=useState(false);
 const details=useRef(null);
 return <div className={styles.filterGrid}>
  <div><label htmlFor="email-filter">Email address</label><select id="email-filter" name="email" defaultValue={filters.email}><option value="">All records</option><option value="yes">Has an email address</option><option value="no">No email address</option></select></div>
  <div>
   <label id="job-title-filter-label">Job titles</label>
   <details ref={details} className={styles.filterDropdown} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary aria-labelledby="job-title-filter-label" aria-expanded={open}><span>{jobs.length?jobs.length+' selected':'All job titles'}</span><span aria-hidden="true">⌄</span></summary>
    <div className={styles.filterMenu}>
     {options.jobs.length?options.jobs.map(j=><label key={j}><input type="checkbox" name="job" value={j} checked={jobs.includes(j)} onChange={e=>setJobs(current=>e.target.checked?[...current,j]:current.filter(x=>x!==j))}/><span>{j}</span></label>):<p>No job titles available</p>}
     <div className={styles.filterMenuActions}><button type="button" onClick={()=>setJobs([])}>Clear selection</button><button type="button" onClick={()=>{if(details.current)details.current.open=false}}>Done</button></div>
    </div>
   </details>
  </div>
  <div><label htmlFor="registered-filter">Registered</label><select id="registered-filter" name="registered" defaultValue={filters.registered}><option value="">All records</option><option value="yes">Registered</option><option value="no">Not registered</option></select></div>
  <div><label htmlFor="club-filter">Club match</label><select id="club-filter" name="club" defaultValue={filters.club}><option value="">All club matches</option><option value="matched">Matched to a club</option><option value="unmatched">Not matched to a club</option><optgroup label="Match category">{options.matches.map(m=><option key={m} value={'status:'+m}>{m}</option>)}</optgroup></select></div>
  <div className={styles.filterActions}><button type="submit" className={styles.save}>Apply filters</button><a className={styles.clearFilters} href={clearHref}>Clear filters</a></div>
 </div>
}

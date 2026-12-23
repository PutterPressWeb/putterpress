'use client';
import {useState,useRef} from 'react';
import {subscriptionTypes} from '../../lib/subscriber-filters';
import styles from './portal.module.css';

function TickBoxFilter({id,label,emptyLabel,options,selected,setSelected,children}){
 const [open,setOpen]=useState(false);
 const details=useRef(null);
 const choices=options.length>0;
 return <div>
  <label id={id+'-label'}>{label}</label>
  <details ref={details} className={styles.filterDropdown} onToggle={e=>setOpen(e.currentTarget.open)}>
   <summary aria-labelledby={id+'-label '+id+'-value'} aria-expanded={open}><span id={id+'-value'}>{selected.length?selected.length+' selected':emptyLabel}</span><span aria-hidden="true">⌄</span></summary>
   <div className={styles.filterMenu}>
    {choices?options.map(({value,text})=><label key={value}><input type="checkbox" name={id} value={value} checked={selected.includes(value)} onChange={e=>setSelected(current=>e.target.checked?[...current,value]:current.filter(x=>x!==value))}/><span>{text}</span></label>):<p>No options available</p>}
    {children}
    <div className={styles.filterMenuActions}><button type="button" onClick={()=>setSelected([])}>Clear selection</button><button type="button" onClick={()=>{if(details.current)details.current.open=false}}>Done</button></div>
   </div>
  </details>
 </div>
}

export default function SubscriberFilters({source='original',filters,options,clearHref}){
 const [jobs,setJobs]=useState(filters.jobs);
 const [subscriptions,setSubscriptions]=useState(filters.subscriptions||[]);
 const [mode,setMode]=useState(filters.subscriptionMode||'any');
 const original=source==='original';
 return <div className={styles.filterGrid+(original?'':' '+styles.readerFilterGrid)}>
  {original&&<>
   <div><label htmlFor="email-filter">Email address</label><select id="email-filter" name="email" defaultValue={filters.email}><option value="">All records</option><option value="yes">Has an email address</option><option value="no">No email address</option></select></div>
   <TickBoxFilter id="job" label="Job titles" emptyLabel="All job titles" options={options.jobs.map(j=>({value:j,text:j}))} selected={jobs} setSelected={setJobs}/>
   <div><label htmlFor="registered-filter">Registered</label><select id="registered-filter" name="registered" defaultValue={filters.registered}><option value="">All records</option><option value="yes">Registered</option><option value="no">Not registered</option></select></div>
   <div><label htmlFor="club-filter">Club match</label><select id="club-filter" name="club" defaultValue={filters.club}><option value="">All club matches</option><option value="matched">Matched to a club</option><option value="unmatched">Not matched to a club</option><optgroup label="Match category">{options.matches.map(m=><option key={m} value={'status:'+m}>{m}</option>)}</optgroup></select></div>
  </>}
  <TickBoxFilter id="subscription" label="Subscriptions" emptyLabel="All subscription types" options={subscriptionTypes.map(t=>({value:t.id,text:t.label}))} selected={subscriptions} setSelected={setSubscriptions}>
   {!original&&subscriptions.length>1&&<fieldset className={styles.subscriptionMode}>
    <legend>Match readers with</legend>
    <label><input type="radio" name="subscriptionMode" value="any" checked={mode==='any'} onChange={()=>setMode('any')}/> Any selected type</label>
    <label><input type="radio" name="subscriptionMode" value="all" checked={mode==='all'} onChange={()=>setMode('all')}/> All selected types</label>
   </fieldset>}
  </TickBoxFilter>
  <div className={styles.filterActions}><button type="submit" className={styles.save}>Apply filters</button><a className={styles.clearFilters} href={clearHref}>Clear filters</a></div>
 </div>
}

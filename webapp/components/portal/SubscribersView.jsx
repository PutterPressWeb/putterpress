import styles from './portal.module.css';
import SubscriberTable from './SubscriberTable';
import SubscriberFilters from './SubscriberFilters';
import {subscriberHref} from '../../lib/subscriber-list';
import {emptySubscriberFilters,countSubscriberFilters} from '../../lib/subscriber-filters';
const fmt=n=>n?.toLocaleString('en-GB')??'0';
export default function SubscribersView({rows=[],count=0,source='registered',q='',page=1,sort='name',dir='asc',filters=emptySubscriberFilters,filterOptions={jobs:[],matches:[]},preview=false,error=false}){
 const base=preview?'/admin-preview':'/admin/subscribers';
 const href=(s,p=1)=>subscriberHref({preview,source:s,q:s===source?q:'',sort:s===source?sort:'name',dir:s===source?dir:'asc',filters:s===source?filters:emptySubscriberFilters,page:p});
 const original=source==='original',admins=source==='admins';
 const filterCount=admins?0:countSubscriberFilters(filters);
 const filterKey=JSON.stringify(filters);
 const clearHref=subscriberHref({preview,source,q,sort,dir});
 return <>
  <div className={styles.pageHeading}><div><p className={styles.kicker}>Reader records</p><h1>Users & subscribers</h1><p>Browse registered accounts and the original circulation records separately.</p></div>{!preview&&<a className={styles.save} href="/admin/email-preferences">Email preferences →</a>}</div>
  <section className={styles.panel}>
   <div className={styles.tabs}>{[['registered','Registered readers'],['original','Original subscribers'],['admins','Administrators']].map(([id,label])=><a key={id} href={href(id)} aria-current={source===id?'page':undefined} className={source===id?styles.tabActive:''}>{label}</a>)}</div>
   <form action={base}>
    <input type="hidden" name="source" value={source}/><input type="hidden" name="sort" value={sort}/><input type="hidden" name="dir" value={dir}/>
    {preview&&<input type="hidden" name="tab" value="Users & subscribers"/>}
    <div className={styles.searchRow}>
     <label htmlFor="q" className={styles.visuallyHidden}>{original?'Search by recipient, club or postcode':'Search by name'}</label>
     <input id="q" name="q" defaultValue={q} placeholder={original?'Search recipient, club or postcode':'Search by name'} maxLength={100}/><button type="submit" className={styles.save}>Search</button>
     <span>{fmt(count)} {original?'subscription records':admins?'admin invitations':'reader accounts'}</span>
    </div>
    {!admins&&<SubscriberFilters key={source+filterKey} source={source} filters={filters} options={filterOptions} clearHref={clearHref}/>}
   </form>
   {filterCount>0&&<div role="status" className={styles.filterBanner}><strong>{filterCount} filter{filterCount===1?'':'s'} selected</strong><a href={clearHref}>Clear filters</a></div>}
   {error?<p className={styles.error}>Unable to load records. Please try again.</p>:rows.length?<>
    <SubscriberTable key={source+'-'+sort+'-'+dir+'-'+page+'-'+q+'-'+filterKey} rows={rows} source={source} q={q} sort={sort} dir={dir} filters={filters} preview={preview}/>
    <div className={styles.pagination}>{page>1&&<a href={href(source,page-1)}>← Previous</a>}<span>Page {page} of {Math.max(1,Math.ceil(count/50))}</span>{page*50<count&&<a href={href(source,page+1)}>Next →</a>}</div>
   </>:<div className={styles.empty}><strong>{q||filterCount?'No matching records':original?'Original mailing list not imported':admins?'No administrator invitations':'No registered readers yet'}</strong><p>{filterCount?'Try changing or clearing the selected filters.':q?'Try a different search.':original?'Legacy records will appear once the source lists have been imported.':admins?'Approved administrators will appear here.':'New reader accounts will appear here when registration opens.'}</p></div>}
  </section>
 </>;
}

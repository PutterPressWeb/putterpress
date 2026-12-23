import {notFound} from 'next/navigation';
import AdminShell from '../../components/portal/AdminShell';
import DashboardView from '../../components/portal/DashboardView';
import ContactRouting from '../../components/portal/ContactRouting';
import SubscribersView from '../../components/portal/SubscribersView';
import {enquiryOptions} from '../../lib/contact-options';
import {subscriberSource,subscriberSort,sortSubscriberSamples} from '../../lib/subscriber-list';
import {searchTerm} from '../../lib/portal-config';
import {emptySubscriberFilters,parseSubscriberFilters,filterSubscriberSamples,filterRegisteredSamples} from '../../lib/subscriber-filters';
export const dynamic='force-dynamic';
export const metadata={title:'Administration design preview | Putter Press',robots:{index:false,follow:false}};
const demo={registered_users:614,circulation:[{magazine:'tgb',medium:'print',original:3200,registered:480,matched:400},{magazine:'tgb',medium:'digital',original:1900,registered:390,matched:270},{magazine:'gk',medium:'print',original:1600,registered:240,matched:190},{magazine:'gk',medium:'digital',original:1200,registered:330,matched:180}],job_titles:[{title:'Club manager',count:232},{title:'Head greenkeeper',count:168},{title:'Course manager',count:84},{title:'Golf professional',count:74},{title:'Other',count:56}],original_job_titles:[{title:'Club manager',count:2980},{title:'Head greenkeeper',count:2050},{title:'Course manager',count:1160},{title:'Golf professional',count:810},{title:'Other / unspecified',count:900}]};
const sample=[{full_name:'Example Reader',email:'reader@example.com',club_name:'Example Golf Club',job_title:'Club manager',registered_at:'2026-12-23',portal_subscriptions:[{magazine:'tgb',medium:'digital',status:'active'}]},{full_name:'Sample Subscriber',email:'subscriber@example.com',club_name:'Sample Golf Club',job_title:'Head greenkeeper',registered_at:'2026-12-23',portal_subscriptions:[{magazine:'gk',medium:'print',status:'pending'}]}];
const originalSample=[
 {id:'one',recipient_name:'Alex Sample',email:'alex@example.com',club_name:'Example Valley Golf Club',job_title:'General manager',address:'Example Valley Golf Club, A very long example address, Sample Town, AA1 1AA, United Kingdom',postcode:'AA1 1AA',magazine:'tgb',medium:'print',imported_at:'2026-12-23',is_registered:true,suggested_club_uid:'SAMPLE-100',club_match_status:'Exact match'},
 {id:'two',recipient_name:'Jordan Example',club_name:'Sample Hills Golf Club',job_title:'Head greenkeeper',address:'Sample Hills Golf Club, Example Road, BB1 1BB, United Kingdom',postcode:'BB1 1BB',magazine:'gk',medium:'print',imported_at:'2026-12-23',club_match_status:'No club identified'},
 {id:'three',recipient_name:'Taylor Example With a Rather Long Name',email:'long-address@example.com',club_name:'An Example Club With a Very Long Name',job_title:'Secretary or general manager',address:'Example Estate, Sample Village, CC1 1CC, United Kingdom',postcode:'CC1 1CC',magazine:'tgb',medium:'print',imported_at:'2026-12-23',club_match_status:'Possible match'}
];
export default async function Preview({searchParams}){
 if(process.env.VERCEL_ENV!=='preview')notFound();
 const p=await searchParams;
 const active=['Contact routing','Users & subscribers'].includes(p.tab)?p.tab:'Overview';
 const source=subscriberSource(p.source);
 const {sort,dir}=subscriberSort(source,p.sort,p.dir);
 const q=searchTerm(p.q);
 const items=source==='registered'?sample:source==='original'?originalSample:[{display_name:'Example Administrator',email:'admin@example.com',active:true,invited_at:'2026-12-23'}];
 const filterOptions={jobs:[...new Set(originalSample.map(r=>r.job_title||'Not specified'))].sort(),matches:[...new Set(originalSample.map(r=>r.club_match_status||'Not specified'))].sort()};
 const filters=source!=='admins'?parseSubscriberFilters(p,filterOptions,source):emptySubscriberFilters;
 const filtered=source==='original'?filterSubscriberSamples(items,filters):source==='registered'?filterRegisteredSamples(items,filters):items;
 const rows=sortSubscriberSamples(q?filtered.filter(x=>[x.display_name,x.full_name,x.recipient_name,x.club_name,x.postcode].some(v=>String(v||'').toLowerCase().includes(q.toLowerCase()))):filtered,source,sort,dir);
 return <AdminShell preview account={{name:'Example Admin'}} active={active}>{active==='Contact routing'?<ContactRouting preview rows={enquiryOptions.map(([enquiry])=>({enquiry,active:true,recipient:enquiry+'@example.com'}))}/>:active==='Users & subscribers'?<SubscribersView preview rows={rows} count={rows.length} source={source} q={q} sort={sort} dir={dir} filters={filters} filterOptions={filterOptions}/>:<DashboardView summary={demo}/>}</AdminShell>;
}

import AdminShell from '../../../components/portal/AdminShell';
import SubscribersView from '../../../components/portal/SubscribersView';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import {subscriberSource,subscriberSort,orderSubscribers} from '../../../lib/subscriber-list';
import {emptySubscriberFilters,parseSubscriberFilters,filterOriginalSubscribers,registeredSubscriptionSelect,filterRegisteredSubscribers} from '../../../lib/subscriber-filters';
export const dynamic='force-dynamic';
export const metadata={title:'Users & subscribers | Putter Press',robots:{index:false,follow:false}};
export default async function SubscribersPage({searchParams}){
 const account=await requireAdmin();
 const params=await searchParams;
 const source=subscriberSource(params.source);
 const {sort,dir}=subscriberSort(source,params.sort,params.dir);
 const q=searchTerm(params.q);const page=Math.max(1,Math.min(10000,parseInt(params.page,10)||1));
 const db=portalDb();const table=source==='original'?'portal_original_subscriber_list':source==='admins'?'portal_admin_invites':'portal_profiles';
 const name=source==='original'?'recipient_name':source==='admins'?'display_name':'full_name';
 const opts=source==='original'?await db.rpc('portal_original_filter_options',{actor:account.user.id}):null;
 const filterOptions=opts?.data||{jobs:[],matches:[]};
 const filters=source!=='admins'?parseSubscriberFilters(params,filterOptions,source):emptySubscriberFilters;
 let query=db.from(table).select(source==='original'?'id,recipient_name,email,club_name,linked_club_name,display_club_name,linked_club_postcode,match_evidence,web_evidence_url,job_title,address,postcode,magazine,medium,imported_at,suggested_club_uid,club_match_status,is_registered':source==='admins'?'display_name,email,active,activated_at,invited_at':'user_id,full_name,email,club_name,job_title,registered_at,portal_subscriptions(magazine,medium,status)'+registeredSubscriptionSelect(filters),{count:'exact'});
 if(q)query=source==='original'?query.or('recipient_name.ilike.*'+q+'*,club_name.ilike.*'+q+'*,display_club_name.ilike.*'+q+'*,postcode.ilike.*'+q+'*'):query.ilike(name,'%'+q+'%');
 if(source==='original')query=filterOriginalSubscribers(query,filters);
 if(source==='registered')query=filterRegisteredSubscribers(query,filters);
 const r=opts?.error||source==='original'&&!opts?.data?{data:[],count:0,error:true}:await orderSubscribers(query,source,sort,dir).range((page-1)*50,page*50-1);
 return <AdminShell account={account} active="Users & subscribers"><SubscribersView rows={r.data||[]} count={r.count||0} source={source} q={q} page={page} sort={sort} dir={dir} filters={filters} filterOptions={filterOptions} error={!!r.error}/></AdminShell>
}

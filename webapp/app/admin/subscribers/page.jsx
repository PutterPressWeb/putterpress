import AdminShell from '../../../components/portal/AdminShell';
import SubscribersView from '../../../components/portal/SubscribersView';
import {portalDb,requireAdmin} from '../../../lib/portal-server';
import {searchTerm} from '../../../lib/portal-config';
import {subscriberSource,subscriberSort,orderSubscribers} from '../../../lib/subscriber-list';
export const dynamic='force-dynamic';
export const metadata={title:'Users & subscribers | Putter Press',robots:{index:false,follow:false}};
export default async function SubscribersPage({searchParams}){
 const account=await requireAdmin();
 const params=await searchParams;
 const source=subscriberSource(params.source);
 const {sort,dir}=subscriberSort(source,params.sort,params.dir);
 const q=searchTerm(params.q);const page=Math.max(1,Math.min(10000,parseInt(params.page,10)||1));
 const db=portalDb();const table=source==='original'?'portal_legacy_subscriptions':source==='admins'?'portal_admin_invites':'portal_profiles';
 const name=source==='original'?'recipient_name':source==='admins'?'display_name':'full_name';
 let query=db.from(table).select(source==='original'?'id,recipient_name,email,club_name,job_title,address,postcode,magazine,medium,imported_at,suggested_club_uid,club_match_status':source==='admins'?'display_name,email,active,activated_at,invited_at':'user_id,full_name,email,club_name,job_title,registered_at,portal_subscriptions(magazine,medium,status)',{count:'exact'});
 if(q)query=source==='original'?query.or('recipient_name.ilike.*'+q+'*,club_name.ilike.*'+q+'*,postcode.ilike.*'+q+'*'):query.ilike(name,'%'+q+'%');
 const r=await orderSubscribers(query,source,sort,dir).range((page-1)*50,page*50-1);
 return <AdminShell account={account} active="Users & subscribers"><SubscribersView rows={r.data||[]} count={r.count||0} source={source} q={q} page={page} sort={sort} dir={dir} error={!!r.error}/></AdminShell>
}

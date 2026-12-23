import 'server-only';
import {portalDb} from './portal-server';
import {recordFields,validRecordId} from './record-review';
export async function ownDeliveryRecords(userId){
 const db=portalDb();
 const linked=await db.from('portal_subscriptions').select('legacy_subscription_id').eq('user_id',userId).eq('status','active').not('legacy_subscription_id','is',null);
 if(linked.error)return {data:[],error:linked.error};
 const ids=[...new Set(linked.data.map(x=>x.legacy_subscription_id))].filter(validRecordId);
 return ids.length?db.from('portal_original_subscriber_list').select(recordFields).in('id',ids).order('magazine').order('medium'):{data:[],error:null};
}
export async function ownDeliveryRecord(userId,id){
 if(!validRecordId(id))return {data:null,error:null};
 const db=portalDb();
 const linked=await db.from('portal_subscriptions').select('legacy_subscription_id').eq('user_id',userId).eq('status','active').eq('legacy_subscription_id',id).maybeSingle();
 if(linked.error||!linked.data)return {data:null,error:linked.error};
 return db.from('portal_original_subscriber_list').select(recordFields).eq('id',id).maybeSingle();
}

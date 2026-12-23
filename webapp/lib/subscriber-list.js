import {appendSubscriberFilters} from './subscriber-filters.js';
// Shared, allowlisted table configuration. Query inputs never become raw SQL
// or arbitrary PostgREST column names.
const column=(key,label,width,fields)=>({key,label,width,fields});
const columns={
 original:[
  column('name','Name',160,['recipient_name']),
  column('email','Email',145,['email']),
  column('club','Club',175,['display_club_name']),
  column('job','Job title',125,['job_title']),
  column('address','Mailing address',235,['address']),
  column('match','Club match',135,['club_match_status','suggested_club_uid']),
  column('publication','Subscriptions',150,['magazine','medium']),
  column('date','Imported',110,['imported_at'])
 ],
 registered:[
  column('name','Name',170,['full_name']),
  column('email','Email',220,['email']),
  column('club','Club',190,['club_name']),
  column('job','Job title',160,['job_title']),
  column('publication','Subscriptions',240,[]),
  column('date','Registered',130,['registered_at'])
 ],
 admins:[
  column('name','Name',200,['display_name']),
  column('email','Email',280,['email']),
  column('status','Account status',170,['active','activated_at']),
  column('date','Invited',130,['invited_at'])
 ]
};
export function subscriberSource(value){return ['original','registered','admins'].includes(value)?value:'registered'}
export function subscriberColumns(source){return columns[subscriberSource(source)]}
export function subscriberSort(source,key,direction){
 const c=subscriberColumns(source).find(c=>c.key===key&&c.fields.length);
 return {sort:c?c.key:'name',dir:c&&direction==='desc'?'desc':'asc'};
}
export function subscriberOrder(source,key,direction){
 const {sort,dir}=subscriberSort(source,key,direction);
 const ascending=dir==='asc';
 const c=subscriberColumns(source).find(c=>c.key===sort);
 // Status order: active, pending setup, disabled (and the reverse).
 const orders=sort==='status'?[
  {column:'active',ascending:!ascending,nullsFirst:false},
  {column:'activated_at',ascending:!ascending,nullsFirst:!ascending}
 ]:c.fields.map(column=>({column,ascending,nullsFirst:false}));
 const stable=source==='original'?'id':source==='admins'?'email':'user_id';
 if(!orders.some(o=>o.column===stable))orders.push({column:stable,ascending:true,nullsFirst:false});
 return orders;
}
export function orderSubscribers(query,source,key,direction){
 return subscriberOrder(source,key,direction).reduce((q,{column,...options})=>q.order(column,options),query);
}
export function subscriberHref({preview=false,source='registered',q='',sort='name',dir='asc',page=1,filters}={}){
 const normalized=subscriberSort(source,sort,dir);
 const params=new URLSearchParams({
  ...(preview?{tab:'Users & subscribers'}:{}),source:subscriberSource(source),q,
  sort:normalized.sort,dir:normalized.dir,page:String(page)
 });
 if(source==='original'||source==='registered')appendSubscriberFilters(params,filters);
 return (preview?'/admin-preview':'/admin/subscribers')+'?'+params;
}
export function sortSubscriberSamples(rows,source,key,direction){
 const orders=subscriberOrder(source,key,direction);
 return [...rows].sort((a,b)=>{
  for(const {column,ascending,nullsFirst} of orders){
   const x=column==='display_club_name'?(a.display_club_name??a.club_name):a[column],y=column==='display_club_name'?(b.display_club_name??b.club_name):b[column];
   if(x==null||y==null){if(x==null&&y==null)continue;return x==null?(nullsFirst?-1:1):(nullsFirst?1:-1)}
   const comp=String(x).localeCompare(String(y),'en-GB');
   if(comp)return ascending?comp:-comp;
  }
  return 0;
 });
}

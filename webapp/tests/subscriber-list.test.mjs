import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {subscriberColumns,subscriberSort,subscriberOrder,subscriberHref,orderSubscribers,sortSubscriberSamples} from '../lib/subscriber-list.js';

test('every original mailing column has an allowed sort and a fixed width',()=>{
 const cols=subscriberColumns('original');
 assert.equal(cols.length,8);
 for(const c of cols){
  assert.ok(c.width>=100);
  assert.ok(c.fields.length);
  assert.equal(subscriberSort('original',c.key,'desc').sort,c.key);
  assert.equal(subscriberOrder('original',c.key,'desc').at(-1).column,'id');
 }
});
test('unrecognised or inappropriate sort values cannot become database columns',()=>{
 assert.deepEqual(subscriberSort('original','recipient_name;drop table x','desc'),{sort:'name',dir:'asc'});
 assert.deepEqual(subscriberSort('admins','address','desc'),{sort:'name',dir:'asc'});
 assert.deepEqual(subscriberSort('registered','publication','desc'),{sort:'name',dir:'asc'});
 assert.deepEqual(subscriberSort('original','date','other'),{sort:'date',dir:'asc'});
});
test('sort URLs preserve search and sort direction across pagination',()=>{
 const url=new URL(subscriberHref({source:'original',q:"O'Brien",sort:'club',dir:'desc',page:3}),'https://example.invalid');
 assert.equal(url.pathname,'/admin/subscribers');
 assert.equal(url.searchParams.get('q'),"O'Brien");
 assert.equal(url.searchParams.get('sort'),'club');
 assert.equal(url.searchParams.get('dir'),'desc');
 assert.equal(url.searchParams.get('page'),'3');
});
test('publication sort orders full result set by magazine and format before stable page range',async()=>{
 let request;
 const db=createClient('https://example.invalid','fake',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(url)=>{request=new URL(url);return new Response('[]',{status:200,headers:{'content-type':'application/json','content-range':'50-99/4822'}})}}});
 const q=db.from('portal_legacy_subscriptions').select('id,magazine,medium',{count:'exact'});
 const result=await orderSubscribers(q,'original','publication','desc').range(50,99);
 assert.equal(result.error,null);
 assert.equal(request.searchParams.get('order'),'magazine.desc.nullslast,medium.desc.nullslast,id.asc.nullslast');
 assert.equal(request.searchParams.get('offset'),'50');
 assert.equal(request.searchParams.get('limit'),'50');
});
test('sorting is reversible and missing fields remain last',()=>{
 const rows=[{id:'1',club_name:'Zeta'},{id:'2',club_name:'Alpha'},{id:'3',club_name:null},{id:'4',club_name:'Alpha'}];
 assert.deepEqual(sortSubscriberSamples(rows,'original','club','asc').map(r=>r.id),['2','4','1','3']);
 assert.deepEqual(sortSubscriberSamples(rows,'original','club','desc').map(r=>r.id),['1','2','4','3']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {parseSubscriberFilters,countSubscriberFilters,filterOriginalSubscribers,filterSubscriberSamples,registeredSubscriptionSelect,filterRegisteredSubscribers,filterRegisteredSamples} from '../lib/subscriber-filters.js';
import {subscriberHref,orderSubscribers} from '../lib/subscriber-list.js';
const opts={jobs:['General manager','Head greenkeeper','Not specified','Manager, deputy "A"'],matches:['Exact match','Possible match']};
test('filters accept only known options and deduplicate multi-select titles',()=>{
 const f=parseSubscriberFilters({email:'yes',registered:'no',job:['Head greenkeeper','Head greenkeeper','unknown','General manager'],club:'status:Exact match'},opts);
 assert.deepEqual(f,{email:'yes',registered:'no',jobs:['Head greenkeeper','General manager'],club:'status:Exact match',subscriptions:[],subscriptionMode:'any'});
 assert.equal(countSubscriberFilters(f),4);
 assert.equal(countSubscriberFilters(parseSubscriberFilters({email:'true',registered:'unknown',job:'unknown',club:'status:unknown'},opts)),0);
});
test('sort and pagination URLs retain all selected filters',()=>{
 const filters=parseSubscriberFilters({email:'no',registered:'yes',job:['General manager','Head greenkeeper'],club:'matched'},opts);
 const u=new URL(subscriberHref({source:'original',sort:'club',dir:'desc',page:3,q:'links',filters}),'https://example.invalid');
 assert.equal(u.searchParams.get('email'),'no');
 assert.equal(u.searchParams.get('registered'),'yes');
 assert.deepEqual(u.searchParams.getAll('job'),['General manager','Head greenkeeper']);
 assert.equal(u.searchParams.get('club'),'matched');
 assert.equal(u.searchParams.get('page'),'3');
 assert.equal(u.searchParams.get('sort'),'club');
 const clear=new URL(subscriberHref({source:'original',sort:'club',dir:'desc',q:'links'}),'https://example.invalid');
 assert.equal(clear.searchParams.has('job'),false);
 assert.equal(clear.searchParams.get('q'),'links');
});
test('combined filters run before sort and pagination, with quoted job titles',async()=>{
 let url;
 const db=createClient('https://example.invalid','fake',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(input)=>{url=new URL(input);return new Response('[]',{status:200,headers:{'content-type':'application/json','content-range':'0-0/0'}})}}});
 const f=parseSubscriberFilters({email:'yes',registered:'no',job:['Manager, deputy "A"','Head greenkeeper'],club:'status:Exact match'},opts);
 const query=filterOriginalSubscribers(db.from('portal_original_subscriber_list').select('id',{count:'exact'}),f);
 const result=await orderSubscribers(query,'original','club','desc').range(50,99);
 assert.equal(result.error,null);
 assert.equal(url.searchParams.get('has_email'),'eq.true');
 assert.equal(url.searchParams.get('is_registered'),'eq.false');
 assert.equal(url.searchParams.get('filter_job_title'),'in.('+JSON.stringify('Manager, deputy "A"')+',"Head greenkeeper")');
 assert.equal(url.searchParams.get('filter_club_match'),'eq.Exact match');
 assert.equal(url.searchParams.get('offset'),'50');
 assert.equal(url.searchParams.get('order'),'display_club_name.desc.nullslast,id.asc.nullslast');
});
test('registration and provisional club match are independent',()=>{
 const rows=[{id:1,email:'a@example.invalid',job_title:'Head greenkeeper',suggested_club_uid:'ABC',club_match_status:'Exact match',is_registered:false},{id:2,email:null,job_title:'General manager',club_match_status:'Possible match',is_registered:true},{id:3,email:null,job_title:null}];
 const filtered=filterSubscriberSamples(rows,parseSubscriberFilters({registered:'no',club:'matched',job:'Head greenkeeper'},opts));
 assert.deepEqual(filtered.map(r=>r.id),[1]);
 assert.deepEqual(filterSubscriberSamples(rows,parseSubscriberFilters({registered:'yes',club:'unmatched'},opts)).map(r=>r.id),[2]);
 assert.deepEqual(filterSubscriberSamples(rows,parseSubscriberFilters({job:'Not specified'},opts)).map(r=>r.id),[3]);
});

test('subscription filter accepts the four known exact magazine/format pairs only',()=>{
 const f=parseSubscriberFilters({subscription:['tgb-print','gk-digital','tgb-print','invalid,medium.eq.print'],subscriptionMode:'all'},opts);
 assert.deepEqual(f.subscriptions,['tgb-print','gk-digital']);
 assert.equal(f.subscriptionMode,'any');
 assert.equal(countSubscriberFilters(f),1);
 const u=new URL(subscriberHref({source:'original',page:2,filters:f}),'https://example.invalid');
 assert.deepEqual(u.searchParams.getAll('subscription'),f.subscriptions);
 assert.equal(u.searchParams.has('subscriptionMode'),false);
 const allRows=['tgb-print','gk-print','tgb-digital','gk-digital'].map(id=>{const [magazine,medium]=id.split('-');return {id,magazine,medium}});
 assert.deepEqual(filterSubscriberSamples(allRows,f).map(r=>r.id),['tgb-print','gk-digital']);
});
test('subscription filter combines exact pairs without flattening or overriding search',async()=>{
 let url;
 const db=createClient('https://example.invalid','fake',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(input)=>{url=new URL(input);return new Response('[]',{status:200,headers:{'content-type':'application/json','content-range':'0-0/0'}})}}});
 const filters=parseSubscriberFilters({subscription:['tgb-print','gk-digital'],email:'yes'},opts);
 const query=db.from('portal_original_subscriber_list').select('id',{count:'exact'}).or('recipient_name.ilike.*test*,club_name.ilike.*test*');
 await orderSubscribers(filterOriginalSubscribers(query,filters),'original','publication','asc').range(0,49);
 assert.deepEqual(url.searchParams.getAll('or'),['(recipient_name.ilike.*test*,club_name.ilike.*test*)','(and(magazine.eq.tgb,medium.eq.print),and(magazine.eq.gk,medium.eq.digital))']);
 assert.equal(url.searchParams.get('has_email'),'eq.true');
});
test('registered readers can match any or all requested types and retain every displayed subscription',async()=>{
 const rows=[{id:1,portal_subscriptions:[{magazine:'tgb',medium:'print'},{magazine:'gk',medium:'digital'}]},{id:2,portal_subscriptions:[{magazine:'tgb',medium:'print'}]},{id:3,portal_subscriptions:[]}];
 const any=parseSubscriberFilters({subscription:['tgb-print','gk-digital']},opts,'registered');
 const all=parseSubscriberFilters({subscription:['tgb-print','gk-digital'],subscriptionMode:'all'},opts,'registered');
 assert.deepEqual(filterRegisteredSamples(rows,any).map(r=>r.id),[1,2]);
 assert.deepEqual(filterRegisteredSamples(rows,all).map(r=>r.id),[1]);
 const url=new URL(subscriberHref({source:'registered',page:2,filters:all}),'https://example.invalid');
 assert.deepEqual(url.searchParams.getAll('subscription'),all.subscriptions);
 assert.equal(url.searchParams.get('subscriptionMode'),'all');
 let request;
 const db=createClient('https://example.invalid','fake',{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:async(input)=>{request=new URL(input);return new Response('[]',{status:200,headers:{'content-type':'application/json','content-range':'0-0/0'}})}}});
 const base='user_id,portal_subscriptions(magazine,medium,status)';
 await filterRegisteredSubscribers(db.from('portal_profiles').select(base+registeredSubscriptionSelect(any),{count:'exact'}),any);
 assert.match(request.searchParams.get('select'),/portal_subscriptions\(magazine,medium,status\),subscription_match:portal_subscriptions!inner/);
 assert.equal(request.searchParams.get('subscription_match.or'),'(and(magazine.eq.tgb,medium.eq.print),and(magazine.eq.gk,medium.eq.digital))');
 await filterRegisteredSubscribers(db.from('portal_profiles').select(base+registeredSubscriptionSelect(all),{count:'exact'}),all);
 assert.equal(request.searchParams.get('subscription_match_0.magazine'),'eq.tgb');
 assert.equal(request.searchParams.get('subscription_match_0.medium'),'eq.print');
 assert.equal(request.searchParams.get('subscription_match_1.magazine'),'eq.gk');
 assert.equal(request.searchParams.get('subscription_match_1.medium'),'eq.digital');
});

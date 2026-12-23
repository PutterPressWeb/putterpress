import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {parseSubscriberFilters,countSubscriberFilters,filterOriginalSubscribers,filterSubscriberSamples} from '../lib/subscriber-filters.js';
import {subscriberHref,orderSubscribers} from '../lib/subscriber-list.js';
const opts={jobs:['General manager','Head greenkeeper','Not specified','Manager, deputy "A"'],matches:['Exact match','Possible match']};
test('filters accept only known options and deduplicate multi-select titles',()=>{
 const f=parseSubscriberFilters({email:'yes',registered:'no',job:['Head greenkeeper','Head greenkeeper','unknown','General manager'],club:'status:Exact match'},opts);
 assert.deepEqual(f,{email:'yes',registered:'no',jobs:['Head greenkeeper','General manager'],club:'status:Exact match'});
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
 assert.equal(url.searchParams.get('order'),'club_name.desc.nullslast,id.asc.nullslast');
});
test('registration and provisional club match are independent',()=>{
 const rows=[{id:1,email:'a@example.invalid',job_title:'Head greenkeeper',suggested_club_uid:'ABC',club_match_status:'Exact match',is_registered:false},{id:2,email:null,job_title:'General manager',club_match_status:'Possible match',is_registered:true},{id:3,email:null,job_title:null}];
 const filtered=filterSubscriberSamples(rows,parseSubscriberFilters({registered:'no',club:'matched',job:'Head greenkeeper'},opts));
 assert.deepEqual(filtered.map(r=>r.id),[1]);
 assert.deepEqual(filterSubscriberSamples(rows,parseSubscriberFilters({registered:'yes',club:'unmatched'},opts)).map(r=>r.id),[2]);
 assert.deepEqual(filterSubscriberSamples(rows,parseSubscriberFilters({job:'Not specified'},opts)).map(r=>r.id),[3]);
});

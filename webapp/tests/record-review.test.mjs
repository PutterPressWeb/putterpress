import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRecordEdit,parseClubMatch,mergeClubChoices,validGroupId} from '../lib/record-review.js';
const id='d03d3f64-3fa5-43d0-b9fb-01e6a287d21d',second='a03d3f64-3fa5-43d0-b9fb-01e6a287d21d',revision='9d3d3f64-3fa5-43d0-b9fb-01e6a287d21d';
const fields={recordId:id,revision:'',recipient_name:'Example Reader',job_title:'Course manager',address:'Example Golf Club, 1 Main Street',postcode:'AA1 1AA',email:'test@example.com',club_name:'Example Golf Club',reason:'Email request'};
const fd=entries=>{const f=new FormData();for(const [k,v] of Object.entries(entries))f.set(k,v);return f;};
test('admin correction validates only editable fields, not subscription or source fields',()=>{
 const form=fd({...fields,magazine:'gk',suggested_club_uid:'GOLF-ENG-123',medium:'digital'});
 const p=parseRecordEdit(form,{admin:true});
 assert.equal(p.record_id,id);assert.equal(p.expected_revision,null);assert.equal(p.details.email,'test@example.com');
 assert.equal(p.details.magazine,undefined);assert.equal(p.details.suggested_club_uid,undefined);
 assert.equal(parseRecordEdit(fd({...fields,email:'bad email'}),{admin:true}),null);
 assert.equal(parseRecordEdit(fd({...fields,reason:''}),{admin:true}),null);
});
test('reader cannot submit a club, recipient email, subscription or link change',()=>{
 const p=parseRecordEdit(fd({...fields,email:'other@example.com',club_name:'Other club',suggested_club_uid:'GOLF-ENG-123'}));
 assert.equal(p.details.email,undefined);assert.equal(p.details.club_name,undefined);assert.equal(p.details.suggested_club_uid,undefined);
 assert.equal(p.details.address,fields.address);assert.equal(p.edit_reason,'Reader updated own delivery details');
});
test('explicitly selected record revisions required; duplicates and forged club UIDs rejected',()=>{
 const f=fd({clubUid:'GOLF-ENG-123',reason:'Manual review'});f.append('target',id+':');f.append('target',second+':'+revision);
 assert.deepEqual(parseClubMatch(f).targets,[{id,expected_revision:null},{id:second,expected_revision:revision}]);
 f.append('target',id+':');assert.equal(parseClubMatch(f),null);
 const bad=fd({clubUid:'not-a-uid',reason:'Manual review'});bad.append('target',id+':');assert.equal(parseClubMatch(bad),null);
 assert.equal(validGroupId('0123456789abcdef0123456789abcdef'),true);
});
test('candidate choices preserve original evidence, allow a reverse-selected club, and deduplicate',()=>{
 const a={uid:'GOLF-SCO-1',club_name:'A Club'},b={uid:'GOLF-SCO-2',club_name:'B Club'},c={uid:'GOLF-ENG-3',club_name:'C Club'};
 const choices=mergeClubChoices([{club_uid:a.uid,candidate_rank:1,evidence:'Name match'},{club_uid:b.uid,candidate_rank:2,evidence:'Alternative'}],[a,b,c,a],c.uid);
 assert.deepEqual(choices.map(x=>x.uid),[c.uid,a.uid,b.uid]);assert.equal(choices[1].evidence,'Name match');
});

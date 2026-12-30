import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveLoginReminder} from '../lib/login-reminder.js';
const work={id:'a',email:'work@example.com',email_confirmed_at:'2026-12-01'};
const other={id:'b',email:'other@example.com',email_confirmed_at:'2026-12-01'};
const alternate={user_id:'a',additional_email:'personal@example.com',additional_email_verified_at:'2026-12-01'};
test('direct confirmed login email',()=>assert.deepEqual(resolveLoginReminder('WORK@example.com',[work],[]),{status:'matched',loginEmail:'work@example.com'}));
test('verified secondary email reminds of business login',()=>assert.deepEqual(resolveLoginReminder('personal@example.com',[work],[alternate]),{status:'matched',loginEmail:'work@example.com'}));
test('unverified or different alternate address never reveals login',()=>{
 assert.deepEqual(resolveLoginReminder('personal@example.com',[work],[{...alternate,additional_email_verified_at:null}]),{status:'none'});
 assert.deepEqual(resolveLoginReminder('another@example.com',[work],[alternate]),{status:'none'});
});
test('unconfirmed account cannot be recovered',()=>assert.deepEqual(resolveLoginReminder('personal@example.com',[{...work,email_confirmed_at:null}],[alternate]),{status:'none'}));
test('shared recovery email discloses no login addresses',()=>assert.deepEqual(resolveLoginReminder('personal@example.com',[work,other],[alternate,{...alternate,user_id:'b'}]),{status:'ambiguous'}));
test('duplicate lookups of identical user do not create ambiguity',()=>assert.deepEqual(resolveLoginReminder('work@example.com',[work,work],[]),{status:'matched',loginEmail:'work@example.com'}));
test('old login email cannot reveal changed address without verified alternative',()=>assert.deepEqual(resolveLoginReminder('old@example.com',[work],[]),{status:'none'}));

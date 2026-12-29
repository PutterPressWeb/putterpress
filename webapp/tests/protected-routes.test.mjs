import test from 'node:test';
import assert from 'node:assert/strict';
import {protectedPortalNavigation, protectedPortalRoute, verifiedPortalUser} from '../lib/protected-routes.js';

test('private portal routes and children require a session',()=>{
  for(const p of ['/admin','/admin/subscribers/123','/dashboard','/dashboard/records/123']){
    assert.equal(protectedPortalRoute(p),true);
    for (const method of ['GET','HEAD']) assert.equal(protectedPortalNavigation(method,p),true);
    assert.equal(protectedPortalNavigation('POST',p),false); // server actions enforce their own guards
  }
});
test('public authentication and registration routes remain accessible',()=>{
  for(const p of ['/','/login','/admin-register','/admin-preview','/setup-password','/register/reader','/api/contact','/dashboarding']){
    assert.equal(protectedPortalRoute(p),false);
  }
});
test('only a confirmed Supabase user without an auth error is verified',()=>{
  assert.equal(verifiedPortalUser({data:{user:{id:'member',email_confirmed_at:'2026-12-01'}}}),true);
  for(const result of [undefined,{data:{user:null}},{data:{user:{id:'member'}}},{data:{user:{email_confirmed_at:'2026-12-01'}}},{error:new Error('Expired'),data:{user:{id:'member',email_confirmed_at:'2026-12-01'}}}]) assert.equal(verifiedPortalUser(result),false);
});

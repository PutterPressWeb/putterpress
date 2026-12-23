import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeEmail,validPassword,coverage,adminRouteForRoles,portalConfigured, searchTerm} from '../lib/portal-config.js';

test('normalises valid email and rejects unsafe or multiple recipients',()=>{assert.equal(normalizeEmail(' Person@Example.COM '),'person@example.com');for(const x of ['foo','a@b','a@example.com,b@example.com','a@example.com\nBcc:x@example.com','a<>@example.com'])assert.equal(normalizeEmail(x),null)});
test('password lower and upper bounds',()=>{assert.equal(validPassword('12345678901'),false);assert.equal(validPassword('a strong phrase'),true);assert.equal(validPassword('x'.repeat(129)),false)});
test('coverage does not treat missing baselines as zero',()=>{assert.equal(coverage(null,0),null);assert.equal(coverage(0,0),null);assert.equal(coverage(250,25),10)});
test('role selection never grants admin for a non-admin account',()=>{assert.equal(adminRouteForRoles(['reader']),null);assert.equal(adminRouteForRoles(['reader','admin']),'/admin')});
test('portal never uses production secrets in preview',()=>{const env={PORTAL_ENABLED:'true',VERCEL_ENV:'preview',SUPABASE_URL:'x',SUPABASE_PUBLISHABLE_KEY:'x',SUPABASE_SECRET_KEY:'x',RESEND_API_KEY:'x',CONTACT_FROM:'x',CONTACT_RATE_LIMIT_SECRET:'x'.repeat(32)};assert.equal(portalConfigured(env),false);assert.equal(portalConfigured({...env,VERCEL_ENV:'production'}),true);assert.equal(portalConfigured({...env,VERCEL_ENV:'production',SUPABASE_SECRET_KEY:''}),false)});
test('name search strips PostgREST operators and wildcard characters',()=>{assert.equal(searchTerm("O'Brien,%()"),"O'Brien")});

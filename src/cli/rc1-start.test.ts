import test from 'node:test';import assert from 'node:assert/strict';import {parseRc1Start,rc1MainArgs} from './rc1-start.js';test('public quick-start opts into scoped testnet funding and preserves paused restarts',()=>{assert.equal(parseRc1Start(['--doctrine','peanut']).doctrine,'peanut');assert.throws(()=>parseRc1Start(['--doctrine','__proto__']));assert.throws(()=>parseRc1Start(['--private-key','secret']));assert.ok(rc1MainArgs('data-new',true).includes('--accept-public-testnet-faucet'));assert.ok(!rc1MainArgs('data-new',true).includes('--start-paused'));assert.ok(rc1MainArgs('data-existing',false).includes('--start-paused'));assert.ok(parseRc1Start(['--resume']).resume);});

test('public quick-start uses event push unless polling was explicitly requested',()=>{
  assert.equal(parseRc1Start([]).noEventsPush,false);
  assert.equal(parseRc1Start(['--no-events-push']).noEventsPush,true);
  assert.ok(!rc1MainArgs('data-existing',false).includes('--no-events-push'));
  assert.ok(rc1MainArgs('data-existing',false,true).includes('--no-events-push'));
});

import test from'node:test';import assert from'node:assert/strict';import{runtimeSnapshotMatches,submissionStillAllowed}from'./submission-gate.js';
test('an unlimited regular session still honors the explicit research allowance and operator pauses',()=>{
  const settings={maxThrowsPerSession:0},live={state:'live'};
  assert.equal(submissionStillAllowed(settings,settings,null,live,10000,Infinity),true);
  assert.equal(submissionStillAllowed(settings,settings,null,live,400,400),false);
  assert.equal(submissionStillAllowed(settings,settings,null,{state:'paused'},0,Infinity),false);
});
test('planning cannot sign using settings captured before reconciliation or after a new control epoch',()=>{const before={maxCandidates:60,maxThrowsPerSession:2};const live={state:'live',lastAction:{ts:'window1'}};assert.equal(runtimeSnapshotMatches(before,{...before}),true);assert.equal(submissionStillAllowed(before,{...before},'window1',live,1,400),true);assert.equal(submissionStillAllowed(before,{...before,maxCandidates:240},'window1',live,1,400),false);assert.equal(submissionStillAllowed(before,before,'window1',{state:'paused',lastAction:{ts:'user-stop'}},1,400),false);assert.equal(submissionStillAllowed(before,before,'window1',{state:'live',lastAction:{ts:'window2'}},1,400),false);assert.equal(submissionStillAllowed(before,before,'window1',live,2,400),false);assert.equal(submissionStillAllowed({maxThrowsPerSession:999},{maxThrowsPerSession:999},'window1',live,400,400),false);});

import test from 'node:test';
import assert from 'node:assert/strict';
import {mailIntakeExclusion} from '../lib/mail-intake-filter.mjs';

test('GitHub PR comments, CI notices and release notices are excluded regardless of subject',()=>{
 for (const [email,title] of [
  ['"hostinger[bot]" <notifications@github.com>','Re: [example/project] Homepage update (PR #88)'],
  ['example notifications@github.com','[example/project] PR run failed: Verify dashboard'],
  ['notifications+tag@github.com','A new release was published'],
  ['noreply@github.com','A GitHub notification'],
 ]) assert.equal(mailIntakeExclusion({email,title}),'toolNotification');
});

test('GitHub security notices retain their classification and ordinary email passes through',()=>{
 assert.equal(mailIntakeExclusion({email:'noreply@github.com',title:'New sign-in'}),'securityNotice');
 for (const email of ['client@example.com','human@github.com','notifications@github.com.example.com']) {
  assert.equal(mailIntakeExclusion({email,title:'Re: [example/project] Homepage update'}),null);
 }
});

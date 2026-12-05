import assert from 'node:assert/strict';
import test from 'node:test';
import {operationsReplyChannel} from '../lib/operations-reply-channel.ts';

const researcher = {ticket_researcher_form:1,researcher_account_id:'account-1'};

test('a ticket from a researcher account always replies inside that account',()=>{
 assert.equal(operationsReplyChannel({channel:'website',sourceLabels:researcher}),'portal');
 assert.equal(operationsReplyChannel({channel:'website',source_labels:JSON.stringify(researcher)}),'portal');
 assert.equal(operationsReplyChannel({channel:'website',sourceLabels:{ticket_researcher_form:'1'}}),'email');
});

test('both current and imported operations use the original communication channel',()=>{
 assert.equal(operationsReplyChannel({channel:'gmail'}),'gmail');
 assert.equal(operationsReplyChannel({source_type:'gmail'}),'gmail');
 assert.equal(operationsReplyChannel({channel:'phone'}),'phone');
 assert.equal(operationsReplyChannel({sourceType:'incoming'}),'phone');
 assert.equal(operationsReplyChannel({direction:'outbound',channel:'gmail'}),null);
 assert.equal(operationsReplyChannel({channel:'gmail',source_labels:'invalid json'}),null);
});

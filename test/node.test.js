'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const flow = require('../examples/compare.json');
const samples = flow.filter(n => n.type === 'inject').map(n => JSON.parse(n.payload));
function run(payload, port) {
  let receive, sent, done = 0;
  require('../edifact')({nodes:{
    registerType(name, Ctor) {
      assert.equal(name, flow.find(n => n.type.startsWith('dasta-')).type);
      new Ctor({});
    },
    createNode(n) { n.on = (event, f) => { assert.equal(event,'input'); receive = f; }; }
  }});
  receive({payload, _msgid:'42', topic:'test'}, out => { assert.equal(sent,undefined);sent=out; }, () => done++);
  assert.equal(done,1);
  assert.equal(sent.length,3);
  assert.equal(sent.filter(Boolean).length,1);
  assert.equal(sent[port]._msgid,'42');
  assert.equal(sent[port].topic,'test');
  return sent[port].payload;
}
test('example matches', () => assert.deepEqual(run(samples[0],0),
  {status:'unchanged',changed:[],headerConflict:false,unchangedCount:1}));
test('example uses LIN and omits document values', () => {
  const result = run(samples[1],1);
  assert.deepEqual(result.changed,[
    {number:'10',issues:['amount','date']},{number:'30',issues:['missing']},
    {number:'40',issues:['unit']},{number:'50',issues:['extraLine']}]);
  assert.equal(result.unchangedCount,1);
  assert.equal(result.status,'review');
  assert.doesNotMatch(JSON.stringify(result),/BUYER|A-100|PO\+|UNH/);
});
test('wrong reference', () => assert.equal(run(samples[2],2).code,'mismatch'));
test('header indicates an unspecified change', () => {
  const p = samples[0];
  const r = run({...p,ordrsp:p.ordrsp.replace('+29\'', '+4\'')},1);
  assert.equal(r.headerConflict,true);
  assert.equal(r.status,'review');
});
test('malformed, incomplete or oversized inputs', () => {
  for (const payload of [null, {},'secret',{...samples[0],orders:'secret'},
    {...samples[0],ordrsp:'a'.repeat(1048577)}]) {
    const r=run(payload,2);
    assert.equal(r.status,'error');
    assert.doesNotMatch(JSON.stringify(r), /secret|UNH/);
  }
});

'use strict';

const { compare } = require('./src/compare');
const { ProfileError } = require('./src/parse');

function evaluate(pair) {
  if (!pair || typeof pair.orders !== 'string' || typeof pair.ordrsp !== 'string') {
    return { status: 'error', code: 'input' };
  }
  try {
    const { reply, changed, same } = compare(pair.orders, pair.ordrsp);
    // A header claiming changes still needs review even when the compared fields agree.
    const conflict = (reply.action === '4') !== (changed.length > 0);
    return {
      status: changed.length || conflict ? 'review' : 'unchanged',
      headerConflict: conflict,
      changed: changed.map(({ number, issues }) => ({ number, issues })),
      unchangedCount: same.length
    };
  } catch (error) {
    if (!(error instanceof ProfileError)) return { status: 'error', code: 'internal' };
    return { status: 'error', code: error.message, messageType: error.type || 'pair',
      segment: error.at || null };
  }
}

module.exports = function register(RED) {
  function EdifactCompare(config) {
    RED.nodes.createNode(this, config);
    this.on('input', (msg, send, done) => {
      const result = evaluate(msg.payload);
      const outputs = [null, null, null];
      msg.payload = result;
      outputs[{ unchanged: 0, review: 1, error: 2 }[result.status]] = msg;
      send(outputs);
      done();
    });
  }
  RED.nodes.registerType('dasta-edifact-compare', EdifactCompare);
};

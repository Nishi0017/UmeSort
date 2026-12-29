import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { makePile } from '../src/carton.js';

test('cartons count independently, cap visible fruit and reset', () => {
  const boxes = ['S','M','L','2L','3L','4L'].map(name => {
    const group = new Group();
    const label = { setAttribute() {} };
    return { group, label, pile: makePile(group, label, name), name };
  });
  boxes.forEach(({pile}, i) => {
    for(let n = 0; n <= i; n++) pile.prepare().land();
  });
  boxes.forEach(({group,label,name}, i) => {
    assert.equal(group.children[0].count, i+1);
    assert.equal(label.textContent, name + ' ×' + (i+1));
  });
  const {pile,group,label} = boxes[0];
  for(let n = 1; n < 1000; n++) pile.prepare().land();
  assert.equal(group.children[0].count, 9);
  assert.equal(label.textContent, 'S ×1000');
  pile.clear();
  assert.equal(group.children[0].count, 0);
  assert.equal(label.textContent, 'S');
});

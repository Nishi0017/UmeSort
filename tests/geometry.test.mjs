import test from 'node:test';
import assert from 'node:assert/strict';
import { Euler, Quaternion, Vector3 } from 'three';
import { grades } from '../src/config.js';
import { fruitGeometry, measureMesh, randomShape } from '../src/fruit.js';
import { ringContact, stopRingAtContact } from '../src/collision.ts';
import { nearestPlacement } from '../src/placement.ts';
import { newRound, recordKey, sortFruit, stainFruit, gradeFor } from '../src/game.ts';

const aligned = new Quaternion().setFromAxisAngle(new Vector3(0,0,1), -Math.PI / 2);

test('324 fruits fit their nominal ring in both directions and catch on the smaller ring', () => {
  let seed = 680;
  const next = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/0x100000000);
  for (const [grade, range] of grades.entries()) {
    for (let sample=0; sample<54; sample++) {
      let draws=0;
      const shape=randomShape(()=>{
        draws++;
        if(draws===1)return (grade+.5)/grades.length;
        if(draws===2 && sample<2)return sample===0?0:.999999;
        return next();
      });
      assert.equal(shape.grade,grade);
      assert.ok(shape.diameter>=range.min && shape.diameter<range.max);
      const geometry=fruitGeometry(shape);
      const mesh=measureMesh(geometry,aligned);
      for(const side of [-1,1]){
        assert.equal(ringContact(mesh,0,0,side*35,-side*35,range.max/2),-1);
        if(grade>0) assert.notEqual(ringContact(mesh,0,0,side*35,-side*35,grades[grade-1].max/2),-1);
      }
      geometry.dispose();
    }
  }
});

test('sweep detects tilt and offset, and stops without tunneling',()=>{
  const geometry=fruitGeometry({...randomShape(()=>.65),diameter:40.75,height:1.19});
  const mesh=measureMesh(geometry,aligned);
  const turned=measureMesh(geometry,new Quaternion().setFromEuler(new Euler(0,0,0)));
  assert.equal(ringContact(mesh,0,0,-35,35,20.5),-1);
  assert.notEqual(ringContact(turned,0,0,-35,35,20.5),-1);
  const stop=stopRingAtContact(-35,35,(a,b)=>ringContact(mesh,2,0,a,b,20.5));
  assert.ok(stop.position>-35 && stop.position<0 && stop.contact>=0);
  const raise=stopRingAtContact(0,60,(a,b)=>ringContact(mesh,a,0,0,0,20.5,b));
  assert.ok(raise.position<.5 && raise.contact>=0);
  geometry.dispose();
});

test('nearest legal parking location respects the boundary and exclusion circles',()=>{
  const boundary=[{x:0,z:0},{x:100,z:0},{x:100,z:100},{x:0,z:100}];
  const avoid=[{x:50,z:50,radius:20}];
  assert.deepEqual(nearestPlacement({x:12,z:26},boundary,avoid),{x:12,z:26});
  assert.deepEqual(nearestPlacement({x:-20,z:110},boundary,avoid),{x:0,z:100});
  assert.deepEqual(nearestPlacement({x:42,z:50},boundary,avoid),{x:30,z:50});
});

test('round counters and record key retain their public format',()=>{
  assert.deepEqual(newRound(),{score:0,correct:0,wrong:0,bruised:0});
  assert.equal(recordKey,'umesort.best.v1');
});

test('score preserves boundary rules and negative totals', () => {
  assert.equal(gradeFor(30), 1);
  assert.equal(gradeFor(49), -1);
  const round = newRound();
  assert.equal(sortFruit(round, 30, 0), false);
  stainFruit(round);
  assert.equal(sortFruit(round, 30, 1), true);
  assert.deepEqual(round, { score: -25, correct: 1, wrong: 1, bruised: 1 });
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {STATION_MUSIC,loopWindow,fillLoop} from '../src/music-score.js';

test('the four station phrases use different parts of the original stereo soundtrack',()=>{
 const bytes=readFileSync(new URL('../src/assets/pottery backround music.wav',import.meta.url));
 let channels,rate,data;
 for(let offset=12;offset+8<bytes.length;){
  const length=bytes.readUInt32LE(offset+4),start=offset+8;
  const name=bytes.toString('ascii',offset,offset+4);
  if(name==='fmt '){channels=bytes.readUInt16LE(start+2);rate=bytes.readUInt32LE(start+4);}
  if(name==='data')data=bytes.subarray(start,start+length);
  offset=start+length+(length%2);
 }
 assert.equal(channels,2);
 const tracked=new Set();
 const frames=data.length/(channels*2);
 for(const track of STATION_MUSIC){
  const window=loopWindow(track,rate,frames);
  assert.ok(window.start+window.length<=frames);
  assert.ok(track.rate>1);
  assert.ok(window.length/rate>26&&window.length/rate<29);
  tracked.add(window.start);
  const left=new Float32Array(frames);
  for(let i=window.start-window.fade;i<window.start+window.length;i++)left[i]=data.readInt16LE(i*4)/32768;
  const loop=new Float32Array(window.length);
  fillLoop(left,loop,window);
  assert.equal(loop[0],left[window.start]);
  assert.equal(loop.at(-1),left[window.start-1]);
  assert.ok(Math.abs(loop.at(-1)-loop[0])<.1);
  assert.ok(loop.some(value=>Math.abs(value)>.04));
 }
 assert.equal(tracked.size,4);
});


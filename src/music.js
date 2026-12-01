import musicUrl from './assets/pottery backround music.wav?url';
import {STATION_MUSIC,fillLoop,loopWindow} from './music-score.js';

const MINITOOL=typeof __MINITOOL__!=='undefined'&&__MINITOOL__;
const FADE=.72;

async function originalBytes(){
 if(!MINITOOL){
  const response=await fetch(musicUrl);
  if(!response.ok)throw new Error('BGM data unavailable');
  return response.arrayBuffer();
 }
 const encoded=window.__TERRA_BGM||await new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='./assets/bgm.js';
  script.onload=()=>resolve(window.__TERRA_BGM);
  script.onerror=()=>reject(new Error('Packaged BGM data unavailable'));
  document.head.appendChild(script);
 });
 const binary=atob(encoded);
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
 return bytes.buffer;
}

export function createMusic(){
 let enabled=true,unlocked=false,failed=false,disposed=false;
 let volume=1,selected=-1,ctx=null,master=null,active=null,loading=null,original=null,lastGain=null;
 const buffers=new Map(),playing=new Set();

 function mix(){
  const target=enabled && !document.hidden ? .25 * volume : 0;
  if(master&&target!==lastGain){master.gain.setTargetAtTime(target,ctx.currentTime,.065);lastGain=target;}
 }
 function retire(track){
  const t=ctx.currentTime;
  const parameter=track.gain.gain;
  if(parameter.cancelAndHoldAtTime)parameter.cancelAndHoldAtTime(t);
  else{
   parameter.cancelScheduledValues(t);
   parameter.setValueAtTime(Math.min(1,(t-track.began)/FADE),t);
  }
  parameter.linearRampToValueAtTime(0,t+FADE);
  track.source.stop(t+FADE+.025);
 }
 function bufferFor(index){
  const arrangement=STATION_MUSIC[index];
  if(!arrangement)return original;
  if(buffers.has(index))return buffers.get(index);
  const window=loopWindow(arrangement,original.sampleRate,original.length);
  const buffer=ctx.createBuffer(original.numberOfChannels,window.length,original.sampleRate);
  for(let channel=0;channel<original.numberOfChannels;channel++){
   fillLoop(original.getChannelData(channel),buffer.getChannelData(channel),window);
  }
  if(buffers.size>=2)buffers.delete(buffers.keys().next().value);
  buffers.set(index,buffer);
  return buffer;
 }
 function start(){
  if(disposed||!unlocked||!enabled||document.hidden||failed||active?.index===selected)return;
  try{
   const AudioCtx=window.AudioContext||window.webkitAudioContext;
   if(!AudioCtx){failed=true;return;}
   if(!ctx){ctx=new AudioCtx();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);}
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   if(!original){
    if(!loading)loading=originalBytes().then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
     if(!disposed){original=buffer;start();}
    }).catch(error=>{
     if(!disposed){failed=true;console.warn('[music]',error);}
    });
    return;
   }
   const arrangement=STATION_MUSIC[selected];
   const t=ctx.currentTime,source=ctx.createBufferSource(),gain=ctx.createGain(),filters=[];
   const track={index:selected,source,gain,filters,began:t};
   source.buffer=bufferFor(selected);source.loop=true;
   if(arrangement){
    source.playbackRate.value=arrangement.rate;
    const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter();
    low.type='lowshelf';low.frequency.value=280;low.gain.value=arrangement.low;
    high.type='highshelf';high.frequency.value=2600;high.gain.value=arrangement.high;
    source.connect(low);low.connect(high);high.connect(gain);filters.push(low,high);
   }else source.connect(gain);
   gain.connect(master);
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+FADE);
   source.onended=()=>release(track);
   playing.add(track);source.start();
   if(active)retire(active);
   active=track;mix();
  }catch(error){failed=true;console.warn('[music]',error);}
 }
 function release(track){
  playing.delete(track);
  track.source.disconnect();track.gain.disconnect();
  for(const filter of track.filters)filter.disconnect();
 }
 function sync(){
  mix();
  if(document.hidden){
   if(ctx?.state==='running')ctx.suspend().catch(()=>{});
   return;
  }
  if(enabled&&ctx?.state==='suspended')ctx.resume().catch(()=>{});
  start();
 }
 document.addEventListener('visibilitychange',sync);
 return {
  unlock(){unlocked=true;sync();},
  setScene(scene){selected=Number.isInteger(scene)&&scene>=0&&scene<STATION_MUSIC.length?scene:-1;sync();},
  setEnabled(value){enabled=!!value;sync();},
  setVolume(value){volume=Math.max(0,Math.min(1,value));mix();},
  get enabled(){return enabled;},
  get unavailable(){return failed;},
  get playingScene(){return active?.index??null;},
  dispose(){
   disposed=true;document.removeEventListener('visibilitychange',sync);
   for(const track of playing){track.source.onended=null;try{track.source.stop();}catch{}release(track);}
   buffers.clear();active=null;original=null;
   if(ctx)ctx.close().catch(()=>{});
  },
 };
}


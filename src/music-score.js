// Each station uses a different sixteen-bar phrase from the original 140 BPM soundtrack.
const MEASURE = 4 * 60 / 140;
const phrase = (bars, rate, low, high) => ({start:.04+bars*MEASURE,length:16*MEASURE,rate,low,high});
export const STATION_MUSIC = [
 phrase(0, 1.025, 1.5, -.8), // 古窑：拨弦底色更暖
 phrase(16, 1.02, -1.1, 1.3), // 博物馆：明亮的上声部
 phrase(32, 1.045, 1.6, .2), // 御窑：突出处在中低音区的律动
 phrase(48, 1.075, .5, 1.5), // 陶溪川：节奏最快，保留高频细节
];

export function loopWindow(arrangement,sampleRate,totalSamples){
 const start=Math.round(arrangement.start*sampleRate);
 const length=Math.min(Math.round(arrangement.length*sampleRate),totalSamples-start);
 const fade=Math.min(Math.round(.035*sampleRate),start,Math.floor(length/4));
 return {start,length,fade};
}

export function fillLoop(input,output,{start,length,fade}){
 output.set(input.subarray(start,start+length));
 // Blend into the original sound just before the loop head to avoid a click at the seam.
 for(let i=0;i<fade;i++){
  const t=i/Math.max(1,fade-1);
  const blend=t*t*(3-2*t);
  const n=length-fade+i;
  output[n]=output[n]*(1-blend)+input[start-fade+i]*blend;
 }
}


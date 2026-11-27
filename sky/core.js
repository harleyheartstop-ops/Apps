// Shared by the app (browser) and the morning job (Node). No personal data lives in this file.
// The birth chart is computed from birth details the user enters (saved only on their device),
// or, for the morning job, from the CHART_JSON GitHub secret.
export const SIGNS=["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"];
export const HOUSE=["self and body","money and values","talk, errands, siblings","home and family","creativity, fun, romance","work routines and health","partners and contracts","shared money, deep change","travel, beliefs, learning","career and reputation","friends and goals","rest and the hidden"];
export const BODIES=["Sun","Moon","Mercury","Venus","Mars","Jupiter","Saturn","Uranus","Neptune","Pluto"];
export const ASPECTS=[[0,"conjunct","☌",false],[60,"sextile","⚹",false],[90,"square","□",true],[120,"trine","△",false],[180,"opposite","☍",true]];
export const norm=l=>((l%360)+360)%360;
export const sign=l=>Math.floor(norm(l)/30);
export const deg=l=>{const x=norm(l)%30;return `${Math.floor(x)}°${String(Math.floor((x%1)*60)).padStart(2,"0")}′`};
export const ord=n=>n+(({1:"st",2:"nd",3:"rd"})[n%10]&&![11,12,13].includes(n%100)?({1:"st",2:"nd",3:"rd"})[n%10]:"th");
export const CARDS=[
[
"The Fool",
"A clean start. Say yes before you've planned every step.",
"Pause before the leap. One detail is missing."
],
[
"The Magician",
"Everything you need is already on your desk. Use it.",
"Scattered tools. Pick one thing and finish it."
],
[
"The High Priestess",
"Your gut already knows. Trust the quiet read.",
"You're ignoring a hunch. Listen to it."
],
[
"The Empress",
"Abundance and comfort. Feed yourself and your people well.",
"Running on empty. Refill before you pour."
],
[
"The Emperor",
"Structure wins today. Make the plan and hold the line.",
"Control is slipping into rigidity. Loosen your grip a notch."
],
[
"The Hierophant",
"Follow the proven way. Ask the person who's done it.",
"The rulebook doesn't fit this one. Write your own."
],
[
"The Lovers",
"A choice made from your values, not convenience.",
"Mixed signals. Say plainly what you want."
],
[
"The Chariot",
"Momentum is yours. Steer hard toward the goal.",
"Pulled two ways. Choose a direction first."
],
[
"Strength",
"Calm, steady power. Win with patience, not force.",
"Self-doubt in a strong body. You've got more than you think."
],
[
"The Hermit",
"Step back and think. The answer comes in quiet.",
"Too much alone time. Call someone."
],
[
"Wheel of Fortune",
"Things are turning in your favor. Be ready.",
"A down cycle. It's temporary, so hold steady."
],
[
"Justice",
"Fair outcomes for honest work. Sign what's square.",
"Something's off balance. Recheck the numbers."
],
[
"The Hanged Man",
"Let it hang a day. A new angle shows up when you stop pushing.",
"Stalling for no reason. Make the call."
],
[
"Death",
"An ending that clears room. Let the old thing go.",
"Clinging to what's done. Close the chapter."
],
[
"Temperance",
"Mix it slow. Balance work, body and rest.",
"Too much of one thing. Even it out."
],
[
"The Devil",
"Notice the habit that has a hold on you.",
"Breaking free. The chain was looser than it looked."
],
[
"The Tower",
"A shake-up clears out what wasn't built right.",
"You saw it coming. Brace and rebuild smarter."
],
[
"The Star",
"Hope and healing. Things are getting better.",
"Faith is low. Look at how far you've come."
],
[
"The Moon",
"Not everything is as it seems. Wait for daylight.",
"Fog lifting. The truth is coming out."
],
[
"The Sun",
"A good day. Clear, warm, and in your favor.",
"A little cloud cover. The sun's still up there."
],
[
"Judgement",
"A wake-up call. Own the next level.",
"Self-criticism is loud. Grade yourself fairly."
],
[
"The World",
"Completion. A goal reached, a cycle closed.",
"Almost there. Finish the last 10 percent."
]
];

// Local wall-clock time in an IANA zone -> UTC Date (handles historic daylight saving).
export function zonedToUTC(dateStr,timeStr,tz){
  const [y,m,d]=dateStr.split("-").map(Number);const [hh,mm]=(timeStr||"12:00").split(":").map(Number);
  const guess=Date.UTC(y,m-1,d,hh,mm);
  const off=t=>{const p=new Intl.DateTimeFormat("en-US",{timeZone:tz,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric"}).formatToParts(new Date(t));const g=k=>+p.find(x=>x.type===k).value;return Date.UTC(g("year"),g("month")-1,g("day"),g("hour"),g("minute"))-t};
  let t=guess-off(guess);t=guess-off(t);return new Date(t);
}
export function lonOf(A,b,d){return b==="Sun"?A.SunPosition(d).elon:b==="Moon"?A.EclipticGeoMoon(d).lon:A.Ecliptic(A.GeoVector(b,d,true)).elon}
// birth = {date:"YYYY-MM-DD", time:"HH:MM", timeKnown:bool, tz:"America/Los_Angeles", lat, lon}
export function computeChart(A,birth){
  const when=zonedToUTC(birth.date,birth.timeKnown===false?"12:00":birth.time,birth.tz);
  const pos={},rx={};const prev=new Date(when.getTime()-864e5);
  BODIES.forEach(b=>{pos[b]=lonOf(A,b,when);if(b!=="Sun"&&b!=="Moon")rx[b]=(((pos[b]-lonOf(A,b,prev))+540)%360-180)<0});
  if(birth.timeKnown!==false){
    const gast=A.SiderealTime(when),eps=23.4393*Math.PI/180,r=norm(gast*15+birth.lon)*Math.PI/180,p=birth.lat*Math.PI/180;
    pos.Ascendant=norm(Math.atan2(Math.cos(r),-(Math.sin(r)*Math.cos(eps)+Math.tan(p)*Math.sin(eps)))*180/Math.PI);
    pos.Midheaven=norm(Math.atan2(Math.sin(r),Math.cos(r)*Math.cos(eps))*180/Math.PI);
  }
  const ascSign=pos.Ascendant!=null?sign(pos.Ascendant):sign(pos.Sun); // solar houses if time unknown
  return {pos,rx,ascSign,timeKnown:birth.timeKnown!==false,id:chartId(pos)};
}
export function chartId(pos){let h=5381;for(const k of BODIES)h=(Math.imul(h,33)^Math.round(pos[k]*10))>>>0;return h.toString(36)}
export const houseOf=(chart,l)=>((sign(l)-chart.ascSign+12)%12)+1;

export function transits(A,date,chart){
  const pos={},rx={};const prev=new Date(date.getTime()-864e5);
  BODIES.forEach(b=>{pos[b]=lonOf(A,b,date);if(b!=="Sun"&&b!=="Moon"){rx[b]=(((pos[b]-lonOf(A,b,prev))+540)%360-180)<0}});
  const aspects=[];
  if(chart)BODIES.forEach(t=>Object.keys(chart.pos).forEach(n=>{
    const sep=Math.abs(((pos[t]-chart.pos[n])+540)%360-180);
    const orb=t==="Moon"?4:["Uranus","Neptune","Pluto"].includes(t)?1.5:["Jupiter","Saturn"].includes(t)?2.5:3;
    ASPECTS.forEach(([ang,name,g,hard])=>{const o=Math.abs(sep-ang);if(o<=orb)aspects.push({t,n,name,g,hard,o,tl:pos[t],nl:chart.pos[n],w:o/orb-(["Sun","Moon","Ascendant","Midheaven"].includes(n)?.25:0)})});
  }));
  aspects.sort((a,b)=>a.w-b.w);
  const ph=A.MoonPhase(date);
  const phase=ph<22.5?"New Moon":ph<67.5?"Waxing Crescent":ph<112.5?"First Quarter":ph<157.5?"Waxing Gibbous":ph<202.5?"Full Moon":ph<247.5?"Waning Gibbous":ph<292.5?"Last Quarter":ph<337.5?"Waning Crescent":"New Moon";
  return {pos,rx,aspects,phase};
}
export function dayKey(date=new Date(),tz){
  const p=new Intl.DateTimeFormat("en-US",{timeZone:tz||Intl.DateTimeFormat().resolvedOptions().timeZone,year:"numeric",month:"numeric",day:"numeric"}).formatToParts(date);
  const g=t=>p.find(x=>x.type===t).value;return `${g("year")}-${g("month")}-${g("day")}`;
}
export function dayCard(key,seed="sky"){
  let h=2166136261;for(const c of seed+"-"+key){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}
  const r=()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return ((h>>>0)%10000)/10000};
  return {i:Math.floor(r()*22),rev:r()<.28};
}
export function chartSummary(chart){return Object.keys(chart.pos).map(k=>`${k} ${deg(chart.pos[k])} ${SIGNS[sign(chart.pos[k])]}, house ${houseOf(chart,chart.pos[k])}${chart.rx[k]?" retrograde":""}`).join("; ")}

/** Local headless Edge QA. Fixture responses are isolated to this browser target, never the app. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { categories, services, providerA, providerB, bookings, addresses, serviceDetail } from '../src/test/fixtures.js';
const base=process.env.UI_QA_URL||'http://127.0.0.1:5173';
const debug=process.env.UI_QA_DEBUG||'http://127.0.0.1:9223';
const browserInfo=await(await fetch(`${debug}/json/version`)).json();
const browserSocket=new WebSocket(browserInfo.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{browserSocket.addEventListener('open',resolve,{once:true});browserSocket.addEventListener('error',reject,{once:true});});
let browserId=0;
const browserSend=(method,params={})=>new Promise((resolve,reject)=>{const id=++browserId;const handler=e=>{const m=JSON.parse(e.data);if(m.id===id){browserSocket.removeEventListener('message',handler);m.error?reject(Error(m.error.message)):resolve(m.result);}};browserSocket.addEventListener('message',handler);browserSocket.send(JSON.stringify({id,method,params}));});
const {browserContextId}=await browserSend('Target.createBrowserContext');
const {targetId}=await browserSend('Target.createTarget',{url:'about:blank',browserContextId});
const target=(await(await fetch(`${debug}/json/list`)).json()).find(t=>t.id===targetId);
const socket=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
let nextId=0;const pending=new Map();const events=new Map();const errors=[];
socket.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else{for(const fn of events.get(m.method)||[])fn(m.params);}});
function send(method,params={}){const id=++nextId;return new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});}
function on(name,fn){events.set(name,[...(events.get(name)||[]),fn]);}
async function evaluate(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result?.value;}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const out=path.resolve('../docs/ui-redesign');await fs.mkdir(out,{recursive:true});
const role=process.argv[2]||'PUBLIC';const route=process.argv[3]||'/';const widths=(process.argv[4]||'1440').split(',').map(Number);
const fixtureMode=role!=='LIVE';
const user={id:'qa-user',email:'ui-test@example.test',role:role==='PENDING'?'PROVIDER':role,accountStatus:role==='PENDING'?'PENDING_VERIFICATION':'ACTIVE',customerProfile:{fullName:'UI Test Customer'},providerProfile:{...providerA,fullName:'UI Test Professional',verificationStatus:role==='PENDING'?'PENDING':'APPROVED'},adminProfile:{fullName:'UI Test Administrator'}};
const testLocation={latitude:19.12,longitude:72.84,locality:'QA service area',city:'Test location',pincode:'400053',source:'LAST_SAVED',updatedAt:new Date().toISOString()};
function dataFor(url){const p=new URL(url).pathname.replace('/api/v1','');if(p==='/auth/me')return{user};if(p==='/notifications')return{notifications:[],unreadCount:0};if(p==='/users/location')return{currentLocation:testLocation,permanentAddress:null};if(p==='/categories')return categories;if(p==='/services')return services;if(p.startsWith('/services/'))return serviceDetail;if(p.startsWith('/providers/nearby')||p==='/providers/search')return[{...providerA,distanceKm:2.1,isEligibleForBooking:true},{...providerB,distanceKm:4.8,isEligibleForBooking:true}];if(p==='/providers/profile/me'||p==='/providers/me')return user.providerProfile;if(p.includes('/verification'))return{verificationStatus:user.providerProfile.verificationStatus,documents:[],provider:user.providerProfile};if(p.includes('earnings'))return{summary:{totalServiceValue:0,providerNetEarnings:0,completedJobsCount:0},breakdown:[]};if(p==='/bookings')return bookings;if(p.startsWith('/bookings/'))return bookings[0];if(p==='/favorites'||p==='/customer/favorites')return[];if(p==='/users/addresses')return addresses;if(p==='/users/me')return user;if(p==='/admin/dashboard')return{totalRevenue:12990,platformCommission:1299,totalBookings:24,completedBookings:14,activeBookings:6,cancelledBookings:4,activeCustomers:18,totalCustomers:20,verifiedProviders:8,activeVerifiedProviders:8,pendingVerifications:3,openComplaints:2,recentBookings:bookings};return[];}
on('Runtime.exceptionThrown',e=>errors.push(e.exceptionDetails?.exception?.description||e.exceptionDetails?.text));
if(fixtureMode){await send('Fetch.enable',{patterns:[{urlPattern:'*/api/v1/*'}]});on('Fetch.requestPaused',async e=>{try{await send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify({success:true,data:dataFor(e.request.url)})).toString('base64')});}catch(err){errors.push(err.message);}});}
await send('Page.enable');await send('Runtime.enable');
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
if(fixtureMode&&role!=='PUBLIC')await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('sevasetu_token','ui-qa-fixture');localStorage.setItem('sevasetu_user',${JSON.stringify(JSON.stringify(user))});localStorage.setItem('sevasetu_active_location',${JSON.stringify(JSON.stringify(testLocation))});`});
const results=[];
try{
 for(const width of widths){
  await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:`${base}${route}`});
  for(let n=0;n<80;n++){await wait(100);if(await evaluate("document.querySelector('h1') !== null && !document.body.innerText.includes('Loading page…')"))break;}
  await evaluate('document.fonts.ready');await wait(350);
  const audit=await evaluate(`({title:document.title,path:location.pathname,h1:[...document.querySelectorAll('h1')].map(n=>n.textContent),width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return s.display!=='none'&&s.visibility!=='hidden'&&r.width>0&&(r.right>innerWidth+2||r.left < -2)&&!e.closest('aside,.overflow-x-auto,.service-scene')&&s.position!=='fixed';}).slice(0,12).map(e=>({tag:e.tagName,cls:typeof e.className==='string'?e.className:'svg',text:e.textContent.slice(0,70)})),unlabelled:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).map(e=>e.outerHTML.slice(0,180)),images:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))})`);
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
  const file=`${role.toLowerCase()}-${route.replace(/[^a-z0-9]+/gi,'-')||'home'}-${width}.png`;
  await fs.writeFile(path.join(out,file),Buffer.from(shot.data,'base64'));
  results.push({...audit,screenshot:file});
 }
 const passed=errors.length===0&&results.every(r=>r.h1.length>0&&r.scrollWidth<=r.width&&r.overflow.length===0&&r.unlabelled.length===0&&r.images.length===0);
 const result={fixtureMode,role,route,passed,results,errors};
 await fs.writeFile(path.join(out,`${role.toLowerCase()}-${route.replace(/[^a-z0-9]+/gi,'-')}-audit.json`),JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));
 if(!passed)process.exitCode=1;
}finally{socket.close();await browserSend('Target.disposeBrowserContext',{browserContextId});browserSocket.close();}

// Run against a fresh local Wrangler database, with the Worker on port 8787.
import assert from'node:assert/strict';
const base=process.env.API_BASE||'http://127.0.0.1:8787/api';
async function req(path,data,token){const r=await fetch(base+'/'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(data?{body:JSON.stringify(data)}:{})});return {status:r.status,body:await r.json()}}
const login=await req('login',{username:'visitor',password:'visitor'});assert.equal(login.status,200);const t=login.body.token;
assert.equal((await req('export',{},t)).status,400);
const state=(await req('state',undefined,t)).body.state;const key=crypto.randomUUID();
const d={items:[{id:'dates',quantity:1}],payment:'cod',fulfilment:'pickup',idempotency_key:key};
const a=await req('checkout',d,t),b=await req('checkout',d,t);assert.equal(a.status,200);assert.equal(a.body.result.id,b.body.result.id);
const after=(await req('state',undefined,t)).body.state;assert.equal(after.listings.find(l=>l.id==='dates').stock,state.listings.find(l=>l.id==='dates').stock-1);
const cancelled=await req('order_status',{id:a.body.result.id,listing_id:'dates',status:'cancelled'},t);assert.equal(cancelled.status,200);
const again=await req('order_status',{id:a.body.result.id,listing_id:'dates',status:'cancelled'},t);assert.equal(again.status,400);
const unique='test_'+Date.now();const reg=await req('register',{username:unique,password:'TestOnly1234',role:'seller'});assert.equal(reg.status,201);
const l=await req('listings',{name:'Integration offer',kind:'product',price:5,stock:2},reg.body.token);assert.equal(l.body.result.status,'pending');
const guest=(await req('state')).body.state;assert(!guest.listings.some(x=>x.id===l.body.result.id));assert.equal(guest.orders.length,0);
const admin=(await req('login',{username:'admin',password:'admin'})).body.token;
assert.equal((await req('listing_status',{id:l.body.result.id,status:'published'},admin)).status,200);
assert((await req('state')).body.state.listings.some(x=>x.id===l.body.result.id));
const wrong=await fetch(base+'/state',{headers:{Origin:'https://wrong.example'}});assert.equal(wrong.status,403);
console.log('PASS: auth, role restrictions, stock, idempotency, cancellation, registration, approval and CORS');

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../worker/index.js';

test('the seven-round game survives retries, resolves scores and gates results', async()=>{
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../worker/schema.sql',import.meta.url),'utf8'));
 const DB={prepare(sql){let args=[];const s=sqlite.prepare(sql);return {
  bind(...v){args=v;return this;},first(){return s.get(...args);},all(){return {results:s.all(...args)};},run(){return {meta:s.run(...args)};}
 };}};
 const env={DB,HOST_CODE:'owner',RESULTS_CODE:'guest'};
 async function call(path,body={},code=''){
  const response=await worker.fetch(new Request('https://api.test/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+code},body:JSON.stringify(body)}),env);
  return {status:response.status,...await response.json()};
 }
 const host=(body)=>call('host',body,'owner');
 const guest=(name,food)=>({name,receipt:crypto.randomUUID(),answers:['Movie',food,'Quote','Episode','Award','Saturday','Memory']});
 const a=guest('A','Fries'),b=guest('B','Truffle fries'),c=guest('C','Pesto');
 assert.equal((await call('submit',{...a,answers:['x']})).status,400);
 for(const e of [a,a,b,c])assert.equal((await call('submit',e)).status,200);
 assert.equal((await host()).count,3);
 assert.equal((await call('host',{},'guest')).status,403);
 assert.equal((await call('results',{},'guest')).status,409);
 let state=await host({action:'start',revision:0});
 assert.equal((await call('submit',guest('D','Pasta'))).status,409);
 for(let i=0;i<7;i++){
  assert.equal(state.round,i);assert.equal(state.writer,undefined);assert.equal(state.rows,undefined);
  assert.equal((await host()).clue,state.clue);
  const rev=state.revision;state=await host({action:'guess',revision:rev,writer:1});
  assert.equal(state.rows.length,3);
  assert.equal((await host({action:'guess',revision:rev,writer:2})).status,409);
  const edits=Object.fromEntries(state.rows.map(r=>[r.id,{valid:i!==1||r.name!=='B',group:i===0?'movie':r.name==='C'?'pesto':'fries'}]));
  state=await host({action:'advance',revision:state.revision,edits});
 }
 assert.equal(state.phase,'finished');
 assert.equal((await call('results',{},'wrong')).status,403);
 const {rounds}=await call('results',{},'guest');assert.equal(rounds.length,7);
 assert.deepEqual(rounds[0].rows.map(r=>r.points),[1,1,1]);
 assert.deepEqual(rounds[1].rows.map(r=>r.points),[3,0,3]);
 assert.equal(rounds[6].rows[0].points,null);
 sqlite.close();
});

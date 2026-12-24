const fail = (status, message) => { throw Object.assign(new Error(message), {status}); };
const groupName = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim() || text.trim();

function groups(entries, round, game) {
  const decisions = game.edits[round] || {};
  const rows = entries.map(e => {
    const answer = e.answers[round], edit = decisions[e.id];
    return {id:e.id, name:e.name, answer, group:edit?.group ?? groupName(answer), valid:edit?.valid ?? true};
  });
  const counts = new Map();
  for (const row of rows) if (row.valid) counts.set(row.group,(counts.get(row.group)||0)+1);
  return rows.map(row => ({...row, points:round>1 ? null : !row.valid ? 0 : counts.get(row.group)===1 ? 3 : 1}));
}

function roundView(entries, data, round) {
  const writer = entries.find(e => e.id===data.draws[round]);
  const guess = data.guesses[round];
  const view = {round, clue:writer.answers[round], options:entries.map(({id,name})=>({id,name}))};
  if (guess != null) Object.assign(view,{guess,writer:writer.id,rows:groups(entries,round,data)});
  return view;
}

async function api(req, env) {
  const path = new URL(req.url).pathname;
  if (req.method !== 'POST') fail(405,'Use POST.');
  if (!['/api/submit','/api/results','/api/host'].includes(path)) fail(404,'Unknown route.');
  if (Number(req.headers.get('content-length'))>48000) fail(413,'Entry too long.');
  const raw = await req.text();
  if(raw.length>24000) fail(413,'Entry too long.');
  let body; try {body=JSON.parse(raw);} catch { fail(400,'Invalid request.'); }
  if (!body || typeof body!=='object') fail(400,'Invalid request.');
  const db=env.DB;
  if(path==='/api/submit'){
    const {receipt,name,answers}=body;
    if(typeof receipt!=='string'|| !/^[0-9a-f-]{36}$/i.test(receipt)||typeof name!=='string'|| !name.trim()||name.length>60||!Array.isArray(answers)||answers.length!==7||answers.some(a=>typeof a!=='string'||!a.trim()||a.length>800)) fail(400,'Enter your name and all seven answers.');
    const values=JSON.stringify(answers.map(a=>a.trim()));
    await db.prepare("INSERT OR IGNORE INTO entries(receipt,name,answers) SELECT ?,?,? WHERE (SELECT phase FROM game WHERE id=1)='collecting'").bind(receipt,name.trim(),values).run();
    const saved=await db.prepare('SELECT name,answers FROM entries WHERE receipt=?').bind(receipt).first();
    if(!saved) fail(409,'Entries have closed. The reveal has begun.');
    if(saved.name!==name.trim()||saved.answers!==values) fail(409,'This entry was already submitted with different answers.');
    return {received:true};
  }
  const secret=path==='/api/host'?env.HOST_CODE:env.RESULTS_CODE;
  if(!secret||env.HOST_CODE===env.RESULTS_CODE) fail(503,'Game access is being set up.');
  if(req.headers.get('Authorization')!=='Bearer '+secret){
    if(env.AUTH_LIMIT && !(await env.AUTH_LIMIT.limit({key:req.headers.get('CF-Connecting-IP')||'local'})).success) fail(429,'Too many attempts. Try again in a minute.');
    fail(403,'Check the passcode and try again.');
  }
  const state=await db.prepare('SELECT * FROM game WHERE id=1').first();
  if(path==='/api/results' && state.phase!=='finished') fail(409,'The results will open after the private reveal.');
  const data=JSON.parse(state.data);
  if(state.phase==='collecting' && body.action!=='start'){
    const {count}=await db.prepare('SELECT COUNT(*) AS count FROM entries').first();
    return {phase:state.phase,count,revision:state.revision};
  }
  const {results}=await db.prepare('SELECT id,name,answers FROM entries ORDER BY id').all();
  const entries=results.map(e=>({...e,answers:JSON.parse(e.answers)}));
  const action=path==='/api/results'?'view':body.action||'view';
  let phase=state.phase;
  if(action!=='view'){
    if(body.revision!==state.revision) fail(409,'Game changed. Reload to continue.');
    if(action==='start' && phase==='collecting'){
      if(!entries.length) fail(409,'Wait for the first guest entry.');
      const draws=[], pool=[];
      for(let i=0;i<7;i++){
        if(!pool.length) pool.push(...entries.map(e=>e.id));
        draws.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
      }
      Object.assign(data,{draws,guesses:{},edits:{},round:0}); phase='playing';
    }else if(phase==='playing' && action==='guess' && data.guesses[data.round]==null && entries.some(e=>e.id===body.writer)){
      data.guesses[data.round]=body.writer;
    }else if(phase==='playing' && action==='advance' && data.guesses[data.round]!=null){
      if(data.round<2){
        const edits={};
        for(const e of entries){
          const edit=body.edits?.[e.id];
          if(!edit||typeof edit.group!=='string'||!edit.group.trim()||edit.group.length>800||typeof edit.valid!=='boolean') fail(400,'Check each scoring group.');
          edits[e.id]={group:groupName(edit.group),valid:edit.valid};
        }
        data.edits[data.round]=edits;
      }
      if(data.round===6) phase='finished'; else data.round++;
    }else fail(409,'This action is unavailable in the current round.');
    const saved=await db.prepare('UPDATE game SET data=?,phase=?,revision=revision+1 WHERE id=1 AND revision=? AND (SELECT COUNT(*) FROM entries)=?').bind(JSON.stringify(data),phase,state.revision,entries.length).run();
    if(!saved.meta.changes) fail(409,'A new entry or update arrived. Reload and try again.');
    state.revision++;
  }
  if(phase==='finished') return {phase,rounds:data.draws.map((_,i)=>roundView(entries,data,i))};
  return {phase,revision:state.revision,...roundView(entries,data,data.round)};
}

export default {async fetch(req,env){
  const origin=req.headers.get('Origin');
  const allowed=origin===new URL(req.url).origin||origin==='https://razor56.github.io';
  const headers={'Cache-Control':'no-store','Vary':'Origin','Content-Type':'application/json'};
  if(allowed) Object.assign(headers,{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'});
  if(origin&&!allowed) return new Response(null,{status:403,headers});
  if(req.method==='OPTIONS') return new Response(null,{status:204,headers});
  try{return Response.json(await api(req,env),{headers});}
  catch(e){return Response.json({error:e.status?e.message:'The game could not save this request. Please retry.'},{status:e.status||500,headers});}
}};

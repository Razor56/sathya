import {welcome, journey, practice, dealPractice, sidekickPicker, attachNudge, playSplash, celebrate} from './arcade.js';
import {setSky} from './scenery.js';
import {rounds} from './rounds.js';
const main=document.querySelector('main'), status=document.querySelector('#status');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const mode=()=>['#host','#results'].includes(location.hash)?location.hash.slice(1):'guest';
const storageKey='sathya.invitation.v1';
let draft;
try{draft=JSON.parse(localStorage.getItem(storageKey));}catch{}
draft ||= {name:'',answers:Array(7).fill(''),step:-1,receipt:crypto.randomUUID()};
function persist(){localStorage.setItem(storageKey,JSON.stringify(draft));}
function show(html){main.innerHTML=html;
 setSky(Number(main.querySelector('[data-round]')?.dataset.round ?? (main.querySelector('.ticket') ? 6 : 0)));
 status.textContent='';window.scrollTo(0,0);}
async function api(path,body,code){
 const base=window.SATHYA_API;
 if(!base && location.hostname==='razor56.github.io') throw Error('Submissions will open once the game host finishes setup. Your answers are saved on this device.');
 let res;try{res=await fetch((base||'')+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(code?{Authorization:'Bearer '+code}:{})},body:JSON.stringify(body)});}catch{throw Error('Connection interrupted. Please try again.');}
 const data=await res.json().catch(()=>({error:'The game service is unavailable. Try again shortly.'}));
 if(!res.ok)throw Error(data.error);return data;
}
function onForm(callback){
 const form=main.querySelector('form');form.onsubmit=async e=>{
  e.preventDefault();if(form.dataset.busy)return;form.dataset.busy='1';const btn=form.querySelector('[type=submit]');if(btn)btn.disabled=true;
  try{await callback(form);}catch(err){status.textContent=err.message;}finally{delete form.dataset.busy;if(btn)btn.disabled=false;}
 };
}
function guest(){
 if(draft.done){show('<section class="ticket"><p class="kicker">Entry received</p><h1>You’re in.</h1><p>Your seven answers are saved. Sathya gets the first guess.</p></section><p>You’ll receive the results link and passcode after the private game.</p>');return;}
 if(!window.SATHYA_API && location.hostname==='razor56.github.io'){
 show('<section class="ticket"><p class="kicker">A game in seven rounds</p><h1>For <i>Sathya.</i></h1><p>Her movie picks. Her exact order. The things only you remember.</p></section><h2>Invitations open soon</h2><p>The host is setting up the game. Come back when you receive your invitation.</p>');return;
 }
 const n=draft.step;
 if(n<0){
 show(welcome+'<form class="panel"><label>Your name<input required name="guest" autocomplete="name" maxlength="60" placeholder="The name Sathya knows you by" value="'+esc(draft.name)+'"></label>'+sidekickPicker(draft.pet || 'dachshund')+'<small class="hint">After Sathya plays, the group can read your answers with your name.</small><button type="submit">Start the seven rounds →</button></form>'+practice);
 dealPractice(main.querySelector('.practice'));
 playSplash(main.querySelector('.pool-stage'));
 onForm(f=>{const name=f.elements.guest.value.trim();if(!name)throw Error('Enter your name to start.');draft.name=name;draft.pet=f.elements.pet.value;draft.step=0;persist();guest();});return;
 }
 show('<p class="kicker">Round '+(n+1)+' of 7</p>'+journey(n)+'<h1>'+esc(rounds[n][0])+'</h1><form class="panel"><label>'+esc(rounds[n][1])+'<textarea name="answer"  maxlength="800" required>'+esc(draft.answers[n])+'</textarea></label><div id="sidekick-nudge"></div>'+(n<2?'<small class="hint">Solo pick +3 · Shared pick +1 · Ruled out 0</small>':'')+'<div class="actions"><button class="secondary" type="button" id="back">Back</button><button type="submit">'+(n===6?'Send my seven answers':'Next round →')+'</button></div></form>');
 attachNudge(main.querySelector('#sidekick-nudge'),draft.pet,n);
 const field=main.querySelector('textarea');field.oninput=()=>{draft.answers[n]=field.value;persist();};
 main.querySelector('#back').onclick=()=>{draft.step--;persist();guest();};
 onForm(async()=>{if(!field.value.trim())throw Error('Write an answer to continue.');draft.answers[n]=field.value.trim();persist();
 if(n===6){await api('submit',{name:draft.name,receipt:draft.receipt,answers:draft.answers});draft.done=true;draft.answers=[];}else draft.step++;
 persist();if(mode()==='guest')guest();});
}
let roleCode='', state;
function login(role){
 show('<p class="kicker">For Sathya</p><h1>'+(role==='host'?'Private reveal':'The results')+'</h1><p>'+(role==='host'?'Open the game when you and Sathya are ready.':'Enter the shared passcode to read everyone’s answers.')+'</p><form><label>'+(role==='host'?'Host code':'Results passcode')+'<input name="code" type="password" required></label><button type="submit">Open '+(role==='host'?'game':'results')+'</button></form>');
 onForm(async f=>{const code=f.elements.code.value;const data=await api(role,{},code);if(mode()!==role)return;roleCode=code;sessionStorage.setItem('sathya.'+role,code);renderState(data);});
}
function picks(r){
 return r.rows.map(row=>'<article class="row"><b>'+esc(row.name)+'</b>'+(row.points!=null?'<small class="score">'+row.points+' pt'+(row.points===1?'':'s')+'</small>':'')+'<p>'+esc(row.answer)+'</p></article>').join('');
}
function results(data){
 const totals=new Map();
 for(const round of data.rounds.slice(0,2))for(const row of round.rows)totals.set(row.id,{name:row.name,score:(totals.get(row.id)?.score||0)+row.points});
 show('<section class="ticket"><p class="kicker">The shared reveal</p><h1>Her people.</h1><p>Sathya recognized '+data.rounds.filter(r=>r.writer===r.guess).length+' of 7 mystery writers.</p></section><h2>Movie &amp; food scores</h2>'+[...totals.values()].sort((a,b)=>b.score-a.score).map(r=>'<div class="row">'+esc(r.name)+' <b class="score">'+r.score+' pts</b></div>').join('')+'<h2>All seven reveals</h2>'+data.rounds.map(r=>'<details><summary>'+ (r.round+1)+'. '+esc(rounds[r.round][0])+'</summary>'+attribution(r)+picks(r)+'</details>').join('')+(mode()==='host'?'<p>Share this <a href="#results">results link</a> and the separate results passcode with your guests.</p>':''));
}
const person=(r,id)=>esc(r.options.find(o=>o.id===id)?.name||'');
function attribution(r){const hit=r.guess===r.writer;return '<p class="verdict '+(hit?'hit':'miss')+'">'+(hit?'✦ She called it!':'Mystery writer revealed')+'</p><blockquote>'+esc(r.clue)+'</blockquote><p>Sathya guessed <b>'+person(r,r.guess)+'</b>. Written by <b>'+person(r,r.writer)+'</b>.</p>';}
async function hostAction(body){
 const data=await api('host',{...body,revision:state.revision},roleCode);if(mode()==='host'){
   renderState(data);
   if(body.action==='guess' && data.guess===data.writer) celebrate(main.querySelector('.verdict.hit'));
 }
}
function renderState(data){
 state=data;if(data.phase==='finished'){results(data);return;}
 if(data.phase==='collecting'){
 show('<p class="kicker">Private game</p><h1>Ready, Sathya?</h1><p><b>'+data.count+'</b> guest entries received. Starting closes submissions and draws one answer for each round.</p><form><button type="submit" '+(!data.count?'disabled':'')+'>Close entries &amp; start</button></form><p><a href="" id="refresh">Refresh entry count</a></p>');
 main.querySelector('#refresh').onclick=e=>{e.preventDefault();route();};onForm(()=>hostAction({action:'start'}));return;
 }
 const n=data.round;
 let head='<p class="kicker">Private reveal · '+(n+1)+' / 7</p>'+journey(n)+'<h1>'+esc(rounds[n][0])+'</h1>';
 if(data.guess==null){
 const cards=data.options.map(o=>'<label><input type="radio" required name="writer" value="'+o.id+'"><span>'+esc(o.name)+'</span></label>').join('');
 show(head+'<button type="button" class="envelope" aria-expanded="false" aria-controls="clue"><img src="./art/letter.png" alt="">Open the mystery clue</button><div id="clue" hidden><blockquote>'+esc(data.clue)+'</blockquote><form><fieldset class="writer-cards"><legend>Who wrote this?</legend>'+cards+'</fieldset><button type="submit">Lock in my guess →</button></form></div>');
 const envelope=main.querySelector('.envelope');
 envelope.onclick=()=>{
   main.querySelector('#clue').hidden=false;
   envelope.setAttribute('aria-expanded','true');
   envelope.hidden=true;
   main.querySelector('[name=writer]').focus();
 };
 onForm(f=>hostAction({action:'guess',writer:Number(f.elements.writer.value)}));return;
 }
 const editable=n<2;
 show(head+attribution(data)+'<h2>Everyone’s answers</h2><form>'+(editable?'<p>Use the same group name to combine picks, or change one to separate it. Uncheck a clear miss.</p>'+data.rows.map(row=>'<article class="row" data-id="'+row.id+'"><b>'+esc(row.name)+'</b><small class="score"></small><p>'+esc(row.answer)+'</p><label>Scoring group<input class="group" list="groups" maxlength="800" required value="'+esc(row.group)+'"></label><label class="check"><input class="valid" type="checkbox" checked>Counts for points</label></article>').join('')+'<datalist id="groups">'+[...new Set(data.rows.map(r=>r.group))].map(g=>'<option value="'+esc(g)+'"></option>').join('')+'</datalist>':picks(data))+'<button type="submit">'+(n===6?'Finish & open results':'Save & open next round →')+'</button></form>');
 const rows=[...main.querySelectorAll('[data-id]')];
 function edits(){return Object.fromEntries(rows.map(el=>[el.dataset.id,{group:el.querySelector('.group').value,valid:el.querySelector('.valid').checked}]));}
 function preview(){
  const values=Object.values(edits());const key=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()||s.trim();
  rows.forEach((el,i)=>{const v=values[i],points=!v.valid?0:values.filter(x=>x.valid&&key(x.group)===key(v.group)).length===1?3:1;el.querySelector('.score').textContent=points===3?'✦ Solo pick +3':points===1?'Shared pick +1':'Ruled out · 0';});
 }
 if(editable){preview();main.querySelector('form').oninput=preview;}
 onForm(()=>hostAction({action:'advance',edits:edits()}));
}
async function route(){
 const role=mode();if(role==='guest'){guest();return;}
 roleCode=sessionStorage.getItem('sathya.'+role)||'';
 if(!roleCode){login(role);return;}
 try{const data=await api(role,{},roleCode);if(mode()===role)renderState(data);}catch(e){if(mode()===role){login(role);status.textContent=e.message;}}
}
addEventListener('hashchange',route);route();

import {writeFileSync} from 'node:fs';
const origin=process.env.WORKER_ORIGIN?.trim();
if(origin){
 const url=new URL(origin);
 if(url.protocol!=='https:'||url.href!==url.origin+'/')throw Error('WORKER_ORIGIN must be an HTTPS origin.');
 writeFileSync('site/config.js','window.SATHYA_API = '+JSON.stringify(url.origin)+';\n');
}

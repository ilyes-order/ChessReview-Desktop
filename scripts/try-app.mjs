// Drives the installed application through its local debugging port: import, analysis with the real engine, pages, both languages.
const [port,version]=process.argv.slice(2),wait=ms=>new Promise(r=>setTimeout(r,ms));
const PGN='[White "Paul Morphy"]\n[Black "Allies"]\n[Result "1-0"]\n\n1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';
let url;for(let i=0;i<120&&!url;i++){await wait(500);try{url=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')?.webSocketDebuggerUrl}catch{/* not ready yet */}}
if(!url)throw Error('The application does not answer.');
const ws=new WebSocket(url),pending=new Map();let id=0;await new Promise((ok,ko)=>{ws.onopen=ok;ws.onerror=ko});
ws.onmessage=e=>{const m=JSON.parse(e.data),f=pending.get(m.id);if(f){pending.delete(m.id);f(m)}};
const send=(method,params)=>new Promise((ok,ko)=>{const n=++id;pending.set(n,m=>m.error?ko(Error(JSON.stringify(m.error))):ok(m.result));ws.send(JSON.stringify({id:n,method,params}))});
const js=async code=>{const r=await send('Runtime.evaluate',{expression:code,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??'error');return r.result.value};
const until=async(code,ms,what)=>{const t=Date.now();for(;;){if(await js(code).catch(()=>false))return;if(Date.now()-t>ms)throw Error('Timed out: '+what+'\nPage: '+await js('document.body.innerText').catch(e=>e.message));await wait(300)}};
const text=s=>`document.body.innerText.includes(${JSON.stringify(s)})`,click=s=>until(`(()=>{const b=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim().startsWith(${JSON.stringify(s)})&&!b.disabled).at(-1);b?.click();return !!b})()`,10000,s);
const language=async l=>{await js(`localStorage.setItem('chessreview-lang','${l}');location.reload()`).catch(()=>{});await wait(2500);await until(text(l==='en'?'Settings':'Paramètres'),20000,'language '+l)};
// The CI screen is small, and the menu shows icons only below a certain width.
await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
await until(`!!document.querySelector('nav.rail')`,60000,'home page');
const st=(await js(`window.chessDesktop.library('status')`)).value;if(!st.ok||st.version!==version)throw Error('Unexpected state '+JSON.stringify(st));
await language('en');await click('Games');await click('Import');await until(`!!document.querySelector('textarea')`,8000,'import window');
await js(`(()=>{const a=document.querySelector('textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(a,${JSON.stringify(PGN)});a.dispatchEvent(new Event('input',{bubbles:true}))})()`);await click('Import the text');
await click('Analyse the game');await until(text('Go through the moves'),600000,'analysis');if(!await js(text('Win by checkmate')))throw Error('Unexpected report');
for(const p of ['Home','Games','Insights','Training','Settings']){await click(p);await wait(700);if(await js(text('This screen ran into a problem')))throw Error('Error on page '+p)}
await language('fr');if(!await js(text('Entraînement')))throw Error('French interface missing');
console.log('Application OK: version '+st.version+', one game imported and analysed, five pages, English and French.');ws.close();

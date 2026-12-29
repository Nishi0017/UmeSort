// Run after npm run build. Optionally provide the unpacked original release.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';

const roots = { restored: resolve('dist') };
if (process.env.UMESORT_BASELINE) roots.original = resolve(process.env.UMESORT_BASELINE);
const evidence = resolve('recovery-evidence');
await mkdir(evidence, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const [, build, path] = new URL(req.url, 'http://localhost').pathname.match(/^\/(original|restored)\/UmeSort\/(.*)$/) ?? [];
    if (!roots[build] || !/^(?:|assets\/[\w.-]+)$/.test(path)) throw Error('Path');
    const types = { js: 'text/javascript', css: 'text/css' };
    res.setHeader('Content-Type', types[path.split('.').at(-1)] ?? 'text/html; charset=utf-8');
    res.end(await readFile(join(roots[build], path || 'index.html')));
  } catch { res.writeHead(404).end(); }
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const url = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(join(tmpdir(), 'umesort-test-'));
const chrome = spawn(process.env.CHROMIUM || 'chromium', [
  '--headless', '--no-proxy-server', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader',
  '--use-angle=swiftshader', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  ...(process.env.UMESORT_CHROMIUM_NO_SANDBOX === '1' ? ['--no-sandbox'] : []), 'about:blank',
], { env: { ...process.env, XDG_CONFIG_HOME: profile, XDG_CACHE_HOME: profile }, stdio: 'ignore' });

async function until(check, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const result = await check();
    if (result) return result;
    await wait(45);
  }
  throw Error(`Timed out: ${label}`);
}

const errors = [], pending = new Map();
let socket, serial = 0;
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial;
    const timer = setTimeout(() => { pending.delete(id); reject(Error(method)); }, 8000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function js(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (exceptionDetails) throw Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}
const phase = name => until(() => js(`document.body?.dataset.phase === '${name}'`), name);
const gesture = name => until(() => js(`document.querySelector('#stage').dataset.gesture === '${name}'`), name);
const point = selector => js(`(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2}; })()`);
const score = () => js('Number(document.querySelector("#score").value)');
const ring = index => `.ring-label[data-ring="${index}"]`;
let touch = false;
async function pointer(action, {x,y}) {
  if (touch) await send('Input.dispatchTouchEvent', {
    type: {down:'touchStart', move:'touchMove', up:'touchEnd'}[action],
    touchPoints: action === 'up' ? [] : [{ x, y, id: 1 }],
  });
  else await send('Input.dispatchMouseEvent', {
    type: {down:'mousePressed', move:'mouseMoved', up:'mouseReleased'}[action],
    x,y, button: action === 'move' ? 'none' : 'left', buttons: action === 'up' ? 0 : 1, clickCount: 1,
  });
}
async function click(selector) {
  const p = await point(selector);
  await pointer('down',p);
  await pointer('up',p);
}
async function capture(build, name) {
  const {data} = await send('Page.captureScreenshot', {format:'png',fromSurface:true});
  await writeFile(join(evidence,`${build}-${name}.png`),Buffer.from(data,'base64'));
}
async function open(build, width, height, mobile) {
  touch = mobile;
  await send('Emulation.setDeviceMetricsOverride',{width,height,mobile,deviceScaleFactor:1});
  await send('Emulation.setTouchEmulationEnabled',{enabled:touch});
  await send('Page.navigate',{url:`${url}/${build}/UmeSort/`});
  await phase('title');
  assert.ok(await js('!!document.querySelector("canvas[data-scene]")'));
}
async function checkShare(expected) {
  const intent = new URL(await js('document.querySelector(".share").href'));
  assert.equal(intent.origin + intent.pathname, 'https://twitter.com/intent/tweet');
  assert.equal(intent.searchParams.get('url'), 'https://nishi0017.github.io/UmeSort/');
  assert.ok(intent.searchParams.get('text').includes(expected));
}
async function exercise(build) {
  await open(build,1280,800,false);
  await capture(build,'desktop-title');
  await click('[data-action=start]');
  await phase('play');
  if (build === 'restored') {
    await until(() => js('window.peak() > .001'), 'BGM output');
    await click('#sound');
    await wait(200);
    assert.equal(await js('window.peak()'), 0);
    assert.equal(await js('localStorage.getItem("umesort.muted.v1")'), '1');
  }
  let fruit = await point('#stage');
  await pointer('down',fruit);
  await gesture('lift');
  await pointer('up',fruit);
  assert.equal(await score(),0);
  const background = {...fruit,y:fruit.y-195};
  await pointer('down',background);
  await gesture('rotate');
  await pointer('move',{...background,x:background.x+40});
  await pointer('up',background);

  for (const [width, height] of [[320,568],[430,932]]) {
    await open(build,width,height,true);
    assert.equal(await js('document.querySelectorAll(".ring-label").length'),6);
  }
  await open(build,390,844,true);
  if (build === 'restored') {
    assert.equal(await js('document.querySelector("#sound").ariaPressed'), 'false');
    await click('#sound');
    await until(() => js('window.peak() > .0001'), 'touch sound effect');
  }
  await click('[data-action=help]');
  await phase('help');
  const help = await js('document.querySelector(".help-content").innerText');
  assert.match(help,/梅の選果とは/);
  if (build === "restored") assert.match(help,/出荷規格.*ローカルストレージ/s);
  assert.match(help,/高得点を目指そう！/);
  const back = await point('[data-action=title]');
  const body = await point('.help-content');
  for(let i=0;i<5;i++){
    await pointer('down',body);
    await pointer('move',{...body,y:body.y-170});
    await pointer('up',body);
    await wait(65);
  }
  assert.ok(await js('document.querySelector(".help-content").scrollTop > 0'));
  assert.deepEqual(await point('[data-action=title]'),back);
  await capture(build,'mobile-help');
  await click('[data-action=title]');
  await phase('title');
  await click('[data-action=start]');
  await phase('play');
  fruit = await point('#stage');
  assert.ok(await js('Number(document.querySelector("#time").value) >= 29'));
  await capture(build,'mobile-play');
  const scale = await js('document.querySelector("#stage").clientWidth / 218');
  const reach = index => ([30,33,37,41,45,49][index]/2+3.1+19)*scale;
  const blocked = value => until(() => js(`document.querySelector('#stage').dataset.ringBlocked === '${value}'`),`ring blocked=${value}`);
  async function grab(index, side) {
    const grip=await point(ring(index));
    await pointer('down',grip);
    await gesture('measure');
    await wait(185);
    const high=fruit.y-145+reach(index);
    await pointer('move',{x:grip.x,y:high});
    await pointer('move',{x:fruit.x+side*95,y:high});
    const p={x:fruit.x+side*95,y:fruit.y+reach(index)};
    await pointer('move',p);
    await blocked(false);
    return p;
  }
  if (build === 'restored') {
    assert.ok(await js('document.querySelectorAll("canvas.ring-label").length === 6'));
    await js('document.addEventListener("touchstart", e => window.gripPrevented = e.defaultPrevented, {once:true})');
    const grip = await point(ring(5));
    await pointer('down', grip);
    await gesture('measure');
    await wait(800);
    assert.equal(await js('window.gripPrevented'), true);
    assert.equal(await js('getSelection().toString()'), '');
    await pointer('up', grip);
    await wait(300);
  }
  const originalGrip = await point(ring(5));
  for (const side of [-1,1]) {
    const p=await grab(5,side), target={...p,x:fruit.x-side*95};
    await pointer('move',target);
    await blocked(false);
    await pointer('up',target);
    await wait(245);
  }
  assert.ok(Math.abs((await point(ring(5))).y-originalGrip.y)>12);
  const p=await grab(0,-1);
  await pointer('move',{...p,x:fruit.x-16});
  await blocked(true);
  assert.equal(await score(),0);
  await capture(build,'mobile-contact');
  await pointer('move',{...p,x:fruit.x+62});
  await until(async () => (await score())===-25,'bruise');
  await pointer('up',{...p,x:fruit.x+62});
  await wait(600);
  const parked=await point(ring(0));
  await pointer('down',fruit);
  await gesture('lift');
  // The fixed random stream places the fruit in 2L.
  const box=await point('.box-label:nth-child(4)');
  await pointer('move',box);
  await pointer('up',box);
  await until(async () => (await score())===75,'correct box');
  await wait(550);
  const actual = await point(ring(0));
  assert.ok(Math.hypot(parked.x-actual.x,parked.y-actual.y)<1, JSON.stringify({parked,actual}));
  await click('#pause');
  await phase('paused');
  const remaining=await js('document.querySelector("#time").value');
  await wait(180);
  assert.equal(await js('document.querySelector("#time").value'),remaining);
  if (build === 'restored') assert.equal(await js('window.peak()'), 0);
  await click('[data-action=resume]');
  await phase('play');
  if (build === 'restored') await until(() => js('window.peak() > .001'), 'BGM resumes');
  await js('window.testTimeOffset += 31000');
  await phase('result');
  const result=await js('[...document.querySelectorAll(".stats dd")].map(e=>e.textContent)');
  assert.equal(result[0],'75');
  if (build === 'restored') await checkShare('30秒モードで75点');
  assert.equal(await js('localStorage.getItem("umesort.best.v1")'),'75');
  await capture(build,'mobile-result');
  await click('[data-action=start]');
  await phase('countdown');
  assert.equal(await score(),0);
  if (build === 'restored') {
    await click('#pause');
    await phase('paused');
    await click('[data-action=title]');
    await phase('title');
    await capture(build,'modes');
    await click('[data-action=unlimited]');
    await phase('play');
    await js('window.testTimeOffset += 3601000');
    await wait(300);
    assert.equal(await js('document.querySelector("#time").value'), '∞');
    await pointer('down',fruit);
    await gesture('lift');
    await pointer('move',box);
    await pointer('up',box);
    await until(async () => (await score())===100,'unlimited sorting');
    await capture(build,'unlimited');
    await click('#pause');
    await phase('paused');
    await click('[data-action=resume]');
    await phase('play');
    await until(() => js('window.peak() > .001'), 'music after one hour');
    await click('#pause');
    await phase('paused');
    await click('[data-action=finish]');
    await phase('result');
    await checkShare('無制限モードで100点');
    assert.equal(await js('document.querySelector("#result-score").textContent'), '100');
    assert.equal(await js('localStorage.getItem("umesort.best.v1")'),'75');
    await click('[data-action=unlimited]');
    await phase('countdown');
    assert.equal(await score(),0);
    assert.equal(await js('document.querySelector("#time").value'),'∞');
    await phase('play');
    const boxText = () => js('document.querySelector(".box-label:nth-child(4)").textContent');
    assert.equal(await boxText(), '2L');
    for (let i=1; i<=10; i++) {
      await pointer('down',fruit);
      await gesture('lift');
      await pointer('move',box);
      await pointer('up',box);
      await until(async () => await boxText() === '2L ×' + i, 'box count ' + i);
    }
    await capture(build,'full-carton');
    console.log('Unlimited mode, one-hour clock jump, resume, finish, separate timed record and retry passed');
  }
  return { help, result, parked: [Math.round(parked.x), Math.round(parked.y)] };
}

try {
  const port = (await until(() => readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>''),'Chrome port')).split('\n')[0];
  const [tab] = await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
  socket = new WebSocket(tab.webSocketDebuggerUrl);
  await once(socket,'open');
  socket.addEventListener('message',({data})=>{
    const message=JSON.parse(data);
    if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
    if(message.method==='Network.responseReceived'&&message.params.response.status>=400 && !message.params.response.url.endsWith('/favicon.ico')) errors.push(message.params.response.url);
    const p=pending.get(message.id);
    if(p){clearTimeout(p.timer);pending.delete(message.id);if(message.error)p.reject(Error(message.error.message));else p.resolve(message.result);}
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`{
    // Tap the mixed Web Audio signal without changing the audible output.
    const connect = GainNode.prototype.connect;
    let meter;
    GainNode.prototype.connect = function(target, ...args) {
      if (target === this.context.destination) {
        meter ??= this.context.createAnalyser();
        connect.call(this, meter);
      }
      return connect.call(this, target, ...args);
    };
    window.peak = () => {
      if (!meter) return 0;
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      return Math.max(...samples);
    };
    const original = Math.random;
    Math.random = () => .55;
    window.testTimeOffset = 0;
    const now = performance.now.bind(performance);
    performance.now = () => now() + window.testTimeOffset;
    const raf = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = callback => raf(time => callback(time + window.testTimeOffset));
  }`});
  const observed={};
  for(const build of Object.keys(roots).reverse()){
    observed[build]=await exercise(build);
    console.log(`${build}: desktop mouse, mobile help, both ring directions, bruise, sorting, pause and record passed`);
  }
  if(observed.original){
    for (const field of ['result']) assert.deepEqual(observed.restored[field],observed.original[field]);
    assert.ok(observed.restored.parked.every((pixel,i)=>Math.abs(pixel-observed.original.parked[i])<=1));
  }
  assert.deepEqual(errors,[]);
  await writeFile(join(evidence,'observations.json'),JSON.stringify(observed,null,2)+'\n');
} finally {
  socket?.close();
  chrome.kill();
  if(chrome.exitCode===null) await Promise.race([once(chrome,'exit'),wait(1600)]);
  server.close();
  await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:100});
}

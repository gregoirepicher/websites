/* vs.js : HEAD TO HEAD. Two people on one device, batting in turn; or on two devices at the same time.
   Two devices: both connect to our own relay (the Relay folder) and to two free public ones, all at once, so
   that any one of them can carry the game. They pass small messages about scores and hits, scrambled with a key made from the
   room code. Each message holds the whole state, so a lost one does no harm. Nothing personal is sent. */
(()=>{'use strict';const K=window.SHOWKIT;if(!K)return;const{$,opt,G,PARKS,LENS,HOURS,SKIES,LEVELS}=K;
const OWN='wss://derby-relay.gregoirepicher.workers.dev',/* our own relay; empty this to play on the public ones alone */
  RELAYS=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',SHORT=20,GONE=7000,IDLE=30*60e3;
const int=(v,a,b)=>Math.min(b,Math.max(a,Math.round(+v)||0)),mark=r=>`${r.hr} HOME RUN${r.hr===1?'':'S'}`,feet=n=>n>0?`LONGEST ${Math.round(n)} FT`:'',clock=s=>{s=Math.max(0,Math.ceil(s));return`${s/60|0}:${String(s%60).padStart(2,'0')}`};
const dice=seed=>()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const save=o=>{try{o?sessionStorage.versus=JSON.stringify(o):sessionStorage.removeItem('versus')}catch{}},saved=()=>{try{return JSON.parse(sessionStorage.versus||'null')}catch{return null}};

// ------------------------------------------------------------------ the panel
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const btn=(x,f,c)=>{const b=el('button',c,x);b.onclick=()=>{K.play('Tick',.4);f()};return b};
function show(kind,...kids){kids=kids.flat(2);const v=$('#vs');v.hidden=false;v.className=kind;$('#vsBox').replaceChildren(...kids.flat().filter(Boolean));$('#menu').hidden=true}
const hide=()=>{$('#vs').hidden=true};
const line=(...k)=>{const d=el('div','row');d.append(...k.filter(Boolean));return d};

const VS={on:false,net:false,
  open(){K.sound();this.on=false;pickScreen()},
  shut(){K.toMenu();if(!this.on){hide();$('#menu').hidden=false}},
  leave(){if(room)room.close();room=null;this.on=this.net=false;hide();$('#opp').hidden=true;$('#menu').hidden=false},
  link(){const m=/room=([a-z0-9]{6})/i.exec(location.hash);if(m)join(m[1].toUpperCase())},
  short(){return this.net?room.lap>0:duo.lap>0},
  /** the same pitches for both, one after another */
  dice(){return dice((this.net?room.seed:duo.seed)+Math.imul(++G.n,7919)|0)},
  /** nothing left to play for */
  enough(){return this.net?room.them.ph==='done'&&room.them.r===room.r&&G.hr>room.them.hr:duo.turn===1&&G.hr>duo.res[0].hr},
  begin(g){const lap=this.short();if(lap)g.clock=SHORT;
    if(this.net){g.target=0;$('#hStage').textContent='YOU';$('#hRival').textContent=lap?'SWING-OFF':'HEAD TO HEAD';K.banner(lap?'SWING-OFF':'PLAY BALL',lap?SHORT+' SECONDS':'MOST HOME RUNS WINS')}
    else{const t=duo.turn;g.target=t?duo.res[0].hr:9999;$('#hStage').textContent='PLAYER '+(t+1);$('#hRival').textContent=t?`TO BEAT: ${duo.res[0].hr}`:lap?'SWING-OFF':'SETS THE MARK';K.banner('PLAYER '+(t+1),t?`${duo.res[0].hr} TO BEAT`:lap?`SWING-OFF: ${SHORT} SECONDS`:'SET THE MARK')}},
  homer(B,from){if(this.net)room.hit(B,from)},
  over(g){if(this.net)room.done(g);else duoOver(g)},
  tick(dt,g){if(this.net&&room)room.tick(dt,g)}};
window.VERSUS=VS;

function pickScreen(){
  const box=el('input');box.maxLength=6;box.placeholder='CODE';box.autocapitalize='characters';box.autocomplete='off';box.spellcheck=false;box.setAttribute('aria-label','Room code');
  const go=()=>{const c=box.value.toUpperCase().replace(/[^A-Z0-9]/g,'');if(c.length===6)join(c);else box.focus()};box.onkeydown=e=>{if(e.key==='Enter')go()};
  show('pick',el('h2','','HEAD TO HEAD'),
    btn('TAKE TURNS ON THIS DEVICE',()=>duoStart(0,0),'big'),btn('TWO DEVICES, AT THE SAME TIME',host,'big'),
    line(el('span','','GOT A CODE?'),box,btn('JOIN',go,'gold')),btn('‹  BACK',()=>VS.shut(),'plain'));
}

// ------------------------------------------------------------------ one device, in turn
const duo={turn:0,lap:0,seed:0,res:[]};
function duoStart(turn,lap){VS.on=true;VS.net=false;if(!turn){duo.res=[];duo.seed=rand()|0}duo.turn=turn;duo.lap=lap;hide();$('#opp').hidden=true;K.sound();K.songOn();K.start(0)}
function duoOver(g){duo.res[duo.turn]={hr:g.hr,long:g.long};const[a,b]=duo.res,quit=btn('MAIN MENU',()=>VS.shut(),'plain');
  if(!duo.turn){K.play('Organ',.55);show('mid',el('h2','','PLAYER 1 IS IN'),el('p','score',String(a.hr)),el('p','',`${mark(a).replace(/^\d+ /,'')}   ${feet(a.long)}`),btn('PLAYER 2 BATS',()=>duoStart(1,duo.lap),'gold'),quit);return}
  const w=b.hr>a.hr?1:0;
  if(a.hr===b.hr){K.play('Horn',.4);show('mid',el('h2','','ALL SQUARE'),table(['PLAYER 1','PLAYER 2'],a,b),btn('SWING-OFF',()=>duoStart(0,duo.lap+1),'gold'),quit);return}
  K.winner(true);show('win',el('h2','gold',`PLAYER ${w+1} WINS`),table(['PLAYER 1','PLAYER 2'],a,b),btn('REMATCH',()=>duoStart(0,0),'gold'),quit)}
function table(N,a,b){const t=el('div','table');[a,b].forEach((r,i)=>{const c=el('div',r.hr>(i?a:b).hr?'up':'');c.append(el('i','',N[i]),el('b','',String(r.hr)),el('span','',feet(r.long)||'\u00a0'));t.append(c)});return t}

// ------------------------------------------------------------------ the relays: just enough MQTT 3.1.1 to join a topic and speak
const TE=new TextEncoder,str=s=>{const b=TE.encode(s);return[b.length>>8,b.length&255,...b]};
const packet=(head,...body)=>{const b=body.flatMap(x=>[...x]),L=[];let n=b.length;do{let d=n%128;n=n/128|0;L.push(n?d|128:d)}while(n);return new Uint8Array([head,...L,...b])};
class Relay{
  constructor(url,topic,got,state){Object.assign(this,{url,topic,got,state,up:false,dead:false,tries:0});this.dial()}
  dial(){if(this.dead)return;let w;try{w=new WebSocket(this.url,'mqtt')}catch{return this.again()}this.ws=w;w.binaryType='arraybuffer';let buf=new Uint8Array(0);const t=setTimeout(()=>w.close(),12000);
    w.onopen=()=>w.send(packet(0x10,str('MQTT'),[4,2,0,40],str('dts'+rand().toString(36)+rand().toString(36))));
    w.onmessage=e=>{const a=new Uint8Array(e.data),j=new Uint8Array(buf.length+a.length);j.set(buf);j.set(a,buf.length);buf=j;
      for(;;){let n=0,m=1,i=1,c;do{if(i>=buf.length||i>4)return;c=buf[i++];n+=(c&127)*m;m*=128}while(c&128);if(buf.length<i+n)return;const h=buf[0]>>4,b=buf.slice(i,i+n);buf=buf.slice(i+n);
        if(h===2){if(b[1]){w.close();return}w.send(packet(0x82,[0,1],str(this.topic),[0]))}
        else if(h===9){clearTimeout(t);this.up=true;this.tries=0;clearInterval(this.ping);this.ping=setInterval(()=>{if(w.readyState===1)w.send(new Uint8Array([0xC0,0]))},25000);this.state()}
        else if(h===3){const l=b[0]<<8|b[1];this.got(b.slice(2+l))}}};
    w.onclose=()=>{clearTimeout(t);clearInterval(this.ping);if(this.ws!==w)return;const was=this.up;this.up=false;if(was)this.state();this.again()}}
  again(){if(!this.dead){clearTimeout(this.wait);this.wait=setTimeout(()=>this.dial(),Math.min(this.tries<8?6000:30000,700*2**this.tries++))}}
  /** a phone that slept: do not wait for the old line to be given up */
  wake(){if(!this.dead&&(!this.ws||this.ws.readyState>1)){clearTimeout(this.wait);this.tries=0;this.dial()}}
  send(bytes){if(this.up&&this.ws.readyState===1)this.ws.send(packet(0x30,str(this.topic),bytes))}
  close(){this.dead=true;this.up=false;clearTimeout(this.wait);clearInterval(this.ping);try{this.ws.close()}catch{}}
}

/** our own relay: the room is in the address, and what is sent is the message itself */
class OwnRelay extends Relay{
  dial(){if(this.dead)return;let w,heard=0;try{w=new WebSocket(this.url+'/room/'+this.topic.slice(4))}catch{return this.again()}this.ws=w;w.binaryType='arraybuffer';const t=setTimeout(()=>w.close(),12000);
    w.onopen=()=>{clearTimeout(t);this.up=true;heard=Date.now();clearInterval(this.ping);this.ping=setInterval(()=>{if(Date.now()-heard>50000)return this.drop(w);if(w.readyState===1)w.send('ping')},20000);this.state()};
    w.onmessage=e=>{heard=Date.now();this.tries=0;if(typeof e.data!=='string')this.got(new Uint8Array(e.data))};
    w.onclose=()=>{clearTimeout(t);this.drop(w)}}
  drop(w){if(this.ws!==w)return;clearInterval(this.ping);this.ws=null;w.onclose=w.onmessage=null;try{w.close()}catch{}const was=this.up;this.up=false;if(was)this.state();this.again()}
  send(bytes){if(this.up&&this.ws?.readyState===1)this.ws.send(bytes)}
}

// ------------------------------------------------------------------ a room for two
let room=null;
const host=()=>{let c='';while(c.length<6)c+=ABC[rand()%ABC.length];enter(c,true)},join=c=>{const s=saved();enter(c,s?.code===c&&s.host,s?.code===c?s:null)};
function enter(code,isHost,old){if(!window.crypto?.subtle||!window.WebSocket){show('mid',el('h2','','NOT HERE'),el('p','','Two-device play needs the game opened from a secure web address (https).'),btn('‹  BACK',pickScreen,'plain'));return}
  if(room)room.close();VS.on=VS.net=true;room=new Room(code,!!isHost,old);room.open()}

class Room{
  constructor(code,isHost,old){Object.assign(this,{code,host:isHost,id:old?.id||rand().toString(36)+rand().toString(36),seq:Date.now(),r:old?.r||0,rd:old?.rd||0,lap:old?.lap||0,seed:old?.seed||0,ph:'lobby',hr:old?.hr||0,lg:old?.lg||0,hits:0,last:null,count:0,ver:0,loaded:false,born:Date.now(),guest:old?.guest||'',score:old?.score||[0,0],counted:old?.counted||0,
    touch:Date.now(),beats:0,them:{id:'',at:0,seq:0,ph:'',r:0,rd:0,hr:0,lg:0,ck:0,k:0,ld:false},view:'',mine:isHost?null:{...opt}});
    if(old?.playing)this.ph='done'; // he reloaded in the middle of a round: what he had stands
    this.relays=[]}
  async open(){this.draw();history.replaceState(null,'','#room='+this.code);this.persist();
    const base=await crypto.subtle.importKey('raw',TE.encode(this.code),'PBKDF2',false,['deriveBits']),bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:TE.encode('derby time showtime'),iterations:120000},base,384));
    this.key=await crypto.subtle.importKey('raw',bits.slice(16),'AES-GCM',false,['encrypt','decrypt']);if(room!==this)return;
    const topic='dts/'+[...bits.slice(0,16)].map(b=>b.toString(16).padStart(2,'0')).join('');
    const hear=b=>this.hear(b),state=()=>{this.draw();this.send()};this.relays=[...(OWN?[new OwnRelay(OWN,topic,hear,state)]:[]),...RELAYS.map(u=>new Relay(u,topic,hear,state))];this.beat=setInterval(()=>this.pulse(),1000);
    this.seen=()=>{if(document.hidden)this.hid=performance.now();else{if(this.hid&&this.ph==='play'&&G.phase!=='over')G.clock=Math.max(0,G.clock-(performance.now()-this.hid)/1000);this.hid=0;this.relays.forEach(r=>r.wake());this.stay();this.send()}};document.addEventListener('visibilitychange',this.seen);
    this.bye=()=>this.say_({x:1});addEventListener('pagehide',this.bye);this.stay();if(this.host)this.fetch()}
  /** once a second. A room where nobody comes speaks less and less, and one where nothing happens for half an hour closes: a forgotten tab must not use up the relay's day */
  pulse(){const n=Date.now(),busy=this.ph==='play'||this.count>0;if(!busy&&n-this.touch>IDLE)return this.expire();
    const wait=busy||this.live()?0:n-Math.max(this.touch,this.them.at),every=wait>6e5?20:wait>9e4?5:1;if(++this.beats%every===0)this.send();this.draw()}
  expire(){K.toMenu();show('mid',el('h2','','THE ROOM HAS CLOSED'),el('p','','Nothing happened here for half an hour.'),btn('HEAD TO HEAD',()=>VS.open(),'gold'),btn('MAIN MENU',()=>VS.shut(),'plain'))}
  /** keep the screen on while the two of them wait and play */
  async stay(){try{if(room===this&&!document.hidden)this.lock=await navigator.wakeLock?.request('screen')}catch{}}
  close(){this.send({x:1});clearInterval(this.beat);document.removeEventListener('visibilitychange',this.seen);removeEventListener('pagehide',this.bye);this.lock?.release?.().catch(()=>{});const R=this.relays;this.relays=[];setTimeout(()=>R.forEach(r=>r.close()),400);save(null);history.replaceState(null,'',location.pathname+location.search);
    if(this.mine){const best=opt.best;Object.assign(opt,this.mine,{best});VS.net=false;K.parks();K.rows();K.load(PARKS[opt.park][0])}}
  persist(){save({code:this.code,host:this.host,id:this.id,r:this.r,rd:this.rd,lap:this.lap,seed:this.seed,hr:this.ph==='play'?G.hr:this.hr,lg:this.ph==='play'?G.long:this.lg,guest:this.guest,playing:this.ph==='play'||this.ph==='done',score:this.score,counted:this.counted})}
  live(){return this.them.at&&Date.now()-this.them.at<GONE}

  // -------------------------------------------------------------- talking
  state(){const p=this.ph==='play',o={i:this.id,n:++this.seq,h:this.host?1:0,ph:this.ph,r:this.r,rd:this.rd,hr:p?G.hr:this.hr,lg:Math.round(p?G.long:this.lg),ck:p?Math.ceil(G.clock):0,k:this.hits,ld:this.loaded?1:0};if(this.last)o.b=this.last;
    if(this.host)Object.assign(o,{g:this.guest,s:[opt.park,K.hourOf(PARKS[opt.park][0]),opt.sky,opt.level,opt.power,opt.len],v:this.ver,sd:this.seed,lp:this.lap,go:this.count>0?Math.round(this.count*1000):0});return o}
  send(x){if(room===this||x)this.say_(x)}
  async say_(x){if(!this.key||!this.relays.length)return;const R=this.relays,o=Object.assign(this.state(),x),iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,TE.encode(JSON.stringify(o)))),m=new Uint8Array(12+c.length);m.set(iv);m.set(c,12);R.forEach(r=>r.send(m))}
  async hear(b){let o;try{o=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12)},this.key,b.slice(12))))}catch{return}
    if(room!==this||!o||o.i===this.id||typeof o.i!=='string'||!!o.h===this.host)return;
    if(this.host){if(this.guest&&o.i!==this.guest){if(this.them.at&&Date.now()-this.them.at<25000&&!this.them.left)return;/* the room is taken */}if(this.guest!==o.i){if(o.x)return;this.guest=o.i;this.them.seq=0;this.them.k=o.k|0;this.persist()}}
    else if(o.g&&o.g!==this.id){if(!this.full&&this.them.id!==o.i||Date.now()-this.born>4000&&!this.live())this.full=true;this.draw();return}
    const T=this.them;if(o.i===T.id&&o.n<=T.seq)return; // the same words by the other relay, or late
    if(o.rd!==T.rd||o.ph!==T.ph)this.touch=Date.now();
    const back=!this.live();if(back)this.touch=Date.now();Object.assign(T,{id:o.i,seq:+o.n||0,at:o.x?0:Date.now(),left:!!o.x,ph:String(o.ph),r:int(o.r,0,1e6),rd:int(o.rd,0,1e6),hr:int(o.hr,0,999),lg:int(o.lg,0,900),ck:int(o.ck,0,999),ld:!!o.ld});this.full=false;
    if(!this.host&&Array.isArray(o.s))this.follow(o);
    const k=int(o.k,0,1e6);if(k>T.k&&o.b&&this.ph==='play'&&T.ph==='play')this.theirs(o.b);T.k=k;
    if(this.host)this.maybe();if(back)this.send();this.settle();this.draw()}
  /** guest: the host's park, time, weather and rules */
  follow(o){const[p,h,w,l,pw,n]=o.s,park=int(p,0,PARKS.length-1);if(this.ver!==o.v||!this.got){this.got=true;this.ver=o.v;Object.assign(opt,{park,hour:int(h,0,3),sky:int(w,0,5),level:int(l,0,3),power:int(pw,1,10),len:int(n,0,LENS.length-1)});if(this.ph==='lobby')this.rd=this.r;this.fetch()}
    if(o.r>this.r&&o.sd!=null&&this.rd>=o.r){this.r=int(o.r,0,1e6);this.seed=o.sd|0;this.lap=int(o.lp,0,99);this.countdown(o.go?o.go/1000:.6)}}
  async fetch(){this.touch=Date.now();this.loaded=false;const t=this.tok=(this.tok||0)+1;try{await K.load(PARKS[opt.park][0])}catch(e){console.error(e);return}if(t===this.tok&&room===this){this.loaded=true;this.send();if(this.host)this.maybe();this.draw()}}
  /** host: both have said yes and both have the park */
  maybe(){if(this.count>0||this.ph==='play'||this.rd<=this.r||this.them.rd<=this.r||!this.loaded||!this.them.ld||!this.live())return;
    const tie=this.r>0&&this.ph==='done'&&this.hr===this.them.hr&&this.them.r===this.r;this.lap=tie?this.lap+1:0;this.r++;this.seed=rand()|0;this.countdown(3.4)}
  countdown(s){this.count=s;this.ph='count';this.hr=this.lg=0;this.view='';K.winner(false);this.send();this.draw()}
  ready(){this.touch=Date.now();K.sound();K.songOn();this.rd=this.r+1;this.persist();this.send();if(this.host)this.maybe();this.draw()}

  // -------------------------------------------------------------- playing
  tick(dt,g){if(this.count>0){const a=Math.ceil(this.count);this.count-=dt;const b=Math.ceil(this.count);if(a!==b&&b>0)K.play('Tick',.6);if(this.count<=0){this.count=0;this.ph='play';this.hits=0;this.last=null;this.view='';hide();K.start(0);this.persist();this.send()}else if(a!==b||!this.view)this.draw()}
    if(this.ph==='play'){g.target=this.them.r===this.r?this.them.hr:0;this.opp(dt)}}
  hit(B,from){this.hits++;const r=v=>Math.round(v*1000)/1000;this.last={f:from.map(r),e:r(B.ev),l:r(B.la),s:r(B.spray),b:r(B.back),d:r(B.side),t:Math.round(B.dist),w:B.splash?1:0};this.persist();this.send()}
  theirs(b){const n=v=>Math.max(-9999,Math.min(9999,+v||0));if(!Array.isArray(b.f)||b.f.length!==3)return;K.ghost(b.f.map(n),{ev:int(b.e,0,140),la:n(b.l),spray:n(b.s),back:n(b.b),side:n(b.d)});K.play('Crack0',.18);
    const o=$('#opp');o.children[3].textContent=b.w?'IN THE WATER':int(b.t,0,900)+' FEET';o.classList.remove('pop');void o.offsetWidth;o.classList.add('pop')}
  opp(){const o=$('#opp'),T=this.them,c=o.children,here=this.live();o.hidden=false;const t=[String(T.r===this.r?T.hr:0),'OPPONENT',!here?(T.left?'LEFT THE GAME':'NO SIGNAL'):T.r!==this.r||T.ph==='count'?'GETTING READY':T.ph==='done'?'FINISHED':clock(T.ck)+' LEFT'];for(let i=0;i<3;i++)if(c[i].textContent!==t[i])c[i].textContent=t[i];o.classList.toggle('lost',!here)}
  done(g){this.touch=Date.now();this.ph='done';this.hr=g.hr;this.lg=g.long;this.doneAt=Date.now();this.persist();this.send();$('#opp').hidden=true;this.view='';this.settle();this.draw()}
  final(){return this.ph==='done'&&(this.them.r===this.r&&this.them.ph==='done'||this.them.r>this.r)}
  settle(){if(!this.final()||this.counted===this.r)return;this.counted=this.r;this.res=[{hr:this.hr,long:this.lg},{hr:this.them.hr,long:this.them.lg}];const d=this.hr-this.them.hr;if(d)this.score[d>0?0:1]++;this.view='';this.persist();if(d>0)K.winner(true);else K.play(d?'Groan':'Horn',d?.7:.4)}

  // -------------------------------------------------------------- what is on the screen between rounds. Drawn again only when something in it changes
  draw(){if(room!==this||this.ph==='play')return;const T=this.them,here=this.live(),up=this.relays.some(r=>r.up),said=this.rd>this.r,quit=btn('MAIN MENU',()=>VS.shut(),'plain');
    const stale=this.ph==='done'&&!this.final()&&!here&&Date.now()-Math.max(T.at,this.doneAt||0)>12000,sig=[this.ph,here,T.left,up,said,T.rd>this.r,this.loaded,T.ld,this.full,this.final(),stale,this.counted,Math.ceil(this.count),this.ph==='done'&&!this.final()?[T.hr,T.ck]:'',this.ver,opt.park,opt.hour,opt.sky,opt.level,opt.power,opt.len,!here&&Date.now()-this.born>9000].join();if(sig===this.view)return;this.view=sig;
    if(this.ph==='count'){show('count',el('p','num',String(Math.max(1,Math.ceil(this.count)))),el('p','',this.lap?'SWING-OFF':'GET SET'));return}
    const line1=!up?'CONNECTING…':here?(T.rd>this.r?'OPPONENT IS READY':this.host||said?'OPPONENT IS HERE':'YOU ARE IN'):T.id?(T.left?'OPPONENT LEFT THE ROOM':'LOOKING FOR YOUR OPPONENT…'):'';
    const again=x=>said?el('p','wait',T.rd>this.r?(T.ld&&this.loaded?'STARTING…':'LOADING THE PARK…'):'WAITING FOR YOUR OPPONENT…'):btn(x,()=>this.ready(),'gold');
    if(this.ph==='done'){
      if(this.final()){const[a,b]=this.res||[{hr:this.hr,long:this.lg},{hr:T.hr,long:T.lg}],d=a.hr-b.hr;show(d>0?'win':'mid',el('h2',d>0?'gold':'',d>0?'YOU WIN':d?'THEY TAKE IT':'ALL SQUARE'),table(['YOU','OPPONENT'],a,b),this.score[0]+this.score[1]>1?el('p','','ROUNDS WON: '+this.score.join(' TO ')):null,!here?el('p','wait',line1):[!said&&T.rd>this.r?el('p','wait',d?'OPPONENT WANTS A REMATCH':'OPPONENT IS READY'):null,again(d?'REMATCH':'SWING-OFF')],quit);return}
      if(stale){show('mid',el('h2','',T.left?'THEY LEFT THE GAME':'LOST THE OTHER PLAYER'),table(['YOU','OPPONENT'],{hr:this.hr,long:this.lg},{hr:T.r===this.r?T.hr:0,long:T.r===this.r?T.lg:0}),el('p','wait','If they come back, the round will finish.'),quit);return}
      show('mid',el('h2','','YOU ARE IN'),table(['YOU','OPPONENT'],{hr:this.hr,long:this.lg},{hr:T.r===this.r?T.hr:0,long:T.r===this.r?T.lg:0}),el('p','wait',here?`THEY HAVE ${clock(T.ck)} LEFT`:'LOOKING FOR YOUR OPPONENT…'),quit);return}
    if(this.full){show('mid',el('h2','','THE ROOM IS FULL'),el('p','','Two people are already playing with this code.'),quit);return}
    const set=[['STADIUM',PARKS[opt.park][1],d=>{const H=K.have();do opt.park=(opt.park+d+PARKS.length)%PARKS.length;while(!H.includes(PARKS[opt.park][0]));opt.hour=null}],['TIME',HOURS[K.hourOf(PARKS[opt.park][0])],d=>opt.hour=(K.hourOf(PARKS[opt.park][0])+d+4)%4],['WEATHER',SKIES[opt.sky],d=>opt.sky=(opt.sky+d+6)%6],['DIFFICULTY',LEVELS[opt.level],d=>opt.level=(opt.level+d+4)%4],['POWER',opt.power+' OF 10',d=>opt.power=(opt.power-1+d+10)%10+1],['ROUND',LENS[opt.len]+' SECONDS',d=>opt.len=(opt.len+d+3)%3]];
    const rows=el('div','set');for(const[n,v,f]of this.host||this.got?set:[]){const r=el('div');r.append(el('span','',n));const turn=d=>{f(d);this.ver++;this.rd=this.r;this.fetch();K.parks();K.rows();this.send();this.draw()};if(this.host){const a=btn('‹',()=>turn(-1)),b=btn('›',()=>turn(1));a.setAttribute('aria-label',n+' down');b.setAttribute('aria-label',n+' up');r.append(a,el('b','',v),b)}else r.append(el('b','',v));rows.append(r)}
    if(this.host&&!here){const url=location.href.split('#')[0]+'#room='+this.code,web=/^https:/.test(url),q=web?qr(url):null,ask=btn(navigator.share?'SEND THE LINK':'COPY THE LINK',async()=>{try{if(navigator.share)await navigator.share({title:'Derby Time',text:'Home run derby, you against me. Room '+this.code,url});else{await navigator.clipboard.writeText(url);ask.textContent='COPIED'}}catch(e){if(e.name==='AbortError')return;const i=el('input','url');i.value=url;i.readOnly=true;ask.replaceWith(i);i.select()}},'gold');
      show('lobby',el('h2','','TWO DEVICES'),line(q,(()=>{const d=el('div','code');d.append(el('i','','ROOM CODE'),el('b','',this.code),el('span','',T.id?line1:up?'WAITING FOR THE OTHER PLAYER…':'CONNECTING…'));return d})()),web?ask:null,el('p','small',web?'On the other phone or computer: scan the square, open the link, or tap HEAD TO HEAD and type the code.':'On the other phone or computer: open the game, tap HEAD TO HEAD and type the code.'),rows,quit);return}
    show('lobby',el('h2','',this.host?'TWO DEVICES':'ROOM '+this.code),el('p','wait',here?line1:!up?'CONNECTING…':T.id?line1:Date.now()-this.born>9000?'NOBODY IS IN THIS ROOM YET. CHECK THE CODE, OR WAIT HERE.':'LOOKING FOR THE ROOM…'),rows,here?(this.loaded?again("I'M READY"):el('p','wait','LOADING THE PARK…')):null,quit)}
}

// ------------------------------------------------------------------ the square to scan: a QR code, byte mode, level L, versions 1 to 5
function qrBits(text){const D=[...TE.encode(text)],CAP=[19,34,55,80,108],EC=[7,10,15,20,26];let v=CAP.findIndex(c=>D.length+2<=c);if(v<0)return null;const n=17+4*(v+1),bits=[],put=(x,k)=>{for(let i=k-1;i>=0;i--)bits.push(x>>i&1)};put(4,4);put(D.length,8);D.forEach(b=>put(b,8));put(0,Math.min(4,CAP[v]*8-bits.length));while(bits.length%8)bits.push(0);
  const W=[];for(let i=0;i<bits.length;i+=8)W.push(parseInt(bits.slice(i,i+8).join(''),2));for(let i=0;W.length<CAP[v];i++)W.push(i&1?17:236);
  const E=[],L=[];for(let i=0,x=1;i<255;i++){E[i]=x;L[x]=i;x<<=1;if(x>255)x^=285}const mul=(a,b)=>a&&b?E[(L[a]+L[b])%255]:0;let g=[1];for(let i=0;i<EC[v];i++){const h=[...g,0];g.forEach((c,j)=>h[j+1]^=mul(c,E[i]));g=h}
  const R=[...W,...Array(EC[v]).fill(0)];for(let i=0;i<W.length;i++){const c=R[i];if(c)g.forEach((q,j)=>R[i+j]^=mul(q,c))}const all=[...W,...R.slice(W.length)].flatMap(b=>[7,6,5,4,3,2,1,0].map(i=>b>>i&1));
  const M=Array.from({length:n},()=>Array(n).fill(null)),set=(y,x,b)=>{if(y>=0&&x>=0&&y<n&&x<n)M[y][x]=b?1:0};
  for(const[a,b]of[[0,0],[0,n-7],[n-7,0]])for(let y=-1;y<8;y++)for(let x=-1;x<8;x++){const r=Math.max(Math.abs(y-3),Math.abs(x-3));set(a+y,b+x,r!==2&&r<4)}
  if(v){const c=n-7;for(let y=-2;y<3;y++)for(let x=-2;x<3;x++)set(c+y,c+x,Math.max(Math.abs(y),Math.abs(x))!==1)}
  for(let i=8;i<n-8;i++)M[6][i]=M[i][6]=i&1?0:1;let f=1<<3,r=f<<10;for(let i=14;i>=10;i--)if(r>>i&1)r^=0x537<<i-10;f=(f<<10|r)^0x5412; // level L, pattern 0
  const F=i=>f>>i&1;for(let i=0;i<15;i++){const y=i<6?i:i<8?i+1:n-15+i,x=i<8?n-1-i:i<9?7:14-i;M[y][8]=F(i);M[8][x]=F(i)}M[n-8][8]=1;
  let k=0,up=true;for(let x=n-1;x>0;x-=2){if(x===6)x--;for(let j=0;j<n;j++){const y=up?n-1-j:j;for(const c of[x,x-1])if(M[y][c]===null)M[y][c]=(all[k++]||0)^((y+c)%2===0?1:0)}up=!up}return M}
function qr(text){const M=qrBits(text);if(!M)return null;const n=M.length+8,c=el('canvas','qr');c.width=c.height=n*6;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n*6,n*6);x.fillStyle='#000';M.forEach((r,i)=>r.forEach((b,j)=>{if(b)x.fillRect((j+4)*6,(i+4)*6,6,6)}));c.setAttribute('role','img');c.setAttribute('aria-label','Square to scan with the other device');return c}
VS.qr=qrBits;VS.room=()=>room;VS.host=host;VS.join=join;
$('#vsGo').onclick=()=>VS.open();addEventListener('hashchange',()=>{const m=/room=([a-z0-9]{6})/i.exec(location.hash);if(m&&m[1].toUpperCase()!==room?.code)VS.link()});
})();

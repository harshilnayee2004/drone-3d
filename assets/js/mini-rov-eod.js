/* MIPL v2 · Mini ROV (EOD robot) flagship page.
   Procedural three.js tracked EOD robot (no model files), night-ops scene, scroll-driven deploy / grab / explode / reassemble.
   Needs: assets/vendor/three.min.js (r147), gsap + ScrollTrigger (loaded by the page), assets/js/v2.js (Lenis + shared UI). */
(function(){
'use strict';
var d=document,W=window,html=d.documentElement,$=function(s,c){return(c||d).querySelector(s)},$$=function(s,c){return Array.prototype.slice.call((c||d).querySelectorAll(s))};
var RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
var MOB=matchMedia('(max-width: 900px)').matches||matchMedia('(pointer: coarse)').matches;
var root=$('.mr'),story=$('.mr-story'),stage=$('.mr-stage'),canvas=$('#mr-gl');
if(!root||!stage)return;
function hasGL(){try{var c=d.createElement('canvas');return !!(W.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){return false}}
var GL=!!W.THREE&&hasGL();
if(!GL)html.classList.add('mr-nogl');
if(RM||!GL)html.classList.add('mr-static');
var hasGsap=!!(W.gsap&&W.ScrollTrigger);
if(hasGsap)gsap.registerPlugin(ScrollTrigger);

/* ---------------- helpers ---------------- */
var clamp=function(v,a,b){return v<a?a:v>b?b:v},lerp=function(a,b,t){return a+(b-a)*t};
function ss(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)}
function eio(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}

/* ---------------- hero intro (text) ---------------- */
function splitLines(el){ // wrap words in masked spans
  var out=[];$$('[data-w]',el).forEach(function(w){var t=w.textContent;w.textContent='';var o=d.createElement('span');o.className='ln';var i=d.createElement('span');i.textContent=t;o.appendChild(i);w.appendChild(o);out.push(i)});return out}
var heroBits=splitLines($('.mr-hero'));
if(hasGsap&&!RM){
  gsap.set(heroBits,{yPercent:115});gsap.set('.mr-hero .fade',{opacity:0,y:18});gsap.set('.mr-hud',{opacity:0});
  var tl=gsap.timeline({delay:.25});
  tl.to(heroBits,{yPercent:0,duration:1.25,stagger:.08,ease:'expo.out'})
    .to('.mr-hero .fade',{opacity:1,y:0,duration:.9,stagger:.08,ease:'expo.out'},'-=.8')
    .to('.mr-hud',{opacity:1,duration:1.2},'-=.6');
}

/* ---------------- scroll progress ---------------- */
var P={t:0,s:0}; // target + smoothed story progress 0..1
if(hasGsap&&!RM&&GL){
  ScrollTrigger.create({trigger:story,start:'top top',end:'bottom bottom',onUpdate:function(st){P.t=st.progress}});
}
var panels=$$('.mr-panel').map(function(el){return{el:el,a:+el.dataset.a,b:+el.dataset.b}});
var legend=$('.mr-legend'),steps=$$('.mr-steps i'),knob=$('.mr-gauge .knob'),hdg=$('#mr-hdg'),phase=$('#mr-phase');
var PH=['Standby','Deploy','Engage','Inside the machine','Mission ready'];

/* ---------------- sound (optional, off by default) ---------------- */
var snd=$('.mr-snd'),AC=null,master=null,pingT=null;
function startSound(){
  var C=W.AudioContext||W.webkitAudioContext;if(!C)return false;
  if(!AC){AC=new C();master=AC.createGain();master.gain.value=0;master.connect(AC.destination);
    // low engine/field rumble: filtered brown noise
    var len=AC.sampleRate*4,buf=AC.createBuffer(1,len,AC.sampleRate),ch=buf.getChannelData(0),last=0;
    for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+.02*w)/1.02;ch[i]=last*3.2}
    var src=AC.createBufferSource();src.buffer=buf;src.loop=true;var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=180;
    var g=AC.createGain();g.gain.value=.55;src.connect(lp);lp.connect(g);g.connect(master);src.start();
    var lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.08;lg.gain.value=140;lfo.connect(lg);lg.connect(lp.frequency);lfo.start();
    // echo for the radio chirp
    var dl=AC.createDelay(2);dl.delayTime.value=.42;var fb=AC.createGain();fb.gain.value=.38;dl.connect(fb);fb.connect(dl);dl.connect(master);master.echo=dl;
  }
  AC.resume();master.gain.cancelScheduledValues(AC.currentTime);master.gain.linearRampToValueAtTime(.35,AC.currentTime+1.2);
  ping();pingT=setInterval(ping,4200);return true;
}
function ping(){if(!AC)return;var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.setValueAtTime(1850,t);o.frequency.setValueAtTime(1250,t+.09);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.05,t+.01);g.gain.setValueAtTime(.05,t+.17);g.gain.linearRampToValueAtTime(0,t+.2);o.connect(g);g.connect(master);g.connect(master.echo);o.start(t);o.stop(t+.25)}
function stopSound(){if(!AC)return;clearInterval(pingT);master.gain.cancelScheduledValues(AC.currentTime);master.gain.linearRampToValueAtTime(0,AC.currentTime+.5);setTimeout(function(){if(snd.getAttribute('aria-pressed')==='false')AC.suspend()},600)}
var SC={ping:0};
if(snd)snd.addEventListener('click',function(){var on=snd.getAttribute('aria-pressed')!=='true';if(on){if(!startSound())return}else stopSound();snd.setAttribute('aria-pressed',on?'true':'false');$('.t',snd).textContent=on?'Sound on':'Sound off'});

if(!GL){ setupSections(); return }

/* =====================================================================
   THREE.JS SCENE · tracked EOD robot in a night-ops setting
   ===================================================================== */
var T=THREE;
var renderer=new T.WebGLRenderer({canvas:canvas,antialias:!MOB,alpha:false,powerPreference:'high-performance'});
var DPR_MAX=MOB?1.25:1.75,dpr=Math.min(W.devicePixelRatio||1,DPR_MAX);
renderer.setPixelRatio(dpr);
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
var lin=function(h){return new T.Color(h).convertSRGBToLinear()};
var scene=new T.Scene();
var BG=lin('#0b0e13');scene.background=BG;scene.fog=new T.Fog(BG.getHex(),9,34);
var camera=new T.PerspectiveCamera(MOB?50:34,1,.05,200);
var U={time:{value:0},scan:{value:0},alert:{value:0}};
var V3=function(x,y,z){return new T.Vector3(x,y,z)};

/* sky dome: dusk gradient with an amber horizon band */
var sky=new T.Mesh(new T.SphereGeometry(90,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{uTime:U.time},
  vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vP;void main(){float h=normalize(vP).y;vec3 top=vec3(.010,.013,.022);vec3 mid=vec3(.035,.04,.055);vec3 hor=vec3(.42,.16,.04);float b=exp(-abs(h-.02)*14.0);vec3 c=mix(mid,top,smoothstep(.0,.5,h));c+=hor*b*.55;c=mix(c,vec3(.02,.018,.016),smoothstep(.0,-.2,h));gl_FragColor=vec4(c,1.0);}'}));
scene.add(sky);

/* lights */
var hemi=new T.HemisphereLight(0x8aa3c2,0x2a1d10,.4);scene.add(hemi);
var key=new T.DirectionalLight(0xffa64a,1.9);key.position.set(-6,3.2,-7);scene.add(key);
var fill=new T.DirectionalLight(0x9ab8ff,.75);fill.position.set(5,6,6);scene.add(fill);
var top=new T.DirectionalLight(0xdfe8ff,.45);top.position.set(0,10,2);scene.add(top);
var headL=new T.PointLight(0xe9f3ff,0,7,1.6);scene.add(headL);
var warnL=new T.PointLight(0xff2a1a,0,9,1.8);scene.add(warnL);
var beaconL=new T.PointLight(0xffa200,0,5,1.8);scene.add(beaconL);

/* materials (hex colours are sRGB, converted to linear) */
function std(c,m,r,o){var x=new T.MeshStandardMaterial(Object.assign({color:lin(c),metalness:m,roughness:r},o||{}));if(o&&o.emissive)x.emissive=lin(o.emissive);return x}
var M={
  body:std('#23262b',.55,.42),body2:std('#17191c',.5,.5),olive:std('#4c5426',.25,.6),amber:std('#ffb000',.2,.4,{emissive:'#3a2200'}),
  rubber:std('#0e0f10',0,.85),pad:std('#1b1c1e',.1,.75),alu:std('#b8bec6',.9,.28),steel:std('#6d737b',.85,.35),
  black:std('#08090a',.6,.3),lens:std('#05070a',.9,.08,{emissive:'#0b2c55'}),red:std('#d8261a',.2,.4,{emissive:'#3a0602'}),
  cable:std('#c46a12',.1,.6),pkg:std('#6b5434',0,.85),tape:std('#c9a21a',.1,.55)
};
var LED=new T.MeshBasicMaterial({color:0xf4fbff});
var SEG=MOB?12:20;
function mesh(g,m,x,y,z,p){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(p)p.add(o);return o}
function box(w,h,l,m,x,y,z,p){return mesh(new T.BoxGeometry(w,h,l),m,x,y,z,p)}
function cylX(r,w,m,x,y,z,p,seg){var o=mesh(new T.CylinderGeometry(r,r,w,seg||SEG),m,x,y,z,p);o.rotation.z=Math.PI/2;return o}
var glowTex=(function(){var c=d.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.22,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})();
function glow(color,s,p,x,y,z){var sp=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:color,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0,fog:false}));sp.scale.set(s,s,s);sp.position.set(x||0,y||0,z||0);p.add(sp);return sp}

/* ---------------- the robot ---------------- */
var robot=new T.Group();scene.add(robot);
var parts=[];
function part(name,parent,pos,off,rot){var g=new T.Group();g.userData.name=name;g.position.fromArray(pos||[0,0,0]);(parent||robot).add(g);var p={g:g,off:V3().fromArray(off),rot:rot||[0,0,0],base:g.position.clone()};parts.push(p);return p}
var dummy=new T.Object3D();

/* stadium path for tracks: centres at z=±L/2, radius R (local y-z plane) */
function stadium(L,R,s){var P=2*L+2*Math.PI*R;s=((s%P)+P)%P;
  if(s<L)return[R,-L/2+s,0];s-=L;var a=s/R;if(s<Math.PI*R)return[R*Math.cos(a),L/2+R*Math.sin(a),a];s-=Math.PI*R;
  if(s<L)return[-R,L/2-s,Math.PI];s-=L;a=s/R;return[-R*Math.cos(a),-L/2-R*Math.sin(a),Math.PI+a]}
function stadiumShape(L,R,inset){var s=new T.Shape(),r=R-inset;s.absarc(L/2,0,R,-Math.PI/2,Math.PI/2,false);s.absarc(-L/2,0,R,Math.PI/2,Math.PI*1.5,false);
  var h=new T.Path();h.absarc(L/2,0,r,-Math.PI/2,Math.PI/2,false);h.absarc(-L/2,0,r,Math.PI/2,Math.PI*1.5,false);s.holes.push(h);return s}
var belts=[];
function track(parent,L,R,width,nPads,x){
  var g=new T.Group();g.position.x=x;parent.add(g);
  var bg=new T.ExtrudeGeometry(stadiumShape(L,R,.028),{depth:width,bevelEnabled:false,curveSegments:SEG});bg.translate(0,0,-width/2);
  var belt=new T.Mesh(bg,M.rubber);belt.rotation.y=Math.PI/2;g.add(belt); // shape x→ -z after rotation; fixed below
  belt.rotation.set(0,-Math.PI/2,0);
  var pads=new T.InstancedMesh(new T.BoxGeometry(width*1.04,.022,.05),M.pad,nPads);g.add(pads);
  var lugs=new T.InstancedMesh(new T.BoxGeometry(width*.9,.016,.016),M.body2,nPads);g.add(lugs);
  var b={g:g,L:L,R:R,n:nPads,pads:pads,lugs:lugs,P:2*L+2*Math.PI*R,off:0};belts.push(b);return b}
function updBelt(b){for(var i=0;i<b.n;i++){var q=stadium(b.L,b.R+.011,b.off+i/b.n*b.P);dummy.position.set(0,q[0],q[1]);dummy.rotation.set(q[2],0,0);dummy.updateMatrix();b.pads.setMatrixAt(i,dummy.matrix);
  var q2=stadium(b.L,b.R+.03,b.off+i/b.n*b.P);dummy.position.set(0,q2[0],q2[1]);dummy.updateMatrix();b.lugs.setMatrixAt(i,dummy.matrix)}
  b.pads.instanceMatrix.needsUpdate=true;b.lugs.instanceMatrix.needsUpdate=true}
var wheels=[],flippers=[];
function wheel(parent,r,w,z,y,sprocket){var g=new T.Group();g.position.set(0,y,z);parent.add(g);
  cylX(r,w,sprocket?M.steel:M.alu,0,0,0,g);cylX(r*.55,w*1.15,M.body2,0,0,0,g,12);
  if(sprocket){for(var k=0;k<10;k++){var t=box(w*1.05,.03,.035,M.steel,0,0,0,g);t.rotation.x=k/10*Math.PI*2;t.translateY(r+.008)}}
  else{for(var k2=0;k2<5;k2++){var sp=box(w*1.1,.014,r*1.4,M.body2,0,0,0,g);sp.rotation.x=k2/5*Math.PI}}
  wheels.push({g:g,r:r});return g}
function driveSide(sx){
  var p=part(sx<0?'drive':'driveR',robot,[0,0,0],[sx*.62,-.06,0],[0,0,sx*.12]);var g=p.g;
  var L=1.0,R=.15,W=.17,x=sx*.42;
  var tb=track(g,L,R,W,MOB?34:46,x);tb.g.position.y=R+.02;
  wheel(tb.g,.13,W*.8,-L/2,0,true); wheel(tb.g,.13,W*.8,L/2,0,false);
  for(var i=0;i<4;i++)wheel(tb.g,.075,W*.7,-.33+i*.22,-.06,false);
  box(.02,.16,L*.92,M.body,x-sx*.1,R+.04,0,g); // inner side plate
  var guard=box(.2,.025,L+.18,M.body2,x,R*2+.055,0,g); // track guard
  box(.012,.02,L*.7,M.amber,x+sx*.1,R*2+.06,0,g);
  // flipper (rear), pivots on the sprocket axle and rises up/back
  var fp=new T.Group();fp.position.set(x+sx*.13,R+.02,-L/2);g.add(fp);
  var fl=new T.Group();fp.add(fl);
  var fb=track(fl,.36,.09,.09,MOB?18:24,0);fb.g.position.z=-.18;
  wheel(fb.g,.085,.07,.18,0,false);wheel(fb.g,.06,.07,-.18,0,false);
  box(.02,.1,.4,M.olive,sx*.055,0,-.18,fl);
  flippers.push({g:fl,s:sx,belt:fb});
  return p}
var dL=driveSide(-1),dR=driveSide(1);

/* chassis + battery */
var pch=part('chassis',robot,[0,0,0],[0,-.12,0]);
(function(g){
  box(.66,.2,1.12,M.body,0,.31,0,g);
  box(.6,.04,1.06,M.body2,0,.43,0,g);
  var nose=box(.62,.16,.12,M.body,0,.3,.6,g);nose.rotation.x=-.35;
  box(.64,.03,.9,M.body2,0,.452,-.02,g);[-1,1].forEach(function(sx){box(.012,.12,.7,M.olive,sx*.332,.3,.05,g)}); // deck + olive side panels
  [-1,1].forEach(function(sx){box(.012,.05,.5,M.amber,sx*.333,.36,.12,g)});
  // round emblem on both sides
  var cv=d.createElement('canvas');cv.width=cv.height=256;var x=cv.getContext('2d');x.fillStyle='#1a1c1f';x.beginPath();x.arc(128,128,124,0,7);x.fill();
  x.strokeStyle='#ffb000';x.lineWidth=10;x.beginPath();x.arc(128,128,112,0,7);x.stroke();x.lineWidth=3;x.beginPath();x.arc(128,128,92,0,7);x.stroke();
  x.fillStyle='#ECEAE4';x.font='700 62px Geist, Arial, sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('MIPL',128,118);
  x.font='500 22px "Geist Mono", monospace';x.fillStyle='#ffb000';x.fillText('MINI ROV',128,166);
  var tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;
  [-1,1].forEach(function(sx){var e=mesh(new T.CircleGeometry(.075,32),new T.MeshStandardMaterial({map:tex,roughness:.5,metalness:.2}),sx*.332,.31,-.2,g);e.rotation.y=sx*Math.PI/2});
  // vents
  for(var i=0;i<6;i++)box(.5,.008,.02,M.black,0,.455,-.42+i*.04,g);
  // cable coils on the rear deck
  for(var k=0;k<3;k++){var c=mesh(new T.TorusGeometry(.1,.018,8,SEG*2),k%2?M.black:M.cable,.16,.48+k*.03,-.36,g);c.rotation.x=Math.PI/2}
})(pch.g);
var pbat=part('battery',pch.g,[0,0,0],[0,0,-.75]);
box(.42,.12,.4,M.black,0,.31,-.3,pbat.g);box(.43,.02,.08,M.amber,0,.31,-.51,pbat.g);

/* front plate: drive cameras + LED lights */
var pfc=part('fcam',robot,[0,0,0],[0,.05,.55]),beams=[],glows=[];
var beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false,uniforms:{uI:{value:0}},
  vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform float uI;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float f=pow(abs(dot(vN,vV)),1.5);float a=pow(vUv.y,1.6);gl_FragColor=vec4(vec3(.85,.93,1.0),a*f*.2*uI);}'});
(function(g){
  box(.5,.09,.03,M.body2,0,.34,.665,g);
  [-.17,.17].forEach(function(x){box(.07,.05,.04,M.black,x,.345,.68,g);var l=mesh(new T.CylinderGeometry(.018,.018,.02,14),M.lens,x,.345,.7,g);l.rotation.x=Math.PI/2});
  [-.29,.29].forEach(function(x){var h=mesh(new T.CylinderGeometry(.035,.035,.04,14),M.alu,x,.345,.675,g);h.rotation.x=Math.PI/2;mesh(new T.CircleGeometry(.028,14),LED,x,.345,.696,g);glows.push(glow(0xeaf6ff,.5,g,x,.345,.71));
    if(!MOB){var bm=mesh(new T.ConeGeometry(.7,4,20,1,true),beamMat,x,.345,2.7,g);bm.rotation.x=-Math.PI/2;beams.push(bm)}});
  box(.06,.03,.03,M.black,0,.36,-.6,g); // rear camera
})(pfc.g);

/* control & comms: radio box + antennas */
var pcm=part('comms',robot,[0,0,0],[-.45,.5,-.35]);
(function(g){
  box(.2,.1,.2,M.body2,-.17,.51,-.36,g);box(.21,.012,.21,M.olive,-.17,.565,-.36,g);
  [-.24,-.1].forEach(function(x,i){mesh(new T.CylinderGeometry(.006,.009,.38+i*.1,6),M.black,x,.75+i*.05,-.42,g);mesh(new T.SphereGeometry(.014,8,6),M.amber,x,.94+i*.1,-.42,g)});
  box(.05,.03,.012,M.red,-.17,.53,-.255,g);
})(pcm.g);

/* camera mast with PTZ head and amber beacon */
var pms=part('mast',robot,[0,0,0],[.35,.55,-.25]),beacon,beaconGlow,ptz;
(function(g){
  mesh(new T.CylinderGeometry(.022,.026,.5,10),M.steel,.2,.7,-.44,g);
  ptz=new T.Group();ptz.position.set(.2,.98,-.44);g.add(ptz);
  box(.13,.08,.1,M.black,0,0,0,ptz);var l=mesh(new T.CylinderGeometry(.028,.03,.04,16),M.lens,0,0,.065,ptz);l.rotation.x=Math.PI/2;
  box(.135,.012,.105,M.amber,0,.046,0,ptz);
  beacon=mesh(new T.CylinderGeometry(.025,.03,.05,12),new T.MeshBasicMaterial({color:0x553300}),.2,1.08,-.44,g);
  beaconGlow=glow(0xffa000,.6,g,.2,1.08,-.44);
})(pms.g);

/* manipulator arm: turret → shoulder → telescopic boom → elbow → forearm → wrist → gripper */
var parm=part('arm',robot,[0,.46,.18],[0,.75,.05]);
var A={L1:.55,L2:.5,tip:.15},J={};
(function(g){
  J.turret=new T.Group();g.add(J.turret);
  mesh(new T.CylinderGeometry(.12,.14,.06,SEG),M.body2,0,.03,0,J.turret);
  box(.16,.12,.14,M.body,0,.11,0,J.turret);cylX(.065,.22,M.steel,0,.15,0,J.turret);
  J.sh=new T.Group();J.sh.position.y=.15;J.turret.add(J.sh);
  box(.085,.085,A.L1,M.body,0,0,A.L1/2,J.sh);box(.09,.015,A.L1*.7,M.amber,0,.05,A.L1*.45,J.sh);
  J.inner=box(.06,.06,1,M.alu,0,0,0,J.sh); // telescopic stage, scaled each frame
  J.hyd=mesh(new T.CylinderGeometry(.018,.018,.34,8),M.alu,0,-.08,.17,J.sh);J.hyd.rotation.x=Math.PI/2;
  J.el=new T.Group();J.sh.add(J.el);
  cylX(.055,.13,M.steel,0,0,0,J.el);
  box(.07,.07,A.L2,M.body,0,0,A.L2/2,J.el);
  var fc=box(.05,.04,.06,M.black,0,.06,A.L2*.7,J.el);var fl=mesh(new T.CylinderGeometry(.013,.013,.02,12),M.lens,0,.06,A.L2*.7+.035,J.el);fl.rotation.x=Math.PI/2; // arm camera
  J.wr=new T.Group();J.wr.position.z=A.L2;J.el.add(J.wr);
  cylX(.045,.11,M.steel,0,0,0,J.wr);
})(parm.g);
var pgr=part('gripper',J.wr,[0,0,0],[0,0,.32]);
(function(g){
  var roll=mesh(new T.CylinderGeometry(.04,.04,.05,14),M.alu,0,0,.04,g);roll.rotation.x=Math.PI/2;
  box(.24,.04,.03,M.body2,0,0,.075,g);
  J.jaw=[];[-1,1].forEach(function(s){var j=new T.Group();g.add(j);box(.018,.05,.13,M.steel,0,0,.15,j);box(.03,.055,.03,M.black,-s*.012,0,.205,j);J.jaw.push({g:j,s:s})});
  var gc=box(.035,.03,.03,M.black,0,.04,.07,g);var gl=mesh(new T.CircleGeometry(.009,10),M.lens,0,.04,.086,g); // gripper camera
  glows.push(glow(0xeaf6ff,.25,g,0,-.035,.09));
})(pgr.g);
parts.forEach(function(p){p.base.copy(p.g.position)});

/* suspicious package */
var pkg=new T.Group();scene.add(pkg);
(function(){box(.2,.15,.24,M.pkg,0,0,0,pkg);box(.205,.03,.245,M.tape,0,.02,0,pkg);box(.03,.155,.245,M.tape,.04,0,0,pkg);
  var w=mesh(new T.TorusGeometry(.05,.005,6,16,Math.PI),M.red,-.06,.08,.06,pkg);w.rotation.y=.6})();
var PKG_POS=V3(0,.075,2.45);

/* label anchors (local to each part group) */
var anchors={drive:[-.5,.2,.25],chassis:[.33,.32,-.2],arm:[0,0,.3],gripper:[0,0,.2],mast:[.2,.98,-.44],comms:[-.17,.62,-.36]};
var anchorParent={arm:function(){return J.sh}};
var labels=$$('.mr-lab').map(function(el){var k=el.dataset.part,p=parts.filter(function(q){return q.g.userData.name===k})[0];return{el:el,p:p,obj:anchorParent[k]?anchorParent[k]():p.g,v:V3().fromArray(anchors[k]||[0,0,0])}});

/* ---------------- environment ---------------- */
var gGeo=new T.PlaneGeometry(120,120,MOB?40:90,MOB?40:90);gGeo.rotateX(-Math.PI/2);
var gp=gGeo.attributes.position;for(var i=0;i<gp.count;i++){var x=gp.getX(i),z=gp.getZ(i),r=Math.sqrt(x*x+z*z);gp.setY(i,r<6?0:(Math.sin(x*.21)*.35+Math.cos(z*.17+x*.05)*.4)*Math.min(1,(r-6)/8))}
gGeo.computeVertexNormals();
var gMat=std('#141413',0,.95);
gMat.onBeforeCompile=function(sh){
  sh.uniforms.uTime=U.time;sh.uniforms.uScan=U.scan;sh.uniforms.uAlert=U.alert;sh.uniforms.uPkg={value:PKG_POS};
  sh.vertexShader='varying vec3 vW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.0)).xyz;');
  sh.fragmentShader='uniform float uTime;uniform float uScan;uniform float uAlert;uniform vec3 uPkg;varying vec3 vW;\nfloat hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n'+sh.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n{float n=hsh(floor(vW.xz*8.0))*.5+hsh(floor(vW.xz*1.3))*.5;diffuseColor.rgb*=.75+n*.45;}')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n{vec2 g=abs(fract(vW.xz*.5)-.5);float l=1.0-smoothstep(.0,.025,min(g.x,g.y));float fade=exp(-length(vW.xz)*.09);totalEmissiveRadiance+=vec3(1.0,.62,.12)*l*.025*fade;'+
   'float d=length(vW.xz-uPkg.xz);float ring=smoothstep(.04,.0,abs(d-.42))+smoothstep(.03,.0,abs(d-.62))*.6;float pulse=.55+.45*sin(uTime*5.0);totalEmissiveRadiance+=vec3(1.0,.1,.05)*ring*uAlert*pulse*1.4;'+
   'float sw=fract(uTime*.35)*9.0;float sr=smoothstep(.12,.0,abs(length(vW.xz-vec2(0.0,uScan))-sw))*(1.0-sw/9.0);totalEmissiveRadiance+=vec3(1.0,.65,.15)*sr*.35;}');
};
var ground=mesh(gGeo,gMat,0,0,0,scene);
// blob shadow under the robot
var shTex=(function(){var c=d.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),gr=x.createRadialGradient(64,64,10,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);return new T.CanvasTexture(c)})();
var blob=mesh(new T.PlaneGeometry(1.6,2),new T.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false}),0,.004,0,scene);blob.rotation.x=-Math.PI/2;
var pblob=mesh(new T.PlaneGeometry(.45,.5),blob.material,0,.003,0,scene);pblob.rotation.x=-Math.PI/2;
// cordon: posts with flashing red lights + barriers + crates
var warn=[];
var postM=std('#202224',.4,.6);
[[1.5,1.8],[1.5,3.2],[.9,3.9]].forEach(function(q){mesh(new T.CylinderGeometry(.03,.04,.7,8),postM,q[0],.35,q[1],scene);box(.07,.05,.07,M.amber,q[0],.6,q[1],scene);
  var lamp=mesh(new T.SphereGeometry(.045,10,8),new T.MeshBasicMaterial({color:0x330000}),q[0],.74,q[1],scene);warn.push({m:lamp,g:glow(0xff2a1a,.9,scene,q[0],.74,q[1]),ph:q[1]>2?0:Math.PI})});
var crateM=std('#3a3f2a',.1,.85),concM=std('#4a4844',0,.95);
for(var c=0;c<(MOB?6:12);c++){var a=c/(MOB?6:12)*Math.PI*2+.4,rr=7+Math.random()*7;var bx=box(1+Math.random()*1.5,.5+Math.random()*1.2,.8+Math.random(),c%3?crateM:concM,Math.cos(a)*rr,.4,Math.sin(a)*rr+1,scene);bx.rotation.y=Math.random()*3}
[-1,1].forEach(function(sx){var jb=box(.25,.42,1.4,concM,sx*2.6,.21,-.2,scene);jb.rotation.y=sx*.25;box(.26,.06,1.41,M.amber,sx*2.6,.3,-.2,scene).rotation.y=sx*.25});

// dust (GPU-animated points)
function pts(n,box3,size,col,rise,alpha){
  var g=new T.BufferGeometry(),p=new Float32Array(n*3),s=new Float32Array(n);
  for(var i=0;i<n;i++){p[i*3]=(Math.random()-.5)*box3[0];p[i*3+1]=Math.random()*box3[1];p[i*3+2]=(Math.random()-.5)*box3[2];s[i]=Math.random()}
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('seed',new T.BufferAttribute(s,1));
  var m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:U.time,uSize:{value:size*dpr},uH:{value:box3[1]},uBase:{value:V3()},uRise:{value:rise},uO:{value:alpha},uC:{value:new T.Color(col)}},
    vertexShader:'attribute float seed;uniform float uTime;uniform float uSize;uniform float uH;uniform vec3 uBase;uniform float uRise;varying float vA;void main(){vec3 p=position;float sp=uRise*(.4+seed);float y=mod(p.y+uTime*sp,uH);p.y=y;p.x+=sin(uTime*(.2+seed*.3)+seed*30.0)*.4+uTime*.08;p.x=mod(p.x+20.0,40.0)-20.0;p.z+=cos(uTime*(.15+seed*.3)+seed*20.0)*.3;p+=uBase;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=uSize*(.4+seed)*(6.0/-mv.z);vA=smoothstep(30.0,1.0,-mv.z)*smoothstep(.0,.12,y/uH)*smoothstep(1.0,.75,y/uH);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uO;uniform vec3 uC;varying float vA;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,r);gl_FragColor=vec4(uC,a*vA*uO);}'});
  var o=new T.Points(g,m);o.frustumCulled=false;scene.add(o);return o}
var dust=pts(MOB?600:1800,[40,5,40],2.4,0xffc98a,.05,.55);
var kickD=pts(MOB?80:220,[1.4,.8,1.2],5,0xd9b58a,.35,0);

/* ---------------- sizing + adaptive quality ---------------- */
var vw=1,vh=1;
function resize(){vw=stage.clientWidth;vh=stage.clientHeight;renderer.setSize(vw,vh,false);camera.aspect=vw/vh;camera.updateProjectionMatrix()}
resize();addEventListener('resize',resize);
var ft=[],lastQ=0;function adapt(dt,now){ft.push(dt);if(ft.length>90)ft.shift();if(now-lastQ<2500||ft.length<90)return;var avg=ft.reduce(function(a,b){return a+b},0)/ft.length;
  if(avg>22&&dpr>.9){dpr=Math.max(.85,dpr-.25);renderer.setPixelRatio(dpr);resize();lastQ=now}else if(avg<12&&dpr<Math.min(W.devicePixelRatio||1,DPR_MAX)){dpr=Math.min(DPR_MAX,dpr+.25);renderer.setPixelRatio(dpr);resize();lastQ=now}}

/* ---------------- input / visibility ---------------- */
var mouse={x:0,y:0,tx:0,ty:0};
if(!MOB)addEventListener('pointermove',function(e){mouse.tx=e.clientX/innerWidth*2-1;mouse.ty=e.clientY/innerHeight*2-1},{passive:true});
var visible=true,tabOn=!d.hidden;
if('IntersectionObserver' in W)new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible)kick()},{rootMargin:'100px'}).observe(stage);
d.addEventListener('visibilitychange',function(){tabOn=!d.hidden;if(tabOn)kick()});

/* ---------------- choreography ---------------- */
function keys(K,p){for(var i=0;i<K.length-1;i++){if(p<=K[i+1].p){var a=K[i],b=K[i+1],t=ss(a.p,b.p,p),o={};for(var k in a)o[k]=lerp(a[k],b[k],t);return o}}return K[K.length-1]}
// camera: azimuth, elevation, radius, screen shift, target y / z offset
var CAM=[{p:0,az:-.8,el:.2,rad:4.4,sh:-.24,ty:.45,tz:.1},{p:.08,az:-.8,el:.2,rad:4.4,sh:-.24,ty:.45,tz:.1},{p:.27,az:-1.5,el:.1,rad:3.3,sh:-.1,ty:.36,tz:.2},
  {p:.36,az:-.6,el:.3,rad:3.4,sh:-.16,ty:.36,tz:.55},{p:.5,az:-.4,el:.26,rad:3.3,sh:-.16,ty:.42,tz:.45},{p:.6,az:.7,el:.42,rad:4.9,sh:0,ty:.55,tz:.1},
  {p:.72,az:.85,el:.4,rad:4.9,sh:0,ty:.55,tz:.1},{p:.85,az:.25,el:.2,rad:3.8,sh:0,ty:.48,tz:.1},{p:1,az:-.95,el:.16,rad:3.9,sh:-.08,ty:.5,tz:.1}];
// robot travel along +z and flipper angle
var ROB=[{p:0,z:-1.3,fl:.65},{p:.1,z:-1.3,fl:.65},{p:.27,z:1.4,fl:.12},{p:.33,z:1.4,fl:.9},{p:.5,z:1.4,fl:.9},{p:.86,z:1.4,fl:.6},{p:1,z:1.4,fl:.75}];
function ik(dz,dy,L1,L2){var r=Math.min(Math.sqrt(dz*dz+dy*dy),L1+L2-1e-3),c=clamp((r*r-L1*L1-L2*L2)/(2*L1*L2),-1,1),e=-Math.acos(c),a1=Math.atan2(dy,dz)-Math.atan2(L2*Math.sin(e),L1+L2*Math.cos(e));return{a1:a1,e:e}}
var SHY=.46+.15; // shoulder height above ground
function poseTo(dz,dy,ext,g){var s=ik(dz,dy,A.L1+ext,A.L2);return{a1:s.a1,e:s.e,w:g-(s.a1+s.e),ext:ext}}
var P_READY={a1:1.1,e:-1.75,w:.45,ext:.08};
var P_REACH=poseTo(PKG_POS.z-(1.4+.18),PKG_POS.y+.2-SHY,.24,-Math.PI/2);
var P_LIFT=poseTo(.62,.32,.18,-Math.PI/2);
var P_SHOW=poseTo(.72,.62,.22,-Math.PI/2);
function mix(a,b,t){return{a1:lerp(a.a1,b.a1,t),e:lerp(a.e,b.e,t),w:lerp(a.w,b.w,t),ext:lerp(a.ext,b.ext,t)}}
function armPose(p,t){var q;
  if(p<.3)q=P_READY;else if(p<.4)q=mix(P_READY,P_REACH,eio(ss(.3,.4,p)));else if(p<.43)q=P_REACH;else if(p<.5)q=mix(P_REACH,P_LIFT,eio(ss(.43,.5,p)));else if(p<.86)q=P_LIFT;else q=mix(P_LIFT,P_SHOW,eio(ss(.86,.97,p)));
  var idle=p<.3?Math.sin(t*.8)*.04:0;return{a1:q.a1+idle,e:q.e-idle*.6,w:q.w,ext:q.ext}}
function gripOpen(p){return p<.3?.35:p<.4?lerp(.35,1,ss(.3,.37,p)):p<.43?1-ss(.4,.43,p):0}

/* ---------------- frame ---------------- */
var clock=new T.Clock(),raf=0,tmp=V3(),tmp2=V3(),look=V3(),lastPhase=-1,lastZ=null,heldAt=V3();
var tgt=$('.mr-target'),reti=$('.mr-reti');
function kick(){if(!raf&&!RM)raf=requestAnimationFrame(frame)}
function frame(now){
  raf=0;var dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;U.time.value=t;adapt(dt*1000,now||0);
  P.s+=(P.t-P.s)*Math.min(1,dt*5.5);var p=RM?0:P.s;
  mouse.x+=(mouse.tx-mouse.x)*.06;mouse.y+=(mouse.ty-mouse.y)*.06;
  var ex=ss(.52,.62,p)*(1-ss(.72,.84,p));
  // robot travel + tracks
  var R=keys(ROB,p);robot.position.set(0,0,R.z);robot.rotation.set(0,0,0);
  if(lastZ===null)lastZ=R.z;var dz=R.z-lastZ;lastZ=R.z;var vel=dt>0?Math.abs(dz)/dt:0;
  belts.forEach(function(b){b.off+=dz;updBelt(b)});wheels.forEach(function(w){w.g.rotation.x+=dz/w.r});
  robot.position.y=Math.sin(t*9)*.002*Math.min(1,vel); // engine judder while driving
  flippers.forEach(function(f){f.g.rotation.x=R.fl+Math.sin(t*.9)*.03});
  // arm
  var q=armPose(p,t);J.sh.rotation.x=-q.a1;J.el.position.z=A.L1+q.ext;J.el.rotation.x=-q.e;J.wr.rotation.x=-q.w;
  J.inner.scale.set(1,1,.3+q.ext);J.inner.position.z=A.L1-.15+(.3+q.ext)/2-.15;J.turret.rotation.y=p<.3?Math.sin(t*.35)*.18:0;
  var go=gripOpen(p);J.jaw.forEach(function(j){j.g.position.x=j.s*(.105+go*.08)});
  if(ptz)ptz.rotation.y=Math.sin(t*.4)*.6;
  // explode
  parts.forEach(function(pp,i){var e=eio(clamp(ex*1.15-i*.015,0,1));pp.g.position.copy(pp.base).addScaledVector(pp.off,e);pp.g.rotation.set(pp.rot[0]*e,pp.rot[1]*e,pp.rot[2]*e)});
  scene.updateMatrixWorld();
  // package: on the ground until gripped, then carried by the gripper
  if(p>=.415){tmp.set(0,0,.2);pgr.g.localToWorld(tmp);pkg.position.set(tmp.x,tmp.y-.0,tmp.z)}else pkg.position.copy(PKG_POS);
  pblob.position.set(pkg.position.x,.003,pkg.position.z);pblob.material.opacity=1;
  blob.position.set(0,.004,R.z);
  // lights + warnings
  var alert=ss(.12,.25,p)*(1-ss(.5,.58,p));U.alert.value=alert;U.scan.value=R.z;
  var fl=(Math.sin(t*6)>0?1:.08);warn.forEach(function(w,i){var on=Math.sin(t*5+w.ph)>.2?1:.1;w.g.material.opacity=on*(.35+alert*.65);w.m.material.color.setRGB(.25+on*.75,on*.08,on*.05)});
  warnL.position.set(0,.9,2.5);warnL.intensity=alert*(Math.sin(t*5)>.2?2.2:.3);
  var bc=.5+.5*Math.sin(t*7);beaconGlow.material.opacity=.3+bc*.7;beacon.material.color.setRGB(.6+bc*.4,.35+bc*.3,0);
  beacon.getWorldPosition(tmp);beaconL.position.copy(tmp);beaconL.intensity=bc*1.4;
  var li=ss(.08,.2,p)*.9+.1;beamMat.uniforms.uI.value=li*(1-ex);glows.forEach(function(g){g.material.opacity=.2+li*.8});
  tmp.set(0,.35,R.z+1);headL.position.copy(tmp);headL.intensity=li*1.6;
  // dust kicked by the tracks
  kickD.material.uniforms.uO.value=Math.min(.9,vel*.9);kickD.material.uniforms.uBase.value.set(0,0,R.z-.5);
  dust.material.uniforms.uBase.value.set(0,0,R.z);
  // camera rig
  var C=keys(CAM,p),az=C.az+mouse.x*.35+(p<.08?Math.sin(t*.12)*.25:0),el=clamp(C.el+mouse.y*.08,.03,.9),rad=C.rad*(MOB?(vw<vh?1.45:1.1):1);
  look.set(0,C.ty+(MOB?-.05-.55*(1-ss(.08,.2,p))-.25*ss(.86,1,p):0),R.z+C.tz);
  camera.position.set(look.x+Math.sin(az)*Math.cos(el)*rad,look.y+Math.sin(el)*rad,look.z+Math.cos(az)*Math.cos(el)*rad);
  camera.lookAt(look);
  var sh=MOB?0:C.sh;if(sh!==camera.__sh){camera.__sh=sh;if(sh)camera.setViewOffset(vw,vh,sh*vw,0,vw,vh);else camera.clearViewOffset()}
  if(camera.view&&camera.view.enabled&&(camera.view.fullWidth!==vw||camera.view.fullHeight!==vh)){camera.setViewOffset(vw,vh,sh*vw,0,vw,vh)}
  renderer.render(scene,camera);
  ui(p,ex,alert);
  if(visible&&tabOn)kick();
}
function proj(v){tmp2.copy(v).project(camera);return{x:(tmp2.x*.5+.5)*vw,y:(-tmp2.y*.5+.5)*vh,ok:tmp2.z<1}}
function ui(p,ex,alert){
  panels.forEach(function(q){var o=ss(q.a,q.a+.04,p)*(1-ss(q.b-.04,q.b,p));if(q.a<=0)o=1-ss(q.b-.04,q.b,p);q.el.style.opacity=o.toFixed(3);q.el.style.transform='translate3d(0,'+((1-o)*(p>q.b-.04?-30:30)).toFixed(1)+'px,0)';q.el.style.visibility=o<.01?'hidden':'visible'});
  var vis=ss(.56,.62,p)*(1-ss(.7,.74,p));
  var cx=proj(robot.position).x;
  labels.forEach(function(l,i){
    tmp.copy(l.v);l.obj.localToWorld(tmp);var s=proj(tmp),o=clamp(vis*1.4-i*.06,0,1)*(s.ok?1:0);
    l.el.style.transform='translate3d('+s.x.toFixed(1)+'px,'+s.y.toFixed(1)+'px,0)';l.el.style.opacity=o.toFixed(3);
    var left=MOB?s.x>vw*.5:(l.el.dataset.side?l.el.dataset.side==='l':s.x<cx);if(left!==l.left){l.left=left;l.el.classList.toggle('l',left);var dn=l.el.dataset.dn?l.el.dataset.dn==='1':i%2===1;
      l.el.style.setProperty('--a',left?(dn?'152deg':'-152deg'):(dn?'28deg':'-28deg'));l.el.style.setProperty('--cy',dn?'-4px':'-62px')}
  });
  if(legend){legend.style.opacity=(MOB?vis:0).toFixed(3);legend.style.visibility=MOB&&vis>.01?'visible':'hidden'}
  // threat box that tracks the package
  if(tgt){var to=ss(.12,.2,p)*(1-ss(.46,.52,p));tgt.style.opacity=to.toFixed(3);tgt.style.visibility=to>.01?'visible':'hidden';
    if(to>.01){var a=proj(tmp.set(pkg.position.x-.16,pkg.position.y+.12,pkg.position.z)),b=proj(tmp.set(pkg.position.x+.16,pkg.position.y-.1,pkg.position.z));
      var w=Math.max(46,Math.abs(b.x-a.x)),h=Math.max(36,Math.abs(b.y-a.y));tgt.style.transform='translate3d('+((a.x+b.x)/2-w/2).toFixed(1)+'px,'+((a.y+b.y)/2-h/2).toFixed(1)+'px,0)';tgt.style.width=w+'px';tgt.style.height=h+'px';
      tgt.classList.toggle('lock',p>.38)}}
  if(knob)knob.style.top=(clamp(p/.9,0,1)*100).toFixed(2)+'%';
  if(hdg){var deg=(((Math.atan2(camera.position.x-robot.position.x,camera.position.z-robot.position.z)*180/Math.PI)%360)+360)%360;hdg.textContent=('00'+Math.round(deg)).slice(-3)+'°'}
  var ph=p<.1?0:p<.29?1:p<.52?2:p<.86?3:4;if(ph!==lastPhase){lastPhase=ph;steps.forEach(function(s,i){s.classList.toggle('on',i<=ph)});if(phase)phase.textContent=PH[ph];html.classList.toggle('mr-armed',ph===2)}
}
W.MR_QA={set:function(v){P.t=P.s=v},state:function(){return{p:P.s,dpr:dpr,calls:renderer.info.render.calls,tris:renderer.info.render.triangles}}};

if(RM){frame(0);addEventListener('resize',function(){frame(0)})}else kick();
setupSections();

/* =====================================================================
   CONTENT SECTIONS
   ===================================================================== */
function setupSections(){
  if(!hasGsap||RM)return;
  // horizontal mission track (desktop only)
  var track=$('.mr-track'),sec=$('.mr-missions');
  ScrollTrigger.matchMedia({'(min-width: 901px)':function(){
    if(!track)return;
    var dist=function(){return Math.max(0,track.scrollWidth-innerWidth)};
    var tw=gsap.to(track,{x:function(){return -dist()},ease:'none',scrollTrigger:{trigger:sec,start:'top top',end:function(){return '+='+dist()},pin:true,scrub:.6,invalidateOnRefresh:true,anticipatePin:1}});
    $$('.mr-mis img',track).forEach(function(im){gsap.fromTo(im,{xPercent:-8},{xPercent:8,ease:'none',scrollTrigger:{trigger:im.parentNode,containerAnimation:tw,start:'left right',end:'right left',scrub:true}})});
  }});
  // capability cards spotlight
  $$('.mr-cap').forEach(function(c){c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')})});
  // spec rows reveal
  gsap.from('.mr-spec tbody tr',{opacity:0,y:20,duration:.8,stagger:.05,ease:'expo.out',scrollTrigger:{trigger:'.mr-spec',start:'top 85%'}});
  addEventListener('load',function(){ScrollTrigger.refresh()});
}
})();

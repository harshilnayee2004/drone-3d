/* MIPL v2 · Mini ROV flagship page.
   Procedural three.js Mini ROV (no model files), underwater scene, scroll-driven dive / explode / reassemble.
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
var PH=['Surface run','The dive','Inside the machine','Mission ready'];

/* ---------------- sound (optional, off by default) ---------------- */
var snd=$('.mr-snd'),AC=null,master=null,pingT=null;
function startSound(){
  var C=W.AudioContext||W.webkitAudioContext;if(!C)return false;
  if(!AC){AC=new C();master=AC.createGain();master.gain.value=0;master.connect(AC.destination);
    // low underwater rumble: filtered brown noise
    var len=AC.sampleRate*4,buf=AC.createBuffer(1,len,AC.sampleRate),ch=buf.getChannelData(0),last=0;
    for(var i=0;i<len;i++){var w=Math.random()*2-1;last=(last+.02*w)/1.02;ch[i]=last*3.2}
    var src=AC.createBufferSource();src.buffer=buf;src.loop=true;var lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=320;
    var g=AC.createGain();g.gain.value=.55;src.connect(lp);lp.connect(g);g.connect(master);src.start();
    var lfo=AC.createOscillator(),lg=AC.createGain();lfo.frequency.value=.08;lg.gain.value=140;lfo.connect(lg);lg.connect(lp.frequency);lfo.start();
    // echo for sonar ping
    var dl=AC.createDelay(2);dl.delayTime.value=.42;var fb=AC.createGain();fb.gain.value=.38;dl.connect(fb);fb.connect(dl);dl.connect(master);master.echo=dl;
  }
  AC.resume();master.gain.cancelScheduledValues(AC.currentTime);master.gain.linearRampToValueAtTime(.35,AC.currentTime+1.2);
  ping();pingT=setInterval(ping,4200);return true;
}
function ping(){if(!AC)return;var t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.setValueAtTime(1480,t);o.frequency.exponentialRampToValueAtTime(1180,t+1.1);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+1.3);o.connect(g);g.connect(master);g.connect(master.echo);o.start(t);o.stop(t+1.4);SC.ping=1}
function stopSound(){if(!AC)return;clearInterval(pingT);master.gain.cancelScheduledValues(AC.currentTime);master.gain.linearRampToValueAtTime(0,AC.currentTime+.5);setTimeout(function(){if(snd.getAttribute('aria-pressed')==='false')AC.suspend()},600)}
var SC={ping:0};
if(snd)snd.addEventListener('click',function(){var on=snd.getAttribute('aria-pressed')!=='true';if(on){if(!startSound())return}else stopSound();snd.setAttribute('aria-pressed',on?'true':'false');$('.t',snd).textContent=on?'Sound on':'Sound off'});

if(!GL){ setupSections(); return }

/* =====================================================================
   THREE.JS SCENE
   ===================================================================== */
var T=THREE;
var renderer=new T.WebGLRenderer({canvas:canvas,antialias:!MOB,alpha:false,powerPreference:'high-performance'});
var DPR_MAX=MOB?1.25:1.75,dpr=Math.min(W.devicePixelRatio||1,DPR_MAX);
renderer.setPixelRatio(dpr);
renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
var scene=new T.Scene();
var C_TOP=new T.Color('#0a5f86').convertSRGBToLinear(),C_DEEP=new T.Color('#01070e').convertSRGBToLinear(),bg=C_TOP.clone();
scene.background=bg;scene.fog=new T.FogExp2(bg.getHex(),.045);
var camera=new T.PerspectiveCamera(MOB?52:38,1,.1,200);
var U={time:{value:0},caus:{value:1}}; // shared uniforms

/* caustics injected into standard materials */
var CAUS='float mrCaus(vec2 p,float t){vec2 i=p;float c=1.0;float inten=.005;for(int n=0;n<4;n++){float tt=t*(1.0-(3.5/float(n+1)));i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));c+=1.0/length(vec2(p.x/(sin(i.x+tt)/inten),p.y/(cos(i.y+tt)/inten)));}c/=4.0;c=1.17-pow(c,1.4);return pow(abs(c),8.0);}\n';
function caustic(mat,k,scale){
  mat.onBeforeCompile=function(sh){
    sh.uniforms.uTime=U.time;sh.uniforms.uCaus=U.caus;
    sh.vertexShader='varying vec3 vMrW;\n'+sh.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvMrW=(modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader='uniform float uTime;uniform float uCaus;varying vec3 vMrW;\n'+CAUS+sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n{vec2 cp=mod(vMrW.xz*'+scale.toFixed(2)+'+vec2(0.0,vMrW.y*.15),6.28318)-250.0;float cc=mrCaus(cp,uTime*.45+23.0);float up=clamp(normal.y*.5+.6,0.0,1.0);totalEmissiveRadiance+=vec3(.35,.78,1.0)*cc*'+k.toFixed(2)+'*uCaus*up;}');
  };
  mat.customProgramCacheKey=function(){return 'mrc'+k+scale};
  return mat;
}

/* lights */
var hemi=new T.HemisphereLight(0x9ad8ff,0x061726,1.1);scene.add(hemi);
var sun=new T.DirectionalLight(0xbfefff,1.6);sun.position.set(3,12,4);scene.add(sun);
var rim=new T.DirectionalLight(0x5843cb,1.2);rim.position.set(-6,-2,-5);scene.add(rim);
var front=new T.PointLight(0x9fe9ff,0,14,1.6);scene.add(front);

/* ---------------- materials ---------------- */
var M={
  frame:caustic(new T.MeshStandardMaterial({color:0x2b2f8f,metalness:.55,roughness:.38}),.35,.9),
  float:caustic(new T.MeshStandardMaterial({color:0xffbf00,metalness:.05,roughness:.38}),.22,.9),
  dark:new T.MeshStandardMaterial({color:0x15171d,metalness:.6,roughness:.42}),
  alu:caustic(new T.MeshStandardMaterial({color:0xb9c2cc,metalness:.9,roughness:.28}),.3,.9),
  red:new T.MeshStandardMaterial({color:0xdd2a1b,metalness:.3,roughness:.4,emissive:0x2a0402}),
  prop:new T.MeshStandardMaterial({color:0xe8e6e0,metalness:.3,roughness:.35,side:T.DoubleSide}),
  glass:new T.MeshStandardMaterial({color:0xcfeeff,metalness:.1,roughness:.04,transparent:true,opacity:.22,depthWrite:false}),
  lens:new T.MeshStandardMaterial({color:0x05070a,metalness:.9,roughness:.1,emissive:0x0a3d6e,emissiveIntensity:1}),
  led:new T.MeshBasicMaterial({color:0xe8fbff}),
  tether:new T.MeshStandardMaterial({color:0xf08a1c,metalness:.1,roughness:.55}),
  sonar:new T.MeshStandardMaterial({color:0x22252d,metalness:.4,roughness:.5,emissive:0x061a26})
};
Object.keys(M).forEach(function(k){var m=M[k];if(m.color)m.color.convertSRGBToLinear();if(m.emissive)m.emissive.convertSRGBToLinear()});
var SEG=MOB?14:24;
function mesh(g,m,x,y,z,p){var o=new T.Mesh(g,m);o.position.set(x||0,y||0,z||0);if(p)p.add(o);return o}
function bar(a,b,r,m,p){ // cylinder between two points
  var A=new T.Vector3().fromArray(a),B=new T.Vector3().fromArray(b),L=A.distanceTo(B);
  var o=new T.Mesh(new T.CylinderGeometry(r,r,L,8),m);o.position.copy(A).add(B).multiplyScalar(.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.clone().sub(A).normalize());p.add(o);return o}

/* ---------------- the Mini ROV (built from primitives) ---------------- */
var rov=new T.Group();scene.add(rov);
var parts=[]; // {g, off(explode offset), rot, label}
function part(name,off,rot){var g=new T.Group();g.userData.name=name;rov.add(g);var p={g:g,off:new T.Vector3().fromArray(off),rot:rot||[0,0,0],base:new T.Vector3()};parts.push(p);return p}

// 1) frame + pressure hull
var pf=part('frame',[0,-.55,0],[0,0,0]);
(function(g){
  var R=.045,xs=[-.92,.92];
  xs.forEach(function(x){
    bar([x,-.6,-1.15],[x,-.6,1.15],R,M.frame,g); bar([x,.32,-1.05],[x,.32,1.05],R,M.frame,g);
    bar([x,-.6,1.15],[x,.32,1.05],R,M.frame,g); bar([x,-.6,-1.15],[x,.32,-1.05],R,M.frame,g);
    bar([x,-.6,0],[x,.32,0],R*.8,M.frame,g); bar([x,-.6,.55],[x,.32,-.55],R*.6,M.frame,g);
    var sk=mesh(new T.CylinderGeometry(.06,.06,2.5,10),M.dark,x,-.7,0,g);sk.rotation.x=Math.PI/2; // skid
    mesh(new T.BoxGeometry(.03,.09,.9),M.red,x*1.03,.18,0,g); // red side stripe
  });
  [-1.1,1.1].forEach(function(z){bar([-.92,-.6,z],[.92,-.6,z],R,M.frame,g);bar([-.92,.32,z*.95],[.92,.32,z*.95],R,M.frame,g)});
  var hull=mesh(new T.CylinderGeometry(.27,.27,1.7,SEG),M.alu,0,-.18,-.05,g);hull.rotation.x=Math.PI/2;
  [-.9,.8].forEach(function(z){var c=mesh(new T.CylinderGeometry(.31,.31,.09,SEG),M.dark,0,-.18,z,g);c.rotation.x=Math.PI/2});
  for(var i=0;i<5;i++){var r=mesh(new T.TorusGeometry(.275,.012,6,SEG),M.dark,0,-.18,-.6+i*.28,g)}
  bar([-.92,-.18,0],[-.27,-.18,0],.03,M.frame,g);bar([.92,-.18,0],[.27,-.18,0],.03,M.frame,g);
})(pf.g);

// 2) buoyancy module (yellow syntactic float) with branding
var pb=part('buoy',[0,1.2,0],[0,0,.06]);
(function(g){
  var w=1.95,l=2.35,s=new T.Shape(),r=.22;
  s.moveTo(-w/2+r,-l/2);s.lineTo(w/2-r,-l/2);s.quadraticCurveTo(w/2,-l/2,w/2,-l/2+r);s.lineTo(w/2,l/2-r);s.quadraticCurveTo(w/2,l/2,w/2-r,l/2);
  s.lineTo(-w/2+r,l/2);s.quadraticCurveTo(-w/2,l/2,-w/2,l/2-r);s.lineTo(-w/2,-l/2+r);s.quadraticCurveTo(-w/2,-l/2,-w/2+r,-l/2);
  var hole=new T.Path();hole.absarc(-.5,0,.17,0,Math.PI*2,true);s.holes.push(hole);var h2=new T.Path();h2.absarc(.5,0,.17,0,Math.PI*2,true);s.holes.push(h2);
  var geo=new T.ExtrudeGeometry(s,{depth:.32,bevelEnabled:true,bevelThickness:.07,bevelSize:.07,bevelSegments:MOB?2:4,curveSegments:MOB?6:10});
  geo.rotateX(-Math.PI/2);var f=mesh(geo,M.float,0,.4,0,g);
  // red stripe + label decal
  mesh(new T.BoxGeometry(1.98,.05,.12),M.red,0,.62,1.1,g);
  var cv=d.createElement('canvas');cv.width=512;cv.height=128;var x=cv.getContext('2d');x.fillStyle='#0b0b0e';x.font='600 64px Geist, Arial, sans-serif';x.textBaseline='middle';x.fillText('MIPL',18,64);
  x.font='500 30px "Geist Mono", monospace';x.fillText('MINI ROV',210,68);x.fillStyle='#dd2a1b';x.fillRect(190,40,6,52);
  var tex=new T.CanvasTexture(cv);tex.encoding=T.sRGBEncoding;tex.anisotropy=4;
  [1,-1].forEach(function(sx){var pl=mesh(new T.PlaneGeometry(1.1,.275),new T.MeshStandardMaterial({map:tex,transparent:true,roughness:.5}),sx*1.025,.6,0,g);pl.rotation.y=sx*Math.PI/2});
})(pb.g);

// 3) thrusters: 4 vectored horizontal + 2 vertical, each with a spinning prop
var props=[];
function thruster(p,pos,dir){
  var g=new T.Group();g.position.fromArray(pos);p.g.add(g);
  var a=new T.Group();g.add(a);a.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3().fromArray(dir).normalize());
  var duct=new T.Mesh(new T.CylinderGeometry(.2,.2,.32,SEG,1,true),M.dark);duct.material.side=T.DoubleSide;a.add(duct);
  var lip=new T.Mesh(new T.TorusGeometry(.2,.022,8,SEG),M.red);lip.rotation.x=Math.PI/2;lip.position.y=.16;a.add(lip);
  var lip2=lip.clone();lip2.material=M.dark;lip2.position.y=-.16;a.add(lip2);
  var motor=new T.Mesh(new T.CylinderGeometry(.075,.06,.34,12),M.alu);motor.position.y=-.06;a.add(motor);
  var cone=new T.Mesh(new T.ConeGeometry(.075,.1,12),M.alu);cone.position.y=.16;a.add(cone);
  for(var k=0;k<4;k++){var st=new T.Mesh(new T.BoxGeometry(.008,.02,.19),M.dark);st.rotation.y=k*Math.PI/2+Math.PI/4;st.position.y=-.14;st.translateZ(.1);a.add(st)}
  var pr=new T.Group();pr.position.y=.06;a.add(pr);
  for(var b=0;b<4;b++){var bl=new T.Mesh(new T.BoxGeometry(.16,.008,.07),M.prop);bl.position.x=.095;bl.rotation.x=.55;var hb=new T.Group();hb.rotation.y=b*Math.PI/2;hb.add(bl);pr.add(hb)}
  props.push({g:pr,s:(props.length%2?1:-1)*(1+Math.random()*.2)});
  return g;
}
var thr=[];
[[-1,1],[1,1],[-1,-1],[1,-1]].forEach(function(c,i){
  var p=part('thr'+i,[c[0]*1.05,-.15,c[1]*.9],[0,c[0]*.5,0]);
  thruster(p,[c[0]*.98,-.2,c[1]*1.02],[c[0]*.7,0,c[1]]);thr.push(p)});
[-1,1].forEach(function(sx,i){var p=part('vthr'+i,[sx*1.3,.6,0],[0,0,sx*.4]);thruster(p,[sx*.5,.5,0],[0,1,0]);thr.push(p)});

// 4) HD camera in an acrylic dome
var pc=part('cam',[-.2,-.35,2.4],[0,0,0]);var camHead;
(function(g){
  var base=mesh(new T.CylinderGeometry(.24,.26,.12,SEG),M.dark,0,-.1,1.12,g);base.rotation.x=Math.PI/2;
  var dome=mesh(new T.SphereGeometry(.25,SEG,SEG/2,0,Math.PI*2,0,Math.PI/2),M.glass,0,-.1,1.17,g);dome.rotation.x=Math.PI/2;
  camHead=new T.Group();camHead.position.set(0,-.1,1.18);g.add(camHead);
  var body=mesh(new T.BoxGeometry(.16,.12,.14),M.dark,0,0,0,camHead);
  var lens=mesh(new T.CylinderGeometry(.045,.05,.06,16),M.lens,0,0,.09,camHead);lens.rotation.x=Math.PI/2;
  var ring=mesh(new T.TorusGeometry(.05,.008,6,20),M.red,0,0,.12,camHead);
})(pc.g);

// 5) LED lighting pods with volumetric beams
var pl=part('led',[0,.25,1.15],[0,0,0]),beams=[],glows=[];
var glowTex=(function(){var c=d.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.2,'rgba(190,240,255,.65)');gr.addColorStop(1,'rgba(120,220,255,0)');x.fillStyle=gr;x.fillRect(0,0,128,128);var t=new T.CanvasTexture(c);return t})();
var beamMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,uniforms:{uI:{value:0},uTime:U.time},
  vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
  fragmentShader:'uniform float uI;uniform float uTime;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float f=pow(abs(dot(vN,vV)),1.6);float a=(1.0-vUv.y);a=pow(vUv.y,1.4);float fl=.9+.1*sin(uTime*7.0+vUv.y*20.0);gl_FragColor=vec4(vec3(.62,.9,1.0),a*f*.32*uI*fl);}'});
(function(g){
  [[-.7,.12],[.7,.12],[-.7,-.5],[.7,-.5]].forEach(function(q){
    var pod=new T.Group();pod.position.set(q[0],q[1],1.12);g.add(pod);
    var h=mesh(new T.CylinderGeometry(.085,.085,.16,16),M.alu,0,0,0,pod);h.rotation.x=Math.PI/2;
    var face=mesh(new T.CircleGeometry(.07,16),M.led,0,0,.082,pod);
    var sp=new T.Sprite(new T.SpriteMaterial({map:glowTex,color:0xbff3ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:0}));sp.scale.set(.9,.9,.9);sp.position.z=.12;pod.add(sp);glows.push(sp);
    if(!MOB||q[1]>0){var bm=new T.Mesh(new T.ConeGeometry(1.35,7,24,1,true),beamMat);bm.rotation.x=-Math.PI/2;bm.position.z=3.6;pod.add(bm);beams.push(bm)}
  });
})(pl.g);

// 6) sonar / sensor head
var ps=part('sonar',[.2,1.5,1.1],[0,0,0]),sonarRing;
(function(g){
  var mast=mesh(new T.CylinderGeometry(.04,.04,.32,8),M.alu,0,.95,.72,g);
  var head=mesh(new T.CylinderGeometry(.13,.15,.2,SEG),M.sonar,0,1.18,.72,g);
  var cap=mesh(new T.SphereGeometry(.13,SEG,8,0,Math.PI*2,0,Math.PI/2),M.sonar,0,1.28,.72,g);
  mesh(new T.TorusGeometry(.15,.012,6,SEG),M.red,0,1.08,.72,g).rotation.x=Math.PI/2;
  var ant=mesh(new T.CylinderGeometry(.06,.06,.18,12),M.dark,-.55,.95,-.8,g); // USBL/transponder pod (generic)
  sonarRing=new T.Mesh(new T.RingGeometry(.9,1,48),new T.MeshBasicMaterial({color:0x7fe3ff,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  sonarRing.rotation.x=-Math.PI/2;sonarRing.position.set(0,1.18,.72);g.add(sonarRing);
})(ps.g);

// 7) tether to the surface control station
var pt=part('tether',[0,.25,-1.7],[0,0,0]);
(function(g){
  var con=mesh(new T.CylinderGeometry(.08,.1,.22,12),M.alu,0,.42,-1.18,g);con.rotation.x=Math.PI/2;
  var curve=new T.CatmullRomCurve3([new T.Vector3(0,.42,-1.28),new T.Vector3(0,.5,-1.9),new T.Vector3(.35,1.4,-2.9),new T.Vector3(1.2,3.6,-4.2),new T.Vector3(2.2,7,-5.4),new T.Vector3(3.2,16,-6.5)]);
  mesh(new T.TubeGeometry(curve,MOB?60:120,.045,8,false),M.tether,0,0,0,g);
})(pt.g);
parts.forEach(function(p){p.base.copy(p.g.position)});
rov.scale.setScalar(1);

/* label anchors (local positions inside each part group) */
var anchors={frame:[0,-.18,.6],buoy:[.6,.82,.4],thr0:[-.98,-.2,1.02],cam:[0,-.1,1.38],led:[.7,.12,1.2],sonar:[0,1.3,.72],tether:[.35,1.4,-2.9]};
var labels=$$('.mr-lab').map(function(el){var k=el.dataset.part,p=parts.filter(function(q){return q.g.userData.name===k})[0];return{el:el,p:p,v:new T.Vector3().fromArray(anchors[k]||[0,0,0])}});

/* ---------------- environment ---------------- */
var env=new T.Group();scene.add(env);
// seabed with dunes + caustics
var SB_Y=-8.4;
var sbg=new T.PlaneGeometry(160,160,MOB?60:120,MOB?60:120);sbg.rotateX(-Math.PI/2);
var pa=sbg.attributes.position;for(var i=0;i<pa.count;i++){var x=pa.getX(i),z=pa.getZ(i);pa.setY(i,Math.sin(x*.18)*.5+Math.cos(z*.23+x*.07)*.6+Math.sin((x+z)*.6)*.12)}
sbg.computeVertexNormals();
var seabed=mesh(sbg,caustic(new T.MeshStandardMaterial({color:0x4a6b6a,roughness:.95,metalness:0}),1.1,.42),0,SB_Y,0,env);
// rocks
var rockM=caustic(new T.MeshStandardMaterial({color:0x2b3d42,roughness:1,flatShading:true}),1.1,.5);seabed.material.color.convertSRGBToLinear();rockM.color.convertSRGBToLinear();
for(var r=0;r<(MOB?10:22);r++){var s=.4+Math.random()*1.6,rk=mesh(new T.IcosahedronGeometry(s,0),rockM,(Math.random()-.5)*40,SB_Y+s*.2,(Math.random()-.5)*40-4,env);rk.rotation.set(Math.random()*3,Math.random()*3,0);rk.scale.y=.5+Math.random()*.4}
// water surface seen from below
var surfM=new T.ShaderMaterial({uniforms:{uTime:U.time,uO:{value:1}},transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:CAUS+'uniform float uTime;uniform float uO;varying vec2 vUv;void main(){vec2 p=mod(vUv*28.0,6.28318)-250.0;float c=mrCaus(p,uTime*.6);float r=1.0-smoothstep(.05,.5,length(vUv-.5));vec3 col=mix(vec3(.05,.35,.5),vec3(.75,.95,1.0),c*.8+r*.25);gl_FragColor=vec4(col,(.55+c*.45)*r*uO);}'});
var surf=mesh(new T.PlaneGeometry(120,120),surfM,0,16,0,env);surf.rotation.x=Math.PI/2;
// god rays: additive planes that fade with depth
var rayM=new T.ShaderMaterial({uniforms:{uTime:U.time,uO:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform float uTime;uniform float uO;varying vec2 vUv;void main(){float e=smoothstep(0.0,.5,vUv.x)*smoothstep(1.0,.5,vUv.x);float v=pow(vUv.y,1.6);float fl=.65+.35*sin(uTime*.7+vUv.x*9.0+vUv.y*3.0);gl_FragColor=vec4(vec3(.55,.88,1.0),e*e*v*.16*fl*uO);}'});
var rays=[];for(var k=0;k<(MOB?5:9);k++){var rw=2+Math.random()*4,ry=mesh(new T.PlaneGeometry(rw,42),rayM,(Math.random()-.5)*22,-3,(Math.random()-.5)*14-2,env);ry.rotation.z=(Math.random()-.5)*.35+.18;ry.userData={ph:Math.random()*6,rz:ry.rotation.z};rays.push(ry)}

// marine snow + bubbles (GPU-animated points)
function pts(n,box,size,frag,rise,nearRov){
  var g=new T.BufferGeometry(),p=new Float32Array(n*3),s=new Float32Array(n);
  for(var i=0;i<n;i++){var near=nearRov&&i<n*.45;p[i*3]=near?(Math.random()-.5)*1.4+(i%2?.5:-.5):(Math.random()-.5)*box[0];p[i*3+1]=Math.random()*box[1];p[i*3+2]=near?(Math.random()-.5)*.6:(Math.random()-.5)*box[2];s[i]=Math.random()}
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('seed',new T.BufferAttribute(s,1));
  var m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:U.time,uSize:{value:size*dpr},uH:{value:box[1]},uBase:{value:new T.Vector3()},uRise:{value:rise},uO:{value:1}},
    vertexShader:'attribute float seed;uniform float uTime;uniform float uSize;uniform float uH;uniform vec3 uBase;uniform float uRise;varying float vA;void main(){vec3 p=position;float sp=uRise*(.6+seed*.9);p.y=mod(p.y+uTime*sp,uH);p.x+=sin(uTime*(.3+seed)+seed*30.0)*(.15+uRise*.08);p.z+=cos(uTime*(.25+seed*.5)+seed*20.0)*.15;p+=uBase;p.y-=uH*.5;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=uSize*(.4+seed)*(10.0/-mv.z);vA=smoothstep(40.0,4.0,-mv.z)*smoothstep(0.0,.15,mod(position.y+uTime*sp,uH)/uH)*smoothstep(1.0,.8,mod(position.y+uTime*sp,uH)/uH);gl_Position=projectionMatrix*mv;}',
    fragmentShader:'uniform float uO;varying float vA;void main(){vec2 c=gl_PointCoord-.5;float r=length(c);'+frag+'}'});
  var o=new T.Points(g,m);o.frustumCulled=false;scene.add(o);return o}
var snow=pts(MOB?700:2200,[44,30,44],2.2,'float a=smoothstep(.5,.0,r);gl_FragColor=vec4(vec3(.75,.92,1.0),a*.55*vA*uO);',.12,false);
var bub=pts(MOB?70:200,[18,16,18],7,'float ring=smoothstep(.5,.42,r)*smoothstep(.28,.4,r);float hl=smoothstep(.16,.0,length(c-vec2(-.15,-.15)));gl_FragColor=vec4(vec3(.8,.96,1.0),(ring*.55+hl*.8)*vA*uO);',1.1,true);

/* ---------------- sizing + adaptive quality ---------------- */
var vw=1,vh=1;
function resize(){vw=stage.clientWidth;vh=stage.clientHeight;renderer.setSize(vw,vh,false);camera.aspect=vw/vh;camera.updateProjectionMatrix()}
resize();addEventListener('resize',resize);
var ft=[],lastQ=0;function adapt(dt,now){ft.push(dt);if(ft.length>90)ft.shift();if(now-lastQ<2500||ft.length<90)return;var avg=ft.reduce(function(a,b){return a+b},0)/ft.length;
  if(avg>22&&dpr>.9){dpr=Math.max(.85,dpr-.25);renderer.setPixelRatio(dpr);resize();lastQ=now}else if(avg<12&&dpr<Math.min(W.devicePixelRatio||1,DPR_MAX)){dpr=Math.min(DPR_MAX,dpr+.25);renderer.setPixelRatio(dpr);resize();lastQ=now}}

/* ---------------- input ---------------- */
var mouse={x:0,y:0,tx:0,ty:0};
if(!MOB)addEventListener('pointermove',function(e){mouse.tx=e.clientX/innerWidth*2-1;mouse.ty=e.clientY/innerHeight*2-1},{passive:true});
var visible=true,tabOn=!d.hidden;
if('IntersectionObserver' in W)new IntersectionObserver(function(es){visible=es[0].isIntersecting;if(visible)kick()},{rootMargin:'100px'}).observe(stage);
d.addEventListener('visibilitychange',function(){tabOn=!d.hidden;if(tabOn)kick()});

/* ---------------- frame ---------------- */
var clock=new T.Clock(),raf=0,orbit=0,tmp=new T.Vector3(),look=new T.Vector3(),camPos=new T.Vector3(),lastPhase=-1,pingAt=-10;
function kick(){if(!raf&&!RM)raf=requestAnimationFrame(frame)}
function frame(now){
  raf=0;var dt=Math.min(clock.getDelta(),.05),t=clock.elapsedTime;U.time.value=t;adapt(dt*1000,now||0);
  P.s+= (P.t-P.s)*Math.min(1,dt*5.5);var p=RM?0:P.s;
  mouse.x+=(mouse.tx-mouse.x)*.06;mouse.y+=(mouse.ty-mouse.y)*.06;
  var dive=ss(.1,.34,p),ex=ss(.36,.5,p)*(1-ss(.68,.82,p)),fin=ss(.84,1,p);
  // depth + colour grade
  var depth=lerp(0,-6.2,dive);
  bg.copy(C_TOP).lerp(C_DEEP,dive*.92);scene.fog.color.copy(bg);scene.fog.density=lerp(.04,.07,dive)-ex*.012;
  rayM.uniforms.uO.value=1-dive*.85;surfM.uniforms.uO.value=1-dive;U.caus.value=lerp(1,.35,dive);
  hemi.intensity=lerp(1.1,.5,dive)+ex*.25;sun.intensity=lerp(1.6,.5,dive);
  var li=ss(.12,.3,p);beamMat.uniforms.uI.value=li*(1-ex*.7);front.intensity=li*2.2;glows.forEach(function(g){g.material.opacity=.25+li*.75});
  // ROV hover + mouse
  rov.position.set(0,depth+Math.sin(t*.8)*.08,fin*1.2);
  orbit+=dt*(.09*(1-ex*.7));
  var yaw=orbit+p*Math.PI*1.6+mouse.x*.4;
  rov.rotation.set(Math.sin(t*.6)*.025+mouse.y*.12-fin*.06,yaw,Math.sin(t*.7)*.03);
  // explode
  parts.forEach(function(q,i){var e=eio(clamp(ex*1.15-i*.02,0,1));q.g.position.copy(q.base).addScaledVector(q.off,e);q.g.rotation.set(q.rot[0]*e,q.rot[1]*e,q.rot[2]*e)});
  props.forEach(function(pr){pr.g.rotation.y+=dt*pr.s*(18*(1-ex*.85)+3)});
  if(camHead)camHead.rotation.set(Math.sin(t*.5)*.25,Math.sin(t*.37)*.35,0);
  // sonar ping ring
  if(SC.ping){SC.ping=0;pingAt=t} if(t-pingAt>4.2&&ex>.4)pingAt=t;var pk=(t-pingAt)/1.6;
  sonarRing.material.opacity=pk<1?(1-pk)*.8:0;sonarRing.scale.setScalar(.2+Math.min(pk,1)*2.4);
  // camera rig
  var rad=lerp(7.4,6.2,dive)+ex*4.2+fin*1.2,el=lerp(.32,-.02,dive)+ex*.18;if(MOB)rad*=vw<vh?1.55:1.15;
  var ca=-.35+mouse.x*.05;
  camPos.set(Math.sin(ca)*rad*Math.cos(el),depth+Math.sin(el)*rad+lerp(2.2,0,ss(0,.2,p))+mouse.y*-.25,Math.cos(ca)*rad*Math.cos(el));
  camera.position.copy(camPos);
  look.set(MOB?0:lerp(-2.1,-.9,ss(.0,.2,p))*(1-ex)*(1-fin),depth+(MOB?lerp(-2.4,0,ss(0,.2,p))-ex*.5:.15)+ex*.15,0);camera.lookAt(look);
  camera.rotation.z+=Math.sin(t*.4)*.006;
  // particles follow camera
  snow.material.uniforms.uBase.value.set(camera.position.x,camera.position.y,camera.position.z-8);
  bub.material.uniforms.uBase.value.set(rov.position.x,rov.position.y+7.2,rov.position.z);
  rays.forEach(function(r){r.rotation.z=r.userData.rz+Math.sin(t*.2+r.userData.ph)*.05;r.lookAt(camera.position.x,r.position.y,camera.position.z)});
  env.position.y=0;
  renderer.render(scene,camera);
  // HTML overlay: panels, labels, HUD
  ui(p,ex);
  if(visible&&tabOn)kick();
}
function ui(p,ex){
  panels.forEach(function(q){var o=ss(q.a,q.a+.05,p)*(1-ss(q.b-.05,q.b,p));if(q.a<=0)o=1-ss(q.b-.05,q.b,p);q.el.style.opacity=o.toFixed(3);q.el.style.transform='translate3d(0,'+((1-o)*(p>q.b-.05?-30:30)).toFixed(1)+'px,0)';q.el.style.visibility=o<.01?'hidden':'visible'});
  var vis=ss(.42,.5,p)*(1-ss(.64,.7,p));
  tmp.copy(rov.position);tmp.project(camera);var cx=(tmp.x*.5+.5)*vw;
  labels.forEach(function(l,i){
    tmp.copy(l.v);l.p.g.localToWorld(tmp);tmp.project(camera);
    var x=(tmp.x*.5+.5)*vw,y=(-tmp.y*.5+.5)*vh,o=clamp(vis*1.4-i*.06,0,1)*(tmp.z<1?1:0);
    l.el.style.transform='translate3d('+x.toFixed(1)+'px,'+y.toFixed(1)+'px,0)';l.el.style.opacity=o.toFixed(3);
    var left=MOB?x>vw*.5:(l.el.dataset.side?l.el.dataset.side==='l':x<cx);if(left!==l.left){l.left=left;l.el.classList.toggle('l',left);var dn=l.el.dataset.dn?l.el.dataset.dn==='1':i%2===1;l.el.style.setProperty('--a',left?(dn?'152deg':'-152deg'):(dn?'28deg':'-28deg'));l.el.style.setProperty('--cy',dn?'-4px':'-62px')}
  });
  if(legend){legend.style.opacity=(MOB?vis:0).toFixed(3);legend.style.visibility=MOB&&vis>.01?'visible':'hidden'}
  if(knob)knob.style.top=(clamp(p/.86,0,1)*100).toFixed(2)+'%';
  if(hdg){var deg=((rov.rotation.y*180/Math.PI)%360+360)%360;hdg.textContent=('00'+Math.round(deg)).slice(-3)+'°'}
  var ph=p<.12?0:p<.36?1:p<.76?2:3;if(ph!==lastPhase){lastPhase=ph;steps.forEach(function(s,i){s.classList.toggle('on',i<=ph)});if(phase)phase.textContent=PH[ph]}
}
// QA hook: lets headless capture jump to a story position
W.MR_QA={set:function(v){P.t=P.s=v},state:function(){return{p:P.s,dpr:dpr,calls:renderer.info.render.calls,tris:renderer.info.render.triangles}}};

if(RM){ // one still frame, re-rendered on resize
  frame(0);addEventListener('resize',function(){frame(0)});
}else kick();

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

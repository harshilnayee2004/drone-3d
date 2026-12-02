/* MIPL v2 — desktop-only 3D touches, deferred until interaction or idle. Zero Three.js download on mobile. */
(function(){
'use strict';
var d=document,W=window,S=W.__3d={status:'idle',logo:false,particles:false,frames:{}};
var RM=W.matchMedia('(prefers-reduced-motion: reduce)').matches;
var MOB=W.innerWidth<=900||!W.matchMedia('(hover: hover)').matches;
var me=d.currentScript, VEN=(me&&me.getAttribute('data-vendor'))||'assets/vendor/';
var THREE_URL=(me&&me.getAttribute('data-three'))||(VEN+'three.min.js');
var SVGLOAD_URL=(me&&me.getAttribute('data-svgloader'))||(VEN+'SVGLoader.js');
var LOGO_URL=(me&&me.getAttribute('data-logo'))||'assets/logo/mipl-logo-mark.svg';
var els=[].slice.call(d.querySelectorAll('[data-3d]')); if(!els.length)return;
function webgl(){try{var c=d.createElement('canvas');return !!(W.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){return false}}
if(RM||MOB){S.status=RM?'fallback-reduced-motion':'fallback-mobile';return}
var loading=null;
function load(url){return new Promise(function(res,rej){var s=d.createElement('script');s.src=url;s.onload=res;s.onerror=rej;d.head.appendChild(s)})}
function three(){ if(!loading){S.status='loading'; loading=load(THREE_URL).then(function(){return load(SVGLOAD_URL)}).then(function(){S.status='loaded'})} return loading }

var mouse={x:0,y:0}, pmPend=0, pmEvt=null;
W.addEventListener('pointermove',function(e){
  pmEvt=e;
  if(!pmPend){
    pmPend=1;
    requestAnimationFrame(function(){
      pmPend=0;
      if(!pmEvt)return;
      mouse.x=pmEvt.clientX/innerWidth*2-1;
      mouse.y=pmEvt.clientY/innerHeight*2-1;
    });
  }
},{passive:true});

/* lightweight 2D Canvas wave grid (replaces 594KB Three.js for the background dot grid) */
function particles2d(el){
  var cv=d.createElement('canvas');
  cv.setAttribute('aria-hidden','true');
  el.appendChild(cv);
  var ctx=cv.getContext('2d'); if(!ctx)return;
  var w=0,h=0,dpr=1;
  function size(){
    dpr=Math.min(W.devicePixelRatio||1,1.25);
    w=el.clientWidth||1; h=el.clientHeight||1;
    cv.width=Math.max(1,Math.round(w*dpr));
    cv.height=Math.max(1,Math.round(h*dpr));
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  size();
  if(W.ResizeObserver) new ResizeObserver(size).observe(el); else W.addEventListener('resize',size);
  var on=false,raf=0,t0=performance.now(),vis=false,nx=44,nz=18;
  S.frames.particles=0; S.particles=true;
  function draw(now){
    if(!on)return;
    var t=(now-t0)/1000;
    ctx.clearRect(0,0,w,h);
    var mx=mouse.x*0.5+0.5, my=mouse.y*0.5+0.5;
    for(var iz=0;iz<nz;iz++){
      var pz=iz/(nz-1);
      var yBase=h*(0.28+pz*0.66);
      var scale=0.45+pz*0.75;
      for(var ix=0;ix<nx;ix++){
        var px=ix/(nx-1);
        var x=(px-0.5)*w*1.12+w*0.5+(mouse.x*-22*pz);
        var wave=Math.sin(px*9.5+t*0.9)*Math.cos(pz*5.2+t*0.7);
        var dx=px-mx, dy=pz-my;
        var lift=Math.exp(-(dx*dx+dy*dy)*18)*18;
        var y=yBase+wave*11*scale-lift;
        var alpha=0.22+0.52*(wave*0.5+0.5)*scale;
        ctx.fillStyle='rgba(242,240,255,'+alpha.toFixed(2)+')';
        ctx.fillRect(x,y,1.8*scale,1.8*scale);
      }
    }
    S.frames.particles++;
    raf=requestAnimationFrame(draw);
  }
  function set(v){ if(v===on)return; on=v; S.particlesRunning=v; if(v)raf=requestAnimationFrame(draw); else cancelAnimationFrame(raf) }
  new IntersectionObserver(function(en){vis=en[0].isIntersecting;set(vis&&!d.hidden)},{rootMargin:'100px'}).observe(el);
  d.addEventListener('visibilitychange',function(){set(vis&&!d.hidden)});
}

function scene(el,name,setup,onDemand){
  var THREE=W.THREE, r=new THREE.WebGLRenderer({antialias:false,alpha:true,powerPreference:'low-power'});
  r.setPixelRatio(Math.min(W.devicePixelRatio||1,1.25)); el.appendChild(r.domElement); r.domElement.setAttribute('aria-hidden','true');
  var sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(35,1,1,5000), tick=setup(THREE,sc,cam,r);
  function size(){var w=el.clientWidth||1,h=el.clientHeight||1;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();r.render(sc,cam)}
  size(); if(W.ResizeObserver) new ResizeObserver(size).observe(el); else W.addEventListener('resize',size);
  var on=false,raf=0,t0=performance.now(),until=onDemand?t0+1200:Infinity; S.frames[name]=0;
  function loop(now){
    if(!on)return;
    if(onDemand && now>until){ set(false); return }
    tick((now-t0)/1000); r.render(sc,cam); S.frames[name]++; raf=requestAnimationFrame(loop);
  }
  function set(v){ if(v===on)return; on=v; S[name+'Running']=v; if(v)raf=requestAnimationFrame(loop); else cancelAnimationFrame(raf) }
  var vis=false; new IntersectionObserver(function(en){vis=en[0].isIntersecting;if(vis&&onDemand)until=Math.max(until,performance.now()+1200);set(vis&&!d.hidden&&(!onDemand||performance.now()<=until))},{rootMargin:'100px'}).observe(el);
  d.addEventListener('visibilitychange',function(){set(vis&&!d.hidden&&(!onDemand||performance.now()<=until))});
  if(onDemand){ W.addEventListener('pointermove',function(){ until=performance.now()+8000; if(vis&&!d.hidden)set(true) },{passive:true}) }
  r.render(sc,cam);
}

function logo(el){
  fetch(LOGO_URL).then(function(res){return res.text()}).then(function(svgTxt){
    scene(el,'logo',function(THREE,sc,cam){
      var data=new THREE.SVGLoader().parse(svgTxt);
      var g=new THREE.Group(), mats={};
      data.paths.forEach(function(path){ var hex=path.color.getHexString(); var m=mats[hex]||(mats[hex]=new THREE.MeshStandardMaterial({color:path.color,metalness:.35,roughness:.32,side:THREE.DoubleSide}));
        THREE.SVGLoader.createShapes(path).forEach(function(sh){ var geo=new THREE.ExtrudeGeometry(sh,{depth:34,bevelEnabled:true,bevelThickness:4,bevelSize:2.5,bevelSegments:1,curveSegments:5}); g.add(new THREE.Mesh(geo,m)) }) });
      g.scale.y=-1; var box=new THREE.Box3().setFromObject(g), c=box.getCenter(new THREE.Vector3()); g.children.forEach(function(m){m.position.sub(new THREE.Vector3(c.x,-c.y,c.z))});
      var piv=new THREE.Group(); piv.add(g); sc.add(piv);
      var sz=box.getSize(new THREE.Vector3()); cam.position.set(0,0,Math.max(sz.x,sz.y)*2.15); cam.lookAt(0,0,0);
      sc.add(new THREE.AmbientLight(0xffffff,.55)); var k=new THREE.DirectionalLight(0xffffff,1.1); k.position.set(300,400,600); sc.add(k);
      var rim=new THREE.PointLight(0xdd2a1b,1.4,2400); rim.position.set(-500,-200,300); sc.add(rim); var fill=new THREE.PointLight(0x7f6bff,.9,2400); fill.position.set(500,200,-300); sc.add(fill);
      el.classList.add('ready'); S.logo=true; var ry=0,rx=0;
      return function(t){ var ty=mouse.x*.65+Math.sin(t*.4)*.18, tx=mouse.y*.35+Math.sin(t*.7)*.05; ry+=(ty-ry)*.08; rx+=(tx-rx)*.08; piv.rotation.set(rx,ry,0); piv.position.y=Math.sin(t*1.1)*6 };
    },true);
  }).catch(function(err){S.status='error: '+err.message});
}

// Wait for first interaction or idle before initializing desktop 3D
function onReady(fn){
  var done=0;
  function go(){ if(done)return; done=1; ['pointerdown','pointermove','keydown','scroll'].forEach(function(ev){W.removeEventListener(ev,go)}); fn() }
  ['pointerdown','pointermove','keydown','scroll'].forEach(function(ev){W.addEventListener(ev,go,{once:true,passive:true})});
  if(W.requestIdleCallback) requestIdleCallback(go,{timeout:2500});
  else setTimeout(go,2000);
}

onReady(function(){
  els.forEach(function(el){
    if(el.getAttribute('data-3d')==='particles'){ particles2d(el); return }
    if(!webgl()){S.status='fallback-no-webgl';return}
    var io=new IntersectionObserver(function(en){
      if(!en[0].isIntersecting)return;
      io.unobserve(el);
      three().then(function(){ logo(el); S.status='running' }).catch(function(){S.status='load-failed'});
    },{rootMargin:'400px 0px'});
    io.observe(el);
  });
});
})();

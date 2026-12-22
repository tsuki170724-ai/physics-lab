/* 天体と万有引力のラボ */
(() => { const out=[];
const chk=(n,g,w,tol,ex)=>{const e=Math.abs(g-w),r=Math.abs(w)>1e-9?e/Math.abs(w):e; out.push([r<=tol?'ok ':'NG ',n,+(+g).toPrecision(5),+(+w).toPrecision(5),(100*r).toFixed(2)+'%',ex??'']);};
const T=(n,f)=>{const t0=performance.now(); try{f();}catch(e){out.push(['EX ',n,String(e).slice(0,200)]);} };
const G=(build,env,T,each)=>{const s=lgWorld(); lgAvgReset(s); build(s); for(const o of s.objs) if(o.type==='piston') o.pos0=o.pos; const p=Object.assign({wallT:'ins',Tw:300,g:0,coll:true},env); const n=Math.round(T/LG_DT); for(let i=0;i<n;i++){lgStep(s,p,LG_DT); s.t+=LG_DT; if(each)each(s,i,p);} return s;};
{
const S=(sc,build)=>{const s=lsWorld(sc); build(s); return s;}; const run=(s,T,n)=>{const e=LS_SC[s.sc].eps**2; for(let i=0;i<n;i++) lsAdvance(s.bodies,s.G,e,T/n,s);};
const En=s=>{let E=0;const B=s.bodies;for(let i=0;i<B.length;i++){E+=.5*B[i].m*(B[i].vx**2+B[i].vy**2);for(let j=i+1;j<B.length;j++)E-=s.G*B[i].m*B[j].m/Math.hypot(B[i].x-B[j].x,B[i].y-B[j].y);}return E;};
const lap=(s,b,P,Tmax,h)=>{let a=Math.atan2(b.y-P.y,b.x-P.x),acc=0,t=0,r=[]; while(t<Tmax&&r.length<3){run(s,h,1);t+=h;const c=Math.atan2(b.y-P.y,b.x-P.x);let d=c-a;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.floor((acc+d)/TAU+1e-12)>Math.floor(acc/TAU+1e-12)&&acc>1)r.push(t-h*((acc+d)%TAU)/d);acc+=d;a=c;}return r;};
T('yr',()=>{const s=S('sun',s=>{const A=lsAdd(s,'big',{}),B=lsAdd(s,'mid',{x:1});lsCirc(s,B,A);lsZeroP(s);}); const r=lap(s,s.bodies[1],s.bodies[0],4,1/480); chk('地球の1周',r[0],1,2e-4,r.join());});
T('kep',()=>{for(const e of [.6,.9]){const s=S('sun',s=>{const A=lsAdd(s,'big',{fixed:true}),B=lsAdd(s,'small',{});lsKep(s,B,A,1-e,e,0);}); const o0=lsOrbit(s,s.bodies[1],s.bodies[0]); run(s,20,4800); const o=lsOrbit(s,s.bodies[1],s.bodies[0]); chk('楕円 e='+e+' 20周後の a',o.a,o0.a,1e-3); chk('  e',o.e,e,1e-3); const b=s.bodies[1]; const M=TAU*20/o0.T; chk('  元の位置にもどる(ずれ au)',Math.hypot(b.x-(1-e),b.y),0,.02,);}});
T('halley',()=>{const s=S('sun',s=>LS_PRESETS.comet.build(s)); const H=s.bodies.find(b=>b.name.startsWith('ハレー')),P=s.bodies[0]; const o0=lsOrbit(s,H,P); run(s,o0.T*2,Math.round(o0.T*2/(8/240))); const o=lsOrbit(s,H,P); chk('ハレー彗星 2周後の周期',o.T,o0.T,.005,o0.T); out.push(['-- ','  e',o0.e,o.e]);});
T('eight',()=>{const s=S('sun',s=>LS_PRESETS.eight.build(s)); const E0=En(s); run(s,20,4800); chk('8の字 20年後のエネルギー',En(s),E0,1e-3); const T8=6.32591398/TAU; const s2=S('sun',s=>LS_PRESETS.eight.build(s)); const x0=s2.bodies.map(b=>[b.x,b.y]); run(s2,T8*10,2000); chk('  10周期後のずれ',Math.max(...s2.bodies.map((b,i)=>Math.hypot(b.x-x0[i][0],b.y-x0[i][1]))),0,.05);});
T('bin',()=>{const s=S('sun',s=>LS_PRESETS.binary.build(s)); const E0=En(s); run(s,30,7200); chk('連星 30年 エネルギー',En(s),E0,2e-3); const c=lsCOM(s); chk('  重心',Math.hypot(c.x,c.y),0,1e-6);});
T('moon',()=>{const s=S('earth',s=>LS_PRESETS.moon.build(s)); const r=lap(s,s.bodies[1],s.bodies[0],1500,1); chk('月の1周(時間)',r[0],TAU*Math.sqrt(384.4**3/(s.G*1.0123)),1e-3,r[0]/24);});
T('geo',()=>{const s=S('earth',s=>LS_PRESETS.geo.build(s)); const r=lap(s,s.bodies[1],s.bodies[0],60,.05); chk('静止衛星の周期',r[0],LS_DAY,2e-3); const i=lap(S('earth',s=>LS_PRESETS.geo.build(s)),s.bodies[2],s.bodies[0],0,1); const s3=S('earth',s=>LS_PRESETS.geo.build(s)); chk('  ISS の周期(分)',lap(s3,s3.bodies[2],s3.bodies[0],5,.005)[0]*60,TAU*Math.sqrt(6.771**3/s3.G)*60,2e-3);});
T('esc',()=>{const v=Math.sqrt(2*5165.9/6.371)/3.6; chk('第二宇宙速度 km/s',v,11.186,2e-3);});
T('fly',()=>{const s=S('sun',s=>{lsAdd(s,'mid',{m:.001,R:1e-5,fixed:true}); lsAdd(s,'small',{x:-20,y:.05,vx:2,vy:0});}); const b=s.bodies[1]; run(s,20,4800); const th=Math.atan2(b.vy,b.vx); const k=s.G*.001/(4*.05); chk('すれちがいの曲がり角(遠方まで)',Math.abs(th),2*Math.atan(k),.02); chk('  速さ',Math.hypot(b.vx,b.vy),2,1e-3);});
T('L4',()=>{const s=S('sun',s=>LS_PRESETS.trojan.build(s)); run(s,300,9000); const J=s.bodies[1],S0=s.bodies[0],c=lsCOM(s); const m=s.bodies.slice(2,4).map(b=>{let d=Math.atan2(b.y-c.y,b.x-c.x)-Math.atan2(J.y-c.y,J.x-c.x); return Math.atan2(Math.sin(d),Math.cos(d))/DEG;}); chk('L4 300年後も60°',m[0],60,.02,m.join());});
T('merge',()=>{const s=S('sun',s=>{lsAdd(s,'big',{x:-.5,vx:1,m:1}); lsAdd(s,'big',{x:.5,vx:-1,m:2,vy:.5});}); run(s,1,480); const c=lsCOM(s); chk('合体 運動量',c.vx,-1/3,1e-6,s.bodies.length); chk('  vy',c.vy,1/3,1e-6);});
}
return out; })()

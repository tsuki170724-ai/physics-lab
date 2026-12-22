/* 気体の分子のラボ（乱数を使うので、少しばらつく） */
(() => { const out=[];
const chk=(n,g,w,tol,ex)=>{const e=Math.abs(g-w),r=Math.abs(w)>1e-9?e/Math.abs(w):e; out.push([r<=tol?'ok ':'NG ',n,+(+g).toPrecision(5),+(+w).toPrecision(5),(100*r).toFixed(2)+'%',ex??'']);};
/* 分子の中心が動ける広さ：壁から半径 r だけ内側。衝突があるときは、ほかの分子の大きさの分（ファンデルワールスの b）も引く。
   箱の奥行き LG_Z は分子の直径 σ 以下なので、1 組あたりの入れない体積は球ではなく、球を奥行きで切った形 π(σ²−LG_Z²/12)LG_Z になる */
const rr=k=>LG_SPEC[k].r, bb=(n,k)=>n/2*Math.PI*((2*rr(k))**2-LG_Z**2/12)*LG_Z, room=(k,w,h,n=0)=>(w-2*rr(k))*(h-2*rr(k))*LG_Z-bb(n,k);
const T=(n,f)=>{const t0=performance.now(); try{f();}catch(e){out.push(['EX ',n,String(e).slice(0,200)]);} };
const G=(build,env,T,each)=>{const s=lgWorld(); lgAvgReset(s); build(s); for(const o of s.objs) if(o.type==='piston') o.pos0=o.pos; const p=Object.assign({wallT:'ins',Tw:300,g:0,coll:true},env); const n=Math.round(T/LG_DT); for(let i=0;i<n;i++){lgStep(s,p,LG_DT); s.t+=LG_DT; if(each)each(s,i,p);} return s;};
{
T('ideal',()=>{const s=G(s=>lgGas(s,0,300,[2,98,2,58],300),{coll:false,wallT:'bath'},800); const A=lgAvg(s);  chk('理想気体 pV=NkT(衝突なし)',A.p*1e3*A.V*1e-27/(300*KB*A.T),LG_W*LG_H/((LG_W-2*rr(0))*(LG_H-2*rr(0))),.05);});
T('bath',()=>{const s=G(s=>lgGas(s,0,300,[2,98,2,58],300),{wallT:'bath',Tw:600},900); chk('壁600Kで温度',lgAvg(s).T,600,.07); chk('  Q=ΔU',s.Q,lgKE(s)-s.U0,1e-6);});
T('adia',()=>{for(const [a,b,sp] of [[92,50,-.05],[50,90,.05]]){const s=G(s=>{lgPiston(s,'x',a,{mode:'move',speed:sp,stop:sp<0?b:97}); lgGas(s,0,400,[2,a-2,2,58],300);},{coll:true},Math.abs(b-a)/.05); const v=x=>room(0,x,LG_H,400); chk('断熱 T V^(2/3) '+a+'→'+b,lgTemp(s)/300,Math.pow(v(a)/v(s.objs[0].pos),2/3),.03,'pos '+s.objs[0].pos.toFixed(1)); chk('  −W=ΔU',-s.W,lgKE(s)-s.U0,1e-6);}});
T('free',()=>{let sm=0,n=0; const s=G(s=>{lgPiston(s,'x',60,{mode:'free',pext:200,M:1000}); lgGas(s,0,200,[2,58,2,58],300);},{wallT:'bath',Tw:300},1500,(s,i)=>{if(i*LG_DT>500){sm+=s.objs[0].pos;n++;}}); const L=sm/n; chk('自由ピストン つりあいの体積',room(0,L,LG_H,200),200*LG_K*300/(200/LG_KPA)*(LG_H-2*rr(0))/LG_H,.06,'L='+L.toFixed(1));});
T('equip',()=>{const s=G(s=>{lgGas(s,0,150,[2,98,2,58],500);lgGas(s,1,150,[2,98,2,58],100);},{},1500); const A=lgAvg(s); chk('エネルギー等分配 He/Ar',A.eA/A.eB,1,.13); chk('  全エネルギー',lgKE(s),s.U0,1e-9);});
T('maxw',()=>{let m1=0,m4=0,n=0; G(s=>lgGas(s,0,360,[2,98,2,58],300,true),{},800,(s,i)=>{if(i>12000&&i%200===0)for(const q of s.ps){const v=Math.hypot(q.vx,q.vy,q.vz);m1+=v;m4+=v*v;n++;}}); chk('マクスウェル <v>²/<v²>=8/3π',(m1/n)**2/(m4/n),8/(3*Math.PI),.01);});
T('eff',()=>{let a=0,b=0; for(let k=0;k<60;k++){const s=G(s=>{lgObj(s,{type:'wall',x1:50,y1:0,x2:50,y2:60,gap:6}); lgGas(s,0,300,[2,48.5,2,58],300); lgGas(s,1,300,[2,48.5,2,58],300);},{wallT:'bath',coll:false},60); a+=lgRight(s,0);b+=lgRight(s,1);} const g=x=>-Math.log(1-2*x/18000)/2; chk('流出 He/Ar=√10×(穴の有効幅の比)',g(a)/g(b),Math.sqrt(10)*(6-2*rr(0))/(6-2*rr(1)),.2,a+'/'+b);});
T('grav',()=>{let e0,e1; const h=[0,0,0]; const s=G(s=>{lgGas(s,0,300,[2,98,2,58],300);lgGas(s,1,300,[2,98,2,58],300);},{wallT:'bath',g:3,coll:false},1200,(s,i)=>{if(i>24000&&i%20===0)for(const q of s.ps){h[q.k]+=q.y-LG_SPEC[q.k].r; h[2]+=q.k;}}); const N=h[2]/1; const mean=(m,H)=>{const a=m*3e-3/(LG_K*300); return 1/a-H/(Math.exp(a*H)-1);}; chk('大気の分布(衝突なし) He 平均の高さ',h[0]/N,mean(4,LG_H-2*rr(0)),.05); chk('  Ar',h[1]/N,mean(40,LG_H-2*rr(1)),.05);});
T('graviso',()=>{const E=s=>lgKE(s)+s.ps.reduce((a,q)=>a+LG_SPEC[q.k].m*3e-3*q.y,0); let e0; const s=G(s=>{lgGas(s,1,300,[2,98,2,58],300);},{wallT:'ins',g:3},2000,(s,i)=>{if(i===0)e0=E(s);}); chk('重力中・断熱の全エネルギー',E(s),e0,.01);});
T('cond',()=>{const s=G(s=>{lgObj(s,{type:'heat',x1:0,y1:0,x2:0,y2:60,T:600});lgObj(s,{type:'heat',x1:100,y1:0,x2:100,y2:60,T:100});lgGas(s,1,300,[2,98,2,58],300);},{},1500); chk('熱伝導 Q=ΔU',s.Q,lgKE(s)-s.U0,1e-6); out.push(['-- ','平均温度',lgAvg(s).T]);});
T('heatpis',()=>{const s=G(s=>{lgObj(s,{type:'heat',x1:0,y1:0,x2:100,y2:0,T:600});lgPiston(s,'y',21,{mode:'free',pext:200,M:800});lgGas(s,0,100,[2,98,2,19],300);},{},900); chk('第一法則 Q=ΔU+W',s.Q,lgKE(s)-s.U0+s.W,1e-6);});
}
return out; })()

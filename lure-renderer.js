// Indexed strips share their vertices. Articulated parts are transformed before
// projection so the paddle tail and spinner blade move independently of the body.
const TAU=Math.PI*2;
const steel='#b8c5c6', dark='#26363f';
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
export function buildModel(lure) {
  const vertices=[], facets=[], {family:f,colors,variant:v}=lure;
  const h=lure.height, w=lure.width;
  function sheet(n,m,point,paint,part='body'){
    const base=vertices.length;
    for(let i=0;i<=n;i++) for(let j=0;j<=m;j++) vertices.push({p:point(i/n,j/m),part});
    for(let i=0;i<n;i++) for(let j=0;j<m;j++){
      const a=base+i*(m+1)+j;
      facets.push({ids:[a,a+m+1,a+m+2,a+1],color:rgb(paint((i+.5)/n,(j+.5)/m))});
    }
  }
  function oval(x,y,z,rx,ry,rz,color,part='body',n=9,m=12){
    sheet(n,m,(u,v)=>[x-rx*Math.cos(Math.PI*u),y+ry*Math.sin(Math.PI*u)*Math.cos(TAU*v),
      z+rz*Math.sin(Math.PI*u)*Math.sin(TAU*v)],()=>color,part);
  }
  function ring(x,y,r,side=false){
    sheet(12,5,(u,v)=>{
      const rad=r+.012*Math.cos(TAU*v), inner=.012*Math.sin(TAU*v);
      return side?[x+inner,y+rad*Math.sin(TAU*u),rad*Math.cos(TAU*u)]:
        [x+rad*Math.cos(TAU*u),y+rad*Math.sin(TAU*u),inner];
    },()=>steel);
  }
  function wire(points,r,color=steel){
    for(let k=1;k<points.length;k++){
      const a=points[k-1],b=points[k],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const len=Math.hypot(dx,dy,dz)||1, horiz=Math.hypot(dx,dz);
      const n=horiz?[-dz/horiz,0,dx/horiz]:[1,0,0];
      const q=[dy*n[2]/len,(dz*n[0]-dx*n[2])/len,-dy*n[0]/len];
      sheet(1,5,(u,v)=>a.map((value,i)=>value+(b[i]-value)*u+r*(Math.cos(TAU*v)*n[i]+Math.sin(TAU*v)*q[i])),()=>color);
    }
  }
  function treble(x,y,size){
    ring(x,y,.045);
    wire([[x,y-.025,0],[x,y-size*.82,0]],.013);
    for(let arm=0;arm<3;arm++){
      const ang=arm*TAU/3+.3;
      wire([[0,-.3],[.08,-.80],[.31,-.98],[.54,-.84],[.65,-.42]].map(([r,d])=>
        [x+Math.cos(ang)*r*size,y+size*d,Math.sin(ang)*r*size]),.012);
    }
  }
  function eye(x,y,z,size){
    for(const sign of [-1,1]){
      oval(x,y,sign*z,size,size,.021,'#f8d96e');
      oval(x-.008,y+.002,sign*(z+.019),size*.55,size*.55,.009,'#111a22');
    }
  }
  if(f==='spoon'||f==='blade'){
    // A dished metal spoon and a flat, tall vibration blade have different sections.
    sheet(18,10,(u,vv)=>{
      const a=vv*2-1, span=Math.pow(Math.sin(Math.PI*u),.62);
      if(f==='spoon')return [-1+2*u, .12*Math.sin(TAU*u)+.13*(1-a*a)*span, a*h*span];
      return [-1+2*u, a*h*span+.10*Math.sin(Math.PI*u), w*(1-a*a)*span];
    },(u,vv)=> vv<.19||u<.12?colors[0]:vv>.77?steel:colors[1]);
    if(f==='blade'){oval(-.48,-.10,0,.39,.11,.13,colors[2]);eye(-.60,.05,.06,.060);}
    ring(-.92,f==='blade'?.12:0,.055);treble(.90,-.035,.33);
    if(f==='blade')treble(-.27,-h*.75,.25);
  }else if(f==='spinner'){
    wire([[-1.02,0,0],[.87,0,0]],.022);
    ring(-1.04,0,.054);treble(.86,0,.34);
    for(let i=0;i<5;i++)oval(.10+i*.13,0,0,.105,w,w,i%2?colors[1]:colors[2]);
    // The clevis and blade are one rotor assembly with the shaft as local axis.
    oval(-.65,.095,0,.08,.105,.032,steel,'rotor');
    sheet(17,9,(u,vv)=>{
      const span=Math.sin(Math.PI*u)**.65;
      return [-.67+1.12*u,.17+.28*u+.075*span*(1-(2*vv-1)**2),(2*vv-1)*h*span];
    },(u,vv)=>u<.1||vv>.83?steel:Math.sin(u*19)>.80?colors[2]:colors[1],'rotor');
  }else{
    const soft=f==='shad'||f==='grub',end=soft?.57:1;
    const profile=u=>{
      if(f==='popper')return (.69+.31*Math.sin(Math.PI*u))*Math.pow(1-u,.38);
      if(soft)return Math.pow(Math.sin(Math.PI*u),.48)*(.98-.58*u);
      return Math.pow(Math.sin(Math.PI*u),f==='jerk'?.50:.61)*(1.12-.29*u);
    };
    sheet(22,16,(u,vv)=>{
      const size=profile(u),angle=TAU*vv;
      return [-1+(end+1)*u,h*size*Math.cos(angle)+.035*Math.sin(TAU*u),
        w*size*Math.sin(angle)];
    },(u,vv)=>{
      const band=Math.cos(TAU*vv);
      if(f==='grub'&&Math.sin(59*u)>.38)return colors[0];
      if(band>.58||((v%2===0)&&band>-.24&&Math.cos(37*u+band*2)>.65))return colors[0];
      return band<-.50?colors[2]:colors[1];
    });
    if(f==='popper')sheet(5,16,(u,vv)=>[-1+.085*(1-u*u),h*.69*u*Math.cos(TAU*vv),w*.69*u*Math.sin(TAU*vv)],()=>colors[2]);
    eye(-.69,.06,w*profile(.17)*.90,.061);
    if(f==='plug'){
      const lip=.29+lure.depth*.12;
      sheet(9,8,(u,vv)=>[-.77-lip*u,-.065-.30*u,(vv*2-1)*(.07+.14*Math.sin(Math.PI*u))],()=> '#99c9ce');
    }
    if(soft){
      oval(-.87,.02,0,.17,.16,.15,'#70797b');ring(-.91,.16,.045);
      wire([[-.77,0,0],[.03,-.01,0],[.23,.08,0],[.25,.25,0],[.11,.29,0]],.018);
      if(f==='shad'){
        oval(.70,-.012,0,.25,.056,.055,colors[0],'tail');
        sheet(10,12,(u,vv)=>[.89+.15*u+.048*Math.cos(TAU*vv)*Math.sin(Math.PI*u),
          .08-.37*u,.17*Math.sin(TAU*vv)*Math.sin(Math.PI*u)],()=>colors[1],'tail');
      }else{
        sheet(18,6,(u,vv)=>{
          const a=-1.85+4.9*u, width=.065*Math.sin(Math.PI*u);
          return [.71+.34*Math.cos(a)+(vv-.5)*width,.19+.25*Math.sin(a)+(vv-.5)*width,
            .06*Math.sin(2*a)+(vv-.5)*.11*(1-u)];
        },()=>colors[2],'tail');
      }
    }else{
      ring(-1.01,0,.05);treble(-.18,-h*.89,.31);treble(.99,0,.32);
    }
  }
  return {vertices,facets};
}
export function paintModel(ctx,mesh,{cx,cy,scale,yaw,pitch,roll,tail=0,rotor=0,tilt=0}){
  const sy=Math.sin(yaw),ay=Math.cos(yaw),sp=Math.sin(pitch),ap=Math.cos(pitch);
  const ah=Math.cos(tilt),sh=Math.sin(tilt);
  const sr=Math.sin(roll),ar=Math.cos(roll),st=Math.sin(rotor),at=Math.cos(rotor);
  const points=mesh.vertices.map(({p,part})=>{
    let [x,y,z]=p;
    if(part==='tail')z+=tail*.32*Math.max(0,(x-.37)/.71);
    if(part==='rotor')[y,z]=[y*at-z*st,y*st+z*at];
    [y,z]=[y*ar-z*sr,y*sr+z*ar];
    [x,y]=[x*ah-y*sh,x*sh+y*ah];
    [x,z]=[x*ay+z*sy,-x*sy+z*ay];
    [y,z]=[y*ap-z*sp,y*sp+z*ap];
    const magnification=scale*4.8/(4.8-z);
    return [cx+x*magnification,cy-y*magnification,z,x,y];
  });
  const facets=mesh.facets.map(face=>({face,z:face.ids.reduce((s,i)=>s+points[i][2],0)})).sort((a,b)=>a.z-b.z);
  for(const {face} of facets){
    const [a,b,c,d]=face.ids.map(i=>points[i]);
    const ux=b[3]-a[3],uy=b[4]-a[4],uz=b[2]-a[2],vx=d[3]-a[3],vy=d[4]-a[4],vz=d[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const length=Math.hypot(nx,ny,nz)||1,sign=nz<0?-1:1;
    nx*=sign/length;ny*=sign/length;nz*=sign/length;
    const light=.56+.47*Math.max(0,-nx*.38+ny*.72+nz*.54);
    const glint=40*Math.pow(Math.max(0,-nx*.18+ny*.41+nz*.89),13);
    const color='rgb('+face.color.map(v=>Math.min(255,Math.round(v*light+glint))).join(',')+')';
    ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=.42;
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.lineTo(d[0],d[1]);ctx.closePath();ctx.fill();ctx.stroke();
  }
}

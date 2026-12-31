// Cut illustrations. All geometry and lighting are local to the viewer.
'use strict';
window.createDiamond = (() => {
  const {sin, cos, PI, abs, sqrt, max, min, hypot} = Math;
  const dot = (a,b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const add = (a,b,k=1) => [a[0]+k*b[0], a[1]+k*b[1], a[2]+k*b[2]];
  const scale = (a,k) => [a[0]*k,a[1]*k,a[2]*k];
  const unit = a => scale(a,1/hypot(...a));
  const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];

  function model(cut) {
    const faces = [];
    // Face normals point outwards. A local interior point also lets the two
    // lobes of the heart be built as separate convex volumes.
    const interior = [0,0,0];
    function facet(...points) {
      const a = points[0];
      let n = unit(cross(add(points[1],a,-1),add(points[2],a,-1)));
      if (dot(n,add(a,interior,-1)) < 0) n=scale(n,-1);
      faces.push({points,n,offset:dot(n,a)});
    }
    function band(a,b) {
      for(let i=0;i<a.length;i++) {
        const j=(i+1)%a.length;
        facet(a[i],a[j],b[j],b[i]);
      }
    }
    const circle = (count, fn) => Array.from({length:count},(_,i)=>fn(i*PI*2/count,i));
    const ring = (outline,k,z) => outline.map(([x,y])=>[x*k,y*k,z]);
    function steps(width, corner) {
      const outline = [[width-corner,1],[width,1-corner],[width,corner-1],[width-corner,-1],
        [corner-width,-1],[-width,corner-1],[-width,1-corner],[corner-width,1]];
      let prev;
      for (const [r,z] of [[.60,.29],[.75,.22],[.89,.13],[1,.016],[1,-.023],[.84,-.24],[.62,-.45],[.34,-.67],[.045,-.82]]){
        const row = outline.map(([x,y])=>[x*r,y*r+Math.sign(y)*(1-r)*(1-width),z*width]);
        if (prev) band(prev,row);
        else facet(...row);
        prev=row;
      }
      facet(...prev);
    }
    if(cut==='Emerald'||cut==='Asscher'){
      steps(cut==='Emerald' ? .68:1,cut==='Emerald' ? .19:.48);
      return faces;
    }
    function brilliant(outline,depth,table=.55) {
      // Alternating star, kite and upper girdle facets around the table.
      const count=outline.length/2;
      const at=(row,i)=>row[(i+row.length)%row.length];
      const upper=ring(outline,1,.019*depth),lower=ring(outline,1,-.019*depth);
      const top=ring(outline.filter((_,i)=>!(i%2)),table,.32*depth);
      const star=ring(outline.filter((_,i)=>i%2),table+.20,.215*depth);
      const lowerHalf=ring(outline.filter((_,i)=>i%2),.235,-.70*depth);
      const culet=[0,0,-.888*depth];
      band(upper,lower);
      facet(...top);
      for(let i=0;i<count;i++) {
        const j=i*2, u=upper[j], v=lower[j], s=star[i], l=lowerHalf[i];
        facet(top[i],at(top,i+1),s);
        facet(top[i],s,u);
        facet(top[i],at(star,i-1),u);
        facet(s,u,upper[j+1]);
        facet(s,upper[j+1],at(upper,j+2));
        facet(v,lower[j+1],l);
        facet(lower[j+1],at(lower,j+2),l);
        facet(v,l,culet);
        facet(v,at(lowerHalf,i-1),culet);
      }
    }
    if(cut==='Heart'){
      // Rounded shoulders taper into the point. The centre seam is the cleft.
      for(const side of [-1,1]){
        const start=faces.length;
        const outline=[[0,.52],[.16,.73],[.38,.82],[.63,.81],[.85,.68],[.99,.46],[1,.24],[.94,.04],
          [.82,-.15],[.64,-.35],[.44,-.54],[.21,-.76],[0,-.98],[0,-.62],[0,-.23],[0,.18]];
        const centre=.34;
        brilliant(outline.map(([x,y])=>[(x-centre)*side,y]),.71,.56);
        const shifted=new Set();
        for(const f of faces.slice(start)){
          f.half=side;
          for(const p of f.points) if(!shifted.has(p)){p[0]+=centre*side;shifted.add(p)}
          f.offset=dot(f.n,f.points[0]);
        }
      }
      return faces;
    }
    const width={Round:1,Oval:.69,Marquise:.51,Pear:.67,Princess:1,Radiant:.72,Cushion:.96}[cut];
    const sides = {Round:24,Oval:20,Marquise:20,Pear:20};
    const outline=circle(sides[cut] || 16, t=>{
      let x=cos(t),y=sin(t);
      if(cut==='Pear') x*=.94-.39*y;
      if(cut==='Marquise') x*=1-.32*y*y;
      if(['Cushion','Princess','Radiant'].includes(cut)){
        const side=cut==='Cushion' ? 4:cut==='Radiant'?6:32;
        const radius=(abs(x)**side+abs(y)**side)**(-1/side);
        x*=radius; y*=radius;
      }
      return [x*width,y];
    });
    brilliant(outline,width**.72,cut==='Princess' ? .66:.55);
    return faces;
  }

  // Studio lights reflected in the crown and seen through the pavilion.
  function light(d) {
    const [x,y,z]=d;
    const u=2.7*x+.65*y-.36*z, v=1.8*y+.77*z, w=1.8*z-.37*x;
    const strip=(pos,width)=>min(1,max(0,(width-abs(pos))/.08+.5));
    let intensity=.47+.14*y+.11*x;
    intensity+=(.90+.07*y-intensity)*max(strip(u,.45),strip(v-.32,.34),strip(w+.68,.21));
    intensity+=(.09+.15*abs(x)-intensity)*max(strip(u+1.32,.23),strip(v+.7,.13),strip(w-1.1,.14));
    intensity+=(1.09-intensity)*max(strip(u-1.08,.14),strip(v+.99,.09),strip(w-1.53,.16));
    const warm=sin(5*x+4*z)*cos(6*y-2*z);
    return [intensity+warm*.13,intensity+.02,intensity-warm*.15+.055];
  }
  // Intersect the projected beam with a convex polygon. Coordinates are
  // normalised to the viewport. Signed area also removes subpixel fragments.
  function clip(poly,edge,orientation) {
    let result=poly;
    for(let j=0,k=edge.length-2;j<edge.length;k=j,j+=2){
      const x=edge[k],y=edge[k+1],dx=(edge[j]-x)*orientation,dy=(edge[j+1]-y)*orientation;
      const input=result;
      result=[];
      let a=input[input.length-2],b=input[input.length-1],s=dx*(b-y)-dy*(a-x);
      for(let i=0;i<input.length;i+=2){
        const c=input[i],d=input[i+1],t=dx*(d-y)-dy*(c-x);
        if ((s<0)!==(t<0)){
          const f=s/(s-t);
          result.push(a+(c-a)*f,b+(d-b)*f);
        }
        if(t>=0) result.push(c,d);
        a=c;b=d;s=t;
      }
      if(result.length<6) return null;
    }
    return result;
  }
  function area(p) {
    let s=0;
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2) s+=p[j]*p[i+1]-p[j+1]*p[i];
    return s;
  }

  return function createDiamond(canvas,cut) {
    const ctx=canvas.getContext('2d');
    const faces=model(cut);
    const tone=ctx.createLinearGradient(0,0,canvas.width*.7,canvas.height);
    tone.addColorStop(0,'#fff6e338');
    tone.addColorStop(.35,'#fff6e300');
    tone.addColorStop(.65,'#39446812');
    tone.addColorStop(1,'#6c432235');
    for(const face of faces) {
      const p=face.points;
      const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];
      for(const v of p) for(let i=0;i<3;i++){
        low[i]=min(low[i],v[i]);
        high[i]=max(high[i],v[i]);
      }
      face.centre=scale(add(low,high),.5);
      face.size=scale(add(high,low,-1),.5);
    }
    const index=2.42;
    const rim=1-1/(index*index);
    function paint(p,colour) {
      ctx.beginPath();
      ctx.moveTo(p[0],p[1]);
      for(let i=2;i<p.length;i+=2) ctx.lineTo(p[i],p[i+1]);
      ctx.closePath();
      ctx.fillStyle=ctx.strokeStyle='rgb('+colour.map(c=>Math.round(255*c)).join(',')+')';
      ctx.fill();ctx.stroke();
    }
    return function render(yaw,pitch) {
      const right=[cos(yaw),0,sin(yaw)];
      const up=[sin(yaw)*sin(pitch),cos(pitch),-cos(yaw)*sin(pitch)];
      const eye=cross(right,up);
      const environment=d=>light([dot(d,right),dot(d,up),dot(d,eye)]);
      const half=canvas.width/2;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.setTransform(half*.83,0,0,-half*.83,half,half);
      ctx.lineWidth=1.2/half;
      ctx.lineJoin='round';

      // Follow a bundle of parallel rays through a facet. After refraction
      // or total internal reflection, reproject the other facets along the
      // new ray direction to find the next face met by each part of the beam.
      function bounce(face,beam,ray,u,v,ox,oy,front,depth) {
        const along=dot(face.n,ray);
        const a=dot(u,ray)/along,b=dot(v,ray)/along;
        const x=add(u,face.n,-a),y=add(v,face.n,-b);
        ox+=a*face.offset;
        oy+=b*face.offset;
        let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
        for(let i=0;i<beam.length;i+=2){
          minX=min(minX,beam[i]);maxX=max(maxX,beam[i]);
          minY=min(minY,beam[i+1]);maxY=max(maxY,beam[i+1]);
        }
        const ax=[abs(x[0]),abs(x[1]),abs(x[2])],ay=[abs(y[0]),abs(y[1]),abs(y[2])];
        const projected=[];
        for(const f of faces){
          if(f.half!==face.half || f===face) continue;
          const c=dot(f.n,ray);
          if(c<=.0001) continue;
          const mx=dot(f.centre,x)+ox,rx=dot(f.size,ax);
          if(mx+rx<minX || mx-rx>maxX) continue;
          const my=dot(f.centre,y)+oy,ry=dot(f.size,ay);
          if(my+ry<minY || my-ry>maxY) continue;
          projected.length=0;
          for(const point of f.points){
            const px=dot(point,x)+ox,py=dot(point,y)+oy;
            projected.push(px,py);
          }

          const poly=clip(beam,projected,Math.sign(area(projected)));
          if(!poly) continue;
          const size=abs(area(poly));
          if(size<.00003) continue;
          if(c*c<rim && depth<4 && size>.00065){
            bounce(f,poly,add(ray,f.n,-2*c),x,y,ox,oy,front,depth+1);
          }else{
            const out=c*c<rim ? add(ray,f.n,-2*c) :
              add(scale(ray,index),f.n,sqrt(1-index*index*(1-c*c))-index*c);
            const l=environment(out);
            const colour=l.map((channel,i)=>channel*.84+front[i]*.16);
            paint(poly,colour);
          }
        }
      }
      const ordered=cut==='Heart' ? faces.slice().sort((a,b)=>(a.half-b.half)*eye[0]) : faces;
      for(const face of ordered) {
        const c=dot(eye,face.n);
        if (c<=.0001) continue;
        const p=[];
        for(const point of face.points) p.push(dot(right,point),dot(up,point));
        const reflection=environment(add(scale(eye,-1),face.n,2*c));
        paint(p,reflection);
        const ray=add(scale(eye,-1/index),face.n,c/index-sqrt(rim+c*c/(index*index)));
        bounce(face,p,ray,right,up,0,0,reflection,0);
      }
      ctx.setTransform(1,0,0,1,0,0);
      ctx.globalCompositeOperation='source-atop';
      ctx.fillStyle=tone;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.globalCompositeOperation='source-over';
    };
  };
})();

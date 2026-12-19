// Map the sandbox portrait UVs back to rim radii once, then follow the animated vertices.
export function triangles(v:Float32Array,uv:Float32Array,indices:Uint32Array){
  const src=uv.map((n,i)=>(320*n-(i%2?152:160))/140.5)
  const faces:Record<'a'|'b'|'d'|'x'|'y'|'xx'|'xy'|'yx'|'yy',number>[]=[]
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*2,b=indices[i+1]*2,d=indices[i+2]*2
    const x=src[a],y=src[a+1],u=src[b]-x,w=src[b+1]-y,p=src[d]-x,q=src[d+1]-y
    const det=u*q-w*p
    if(Math.abs(det)>1e-8)faces.push({a,b,d,x,y,xx:q/det,xy:-p/det,yx:-w/det,yy:u/det})
  }
  return (c:CanvasRenderingContext2D,image:HTMLCanvasElement,size:number)=>{
    const m=c.getTransform(),pixel=1/Math.max(1,Math.hypot(m.a,m.b))
    for(const {a,b,d,x,y,xx,xy,yx,yy} of faces){
      const left=v[a],top=v[a+1],u=v[b]-left,w=v[b+1]-top,p=v[d]-left,q=v[d+1]-top
      const A=u*xx+p*yx,B=w*xx+q*yx,C=u*xy+p*yy,D=w*xy+q*yy
      const cx=left+(u+p)/3,cy=top+(w+q)/3
      // Slight overlap seals antialiased seams between adjacent triangles.
      const grow=1+Math.min(.12,pixel*1.2/Math.max(.01,Math.hypot(u,w),Math.hypot(p,q)))
      c.save()
      c.beginPath()
      c.moveTo(cx+(left-cx)*grow,cy+(top-cy)*grow)
      c.lineTo(cx+(v[b]-cx)*grow,cy+(v[b+1]-cy)*grow)
      c.lineTo(cx+(v[d]-cx)*grow,cy+(v[d+1]-cy)*grow)
      c.closePath()
      c.clip()
      c.transform(A,B,C,D,left-A*x-C*y,top-B*x-D*y)
      c.drawImage(image,-size/2,-size/2,size,size)
      c.restore()
    }
  }
}

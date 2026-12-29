import * as THREE from 'three';

function paint(g,label,display) {
  const {name,trade,bg,fg,green}=label;
  const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  if(label.number){
    rect(0,0,96,60,'#fbf8ee');rect(3,3,90,54,'#24365b');rect(5,5,86,50,'#fbf8ee');
    g.fillStyle='#192e57';g.textAlign='center';g.textBaseline='middle';
    g.font='bold 38px Georgia,serif';g.fillText(label.number,48,31,76);
    return;
  }
  if(display){
    const sky=g.createLinearGradient(0,0,0,96);
    sky.addColorStop(0,'#19242a');sky.addColorStop(.45,'#485254');sky.addColorStop(1,'#202e34');
    rect(0,0,256,96,sky);
    rect(16,6,224,1.8,'#e1d5b9');
    const flowers=trade==='FIORI';
    for(let i=0;i<5;i++){
      const x=17+i*48,h=13+((name.charCodeAt(i%name.length)||i)*7)%22;
      const col=['#cda477','#b06b4d','#a59979','#c4c6b5','#b18061'][i];
      if(flowers){
        rect(x,69,32,14,'#a8755a');
        for(let j=0;j<14;j++){
          g.fillStyle=j%3?'#40654c':['#e6b29a','#ecddba','#d69587'][i%3];
          g.beginPath();g.ellipse(x+16+17*Math.cos(j*2.7),54+13*Math.sin(j*2.7),9,7,j,0,Math.PI*2);g.fill();
        }
      } else if(trade==='MODA'||trade==='CALZATURE'){
        rect(x+10,31,11,7,'#c7af91');rect(x+3,39,26,26,col);rect(x+9,65,13,16,'#222327');
      } else {
        for(let j=0;j<2;j++){
          const y=82-31*j;
          rect(x,y-h*.74,24,h*.74,green?'#ebebe1':col);
          rect(x+1,y-h*.5,22,3,green?'#4c907a':'#ead9b9');
          rect(x+27,y-13,12,13,'#c8af80');rect(0,y,256,2.1,'#786553');
        }
      }
    }
    g.fillStyle='#ceeaf124';g.beginPath();g.moveTo(0,0);g.lineTo(170,0);g.lineTo(50,96);g.lineTo(0,96);g.fill();
    return;
  }
  rect(0,0,256,48,bg);rect(6,4,244,1,fg);rect(6,43,244,1,fg);
  if(green){rect(15,21,24,7,fg);rect(23.5,12,7,25,fg)}
  const classic=['RISTORANTE','FORNO','FIORI','PASTICCERIA','GIOIELLI'].includes(trade);
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  g.font='bold 26px '+(classic?'Georgia,serif':'Arial,sans-serif');
  g.fillText(name,green?143:128,24,green?191:230);
}

export function buildShopSheets(panels,group){
  if (!panels.length) return 0;
  let triangles=0;
  // Group address plates at the end so streets without shops use smaller sheets.
  panels.sort((a,b)=>Number(!!a.label.number)-Number(!!b.label.number));
  for(let start=0;start<panels.length;start+=64){
    const list=panels.slice(start,start+64),cols=Math.min(4,list.length),rows=Math.ceil(list.length/cols);
    const canvas=document.createElement('canvas');
    const small=!!list[0].label.number;
    const cw=small?104:264,ch=small?68:104;
    canvas.width=cols*cw;canvas.height=rows*ch;
    const g=canvas.getContext('2d'),pos=[],uv=[],ids=[];
    list.forEach(({E,t0,t1,z0,z1,depth,vid,label,display},i)=>{
      const x=i%cols*cw+4,y=Math.floor(i/cols)*ch+4,h=label.number?60:display?96:48;
      const w=label.number?96:256;
      g.save();g.translate(x,y);paint(g,label,display);g.restore();
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
        const t=a?t1:t0;
        pos.push(E.ax+E.dx*t+E.nx*depth,b?z1:z0,-E.ay-E.dy*t-E.ny*depth);
        uv.push((x+1+a*(w-2))/canvas.width,1-(y+1+(1-b)*(h-2))/canvas.height);
        ids.push(vid);
      }
    });
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const geometry=new THREE.BufferGeometry();
    for(const [key,data,len] of [['position',pos,3],['uv',uv,2],['vid',ids,1]])geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,len));
    geometry.computeVertexNormals();
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map,roughness:.72}));
    mesh.name='shopfronts';mesh.userData.shopSheet=true;mesh.userData.pick=true;
    mesh.userData.signCount=list.filter(p=>!p.display&&!p.label.number).length;
    mesh.userData.plates=list.filter(p=>p.label.number).length;
    mesh.receiveShadow=true;group.add(mesh);triangles+=list.length*2;
  }
  return triangles;
}

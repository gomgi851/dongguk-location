import * as T from 'three'
import {glows,lights,PI,tau,sin,cos,max,min,clamp,smooth} from './mesh.js'
import {courtPose} from './manhae.js'
import {shadows} from './land.js'
function paint(size){
  const c=document.createElement('canvas')
  c.width=c.height=size
  return c.getContext('2d')
}
function shade(model){
  const ctx=paint(2048)
  ctx.fillStyle='#fff';ctx.fillRect(0,0,2048,2048)
  ctx.setTransform(3.2,0,0,3.2,864,1024)
  for(const [x,z,r,strength] of shadows){
    if(Array.isArray(x)){
      ctx.beginPath()
      x.forEach(([u,v])=>ctx.lineTo(u,v));ctx.closePath()
      ctx.fillStyle='#635d5e';ctx.shadowColor='#352532';ctx.shadowBlur=14;ctx.fill();ctx.shadowBlur=0
    }else{
      const g=ctx.createRadialGradient(x,z,0,x,z,r)
      g.addColorStop(0,'rgba(24,14,30,'+strength+')');g.addColorStop(1,'rgba(34,19,36,0)')
      ctx.fillStyle=g;ctx.fillRect(x-r,z-r,2*r,2*r)
    }
  }
  const tex=new T.CanvasTexture(ctx.canvas);tex.flipY=false
  for(const m of model.children){
    if(!m.name.endsWith('ground'))continue
    const attr=m.geometry.attributes.position,uv=[]
    for(let i=0;i<attr.count;i++)uv.push((attr.getX(i)+270)/640,(attr.getZ(i)+320)/640)
    m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    m.material.map=tex
  }
}
export function lighting(scene,model,renderer,shadowSize=4096){
  shade(model)
  const sun=new T.DirectionalLight(),sky=new T.HemisphereLight(),bounce=new T.DirectionalLight(0xffe2c4,.38)
  bounce.position.set(-.2,.35,-1)
  scene.add(sun,sun.target,sky,bounce)
  const shrineLight=new T.PointLight(0xffdb97,0,12)
  const pondLight=new T.PointLight(0xffebc6,0,14)
  shrineLight.position.set(12.5,20.7,5.4)
  pondLight.position.set(15,21.2,-22.5)
  const [cx,cz,angle]=courtPose
  const stageLight=new T.PointLight(0xffe2b6,0,17)
  stageLight.position.set(cx-12*sin(angle),7.55,cz+12*cos(angle))
  const gateLight=new T.PointLight(0xffdfae,0,10)
  gateLight.position.set(-194.8,-11.55,31.8)
  scene.add(shrineLight,pondLight,stageLight,gateLight)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(Math.min(renderer.capabilities.maxTextureSize,shadowSize))
  sun.shadow.normalBias=.085;sun.shadow.bias=-.00009;sun.shadow.radius=2
  const ctx=paint(128),g=ctx.createRadialGradient(64,64,0,64,64,64)
  for(const [at,a] of [[0,1],[.16,.66],[.36,.3],[.72,.064],[1,0]])g.addColorStop(at,'rgba(255,255,255,'+a+')')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const halo=new T.CanvasTexture(ctx.canvas)
  const shadow=paint(512)
  shadow.shadowColor='#25140d';shadow.shadowBlur=14
  shadow.fillRect(43,43,426,426)
  const floor=new T.Mesh(new T.PlaneGeometry(745,649),new T.MeshBasicMaterial({map:new T.CanvasTexture(shadow.canvas),transparent:true,color:0x261711,opacity:.53,depthWrite:false}))
  floor.rotation.x=-PI/2;floor.position.set(50,-48,-2);scene.add(floor)
  // The halos are drawn as a few merged meshes rather than one object each: the lantern
  // strings over 팔정도 alone hold several hundred. They also stop growing on screen past
  // a set size, so a close view at night does not stack full-screen layers of glow.
  const sprites=new T.Group();scene.add(sprites)
  const glowUniforms={map:{value:halo},opacity:{value:0},limit:{value:3}}
  const billboard=new T.ShaderMaterial({uniforms:glowUniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute vec2 corner;attribute float size;attribute vec3 tint;uniform float limit;varying vec2 vUv;varying vec3 vTint;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);// Convert the cap to view-space metres at this depth for the ground camera.
float cap=projectionMatrix[2][3]<0.?max(0.,-mv.z)*limit/projectionMatrix[1][1]:limit;
mv.xy+=corner*min(size,cap);vUv=corner+.5;vTint=tint;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D map;uniform float opacity;varying vec2 vUv;varying vec3 vTint;
void main(){float a=texture2D(map,vUv).a*opacity;if(a<.004)discard;gl_FragColor=vec4(vTint,a);
#include <colorspace_fragment>
}`})
  const pool=new T.MeshBasicMaterial({map:halo,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
  const sets=new Map()
  for(const [xyz,size,c,flat,section] of glows){
    const name=section.startsWith('팔정도 연등')?section:'야간 조명',key=name+(flat?'/flat':'')
    if(!sets.has(key))sets.set(key,{name,flat,items:[]})
    sets.get(key).items.push([xyz,size,new T.Color(c)])
  }
  const square=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]]
  for(const {name,flat,items} of sets.values()){
    const pos=[],corner=[],size=[],tint=[],uv=[]
    for(const [[x,y,z],s,c] of items)for(const [u,v] of square){
      if(flat){pos.push(x+u*s,y,z-v*s);uv.push(u+.5,v+.5)}
      else{pos.push(x,y,z);corner.push(u,v);size.push(s)}
      tint.push(c.r,c.g,c.b)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute(flat?'color':'tint',new T.Float32BufferAttribute(tint,3))
    if(flat)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    else{g.setAttribute('corner',new T.Float32BufferAttribute(corner,2));g.setAttribute('size',new T.Float32BufferAttribute(size,1))}
    const mesh=new T.Mesh(g,flat?pool:billboard)
    mesh.name=name;mesh.frustumCulled=false;sprites.add(mesh)
  }
  const C=n=>new T.Color(n)
  const signColors={'sign-word':0xfff4e7,'sign-red':0xff4f14,'sign-orange':0xff9005,'sign-yellow':0xffcb06}
  let last='',shadowKey=''
  function update(minutes,target,width,perspective=false,routing=false){
    const t=minutes/60
    const day=smooth(5.6,7.4,t)*(1-smooth(16.9,19.1,t)),noon=smooth(6,10,t)*(1-smooth(15,18,t))
    const on=max(1-smooth(5.6,6,t),smooth(18,18.42,t))
    const key=minutes+'/'+routing
    if(key!==last){
      shrineLight.intensity=44*on
      pondLight.intensity=88*on
      stageLight.intensity=80*on
      gateLight.intensity=23*on
      sky.color.copy(C(0x859dee)).lerp(C(0xffdbce).lerp(C(0xd7e4ff),noon),day)
      sky.groundColor.copy(C(0x776396)).lerp(C(0xdfb79d),day)
      sky.intensity=.68+day*1.09
      sun.color.copy(C(0x9aaaff)).lerp(C(0xff9a4c).lerp(C(0xffefd5),noon),day)
      sun.intensity=.58+day*(2.61+.57*noon)
      bounce.intensity=.08+.65*day
      const bg=C(0x171f3a).lerp(C(0xf3baa0).lerp(C(0xf2ecde),noon),day)
      document.body.style.background='radial-gradient(ellipse at 50% 60%,#'+bg.getHexString()+',#'+bg.multiplyScalar(.78).getHexString()+')'
      for(const [m,k] of lights){
        if(signColors[k]){
          m.emissive.setHex(signColors[k])
          m.emissiveIntensity=on*(k==='sign-word'?1.35:1.17)
          continue
        }
        m.emissive.setHex(k==='lantern'?0xff7519:k==='lamp'?0xffcb74:0xffbd68)
        m.emissiveIntensity=on*(k==='lantern'?1.72:k==='lamp'?2.3:.65)
      }
      glowUniforms.opacity.value=on*.82;pool.opacity=on*.58
      sprites.visible=on>0&&!routing
      last=key
    }
    glowUniforms.limit.value=perspective?248/innerHeight:150*width/Math.max(innerWidth,innerHeight)
    const span=width>420?900:width>245?490:width>129?340:190
    const x=Math.round(target.x/(span*.12))*span*.12,z=Math.round(target.z/(span*.12))*span*.12
    const bin=Math.floor(minutes/4)
    const token=[span,x,z,bin].join()
    if(token!==shadowKey){
      const angle=(clamp(bin*4/60,6,18)-6)/12*PI-.322
      const height=.22+1.27*max(0,sin((t-6)/12*PI))
      sun.target.position.set(x,12,z)
      sun.position.set(x+cos(angle)*600,12+height*600,z+sin(angle)*600)
      const cam=sun.shadow.camera
      Object.assign(cam,{left:-span/2,right:span/2,top:span/2,bottom:-span/2,near:10,far:1650})
      cam.updateProjectionMatrix()
      renderer.shadowMap.needsUpdate=true;shadowKey=token
    }
  }
  return update
}

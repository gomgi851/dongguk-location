// Same origin and 3:1 axis rotation as the terrain and OpenStreetMap footprints.
// Three.js uses +Z towards the lower edge of the model. Units are metres.
export function projectLocation({latitude,longitude,accuracy}){
  if(![latitude,longitude,accuracy].every(Number.isFinite)||accuracy<0)return {error:'위치 정보를 확인할 수 없어요'}
  const east=(longitude-127)*88357,south=(37.5582-latitude)*110988
  const x=(3*east+south)/Math.sqrt(10),z=(3*south-east)/Math.sqrt(10)
  // Never extrapolate the height grid or pin a distant user to the map edge.
  if(x< -260||x>360||z< -272||z>268)return {error:'지도 범위 밖이에요'}
  if(accuracy>100)return {error:'위치 오차가 커요 · 야외에서 다시 시도'}
  return {x,z,accuracy}
}

export function locationControl({height,center,invalidate}){
  const button=document.querySelector('#locate'),stop=document.querySelector('#stop-location')
  const status=document.querySelector('#location-status'),marker=document.querySelector('#position')
  let watch=null,generation=0,point=null,notice
  function message(text){
    status.textContent=text
    status.hidden=!text
  }
  function end(text=''){
    generation++
    clearTimeout(notice)
    if(watch!==null)navigator.geolocation.clearWatch(watch)
    watch=point=null
    stop.hidden=!text
    marker.hidden=true
    button.setAttribute('aria-pressed','false')
    button.title='내 위치 표시'
    stop.setAttribute('aria-label','안내 닫기')
    message(text)
    if(text)notice=setTimeout(()=>end(),10000)
  }
  function start(){
    end()
    if(!window.isSecureContext)return end('HTTPS 주소로 열어 주세요')
    if(!navigator.geolocation)return end('브라우저에서 위치를 사용할 수 없어요')
    const id=generation
    message('위치 찾는 중…')
    button.setAttribute('aria-pressed','true')
    button.title='내 위치로 이동'
    stop.hidden=false
    stop.setAttribute('aria-label','위치 표시 끄기')
    let first=true
    function update({coords}){
      if(id!==generation)return
      clearTimeout(notice)
      const p=projectLocation(coords)
      if(p.error){
        point=null
        marker.hidden=true
        message(p.error)
        return
      }
      point={...p,y:height(p.x,p.z)+.25}
      message('정확도 약 '+Math.max(1,Math.round(p.accuracy))+' m')
      if(first)center(point)
      first=false
      invalidate()
    }
    function fail({code}){
      if(id!==generation)return
      if(code===1)return end('브라우저에서 위치 권한을 허용해 주세요')
      // A watch can recover after temporary loss of signal. Hide the stale fix.
      point=null
      marker.hidden=true
      message('위치를 다시 찾는 중…')
      clearTimeout(notice)
      notice=setTimeout(()=>end('위치 서비스를 확인해 주세요'),20000)
    }
    try{
      notice=setTimeout(()=>end('시간 초과 · 다시 눌러 주세요'),30000)
      watch=navigator.geolocation.watchPosition(update,fail,{enableHighAccuracy:true,maximumAge:0})
    }catch{end('위치 서비스를 확인해 주세요')}
  }
  button.onclick=()=>point?center(point):start()
  stop.onclick=()=>end()
  window.addEventListener('pagehide',()=>end())
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&watch!==null)end()
  })

  // A separate overlay keeps the dot visible through roofs and out of exported PNGs.
  return function drawPosition(camera,eye){
    marker.hidden=!point||eye
    if(marker.hidden)return
    const {x,y,z,accuracy}=point
    const p=camera.position.clone().set(x,y,z).project(camera)
    const diameter=2*accuracy*camera.zoom*innerHeight/(camera.top-camera.bottom)
    marker.style.left=(p.x+1)*50+'%'
    marker.style.top=(1-p.y)*50+'%'
    marker.style.width=diameter+'px'
    marker.style.height=diameter*Math.abs(camera.matrixWorld.elements[9])+'px'
  }
}

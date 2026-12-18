import assert from 'node:assert/strict'
import {buildings,gates} from '../src/footprints.js'
import {projectLocation} from '../src/location.js'
import {grade} from '../src/land.js'

// Fixed OpenStreetMap reference points, in the order used in footprints.js.
const corner=name=>buildings.find(b=>b[0]===name)[2][0]
const reference=[
  [126.9992947,37.5606141,gates[0].slice(1)],
  [127.0033878,37.5587235,gates[1].slice(1)],
  [127.000344,37.5573921,corner('명진관')],
  [126.9989536,37.5582089,corner('중앙도서관')],
  [126.9975556,37.5583364,corner('남산학사')]
]
const locate=(longitude,latitude,accuracy=8)=>projectLocation({longitude,latitude,accuracy})
for(const [longitude,latitude,[a,b]] of reference){
  const {x,z}=locate(longitude,latitude)
  assert.ok(Math.hypot(a-x,b-z)<.5)
  assert.ok(Number.isFinite(grade(x,z)))
}
assert.deepEqual(locate(127,37.5582),{x:0,z:0,accuracy:8})
for(const [lon,lat] of [[127.02,37.5582],[126.98,37.5582],[127,37.57],[127,37.54],[NaN,0]]){
  assert.ok(locate(lon,lat).error)
}
assert.ok(locate(127,37.5582,200).error)
console.log('위치 변환 기준점 5곳, 원점, 지도 범위, 정확도 검사 통과')

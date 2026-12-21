// A ida e a volta ocupam faixas distintas. Cada semana atrai a
// cobrinha para o dia mais ativo de cada faixa.
function circuit(columns, cells) {
  const top = Array.from({length:columns},(_,i)=>Math.round(1.4+1.3*Math.sin(i*.58)))
  const bottom = top.map((_,i)=>Math.round(5+Math.cos(i*.73)))
  for (const {column,row} of [...cells].sort((a,b)=>a.value-b.value)) {
    const lane = row<=3 ? top : bottom
    lane[column] = row
  }
  const last = columns-1
  for (const [edge,near] of [[0,1],[last,last-1]]) {
    top[edge] = top[near] = Math.min(1,top[edge],top[near])
    bottom[edge] = bottom[near] = Math.max(5,bottom[edge],bottom[near])
  }
  const points = []
  let x=0, y=top[0]
  function go(col,row) {
    while (x!==col) { points.push([x,y]); x+=Math.sign(col-x) }
    while (y!==row) { points.push([x,y]); y+=Math.sign(row-y) }
  }
  for (let i=1;i<=last;i++) go(i,top[i])
  go(last,bottom[last])
  for (let i=last-1;i>=0;i--) go(i,bottom[i])
  go(0,top[0])
  return points
}

// Mede cada curva para que a coleta coincida com a passagem da cabeça.
// Um arco quadrático de canto reto mede aproximadamente 1,62323 raios.
function route(points, xy) {
  const hits = new Map()
  const radius = .38
  let path = '', length = 0
  for (const [i,p] of points.entries()) {
    const prev = points[(i+points.length-1)%points.length]
    const next = points[(i+1)%points.length]
    const turn = prev[0]!==next[0] && prev[1]!==next[1]
    const near = other => xy(...p.map((v,k)=>v+(other[k]-v)*radius))
    path += (i?'L':'M')+near(prev)+'Q'+xy(...p)+' '+near(next)
    const arc = radius*(turn?1.62323:2)
    hits.set(p.join(','),length+arc/2)
    length += arc+1-2*radius
  }
  return {path:path+'Z',length,hits}
}

const duration = 14
const phase = 1.3
const repeat = `dur="${duration}s" repeatCount="indefinite"`

function pickup(position, step, time) {
  const begin = ((phase+duration-time)%duration).toFixed(4)
  const timing = `begin="-${begin}s" ${repeat}`
  return `<g class="pickup" transform="translate(${position}) scale(${step/16})">
    <rect x="-6.6" y="-6.6" width="13.2" height="13.2" rx="2.9" fill="#1c1e21" opacity="0">
      <animate attributeName="opacity" values="1;1;0;0" keyTimes="0;.13;.16;1" ${timing}/>
    </rect>
    <g opacity="0" fill="none" stroke="white">
      <animate attributeName="opacity" values="1;.85;0;0" keyTimes="0;.009;.039;1" ${timing}/>
      <circle r="6" stroke-width="1.5">
        <animate attributeName="r" values="6;21;21" keyTimes="0;.031;1" ${timing}/>
      </circle>
      <path d="M-7-7l-3-3M7-7l3-3M-7 7l-3 3M7 7l3 3" stroke-width="1.6" stroke-linecap="round">
        <animateTransform attributeName="transform" type="scale" values=".75;1.9;1.9" keyTimes="0;.039;1" ${timing}/>
      </path>
    </g>
  </g>`
}

export function snake(columns, cells, x, y, step) {
  const xy = (col,row) => (x+col*step).toFixed(3)+' '+(y+row*step).toFixed(3)
  const {path,length,hits} = route(circuit(columns,cells),xy)
  const out = [`<defs><path id="route" d="${path}"/>
    <linearGradient id="scales" x2="0" y2="1">
      <stop stop-color="#fff"/><stop offset=".45" stop-color="#dae3ed"/><stop offset="1" stop-color="#8b97a8"/>
    </linearGradient></defs><g class="snake">`]
  for (const {column,row} of cells) {
    const distance = hits.get(column+','+row)
    if (distance!==undefined) out.push(pickup(xy(column,row),step,duration*distance/length))
  }
  // Espaçamento proporcional ao tamanho das casas, inclusive no celular.
  for (let i=15;i>=0;i--) {
    const scale = step/16*(1-i*.036)
    const lag = duration*(i*.74-.009*i*i)/length
    const body = `<rect x="-7.6" y="-6.6" width="15.2" height="13.2" rx="5" fill="url(#scales)" stroke="#404853" stroke-width=".7" opacity="${(1-i*.045).toFixed(3)}"/>`
    const head = `<path d="M8 0h5l3-2m-3 2 3 2" stroke="#fff" stroke-linecap="round" stroke-width="1.5" fill="none">
      <animate attributeName="opacity" values="0;0;1;1;0;0" keyTimes="0;.52;.59;.78;.85;1" dur="1s" repeatCount="indefinite"/>
      </path>
      <rect x="-9" y="-8.5" width="19" height="17" rx="7" fill="white" stroke="#afb8c2" stroke-width=".7"/>
      <g fill="#050609"><circle cx="3" cy="-3.5" r="2.1"/><circle cx="3" cy="3.5" r="2.1"/></g>`
    out.push(`<g><animateMotion rotate="auto" calcMode="paced" ${repeat} begin="-${(phase-lag).toFixed(5)}s"><mpath xlink:href="#route"/></animateMotion>
      <g transform="scale(${scale.toFixed(4)})">${i?body:head}</g></g>`)
  }
  return out.join('\n')+'</g>'
}

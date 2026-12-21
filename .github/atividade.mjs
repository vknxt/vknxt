// Estatísticas públicas do GitHub. Nenhuma referência a projetos individuais.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { writeHeaders } from './topo.mjs'
import { icon as languageIcon, repositoryTools, writeTechnologies } from './tecnologias.mjs'

const query = `query($after: String) {
  user(login: "vknxt") {
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 50, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
      pageInfo { hasNextPage endCursor }
      nodes { nameWithOwner defaultBranchRef { target { oid } }
        languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
        edges { size node { name color } }
      } }
    }
  }
}`
const languages = new Map()
const tools = new Set()
let after, collection
do {
  const args = ['api', 'graphql', '-f', 'query=' + query]
  if (after) args.push('-f', 'after=' + after)
  const { data, errors } = JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 8e6 }))
  if (errors || !data?.user) throw new Error('Falha na consulta ao GitHub')
  collection = data.user.contributionsCollection
  const { nodes, pageInfo } = data.user.repositories
  for (const repo of nodes) {
    for (const tool of repositoryTools(repo)) tools.add(tool)
    for (const { size, node } of repo.languages.edges) {
      const entry = languages.get(node.name) || { ...node, bytes: 0 }
      entry.bytes += size
      languages.set(node.name, entry)
    }
  }
  after = pageInfo.hasNextPage && pageInfo.endCursor
} while (after)

const { totalContributions: total, weeks } = collection.contributionCalendar
const days = weeks.flatMap(w => w.contributionDays)
const active = days.filter(d => d.contributionCount)
if (days.length < 360 || days.reduce((s,d) => s+d.contributionCount, 0) !== total)
  throw new Error('Calendário incompleto')

const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']
const month = date => months[Number(date.slice(5,7))-1]
const shortDate = date => Number(date.slice(8)) + ' ' + month(date)
const peak = days.reduce((a,b) => b.contributionCount > a.contributionCount ? b : a)
let longest = 0, streak = 0, longestEnd = 0
const monthly = new Map()
for (const [i,day] of days.entries()) {
  const key = day.date.slice(0,7)
  monthly.set(key, (monthly.get(key) || 0) + day.contributionCount)
  streak = day.contributionCount ? streak+1 : 0
  if (streak>longest) {
    longest = streak
    longestEnd = i
  }
}
function period(end, length) {
  if (!length) return 'Sem sequência'
  const first = days[end-length+1].date
  const last = days[end].date
  if (length===1) return shortDate(last)+' '+last.slice(0,4)
  if (first.slice(0,7)===last.slice(0,7)) return Number(first.slice(8))+' a '+shortDate(last)
  return shortDate(first)+' a '+shortDate(last)
}

const all = [...languages.values()].sort((a,b) => b.bytes-a.bytes || a.name.localeCompare(b.name,'en'))
const bytes = all.reduce((sum, item) => sum+item.bytes, 0)
if (!bytes) throw new Error('Sem dados de linguagens')
// Até seis linhas na legenda, sem esconder a última linguagem em "Outras".
const limit = all.length > 6 ? 5 : 6
const segment = all.slice(0,limit)
const other = all.slice(limit).reduce((sum,item) => sum+item.bytes, 0)
if (other) segment.push({ name: 'Outras', color: '#989ca3', bytes: other, grouped: true })
const number = value => value.toLocaleString('pt-BR')
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label = (x,y,txt,size=17,color='#ddd',weight=400,align='start') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${escape(txt)}</text>`
const line = (x,y,w,h=0) => `<path d="M${x} ${y}l${w} ${h}" stroke="#2a2a2a"/>`
const icon = (x,y,shape) => `<g transform="translate(${x} ${y})" stroke="#efefef" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${shape}"/></g>`
const trophy = 'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10'
const flame = 'M10 2c0 7-6 8-6 13a8 8 0 0 0 16 0c0-4-2-6-3-7 0 3-2 4-2 4 1-5-3-9-5-10Zm1 11c-1 3-3 4-2 7a3.6 3.6 0 0 0 7-1c0-2-2-4-2-4s0 2-1 2z'
// Duas casas preservam as parcelas pequenas. A soma continua em 100%.
const shares = segment.map(({bytes: n}) => 10000*n/bytes)
const rounded = shares.map(Math.floor)
const leftovers = 10000-rounded.reduce((a,b) => a+b,0)
shares.map((v,i) => ({ i, fraction:v-rounded[i] }))
  .sort((a,b) => b.fraction-a.fraction)
  .slice(0,leftovers).forEach(({i}) => rounded[i]++)

const layersIcon = 'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5'
const mono = "Consolas,'Liberation Mono',monospace"
const percent = i => rounded[i] ? (rounded[i]/100).toFixed(2).replace('.',',')+'%' : '<0,01%'
const units = n => number(n)+(n===1?' dia':' dias')
const title = (x,y,text,mobile) => `<text x="${x}" y="${y}" fill="#fafafa" font-weight="bold" font-size="${mobile?21:24}" letter-spacing="-.6">${escape(text)}</text>`

function report(mobile, animated) {
  const width = mobile ? 420 : 920
  const margin = mobile ? 22 : 44
  const inner = width - 2*margin
  const right = width-margin
  const out = []
  const add = (...items) => out.push(...items)
  const divider = y => line(margin,y,inner)
  const sub = '#c1c5cb'
  const num = (x,y,value,size,align='start') =>
    `<text x="${x}" y="${y}" font-family="${mono}" font-size="${size}" text-anchor="${align}" fill="#ededef">${escape(value)}</text>`

  add(divider(1),title(margin,mobile?42:49,'Atividade no GitHub',mobile),
      label(right,mobile?41:48,'Últimos 12 meses',mobile?14:17,sub,400,'end'))

  const stats = [[total,'Contribuições'],[collection.totalCommitContributions,'Commits'],[active.length,'Dias ativos']]
  const col = inner/3
  stats.forEach(([n,name],i) => {
    const x = Math.round(margin+col*(i+.5))
    const size = Math.min(mobile?44:58, Math.floor((col-6)/(.54*number(n).length)))
    add(`<text x="${x}" y="${mobile?106:131}" font-size="${size}" text-anchor="middle" font-weight="bold" letter-spacing="-1.7" fill="white">${number(n)}</text>`,
        label(x,mobile?134:164,name,mobile?16:19,sub,400,'middle'))
    if(i) add(line(Math.round(margin+i*col),mobile?72:83,0,mobile?62:79))
  })

  // Meses parciais nas pontas do intervalo recebem o ano na legenda.
  const entries = [...monthly]
  const max = Math.max(1,...monthly.values())
  const plotTop = mobile ? 219 : 259
  const bottom = plotTop+(mobile?105:125)
  const inset = mobile ? 19 : 24
  const dx = (inner-2*inset)/(entries.length-1)
  const dots = entries.map(([key,n],i) => [Math.round(margin+inset+i*dx),bottom-(bottom-plotTop)*n/max,key,n])
  // Suaviza os encontros sem ultrapassar o valor de nenhum mês.
  const path = dots.map(([x,y],i) => {
    if (!i) return 'M'+x+' '+y.toFixed(1)
    const [prevX,prevY] = dots[i-1]
    const arc = (x-prevX)*.36
    return 'C'+(prevX+arc).toFixed(1)+' '+prevY.toFixed(1)+' '+(x-arc).toFixed(1)+' '+y.toFixed(1)+' '+x+' '+y.toFixed(1)
  }).join('')
  add(label(margin,plotTop-48,'Contribuições por mês',mobile?16:18,'#ededee',600))
  for (let i=1;i<=3;i++) {
    const y = Math.round(bottom-(bottom-plotTop)*i/3)
    add(`<path d="M${margin} ${y}H${right}" stroke="#272a2e" stroke-dasharray="2 6"/>`)
  }
  add(`<path d="${path}V${bottom}H${margin+inset}Z" fill="url(#area)"/>
<path d="${path}" stroke-linejoin="round" fill="none" stroke="#eef1f5" stroke-width="2.5"/>`)
  dots.forEach(([x,y,date,n],i) => {
    const edge = !i || i===entries.length-1
    if(n){
      add(`<path d="M${x} ${y}V${bottom}" stroke="#dce5f1" stroke-opacity=".32" stroke-dasharray="2 4"/>
<circle cx="${x}" cy="${y}" r="16" fill="url(#glow)"/><circle cx="${x}" cy="${y}" r="10" fill="#fff" opacity=".15"/><circle cx="${x}" cy="${y}" r="4.7" fill="#fff" stroke="#080808" stroke-width="1.7"/>`)
      add(num(x,y-14,n,mobile?16:18,'middle'))
    } else add(`<circle cx="${x}" cy="${y}" r="3" stroke="#c4c7cc" stroke-width="1.4" fill="#090a0b"/>`)
    if(edge || !mobile || (i%2===0 && i<entries.length-2)) {
      const tick = edge ? month(date)+'/'+date.slice(2,4) : month(date)
      add(label(x,bottom+29,tick,mobile?14:16,sub,400,'middle'))
    }
  })

  // Duas faixas independentes permitem voltar sem cruzar o próprio corpo.
  const gridY = bottom+(mobile?52:61)
  const step = inner/(weeks.length-.23)
  const size = step*.77
  const topLane = [], bottomLane = []
  const xy = (column,row) => [margin+column*step+size/2,gridY+row*step+size/2]
  weeks.forEach((week,i) => {
    const x = margin+i*step
    let up = Math.round(1.35+1.2*Math.sin(i*.60)), down = Math.round(5+Math.cos(i*.74))
    let high = 0, low = 0
    for(const d of week.contributionDays) {
      const row = new Date(d.date+'T00:00:00Z').getUTCDay()
      const y = gridY+row*step
      const color = !d.contributionCount?'#1c1e21':d.contributionCount<2?'#888e96':d.contributionCount<5?'#bdc1c8':'#fff'
      add(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="${mobile?1.4:2.8}" fill="${color}"/>`)
      if (row<=3 && d.contributionCount>high) {high=d.contributionCount;up=row}
      if (row>=4 && d.contributionCount>low) {low=d.contributionCount;down=row}
    }
    topLane.push(up)
    bottomLane.push(down)
  })

  // Fecha as extremidades e arredonda somente as curvas do trajeto.
  const last=weeks.length-1
  topLane[0]=topLane[1]=topLane[last]=topLane[last-1]=1
  bottomLane[0]=bottomLane[1]=bottomLane[last]=bottomLane[last-1]=5
  const points = []
  for (const [lane,dir] of [[topLane,1],[bottomLane,-1]]) {
    let i = dir>0 ? 0 : last
    points.push(xy(i,lane[i]))
    for (i+=dir; i>=0 && i<=last; i+=dir) {
      if (lane[i]!==lane[i-dir]) points.push(xy(i,lane[i-dir]))
      points.push(xy(i,lane[i]))
    }
  }
  const near = (pt,other)=>pt.map((v,k)=>v+Math.sign(other[k]-v)*.39*step)
  const coords = p=>p.map(v=>v.toFixed(2)).join(' ')
  let trail = ''
  const count = points.length
  points.forEach((pt,i)=>{
    const before=near(pt,points[(i+count-1)%count])
    const after=near(pt,points[(i+1)%count])
    trail+=(i?'L':'M')+coords(before)+'Q'+coords(pt)+' '+coords(after)
  })
  // A mesma duração e uma pequena defasagem mantêm os segmentos juntos em cada volta.
  if (animated) {
    add(`<defs><path id="route" d="${trail}Z"/></defs><g class="snake">`)
    const colors=['#fff','#f9fafb','#e3e6ea','#ccd1d7','#b0b7bf','#939ca7','#78818d','#646c77','#515864','#424954','#363b44']
    for (let i=colors.length-1;i>=0;i--) {
      const s=size*(i===0?1.15:1-i*.035)
      const part = i===0
        ? '<rect x="-6.4" y="-5.5" width="13.4" height="11" rx="4.5"/><g fill="#090b0e"><circle cx="2.7" cy="-2.15" r="1.14"/><circle cx="2.7" cy="2.15" r="1.14"/></g>'
        : '<rect x="-6" y="-5" width="12" height="10" rx="3.5"/>'
      add(`<g fill="${colors[i]}"><animateMotion rotate="auto" calcMode="paced" dur="14s" begin="-${(1.30-i*.061).toFixed(3)}s" repeatCount="indefinite"><mpath xlink:href="#route"/></animateMotion><g transform="scale(${(s/10).toFixed(3)})">${part}</g></g>`)
    }
    add('</g>')
  }
  const rule = Math.ceil(gridY+7*step+(mobile?22:32))
  const langY = rule+(mobile?40:48)
  const rows = segment.length
  const pitch = mobile?37:39
  const extra = Math.max(0,rows-4)*pitch
  const recordY = mobile?langY+235+extra:langY
  const recordX = mobile?margin:522
  const colEnd = mobile?right:464
  add(divider(rule), title(margin,langY,'Linguagens mais usadas',mobile))
  const cx = mobile?margin+68:margin+79
  const cy = langY+101+(mobile?extra/2:39)
  const r = mobile?57:67
  let offset = 0
  const listX = cx+r+(mobile?32:39)
  const textX = listX+(mobile?23:27)
  // Uma volta inclui o total de linguagens e uma pausa por item da legenda.
  const slots = rows+1
  const duration = 14
  const fade = i => {
    const begin = ((slots-i)%slots)*duration/slots+.25
    const times = [0,.017,1/slots,1/slots+.017,1].map(v=>v.toFixed(5)).join(';')
    return `<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="${times}" begin="-${begin.toFixed(3)}s" dur="${duration}s" repeatCount="indefinite"/>`
  }
  const legend = [], highlights = []
  add('<g class="wheel">')
  if (animated) add(`<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="360 ${cx} ${cy}" dur="${duration}s" repeatCount="indefinite"/>`)
  for(const [i,{name,color,bytes:n,grouped}] of segment.entries()) {
    const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : '#aaa'
    const length = n*1000/bytes
    const gap = rows>1?Math.min(7,length*.22):0
    add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" pathLength="1000" stroke="${tint}" stroke-width="${mobile?19:21}" stroke-dasharray="${(length-gap).toFixed(3)} 1000" stroke-dashoffset="${(-offset).toFixed(3)}" transform="rotate(-90 ${cx} ${cy})"/>`)
    offset += length
    const mid = Math.round(cy+(i-(rows-1)/2)*pitch)
    const pct = percent(i)
    const symbolSize = (mobile?22:24) + (['Dockerfile','Batchfile'].includes(name)?5:0)
    const symbol = grouped ? icon(listX-12,mid-12,layersIcon)
      : languageIcon(name,tint,listX,mid,symbolSize,'stat'+i)
    const available = colEnd-textX-(mobile?74:85)
    const fontSize = Math.min(mobile?16:18,Math.max(12,Math.floor(available/(.58*name.length))))
    const fit = name.length*fontSize*.59>available ? ` textLength="${available}" lengthAdjust="spacingAndGlyphs"` : ''
    if (animated) {
      const mark = grouped ? icon(cx-12,cy-22,layersIcon)
        : languageIcon(name,tint,cx,cy-(mobile?10:12),symbolSize+(mobile?8:13),'focus'+i)
      highlights.push(`<g class="focus" opacity="0">${fade(i+1)}
        <rect x="${listX-19}" y="${mid-17}" width="${colEnd-listX+26}" height="34" rx="7" fill="${tint}" fill-opacity=".17"/>
        <path d="M${listX-19} ${mid-9}v18" stroke="${tint}" stroke-linecap="round" stroke-width="3"/>
        ${mark}${label(cx,cy+(mobile?22:26),pct,mobile?16:19,'#fff',700,'middle')}</g>`)
    }
    legend.push(symbol,
        `<text x="${textX}" y="${mid+6}" font-size="${fontSize}" fill="#f2f4f7"${fit}>${escape(name)}</text>`,
        num(colEnd,mid+6,pct,mobile?15:17,'end'))
    if (i<rows-1) legend.push(`<path d="M${textX} ${mid+Math.floor(pitch/2)}H${colEnd}" stroke="#191b1f"/>`)
  }
  add('</g>',`<circle cx="${cx}" cy="${cy}" r="${r-16}" fill="#0b0c0e" stroke="#24272b"/>`,
      '<g class="count">',animated?fade(0):'',
      label(cx,cy+4,all.length,mobile?30:36,'white',700,'middle'),
      label(cx,cy+(mobile?21:24),all.length===1?'linguagem':'linguagens',mobile?12:14,'#c1c5cb',400,'middle'),
      '</g>',...highlights,...legend)
  if(mobile) add(divider(recordY-40))
  else add(line(493,langY-15,0,264))
  add(title(recordX,recordY,'Sequências e recordes',mobile))
  const half = (right-recordX)/2
  const runs = [
    [flame,'Sequência atual',streak,days.length-1],
    [trophy,'Maior sequência',longest,longestEnd]
  ]
  runs.forEach(([d,name,length,end],i) => {
    const x = recordX+half*(i+.5)
    add(icon(x-79,recordY+30,d),
        label(x+15,recordY+48,name,17,'#e3e6ec',500,'middle'),
        `<text x="${x}" y="${recordY+105}" fill="white" font-size="48" font-weight="bold" text-anchor="middle">${length}<tspan font-size="21" font-weight="400" fill="#d4d7dd"> ${length===1?'dia':'dias'}</tspan></text>`,
        label(x,recordY+133,period(end,length),16,sub,400,'middle'))
  })
  add(line(recordX+half,recordY+34,0,99),line(recordX,recordY+158,right-recordX))
  const y = recordY+207
  const share = total ? (100*peak.contributionCount/total).toLocaleString('pt-BR',{maximumFractionDigits:1})+'%' : '—'
  const peakText = number(peak.contributionCount)+(peak.contributionCount===1?' contribuição':' contribuições')
  add(`<g transform="translate(${recordX+1} ${y-27})">
    <rect width="54" height="56" rx="9" fill="#101216" stroke="#51565d"/>
    <path d="M0 19h54M14 -3v7m26-7v7" fill="none" stroke="#bbbfc5" stroke-width="2" stroke-linecap="round"/>
    ${label(27,14,total?month(peak.date).toUpperCase():'—',12,'#e4e7ec',700,'middle')}
    ${label(27,47,total?Number(peak.date.slice(8)):'—',27,'white',700,'middle')}</g>`,
    label(recordX+72,y-7,'Dia mais ativo',16,sub),
    label(recordX+72,y+20,peakText,Math.min(20,Math.floor((right-recordX-158)/(.53*peakText.length))),'white',700),
    label(right,y+1,share,23,'#fff',700,'end'),
    label(right,y+22,'do total',15,sub,400,'end'))

  const height = recordY+283
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width*2}" height="${height*2}" viewBox="0 0 ${width} ${height}" role="img" font-family="Arial,Helvetica,sans-serif">
<title>Últimos 12 meses no GitHub — ${total} contribuições, ${collection.totalCommitContributions} commits e ${active.length} dias ativos. ${total?'Pico em '+shortDate(peak.date)+' com '+number(peak.contributionCount)+' contribuições.':''}</title>
<desc>Sequência atual de ${units(streak)}. Maior sequência de ${units(longest)}. ${segment.map(({name},i)=>escape(name+' '+percent(i))).join(', ')}.</desc>
<style>@media(prefers-reduced-motion:reduce){.snake,.focus{display:none}.wheel{transform:none!important}.count{opacity:1!important}}</style>
<defs><radialGradient id="glow"><stop stop-color="#eaf3ff" stop-opacity=".29"/><stop offset="1" stop-color="#dae8ff" stop-opacity="0"/></radialGradient>
<linearGradient id="area" x2="0" y2="1"><stop stop-color="#eff4ff" stop-opacity=".44"/><stop offset=".65" stop-color="#b7c3d4" stop-opacity=".14"/><stop offset="1" stop-color="#e4e9ff" stop-opacity=".025"/></linearGradient></defs>
<rect width="100%" height="100%" fill="#000"/>
${out.join('\n')}
</svg>\n`
  const suffix = mobile ? '-mobile.svg' : '.svg'
  writeFileSync('assets/atividade'+(animated?'':'-fixa')+suffix,svg)
}
for (const mobile of [false,true]) {
  report(mobile,true)
  report(mobile,false)
}
writeHeaders(all)
writeTechnologies(all, tools)
console.log({ total, commits: collection.totalCommitContributions, active: active.length, longest, streak })

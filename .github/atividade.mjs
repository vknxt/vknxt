// Estatísticas públicas do GitHub. Nenhuma referência a projetos individuais.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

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
      nodes { languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
        edges { size node { name color } }
      } }
    }
  }
}`
const languages = new Map()
let after, collection
do {
  const args = ['api', 'graphql', '-f', 'query=' + query]
  if (after) args.push('-f', 'after=' + after)
  const { data, errors } = JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 8e6 }))
  if (errors || !data?.user) throw new Error('Falha na consulta ao GitHub')
  collection = data.user.contributionsCollection
  const { nodes, pageInfo } = data.user.repositories
  for (const repo of nodes) {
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
if (days.length < 360 || !active.length || days.reduce((s,d) => s+d.contributionCount, 0) !== total)
  throw new Error('Calendário incompleto')

const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez']
const month = date => months[Number(date.slice(5,7))-1]
const shortDate = date => Number(date.slice(8)) + ' ' + month(date)
const peak = active.reduce((a,b) => b.contributionCount > a.contributionCount ? b : a)
let longest = 0, streak = 0
const monthly = new Map()
for (const day of days) {
  const key = day.date.slice(0,7)
  monthly.set(key, (monthly.get(key) || 0) + day.contributionCount)
  streak = day.contributionCount ? streak+1 : 0
  longest = Math.max(longest, streak)
}

const all = [...languages.values()].sort((a,b) => b.bytes-a.bytes)
const bytes = all.reduce((sum, item) => sum+item.bytes, 0)
if (!bytes) throw new Error('Sem dados de linguagens')
const segment = all.slice(0,3)
const other = all.slice(3).reduce((sum,item) => sum+item.bytes, 0)
if (other) segment.push({ name: 'Outras', color: '#989ca3', bytes: other })
const number = value => value.toLocaleString('pt-BR')
const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const label = (x,y,txt,size=17,color='#ddd',weight=400,align='start') =>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${align}">${escape(txt)}</text>`
const line = (x,y,w,h=0) => `<path d="M${x} ${y}l${w} ${h}" stroke="#2a2a2a"/>`
const icon = (x,y,shape) => `<g transform="translate(${x} ${y})" stroke="#efefef" fill="none" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${shape}"/></g>`
const trophy = 'M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10'
const flame = 'M10 2c0 7-6 8-6 13a8 8 0 0 0 16 0c0-4-2-6-3-7 0 3-2 4-2 4 1-5-3-9-5-10Zm1 11c-1 3-3 4-2 7a3.6 3.6 0 0 0 7-1c0-2-2-4-2-4s0 2-1 2z'
const trend = 'M2 18l6-7 5 4 9-10m-7 0h7v7'
const code = 'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18'
const timeline = 'M2 13h5l3-9 4 16 3-10 2 3h3'

function report(mobile) {
  const width = mobile ? 420 : 880
  const margin = mobile ? 20 : 38
  const inner = width - 2*margin
  const out = []
  const add = (...items) => out.push(...items)
  const heading = (x,y,d,title) => add(icon(x,y-18,d), label(x+35,y,title,20,'white',700))
  heading(margin,43,trend,'Estatísticas do GitHub')
  add(label(width-margin,43,'Últimos 12 meses',mobile ? 13 : 16,'#aaa',400,'end'))
  const cell = inner/3
  const stats = [[total,'Contribuições'],[collection.totalCommitContributions,'Commits'],[active.length,'Dias ativos']]
  stats.forEach(([n,title],i) => {
    const x = Math.round(margin + cell*(i+.5))
    add(label(x,110,number(n),mobile?40:48,'white',700,'middle'),
        label(x,140,title,mobile?16:19,'#c6c6c6',400,'middle'))
    if (i) add(line(Math.round(margin+i*cell),76,0,64))
  })
  add(line(margin,169,inner))
  const records = [[flame,'Sequência atual',streak],[trophy,'Maior sequência',longest]]
  records.forEach(([shape,title,n],i) => {
    const x = margin + i*inner/2
    const part = n === 1 ? ' dia' : ' dias'
    if (mobile) add(icon(x+4,189,shape),label(x+36,207,title,15),label(x+36,235,n+part,21,'white',700))
    else add(icon(x+16,190,shape),label(x+52,208,title,18),label(x+inner/2-18,208,n+part,20,'white',700,'end'))
  })
  add(line(width/2,189,0,mobile?49:24))
  const langY = mobile ? 299 : 276
  add(line(margin,langY-44,inner))
  heading(margin,langY,code,'Linguagens mais usadas')
  add(`<clipPath id="bar"><rect x="${margin}" y="${langY+22}" width="${inner}" height="14" rx="7"/></clipPath><g clip-path="url(#bar)">`)
  let offset = 0
  const legend = []
  segment.forEach(({name,color,bytes: count},i) => {
    const tint = /^#[0-9a-f]{6}$/i.test(color) ? color : '#aaa'
    const ratio = count / bytes
    const w = inner*ratio
    add(`<rect x="${(margin+offset).toFixed(2)}" y="${langY+22}" width="${(w+.3).toFixed(2)}" height="14" fill="${tint}"/>`)
    offset += w
    const x = mobile ? margin + (i%2)*196 : margin + [0,227,408,642][i]
    const y = langY+69+(mobile?Math.floor(i/2)*30:0)
    const percent = (ratio*100).toFixed(1).replace('.',',')+'%'
    legend.push(`<circle cx="${x+6}" cy="${y-5}" r="6" fill="${tint}"/>`,
      label(x+21,y,name+'  '+percent,mobile?15:17,'#ddd',500))
  })
  add('</g>',...legend)
  const top = langY + (mobile ? 158 : 135)
  add(line(margin,top-42,inner))
  heading(margin,top,timeline,'Contribuições por mês')
  const peakText = 'Melhor dia · '+shortDate(peak.date)+' · '+number(peak.contributionCount)+' contribuições'
  add(label(mobile?margin:width-margin,mobile?top+29:top,peakText,mobile?15:16,'#bebebe',400,mobile?'start':'end'))
  const entries = [...monthly]
  const max = Math.max(...monthly.values())
  const bottom = top + (mobile?184:171)
  const inset = mobile ? 18 : 22
  const dx = (inner-2*inset)/(entries.length-1)
  const dots = entries.map(([date,n],i) => [Math.round(margin+inset+dx*i), bottom-Math.round(n/max*110),date,n])
  const path = 'M'+dots.map(([x,y]) => x+' '+y).join('L')
  for (let i=0;i<4;i++) add(line(margin,bottom-i*34,inner))
  add(`<path d="${path}V${bottom}H${margin+inset}Z" fill="url(#area)"/><path d="${path}" fill="none" stroke="#f1f1f1" stroke-width="2.5" stroke-linejoin="round"/>`)
  dots.forEach(([x,y,date,n],i) => {
    add(`<circle cx="${x}" cy="${y}" r="${n?4.7:3}" stroke="white" stroke-width="1.6" fill="${n?'white':'black'}"/>`)
    if (n) add(label(x,y-12,n,16,'white',700,'middle'))
    const edge = i === 0 || i === entries.length-1
    const tick = edge ? month(date)+'/'+date.slice(2,4) : month(date)
    if (edge || !mobile || (i%2===0 && i < entries.length-2))
      add(label(x,bottom+27,tick,mobile?13:15,'#bbb',400,'middle'))
  })

  // A cobrinha percorre os quadrados do calendário semanal, da esquerda para a direita.
  const gridY = bottom+58, step = inner/weeks.length, size = step*.78
  add('<g id="calendar">')
  const rows = []
  weeks.forEach((week,i) => {
    for (const d of week.contributionDays) {
      const row = new Date(d.date+'T00:00:00Z').getUTCDay()
      const x = margin + i*step, y = gridY+row*step
      const color = !d.contributionCount?'#1c1c1c':d.contributionCount<2?'#777':d.contributionCount<5?'#aaa':'#fff'
      add(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" rx="${mobile?1:2}" fill="${color}"/>`)
    }
    const day = week.contributionDays.find(d=>d.contributionCount>0)
    rows.push(day ? new Date(day.date+'T00:00:00Z').getUTCDay() : Math.round(3+2*Math.sin(i*.53)))
  })
  let trail = ''
  rows.forEach((row,i) => {
    const x = (margin+step*i+size/2).toFixed(1)
    const y = (gridY+row*step+size/2).toFixed(1)
    trail += i ? 'H'+x+'V'+y : 'M'+x+' '+y
  })
  add(`<path class="snake" d="${trail}" stroke="#fafafa" stroke-width="${size.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" pathLength="1000" stroke-dasharray="78 1100" stroke-dashoffset="80" fill="none"><animate attributeName="stroke-dashoffset" from="80" to="-1002" dur="15s" repeatCount="indefinite"/></path></g>`)
  const height = Math.ceil(gridY+step*7+25)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width*2}" height="${height*2}" font-family="Arial,Helvetica,sans-serif" role="img">
<title>Últimos 12 meses no GitHub — ${total} contribuições, ${collection.totalCommitContributions} commits, ${active.length} dias ativos. ${peakText}.</title>
<style>@media(prefers-reduced-motion:reduce){.snake{display:none}}</style>
<defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="white" stop-opacity=".32"/><stop offset="1" stop-color="white" stop-opacity=".03"/></linearGradient></defs>
<rect width="100%" height="100%" fill="black"/>
${out.join('\n')}
</svg>\n`
  writeFileSync('assets/atividade'+(mobile?'-mobile':'')+'.svg',svg)
}
report(false)
report(true)
console.log({ total, commits: collection.totalCommitContributions, active: active.length, longest, streak })

import { writeFileSync } from 'node:fs'
import { glowingIcon, gleamGradient } from './tecnologias.mjs'

const role = 'Full Stack Developer'
const font = "Consolas,'Liberation Mono',monospace"
const xml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const fmt = n => Number(n.toFixed(3))
const ink = color => /^#[a-f0-9]{6}$/i.test(color) ? color : '#afb7c1'

// Reapresenta o cargo entre grupos de três linguagens, na ordem do gráfico.
export function schedule(languages) {
  const lines = []
  let time = 0
  function append(text, color, title) {
    const count = Array.from(text).length
    const typing = Math.min(title ? 1.25 : .82, count * .066)
    const erase = Math.min(title ? .64 : .46, count * .033)
    const length = title ? 3.9 : Math.max(2.2, typing + erase + 1.03)
    lines.push({ text, color, title, count, typing, erase, start:time, end:time+length })
    time += length
  }
  const used = languages.filter(item => item.name && item.bytes > 0)
  for (let i=0; i<used.length || i===0; i+=3) {
    append(role, '#f4f6f8', true)
    for (const lang of used.slice(i,i+3)) append(lang.name, ink(lang.color), false)
  }
  return { lines, duration:fmt(time) }
}

// O texto e o cursor avançam em passos discretos, com uma pausa antes de apagar.
function typeLine(line, index, duration, cx, y, small) {
  const { text, color, title, count, typing, erase, start, end } = line
  const size = small ? 18 : 23
  const imageSize = (small ? 22 : 28) + (text==='Batchfile' || text==='Dockerfile' ? 5 : 0)
  const gutter = title ? 0 : imageSize + (small ? 9 : 12)
  const step = Math.min(size * .61, (small ? 324 : 570) / count)
  const width = fmt(step*count)
  const x = fmt(cx-(width-gutter)/2)
  const times = [[0,0]]
  for (let i=1; i<=count; i++) times.push([start+typing*i/count, i])
  for (let i=1; i<=count; i++) times.push([end-.14-erase+erase*i/count, count-i])
  times.push([duration,0])
  const anim = (attr, points) => {
    const keys = points.map(([t])=>Number((t/duration).toFixed(8))).join(';')
    const values = points.map(([,v])=>v).join(';')
    return `<animate attributeName="${attr}" dur="${duration}s" repeatCount="indefinite" calcMode="discrete" keyTimes="${keys}" values="${values}"/>`
  }
  const show = [[0, start===0?1:0]]
  if (start>0) show.push([start,1])
  show.push([end-.055,0],[duration,0])
  const clip = 'typing-'+index
  const marker = title ? '' : glowingIcon(text,color,fmt(x-gutter+imageSize/2),fmt(y-size*.34),imageSize,'lang'+index,{
    begin:start, duration, span:end-start-.14, gleam:'typing-gleam'
  })
  return `<g class="phrase" opacity="0">
  ${anim('opacity',show)}
  <clipPath id="${clip}"><rect x="${x-1}" y="${y-size}" width="0" height="${size+9}">
    ${anim('width',times.map(([t,n])=>[t,n?fmt(1+n*step):0]))}
  </rect></clipPath>
${marker}
  <text x="${x}" y="${y}" fill="#eef0f4" font-family="${font}" font-size="${size}" textLength="${width}" lengthAdjust="spacingAndGlyphs" clip-path="url(#${clip})">${xml(text)}</text>
  <rect x="${x}" y="${y-size+3}" width="${small?2.3:2.8}" height="${size}" rx="1" fill="${color}">
    ${anim('x',times.map(([t,n])=>[t,fmt(x+n*step+2)]))}
    <animate attributeName="opacity" values="1;1;.22;.22;1" keyTimes="0;.48;.54;.94;1" dur=".84s" repeatCount="indefinite"/>
  </rect>
</g>`
}

// As duas ondas compartilham os mesmos contornos, com a segunda invertida.
function waves(animated) {
  return Array.from({length:35},(_,i)=>{
    const a=i/34, t=Math.sin(Math.PI*a)
    function shape(p) {
      const u=p+a*1.94
      const s=(offset,depth)=>depth*Math.sin(u+offset)
      const f=Math.round
      return `M-18 ${f(35+134*a+s(0,22))}C${f(77+s(-.8,22))} ${f(-65+306*a+s(-1,56))} ${f(138+s(-1.9,26))} ${f(248-198*a+s(-2.1,66))} ${f(214+s(-2.8,23))} ${f(105-45*t+27*a+s(-3.1,31))}S${f(313+s(-3.6,19))} ${f(86+51*a+s(-4.4,41))} 369 ${f(89+15*a+s(-5.7,11))}`
    }
    const frames=Array.from({length:21},(_,k)=>shape(k%20*Math.PI/10))
    const motion=animated ? `<animate attributeName="d" dur="7s" repeatCount="indefinite" values="${frames.join(';')}"/>` : ''
    return `<path d="${frames[0]}" stroke-opacity="${(.30+.65*t*t).toFixed(2)}">${motion}</path>`
  }).join('\n')
}

// Dois reflexos por volta das ondas. As pontas da faixa ficam fora do
// desenho quando a animação reinicia.
const loop = 'dur="3.5s" begin="-1s" repeatCount="indefinite"'
function reflection(id, width, start, end, times, slope=0) {
  const sweep = (attr,offset) => {
    const a=start+offset, b=end+offset
    return `<animate attributeName="${attr}" values="${a};${a};${b};${b}" keyTimes="${times}" ${loop}/>`
  }
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${start}" x2="${start+width}" y1="0" y2="${slope}">
    <stop stop-color="#fff" stop-opacity="0"/><stop offset=".32" stop-color="#fff" stop-opacity=".42"/>
    <stop offset=".51" stop-color="#fff"/><stop offset=".68" stop-color="#fff" stop-opacity=".54"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    ${sweep('x1',0)}${sweep('x2',width)}
  </linearGradient>`
}

function glint(x,y,times) {
  return `<g transform="translate(${x} ${y})" fill="white" opacity="0">
    <animate attributeName="opacity" values="0;0;1;0;0" keyTimes="${times}" ${loop}/>
    <path d="M0-16Q1-1 14 0Q1 1 0 16Q-1 1-14 0Q-1-1 0-16">
      <animateTransform attributeName="transform" type="scale" values="0;0;1;0;0" keyTimes="${times}" ${loop}/>
    </path>
    <circle r="13" fill="url(#spark)"/>
  </g>`
}

function banner(small, animated) {
  const w = small?420:920
  const wave = `<g id="ribbon">
    <use xlink:href="#wave" stroke="url(#wire)" stroke-width="${small?1.75:1}"/>
    ${animated?`<g stroke="url(#wave-light)" mask="url(#fade-tip)">
      <use xlink:href="#wave" stroke-width="${small?4:2.8}" opacity=".58" filter="url(#soft)"/>
      <use xlink:href="#wave" stroke-width="${small?2.5:1.55}"/>
    </g>`:''}
  </g>`
  const pulse = `keyTimes="0;.4;.68;.95;1" calcMode="spline" keySplines="0 0 1 1;.4 0 .25 1;.4 0 .25 1;0 0 1 1" ${loop}`
  return `<defs>
  <linearGradient id="silver" x2="0" y2="1">
    <stop stop-color="#fff"/><stop offset=".38" stop-color="#ebebeb"/>
    <stop offset=".68" stop-color="#b3b3b3"/><stop offset="1" stop-color="#ececec"/>
  </linearGradient>
  <linearGradient id="wire" gradientUnits="userSpaceOnUse" x1="0" x2="375">
    <stop stop-color="#858585"/><stop offset=".39" stop-color="#fff"/>
    <stop offset=".78" stop-color="#aaa"/><stop offset="1" stop-opacity="0"/>
  </linearGradient>
  ${animated?`<linearGradient id="taper" gradientUnits="userSpaceOnUse" x1="245" x2="365">
    <stop stop-color="#fff"/><stop offset=".55" stop-color="#fff" stop-opacity=".54"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <mask id="fade-tip" maskUnits="userSpaceOnUse" x="-32" y="-45" width="420" height="300">
    <rect x="-32" y="-45" width="420" height="300" fill="url(#taper)"/>
  </mask>
  <radialGradient id="spark"><stop stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <filter id="soft" x="-20%" y="-45%" width="140%" height="190%"><feGaussianBlur stdDeviation="4.5"/></filter>
  <filter id="bloom" x="-35%" y="-70%" width="170%" height="240%"><feGaussianBlur stdDeviation="12"/></filter>
  ${reflection('wave-light',196,-230,385,'0;.015;.78;1')}
  ${reflection('vk-light',88,-208,164,'0;.45;.96;1',30)}`:''}
  <path id="vk" d="M-98 0H-70L-46 62L-22 0H5L-32 90H-60ZM13 0H37V36L70 0H103L61 44L105 90H71L37 52V90H13Z"/>
  <g class="moving" id="wave" fill="none">
${waves(animated)}
  </g>
  ${wave}
</defs>
<use xlink:href="#ribbon" transform="translate(0 ${small?18:21}) scale(${small?'.366 .44':'.884 .72'})"/>
<use xlink:href="#ribbon" transform="translate(${w} ${small?110:169}) scale(${small?'-.366 -.44':'-.884 -.72'})"/>
<g transform="translate(${w/2} ${small?36:46}) scale(${small?.69:1}) translate(0 45)">
  <g>
    ${animated?`<animateTransform attributeName="transform" type="scale" values="1;1;1.035;1;1" ${pulse}/>`:''}
    <g transform="translate(0 -45)">
      ${animated?`<use xlink:href="#vk" fill="white" filter="url(#bloom)" opacity=".18">
        <animate attributeName="opacity" values=".16;.16;.65;.16;.16" ${pulse}/>
      </use>`:''}
      <use xlink:href="#vk" fill="url(#silver)"/>
      ${animated?`<g fill="url(#vk-light)">
        <use xlink:href="#vk" filter="url(#soft)"/>
        <use xlink:href="#vk"/>
      </g>
      ${glint(-94,0,'0;.46;.55;.66;1')}
      ${glint(98,89,'0;.75;.87;.98;1')}`:''}
    </g>
  </g>
</g>`.replace(/^ +\n/gm,'')
}

export function header(languages, small, animated) {
  const w=small?420:920, h=small?182:229, cx=w/2
  const y=small?146:181
  const { lines,duration } = schedule(languages)
  const names = lines.filter(l=>!l.title).map(l=>l.text)
  const title = [role,...names].map(xml).join(' · ')
  const fallback = `<text x="${cx}" y="${animated ? y : y-9}" text-anchor="middle" font-family="${font}" font-size="${small?18:23}" fill="#f1f1f1">${role}</text>`
  const summary = names.slice(0,3).join('  ·  ')
  const staticLine = `<text x="${cx}" y="${y+(small?17:21)}" text-anchor="middle" font-family="${font}" font-size="${small?13:16}" fill="#bfc5ce" textLength="${Math.min(w*.84,summary.length*(small?8:10))}" lengthAdjust="spacingAndGlyphs">${xml(summary)}</text>`
  const body = animated ? `<g>${fallback}<set attributeName="display" to="none" begin="0s" fill="freeze"/></g>\n`+
    lines.map((l,i)=>typeLine(l,i,duration,cx,y,small)).join('\n') : fallback+(names.length?staticLine:'')
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w*2}" height="${h*2}" viewBox="0 0 ${w} ${h}" role="img">
<title>VK — ${title}</title>
<rect width="100%" height="100%" fill="#000"/>
${animated?`<defs>${gleamGradient('typing-gleam')}</defs>`:''}
${banner(small,animated)}
${body}
</svg>\n`
}

export function writeHeaders(languages) {
  for (const small of [false,true]) {
    const suffix=small?'-mobile.svg':'.svg'
    writeFileSync('assets/topo'+suffix,header(languages,small,true))
    writeFileSync('assets/topo-fixo'+suffix,header(languages,small,false))
  }
}

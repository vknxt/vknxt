import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const icons = JSON.parse(readFileSync(new URL('./icones.json', import.meta.url),'utf8'))
const xml = name => name.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const ink = color => /^#[a-f0-9]{6}$/i.test(color) ? color : '#9da9b8'

// Os arquivos SVG não podem depender de recursos externos no README.
// Cada instância recebe seus próprios identificadores para máscaras e gradientes.
export function icon(name, color, x, y, size, prefix) {
  const entry = Object.hasOwn(icons,name) ? icons[name] : null
  const center = `translate(${x} ${y})`
  if (!entry) {
    const letters = xml(Array.from(name).slice(0,2).join('').toUpperCase())
    return `<g class="tech-icon" transform="${center} scale(${size/32})">
      <rect x="-15" y="-15" width="30" height="30" rx="6" fill="#101318" stroke="${ink(color)}" stroke-width="2"/>
      <text x="0" y="5" text-anchor="middle" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="#fff">${letters}</text></g>`
  }
  const path = entry.path.replace(/(\bid="|url\(#|href="#)([\w.:-]+)/g, '$1'+prefix+'-$2')
  const light = ['Three.js','Rust','Lua'].includes(name)
  const side = light ? size*.82 : size
  const bg = light ? `<rect x="${-size/2}" y="${-size/2}" width="${size}" height="${size}" rx="6" fill="#f0f2f3"/>` : ''
  return `<g class="tech-icon" transform="${center}" fill="#000">${bg}
    <svg x="${-side/2}" y="${-side/2}" width="${side}" height="${side}" viewBox="${entry.viewBox}">${path}</svg>
  </g>`
}

const packages = new Map([
  ['react','React'],['next','Next.js'],['vue','Vue'],['svelte','Svelte'],
  ['sqlite3','SQLite'],['better-sqlite3','SQLite'],['better-sqlite3-multiple-ciphers','SQLite'],
  ['sqlite','SQLite'],['three','Three.js']
])

export function detectTools(files, manifests) {
  const found = new Set()
  for (const data of manifests) {
    if (data?.engines?.node) found.add('Node.js')
    for (const group of [data?.dependencies, data?.devDependencies, data?.peerDependencies]) {
      for (const key of Object.keys(group || {})) {
        if (packages.has(key)) found.add(packages.get(key))
      }
    }
  }
  if (files.some(f=>/^\.github\/workflows\/[^/]+\.ya?ml$/.test(f))) found.add('GitHub Actions')
  if (files.some(f=>/^\.n(vmrc|ode-version)$/.test(f))) found.add('Node.js')
  return found
}

// Examina somente metadados da versão pública consultada. Nunca executa scripts dos projetos.
export function repositoryTools({ nameWithOwner, defaultBranchRef }) {
  if (!defaultBranchRef?.target?.oid) return []
  const api = endpoint => JSON.parse(execFileSync('gh',
    ['api', 'repos/'+nameWithOwner+'/git/'+endpoint], {encoding:'utf8',maxBuffer:40e6}))
  const tree = api('trees/'+defaultBranchRef.target.oid+'?recursive=1')
  if (tree.truncated) throw new Error('A árvore do GitHub foi truncada')
  const files = tree.tree.filter(f=>f.type==='blob' && f.mode!=='120000')
  const manifests = []
  for (const f of files) {
    if (!/^(?:(?:apps|packages)\/[^/]+\/|(?:web|client|server|frontend|backend)\/)?package\.json$/.test(f.path)
        || f.size>256*1024) continue
    const blob = api('blobs/'+f.sha)
    try {
      manifests.push(JSON.parse(Buffer.from(blob.content,'base64').toString('utf8').replace(/^\uFEFF/,'')))
    } catch {
      console.warn('Um manifesto inválido foi ignorado')
    }
  }
  return detectTools(files.map(f=>f.path),manifests)
}

export function technologyList(languages, tools) {
  const list = languages.filter(l=>l.bytes>0).map(({name,color})=>({name,color}))
  const selected = new Set(list.map(l=>l.name))
  for (const name of ['React','Next.js','Node.js','Vue','Svelte','SQLite','Three.js','GitHub Actions']) {
    if (tools.has(name) && !selected.has(name)) list.push({name})
  }
  return list
}

const accents = new Map(Object.entries({
  TypeScript:'#3188df', CSS:'#a16bda', JavaScript:'#f8dc39', Python:'#519de1',
  Dockerfile:'#149ef6', Batchfile:'#a5b0ba', React:'#42d9fa', 'Next.js':'#bbbfc8',
  'Node.js':'#72bd54', Vue:'#42b883', Svelte:'#ff5828', SQLite:'#59bfee',
  'Three.js':'#d2d6db', 'GitHub Actions':'#4294ff'
}))

export function gleamGradient(id) {
  return `<linearGradient id="${id}">
    <stop stop-color="white" stop-opacity="0"/><stop offset=".5" stop-color="white" stop-opacity=".5"/>
    <stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>`
}

// O pulso e o reflexo ocupam apenas o intervalo de destaque de cada ícone.
function illuminate(mark, { index, accent, cx, cy, bounds, radius, strength, begin, duration, span, gleam }) {
  const repeat = `begin="${begin.toFixed(4)}s" dur="${duration}s" repeatCount="indefinite"`
  const time = fraction => Number((fraction*span/duration).toFixed(7)).toString().replace(/^0\./,'.')
  const pulse = `keyTimes="0;${time(17/44)};${time(1)};1" calcMode="spline" keySplines=".4 0 .25 1;.4 0 .25 1;0 0 1 1" ${repeat}`
  const halo = bounds
    ? `<rect ${bounds} fill="url(#light${index})" fill-opacity="${strength}" stroke="url(#rim${index})" stroke-width="1.6"/>`
    : `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="url(#light${index})" fill-opacity="${strength}"/>`
  return `<defs>
      <radialGradient id="light${index}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${radius}">
        <stop stop-color="${accent}"/><stop offset=".36" stop-color="${accent}" stop-opacity=".75"/>
        <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>${bounds ? `
      <linearGradient id="rim${index}">
        <stop stop-color="${accent}"/><stop offset=".75" stop-color="${accent}" stop-opacity="0"/>
      </linearGradient>` : ''}
      <mask id="shape${index}" mask-type="alpha" maskUnits="userSpaceOnUse" x="-30" y="-30" width="60" height="60">
        <use xlink:href="#mark${index}"/>
      </mask>
    </defs>
    <g class="shine" opacity="0">
      <animate attributeName="opacity" values="0;1;0;0" ${pulse}/>
      ${halo}
    </g>
    <g transform="translate(${cx} ${cy})">
      <g class="zoom">
        <animateTransform attributeName="transform" type="scale" values="1;1.12;1;1" ${pulse}/>
        <g id="mark${index}">${mark}</g>
        <g class="shine" mask="url(#shape${index})">
          <rect x="-17" y="-30" width="34" height="60" fill="url(#${gleam})" transform="skewX(-20)">
            <animate attributeName="x" values="-70;-70;38;38" keyTimes="0;${time(8/44)};${time(28/44)};1" ${repeat}/>
          </rect>
        </g>
      </g>
    </g>`
}

// Preserva o contraste nas marcas com fundo transparente e traços finos.
const intensity = name => ['Node.js','React','GitHub Actions','Batchfile'].includes(name) ? .32 : .66

export function glowingIcon(name, color, cx, cy, size, index, timing) {
  return illuminate(icon(name,color,0,0,size,index), {
    index, cx, cy, radius:Math.round(size*1.06), strength:intensity(name),
    accent:accents.get(name) || ink(color), ...timing
  })
}

export function technologyPanel(list, small, animated=true) {
  const width = small?420:920, margin = small?22:44
  const cols = small?2:4
  const rows = Math.ceil(list.length/cols)
  const gap = small?10:14
  const tileWidth = (width-2*margin-(cols-1)*gap)/cols
  const tileHeight = small?62:74
  const top = small?60:73
  const height = top+rows*(tileHeight+gap)+(small?16:22)
  const gradients = []
  if (animated) gradients.push(gleamGradient('gleam'))
  const bounds = `width="${tileWidth}" height="${tileHeight}" rx="13"`
  const tiles = list.map(({name,color},index)=>{
    const row = Math.floor(index/cols)
    const x = margin+(index%cols)*(tileWidth+gap)
    const y = top+row*(tileHeight+gap)
    const accent = accents.get(name) || ink(color)
    const size = (small?33:39)+(['Batchfile','Dockerfile','SQLite','HTML','Java'].includes(name)?7:0)
    const iconX = small?29:35
    const textX = small?56:67
    const limit = tileWidth-textX-9
    const font = Math.min(small?16:18,Math.max(14,Math.floor(limit/(name.length*.53))))
    const fit = name.length*font*.57>limit ? ` textLength="${limit}" lengthAdjust="spacingAndGlyphs"` : ''
    gradients.push(`<radialGradient id="aura${index}" cx=".16" cy=".45" r=".78">
      <stop stop-color="${accent}" stop-opacity=".23"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>`)
    const phase = (1.17-(row+index%cols)/(rows+cols-1))%1
    const symbol = animated
      ? illuminate(icon(name,color,0,0,size,'tool'+index), {
          index, accent, cx:iconX, cy:tileHeight/2, bounds, radius:iconX*1.55, strength:intensity(name),
          begin:-phase*7, duration:7, span:3.08, gleam:'gleam'
        })
      : icon(name,color,iconX,tileHeight/2,size,'tool'+index)
    return `<g transform="translate(${x} ${y})">
      <rect ${bounds} fill="#0a0b0d" stroke="url(#edge)"/>
      <rect ${bounds} fill="url(#aura${index})" stroke="${accent}" stroke-opacity=".16"/>
      ${symbol}
      <text x="${textX}" y="${tileHeight/2+font*.34}" font-size="${font}" font-weight="600" fill="#f4f5f7"${fit}>${xml(name)}</text>
    </g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width*2}" height="${height*2}" viewBox="0 0 ${width} ${height}" role="img" font-family="Arial,Helvetica,sans-serif" fill="white">
<title>Tecnologias — ${list.map(item=>xml(item.name)).join(', ')}</title>
<style>@media(prefers-reduced-motion:reduce){.shine{display:none}.zoom{transform:none!important}}</style>
<rect width="100%" height="100%" fill="#000"/>
<defs><linearGradient id="edge" x2="0" y2="1"><stop stop-color="#373b42"/><stop offset="1" stop-color="#16181b"/></linearGradient>
${gradients.join('\n')}</defs>
<path stroke="#2a2c30" d="M${margin} 1H${width-margin}"/>
<text x="${margin}" y="${small?39:46}" font-size="${small?21:24}" font-weight="bold" letter-spacing="-.6">Tecnologias</text>
${tiles.join('\n')}
</svg>\n`
}

export function writeTechnologies(languages, tools) {
  const list = technologyList(languages,tools)
  for (const small of [false,true]) {
    const suffix = small ? '-mobile.svg' : '.svg'
    writeFileSync('assets/tecnologias'+suffix,technologyPanel(list,small))
    writeFileSync('assets/tecnologias-fixas'+suffix,technologyPanel(list,small,false))
  }
}

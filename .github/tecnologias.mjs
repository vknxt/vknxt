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

export function technologyPanel(list, small) {
  const width = small?420:920, margin = small?22:44
  const max = small?3:6
  const rows = Math.ceil(list.length/max)
  const cols = Math.ceil(list.length/rows)
  const spacing = (width-2*margin)/cols
  const pitch = small?96:100
  const height = (small?69:88)+rows*pitch
  const tiles = list.map(({name,color},index)=>{
    const row = Math.floor(index/cols)
    const rowLength = Math.min(cols,list.length-row*cols)
    const x = Math.round(width/2+(index%cols-(rowLength-1)/2)*spacing)
    const y = (small?86:104)+row*pitch
    const size = ['Batchfile','Dockerfile','SQLite','HTML','Java'].includes(name)?42:35
    const font = small?15:17
    const limit = spacing-9
    const fit = name.length*font*.56>limit ? ` textLength="${limit}" lengthAdjust="spacingAndGlyphs"` : ''
    return `<g transform="translate(${x} ${y})">
      <rect x="-28" y="-28" width="56" height="56" rx="15" fill="url(#tile)" stroke="#2d3036"/>
      ${icon(name,color,0,0,size,'tool'+index)}
      <text y="50" text-anchor="middle" font-size="${font}" fill="#e1e3e7"${fit}>${xml(name)}</text>
    </g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width*2}" height="${height*2}" viewBox="0 0 ${width} ${height}" role="img" font-family="Arial,Helvetica,sans-serif" fill="white">
<title>Tecnologias — ${list.map(item=>xml(item.name)).join(', ')}</title>
<rect width="100%" height="100%" fill="#000"/>
<defs><linearGradient id="tile" x2="0" y2="1"><stop stop-color="#1a1b1e"/><stop offset="1" stop-color="#090a0c"/></linearGradient></defs>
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
  }
}

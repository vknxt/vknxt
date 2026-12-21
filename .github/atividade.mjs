// O calendário do GitHub inclui contribuições além dos commits.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

function profile(fields) {
  const query = 'query { user(login: "vknxt") { ' + fields + ' } }'
  const result = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', 'query=' + query], { encoding: 'utf8' }))
  if (result.errors || !result.data?.user) throw new Error('Falha na consulta ao GitHub')
  return result.data.user
}

const { createdAt, contributionsCollection } = profile('createdAt contributionsCollection { contributionYears }')
const years = contributionsCollection.contributionYears
const history = profile(years.map(year => `
  y${year}: contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {
    totalCommitContributions
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
  }`).join('\n'))

const active = new Set()
let contributions = 0
let commits = 0
for (const year of years) {
  const { totalCommitContributions, contributionCalendar: calendar } = history['y' + year]
  commits += totalCommitContributions
  contributions += calendar.totalContributions
  for (const week of calendar.weeks) {
    for (const day of week.contributionDays) {
      if (day.contributionCount > 0) active.add(day.date)
    }
  }
}
if (![contributions, commits].every(Number.isSafeInteger) || !active.size) throw new Error('Calendário incompleto')

const start = new Date(createdAt)
const month = start.toLocaleDateString('pt-BR', {month:'long', timeZone:'UTC'})
const period = 'Desde ' + month + ' de ' + start.getUTCFullYear()
const stats = [[contributions, 'Contribuições'], [commits, 'Commits'], [active.size, 'Dias ativos']]
const summary = stats.map(([count, title]) => count + ' ' + title.toLowerCase()).join(', ')
const columns = stats.map(([count, title], i) => `  <g transform="translate(${160 + 280 * i} 0)">
    <text y="89" fill="#fff" font-size="65" font-weight="bold">${count.toLocaleString('pt-BR')}</text>
    <text y="131" fill="#ddd" font-size="28">${title}</text>
  </g>`).join('\n')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1760" height="454" viewBox="0 0 880 227" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" role="img">
  <title>${period} no GitHub — ${summary}</title>
  <rect width="880" height="227" fill="#000"/>
  <path d="M300 38v92 M580 38v92 M57 184h230 M593 184h230" stroke="#383838"/>
${columns}
  <text x="440" y="191" fill="#aaa" font-size="21" letter-spacing="2">${period.toUpperCase()}</text>
</svg>
`
writeFileSync('assets/atividade.svg', svg)
console.log(period, summary)

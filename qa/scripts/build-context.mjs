// node build-context.mjs <collection.json> <pr.diff>
// stdout: що бачить LLM — описи папок з карти, назви кейсів з колекції і diff.
import { readFileSync } from 'node:fs'

const [collectionPath, diffPath] = process.argv.slice(2)
const { folders } = JSON.parse(readFileSync('qa/regression-map.json', 'utf8'))
const { collection } = JSON.parse(readFileSync(collectionPath, 'utf8'))

const out = ['# Папки колекції']
for (const folder of collection.item) {
  const about = folders[folder.name]
  if (!about) console.error(`УВАГА: немає опису папки «${folder.name}» у qa/regression-map.json`)
  const cases = (folder.item ?? []).map((r) => r.name).filter((name) => !/^(PRE|SETUP):/.test(name))
  out.push('', `## ${folder.name}`)
  out.push(`Перевіряє: ${about?.checks ?? 'опису немає'}`)
  out.push(`Дані: ${about?.data ?? 'опису немає'}`)
  if (cases.length) out.push('Кейси:', ...cases.map((name) => `- ${name}`))
}
for (const name of Object.keys(folders)) {
  if (!collection.item.some((folder) => folder.name === name)) {
    console.error(`УВАГА: папки «${name}» з карти немає в колекції`)
  }
}
out.push('', '# Diff PR', readFileSync(diffPath, 'utf8'))
console.log(out.join('\n'))

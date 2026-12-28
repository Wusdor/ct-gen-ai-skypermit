// stdin: змінені файли, по одному в рядку. stdout: папки колекції з карти.
// "*" у карті означає всі папки: файл використовує майже весь API.
import { readFileSync } from 'node:fs'

const { files, folders } = JSON.parse(readFileSync('qa/regression-map.json', 'utf8'))
const changed = readFileSync(0, 'utf8').split('\n').filter(Boolean)

const selected = new Set()
for (const file of changed) {
  for (const folder of files[file] ?? []) {
    if (folder === '*') Object.keys(folders).forEach((name) => selected.add(name))
    else selected.add(folder)
  }
}
if (selected.size) console.log([...selected].join('\n'))

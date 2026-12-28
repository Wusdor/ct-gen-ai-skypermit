// node parse-llm.mjs <llm-out.json> <folders.txt>
// Пише by-llm.txt (папки для запуску) і llm.md (текст для коментаря).
// Правило: незрозуміла відповідь — запускаємо всі папки. Мовчки нічого не відкидаємо.
import { readFileSync, writeFileSync } from 'node:fs'

const [answerPath, foldersPath] = process.argv.slice(2)
const known = readFileSync(foldersPath, 'utf8').split('\n').filter(Boolean)

const norm = (s) => String(s).toLowerCase().replace(/[—–-]/g, '-').replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim()
const text = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/[|<>]/g, ' ').replace(/@/g, '@\u200b').trim().replace(/[.;\s]+$/, '').slice(0, 400)

function runAll(reason) {
  writeFileSync('by-llm.txt', known.join('\n') + '\n')
  writeFileSync('llm.md', `⚠️ Відповідь LLM не використано: ${text(reason)}. Запускаю всі папки.\n`)
  console.log(`fallback: ${reason}`)
  process.exit(0)
}

let raw
try {
  raw = JSON.parse(readFileSync(answerPath, 'utf8'))
} catch {
  runAll('модель не відповіла або відповідь не JSON')
}
if (raw.is_error) runAll(`помилка запуску: ${raw.result ?? 'без опису'}`)

let answer = raw.structured_output
if (!answer) {
  try {
    answer = JSON.parse(String(raw.result).replace(/^\s*```(?:json)?|```\s*$/g, ''))
  } catch {
    runAll('немає структурованої відповіді')
  }
}
if (!Array.isArray(answer?.folders) || !Array.isArray(answer?.missing_tests)) runAll('відповідь не за схемою')

const picked = new Map()
for (const { name, reason } of answer.folders) {
  const match = known.find((folder) => norm(folder) === norm(name))
  if (!match) runAll(`невідома папка «${name}»`)
  if (match !== '00 Setup') picked.set(match, reason)
}

// Папка, куди LLM радить додати тест, зачеплена за визначенням: додаємо, навіть якщо модель її не вибрала.
for (const { folder } of answer.missing_tests) {
  const match = known.find((name) => norm(name) === norm(folder))
  if (match && match !== '00 Setup' && !picked.has(match)) picked.set(match, 'модель не вибрала папку, але радить додати сюди тест')
}

const md = []
if (picked.size) for (const [name, reason] of picked) md.push(`- **${name}**: ${text(reason)}`)
else md.push('Папок не вибрано.')

md.push('', '**Яких тестів бракує (порада LLM, перевірити вручну):**')
if (answer.missing_tests.length) {
  for (const t of answer.missing_tests) {
    md.push(`- ${t.action === 'update' ? 'Змінити' : 'Додати'} в «${text(t.folder)}»: ${text(t.test)}. Очікування: ${text(t.expected)}. Навіщо: ${text(t.why)}`)
  }
} else md.push('Пропозицій немає.')
if (typeof raw.total_cost_usd === 'number') md.push('', `_Оцінка вартості виклику: $${raw.total_cost_usd.toFixed(3)}_`)

writeFileSync('by-llm.txt', [...picked.keys()].map((name) => name + '\n').join(''))
writeFileSync('llm.md', md.join('\n') + '\n')
console.log(md.join('\n'))

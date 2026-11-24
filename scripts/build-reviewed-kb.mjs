import { readFile, writeFile, mkdir, copyFile, rename } from 'node:fs/promises'
import { buildKnowledge } from './build-kb.mjs'
import { buildChunks } from '../api/_lib/catalog.js'

// Extraction and embedding happen in staging; only a complete set is copied for the next deployment.
const directory = 'tmp/rag-staging'
const documents = JSON.parse(await readFile(`${directory}/documents.json`, 'utf8'))
const parents = JSON.parse(await readFile(`${directory}/parents.json`, 'utf8'))
const chunks = buildChunks().filter(({ kind }) => kind !== 'document').concat(documents)
await buildKnowledge({ chunks, parents, path: `${directory}/kb.json`, seedPath: 'api/_lib/kb.json' })
await mkdir('tmp/rag-rollback', { recursive: true })
for (const file of ['kb.json', 'documents.json']) await copyFile(`api/_lib/${file}`, `tmp/rag-rollback/${file}`)
for (const file of ['documents.json', 'kb.json']) {
  await writeFile(`api/_lib/${file}.tmp`, file === 'documents.json' ? JSON.stringify(documents, null, 2) + '\n' : await readFile(`${directory}/${file}`))
  await rename(`api/_lib/${file}.tmp`, `api/_lib/${file}`)
}
await copyFile(`${directory}/report.json`, 'scripts/pdf-source-report.json')
console.log('Reviewed knowledge set ready for deployment. Previous complete set: tmp/rag-rollback.')

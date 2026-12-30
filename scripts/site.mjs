// Lay out docs/ for GitHub Pages: the simulator at the root, the yellow M4 page under /m4/, recordings in /audio/.
import { cpSync, copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

rmSync('docs', { recursive: true, force: true })
mkdirSync('docs/m4', { recursive: true })
copyFileSync('dist/classic.html', 'docs/index.html')
copyFileSync('dist/index.html', 'docs/m4/index.html')
cpSync('dist/audio', 'docs/audio', { recursive: true })
writeFileSync('docs/.nojekyll', '')

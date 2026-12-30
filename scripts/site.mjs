// Lay out docs/ for GitHub Pages: the four-car simulator at the root, the yellow M4 page under /m4/.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'

mkdirSync('docs/m4', { recursive: true })
copyFileSync('dist/classic.html', 'docs/index.html')
copyFileSync('dist/index.html', 'docs/m4/index.html')
writeFileSync('docs/.nojekyll', '')

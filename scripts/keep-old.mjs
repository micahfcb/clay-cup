/** Runs after the build. Puts files of earlier releases that no longer exist back into docs,
 *  so that a page a browser still holds from an earlier release keeps working. Files of the new release are never replaced. */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
if (existsSync('.git')) {
  const git = (...a) => execFileSync('git', a, { maxBuffer: 1e9 })
  let n = 0
  for (const commit of git('log', '--format=%H', '-n', '8').toString().split('\n').filter(Boolean))
    for (const path of git('ls-tree', '-r', '--name-only', commit, 'docs/assets', 'docs/models', 'docs/textures', 'docs/ui').toString().split('\n').filter(Boolean))
      if (!existsSync(path)) { mkdirSync(dirname(path), { recursive: true }); writeFileSync(path, git('show', `${commit}:${path}`)); n++ }
  console.log(`kept ${n} files of earlier releases`)
}

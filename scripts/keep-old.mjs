/** Runs after the build. Puts the script and style files of earlier releases back into docs/assets,
 *  so that a page a browser still holds from an earlier release keeps working. Their names hold a hash, so they never collide. */
import { execFileSync } from 'node:child_process'
import { existsSync, writeFileSync } from 'node:fs'
if (existsSync('.git')) {
  const git = (...a) => execFileSync('git', a, { maxBuffer: 1e9 })
  let n = 0
  for (const commit of git('log', '--format=%H', '-n', '8').toString().split('\n').filter(Boolean))
    for (const path of git('ls-tree', '-r', '--name-only', commit, 'docs/assets').toString().split('\n').filter(Boolean))
      if (!existsSync(path)) { writeFileSync(path, git('show', `${commit}:${path}`)); n++ }
  console.log(`kept ${n} files of earlier releases`)
}

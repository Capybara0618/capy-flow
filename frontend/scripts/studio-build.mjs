import {execFileSync} from 'node:child_process'

execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build', '--webpack'], {
  env: {...process.env, CAPY_STUDIO: '1'},
  stdio: 'inherit'
})

import {execFileSync} from 'node:child_process'

const env = {...process.env, CAPY_STUDIO: '0', NEXT_PUBLIC_SITE_URL: 'https://preflight.invalid', NEXT_PUBLIC_ICP_NUMBER: ''}
const options = {env, stdio: 'inherit'}
execFileSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], options)
execFileSync(process.execPath, ['scripts/indexing.mjs'], options)

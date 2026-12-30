// Rebuilds src/vendor/colorful.js: the colour picker the appearance window
// opens for a custom colour, vanilla-colorful's <hex-color-picker> and
// <hex-input> (MIT, by Serhii Kulykov), bundled into one plain script. The
// window's pages load scripts only from the app itself, as plain scripts, so
// the package's modules are put together here once, like the poses.
//
// Run from the desktop app's folder: node tools/build-vendor.mjs
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const app = join(dirname(fileURLToPath(import.meta.url)), '..')
const picker = join(app, 'node_modules', 'vanilla-colorful')
const { version, license } = JSON.parse(readFileSync(join(picker, 'package.json'), 'utf8'))

const { outputFiles } = await build({
  stdin: {
    contents: "import 'vanilla-colorful/hex-color-picker.js'\nimport 'vanilla-colorful/hex-input.js'\n",
    resolveDir: app,
  },
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome140',
  write: false,
})

mkdirSync(join(app, 'src', 'vendor'), { recursive: true })
writeFileSync(
  join(app, 'src', 'vendor', 'colorful.js'),
  `/*! vanilla-colorful ${version} | ${license} | https://github.com/web-padawan/vanilla-colorful | built by tools/build-vendor.mjs */\n${outputFiles[0].text}`,
)
// Its licence goes with it, as the MIT licence asks.
copyFileSync(join(picker, 'LICENSE'), join(app, 'src', 'vendor', 'colorful.LICENSE.txt'))
console.log(`src/vendor/colorful.js rebuilt: vanilla-colorful ${version}, with its licence`)

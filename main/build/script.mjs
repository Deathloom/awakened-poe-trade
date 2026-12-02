// @ts-check
import child_process from 'child_process'
import electron from 'electron'
import esbuild from 'esbuild'
import fs from 'fs'
import zlib from 'zlib'

const isDev = !process.argv.includes('--prod')

const electronRunner = (() => {
  /** @type {child_process.ChildProcess | null} */
  let handle = null
  return {
    restart () {
      console.info('Restarting Electron process.')

      if (handle) handle.kill()
      const args = ['.']
      if (process.platform === 'linux') {
        args.unshift('--ozone-platform', 'x11')
      }
      handle = child_process.spawn(String(electron), args, {
        stdio: 'inherit'
      })
    }
  }
})()

// Deathloom fork: the screen-reading (OCR) files ship with the app, so map scan
// and essence scan work without setup. All from npm, pinned in package-lock:
// tesseract.js-core and its Tesseract/Leptonica (Apache-2.0), OpenCV.js (Apache-2.0),
// English and Russian models from tesseract-ocr/tessdata (Apache-2.0).
// Goes to dist/ocr; electron-builder copies that to resources/ocr.
function copyOcrFiles () {
  const out = 'dist/ocr'
  fs.mkdirSync(out, { recursive: true })
  // .wasm.js: the WebAssembly is inside the .js, one file to load
  fs.copyFileSync('node_modules/tesseract.js-core/tesseract-core-simd.wasm.js', `${out}/tesseract-core-simd.js`)
  fs.copyFileSync('node_modules/@techstark/opencv-js/dist/opencv.js', `${out}/opencv.js`)
  for (const lang of ['eng', 'rus']) {
    const gz = fs.readFileSync(`node_modules/@tesseract.js-data/${lang}/4.0.0_best_int/${lang}.traineddata.gz`)
    fs.writeFileSync(`${out}/${lang}.traineddata`, zlib.gunzipSync(gz))
  }
  fs.writeFileSync(`${out}/LICENSE-tesseract.js-core.txt`, fs.readFileSync('node_modules/tesseract.js-core/LICENSE'))
  fs.writeFileSync(`${out}/LICENSE-opencv.js.txt`, fs.readFileSync('node_modules/@techstark/opencv-js/LICENSE'))
  fs.writeFileSync(`${out}/NOTICE.txt`, [
    'Screen-reading (OCR) files used by Orbhoarder\'s map scan, essence scan and Heist gem search.',
    '',
    'tesseract-core-simd.js: tesseract.js-core (https://github.com/naptha/tesseract.js-core),',
    '  Tesseract OCR and Leptonica compiled to WebAssembly. Apache License 2.0, see LICENSE-tesseract.js-core.txt.',
    'opencv.js: OpenCV (https://opencv.org) via @techstark/opencv-js. Apache License 2.0, see LICENSE-opencv.js.txt.',
    'eng.traineddata, rus.traineddata: tessdata_best (integer) models from https://github.com/tesseract-ocr/tessdata,',
    '  via @tesseract.js-data. Apache License 2.0.',
    ''
  ].join('\n'))
}
copyOcrFiles()

const visionBuild = await esbuild.build({
  entryPoints: ['src/vision/link-worker.ts'],
  bundle: true,
  platform: 'node',
  outfile: 'dist/vision.js'
})

const mainContext = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  minify: !isDev,
  platform: 'node',
  external: ['electron', 'uiohook-napi', 'electron-overlay-window'],
  outfile: 'dist/main.js',
  define: {
    'process.env.STATIC': (isDev) ? '"../build/icons"' : '"."',
    'process.env.VITE_DEV_SERVER_URL': (isDev) ? '"http://localhost:5173"' : 'null'
  },
  plugins: (isDev) ? [{
    name: 'electron-runner',
    setup (build) {
      build.onEnd((result) => {
        if (!result.errors.length) electronRunner.restart()
      })
    }
  }] : []
})

if (isDev) {
  await mainContext.watch()
} else {
  await mainContext.rebuild()
  mainContext.dispose()
}

// Gera as poses do Elo-27 em WebP com fundo transparente.
// Uso: node scripts/build-elo-mascot.cjs <pose>=<imagem> [<pose>=<imagem>...]
//
// As artes originais tem fundo branco e sombra cinza no chao. O fundo e removido
// por preenchimento a partir das bordas, entao brancos internos (livro, lente)
// sao preservados.
const path = require("path")
const sharp = require("sharp")

const OUT = path.join(__dirname, "..", "public", "images", "elo")
const HEIGHT = 520

// Areas claras que pertencem a arte, em fracoes da imagem: [x0, y0, x1, y1].
const KEEP = {
  lupa: [[0.25, 0.05, 0.46, 0.28]],
  erro: [[0.62, 0.18, 0.77, 0.33]],
  lendo: [[0.42, 0.37, 0.72, 0.55]],
  prancheta: [[0.3, 0.38, 0.49, 0.65]],
}

async function build(pose, file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  const px = Buffer.alloc(w * h * 4)
  const isBackdrop = (i) => {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    // Fora da faixa do chao so o branco sai; nela, tambem a sombra neutra clara.
    return max - min < 10 && min > (i / w > h * 0.88 ? 205 : 232)
  }
  const bg = new Uint8Array(w * h)
  const stack = []
  const visit = (i) => {
    if (!bg[i] && isBackdrop(i)) {
      bg[i] = 1
      stack.push(i)
    }
  }
  for (let x = 0; x < w; x++) { visit(x); visit((h - 1) * w + x) }
  for (let y = 0; y < h; y++) { visit(y * w); visit(y * w + w - 1) }
  while (stack.length) {
    const i = stack.pop(), x = i % w
    if (x > 0) visit(i - 1)
    if (x < w - 1) visit(i + 1)
    if (i >= w) visit(i - w)
    if (i < w * (h - 1)) visit(i + w)
  }
  // Brancos fechados pelo corpo (entre as pernas, dobra do braco) tambem sao fundo,
  // exceto os que fazem parte da arte (lente, placa de alerta, livro).
  const keep = KEEP[pose] || []
  const seen = new Uint8Array(w * h)
  for (let s = 0; s < w * h; s++) {
    if (bg[s] || seen[s] || !isBackdrop(s)) continue
    const region = [s]
    seen[s] = 1
    let minX = w, maxX = 0, minY = h, maxY = 0
    for (let k = 0; k < region.length; k++) {
      const i = region[k], x = i % w, y = (i / w) | 0
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y)
      for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n >= 0 && n < w * h && !seen[n] && !bg[n] && isBackdrop(n)) { seen[n] = 1; region.push(n) }
      }
    }
    // Regioes pequenas sao brilho do metal, nao fundo.
    if (region.length < 2000) continue
    const cx = (minX + maxX) / 2 / w, cy = (minY + maxY) / 2 / h
    const kept = keep.some(([x0, y0, x1, y1]) => cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1)
    if (process.env.DEBUG) console.log(" ", pose, region.length, cx.toFixed(2), cy.toFixed(2), kept ? "arte" : "fundo")
    if (!kept) for (const i of region) bg[i] = 1
  }
  for (let i = 0; i < w * h; i++) {
    const x = i % w
    let alpha = bg[i] ? 0 : 255
    if (!bg[i]) {
      // Borda: pixel claro vizinho do fundo e mistura com branco; vira alfa parcial.
      const touches = (x > 0 && bg[i - 1]) || (x < w - 1 && bg[i + 1]) || (i >= w && bg[i - w]) || (i < w * (h - 1) && bg[i + w])
      const min = Math.min(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])
      if (touches) alpha = Math.max(0, Math.min(255, Math.round((255 - min) * 1.4)))
    }
    const a = alpha / 255
    for (let c = 0; c < 3; c++) {
      const v = data[i * 3 + c]
      px[i * 4 + c] = a > 0 && a < 1 ? Math.max(0, Math.min(255, Math.round((v - 255 * (1 - a)) / a))) : v
    }
    px[i * 4 + 3] = alpha
  }
  const out = path.join(OUT, `${pose}.webp`)
  const trimmed = await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer()
  const res = await sharp(trimmed).resize({ height: HEIGHT }).webp({ quality: 76, alphaQuality: 90, effort: 6 }).toFile(out)
  console.log(pose, `${res.width}x${res.height}`, `${Math.round(res.size / 1024)} KB`)
}

;(async () => {
  for (const arg of process.argv.slice(2)) {
    const [pose, ...file] = arg.split("=")
    await build(pose, file.join("="))
  }
})()

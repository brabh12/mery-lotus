// Builds the brand files in public/brand, public/icons and src/app from scripts/brand/logo.json.
// Run by hand after changing the logo or the drawings: node scripts/brand/build.mjs
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import sharp from "sharp"

const root = fileURLToPath(new URL("../..", import.meta.url))
const logo = JSON.parse(await readFile(new URL("./logo.json", import.meta.url)))

const PINK = "#FB3769" // sampled from the owner's card
const INK = "#111111"
const IVORY = "#FAF6EF"
const LINE = "#D27F8E"
const GOLD = "#C39A4A"
const LEAF = "#7F9470"

// Deterministic, so a rebuild gives the same files.
function random(seed) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const n = (v) => +v.toFixed(1)
const svg = (box, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`

// --- Logo -----------------------------------------------------------------------------------
const mark = (color = PINK, width = logo.strokeWidth) =>
  `<path d="${logo.mark.join("")}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const words = `<g transform="translate(-370 -90) scale(2)" fill-rule="evenodd"><path fill="${INK}" d="${logo.name}"/><path fill="${PINK}" d="${logo.sub}"/></g>`
const fullLogo = mark() + words

// --- Drawings -------------------------------------------------------------------------------
const at = (x, y, body, scale = 1, turn = 0) =>
  `<g transform="translate(${n(x)} ${n(y)})${turn ? ` rotate(${turn})` : ""}${scale === 1 ? "" : ` scale(${scale})`}">${body}</g>`

function petal(length, width, turn, fill, veins = true) {
  const w = n(width)
  const l = n(length)
  const shape = `<path fill="${fill}" stroke="${LINE}" stroke-width="1.4" stroke-linejoin="round" d="M0 0C${-w} ${n(-l * 0.3)} ${n(-w * 0.85)} ${n(-l * 0.74)} 0 ${-l}C${n(w * 0.85)} ${n(-l * 0.74)} ${w} ${n(-l * 0.3)} 0 0Z"/>`
  const lines = veins
    ? `<path fill="none" stroke="${GOLD}" stroke-opacity=".55" stroke-width=".8" stroke-linecap="round" d="M0 ${n(-l * 0.12)}V${n(-l * 0.8)}M${n(-w * 0.2)} ${n(-l * 0.2)}Q${n(-w * 0.45)} ${n(-l * 0.5)} ${n(-w * 0.18)} ${n(-l * 0.74)}M${n(w * 0.2)} ${n(-l * 0.2)}Q${n(w * 0.45)} ${n(-l * 0.5)} ${n(w * 0.18)} ${n(-l * 0.74)}"/>`
    : ""
  return `<g transform="rotate(${turn})">${shape}${lines}</g>`
}

function lotus() {
  const back = [-62, 62, -40, 40, -20, 20, 0].map((a) => petal(92 - Math.abs(a) * 0.2, 25, a, "#F3C3CB", false))
  const middle = [-74, 74, -50, 50, -27, 27].map((a) => petal(84 - Math.abs(a) * 0.12, 25, a, "#F9DADF"))
  const front = [-88, 88, -13, 13].map((a) => petal(Math.abs(a) > 80 ? 66 : 70, 21, a, "#FDEBED"))
  return [...back, ...middle, ...front, petal(60, 22, 0, "#FFF6F5")].join("")
}

const bud = () => petal(62, 17, -13, "#F3C3CB", false) + petal(62, 17, 13, "#F3C3CB", false) + petal(66, 18, 0, "#FBE3E6")

function pad(rx, ry) {
  const point = (deg, k = 1) => [n(rx * k * Math.cos((deg * Math.PI) / 180)), n(ry * k * Math.sin((deg * Math.PI) / 180))]
  const [ax, ay] = point(-62)
  const [bx, by] = point(-88)
  const veins = [-30, 5, 40, 75, 110, 145, 180, 215, 245].map((a) => `M0 0L${point(a, 0.82).join(" ")}`).join("")
  return `<path fill="#D9E4CE" stroke="${LEAF}" stroke-width="1.4" stroke-linejoin="round" d="M0 0L${ax} ${ay}A${rx} ${ry} 0 1 1 ${bx} ${by}Z"/><path fill="none" stroke="${LEAF}" stroke-opacity=".5" stroke-width=".9" d="${veins}"/>`
}

const leaf = (l = 80, w = 20) =>
  `<path fill="#DDE7D3" stroke="${LEAF}" stroke-width="1.3" stroke-linejoin="round" d="M0 0C${-w} ${-l * 0.3} ${-w} ${-l * 0.7} 0 ${-l}C${w} ${-l * 0.7} ${w} ${-l * 0.3} 0 0Z"/><path fill="none" stroke="${LEAF}" stroke-opacity=".55" stroke-width=".9" d="M0 0V${-l * 0.86}M0 ${-l * 0.3}L${-w * 0.5} ${-l * 0.46}M0 ${-l * 0.3}L${w * 0.5} ${-l * 0.46}M0 ${-l * 0.5}L${-w * 0.5} ${-l * 0.66}M0 ${-l * 0.5}L${w * 0.5} ${-l * 0.66}"/>`

const stem = (d) => `<path fill="none" stroke="${LEAF}" stroke-width="2.4" stroke-linecap="round" d="${d}"/>`

// The flame sways slowly; the file itself honours reduced motion.
const FLAME_CSS = `<style>.f{transform-box:fill-box;transform-origin:50% 100%;animation:s 3.2s ease-in-out infinite alternate}.g{animation-duration:2.6s;animation-delay:-1s}@keyframes s{0%{transform:rotate(-4deg) scaleY(.96)}60%{transform:rotate(3deg) scaleY(1.05)}100%{transform:rotate(-1deg)}}@media (prefers-reduced-motion:reduce){.f{animation:none}}</style>`
const flame = (extra = "") =>
  `<g class="f${extra}"><path fill="#F8D58C" stroke="${GOLD}" stroke-width="1.3" d="M0 0C-11 -4 -9 -18 0 -34C9 -18 11 -4 0 0Z"/><path fill="#FFF4D6" d="M0 -2C-5 -5 -4 -11 0 -18C4 -11 5 -5 0 -2Z"/></g>`

const label = (w) => at(-w / 2, 0, mark(LINE, 26), n(w / 1250 * 100) / 100)
const jarCandle = (extra) =>
  `<path fill="#FFFDF9" fill-opacity=".9" stroke="${LINE}" stroke-width="1.5" d="M-38 -84H38L34 -6Q33 0 27 0H-27Q-33 0 -34 -6Z"/><path fill="#F9DADF" d="M-35.500 -62Q0 -55 35.500 -62L32.500 -7Q32 -2 27 -2H-27Q-32 -2 -32.500 -7Z"/><rect x="-22" y="-46" width="44" height="32" rx="3" fill="#FFFDF9" stroke="${GOLD}" stroke-width="1"/>${at(0, -41, label(36))}<path stroke="#6B605A" stroke-width="1.6" stroke-linecap="round" d="M0 -60V-72"/>${at(0, -71, flame(extra))}`
const pillar = (h, fill) =>
  `<path fill="${fill}" stroke="${LINE}" stroke-width="1.5" d="M-19 ${-h}V-5Q0 5 19 -5V${-h}"/><ellipse cy="${-h}" rx="19" ry="5.500" fill="#FFFDF9" stroke="${LINE}" stroke-width="1.5"/><path stroke="#6B605A" stroke-width="1.6" stroke-linecap="round" d="M0 ${-h}V${-h - 10}"/>${at(0, -h - 9, flame(" g"))}`

const mushroom = (s = 1) =>
  at(0, 0, `<path fill="#F2EBE0" stroke="#A3927F" stroke-width="1.5" d="M-13 -44C-12 -22 -20 -8 -18 -2Q0 6 18 -2C20 -8 12 -22 13 -44Z"/><path fill="#E9D3C8" stroke="#A3927F" stroke-width="1.5" stroke-linejoin="round" d="M-46 -44C-42 -78 -20 -94 0 -94S42 -78 46 -44Q0 -32 -46 -44Z"/><g fill="#FFFDF9"><ellipse cx="-20" cy="-64" rx="7" ry="5"/><ellipse cx="6" cy="-78" rx="8" ry="5"/><ellipse cx="25" cy="-57" rx="6" ry="4.500"/></g>`, s)

const spray = () =>
  `<rect x="-24" y="-82" width="48" height="82" rx="8" fill="#FFFDF9" stroke="${LINE}" stroke-width="1.5"/><path fill="#F9DADF" d="M-22.500 -50H22.500V-8Q22.500 -1.500 16 -1.500H-16Q-22.500 -1.500 -22.500 -8Z"/><rect x="-9" y="-96" width="18" height="14" fill="#EBD9AE" stroke="${GOLD}" stroke-width="1.2"/><path fill="#FFFDF9" stroke="${LINE}" stroke-width="1.5" stroke-linejoin="round" d="M-12 -96V-112H14L22 -108V-103H12V-96Z"/><rect x="-16" y="-42" width="32" height="30" rx="2" fill="#FFFDF9" stroke="${GOLD}"/>${at(0, -35, label(26))}`

const gift = () =>
  `<rect x="-40" y="-52" width="80" height="52" rx="3" fill="#FBE3E6" stroke="${LINE}" stroke-width="1.5"/><rect x="-45" y="-66" width="90" height="16" rx="3" fill="#FFF6F5" stroke="${LINE}" stroke-width="1.5"/><path fill="#EBD9AE" stroke="${GOLD}" stroke-width="1" d="M-7 -66H7V0H-7Z"/><path fill="#F6E8C6" stroke="${GOLD}" stroke-width="1.3" stroke-linejoin="round" d="M0 -67C-12 -92 -38 -92 -34 -76C-32 -68 -12 -66 0 -67C12 -92 38 -92 34 -76C32 -68 12 -66 0 -67Z"/>`

const ripples = (w, y) =>
  `<g fill="none" stroke="#C9A7A6" stroke-width="1.2" stroke-linecap="round" stroke-opacity=".7">${[0, 1, 2]
    .map((i) => `<path d="M${n(w * (0.06 + i * 0.09))} ${y + i * 11}Q${n(w * 0.28)} ${y - 6 + i * 11} ${n(w * 0.5)} ${y + i * 11}T${n(w * (0.94 - i * 0.09))} ${y + i * 11}"/>`)
    .join("")}</g>`

function dust(seed, count, x0, y0, w, h) {
  const r = random(seed)
  let d = ""
  for (let i = 0; i < count; i++) {
    const s = 0.8 + r() * r() * 3.4
    d += `M${n(x0 + r() * w)} ${n(y0 + r() * h)}l${n(s)} ${n(-s * 0.8)}l${n(s * 0.7)} ${n(s)}l${n(-s)} ${n(s * 0.7)}z`
  }
  return `<path fill="${GOLD}" fill-opacity=".6" d="${d}"/>`
}

// Desktop margins: a tall lotus pond on each side, with what she makes at the water's edge.
const sceneCandles = svg(
  "0 0 420 860",
  FLAME_CSS +
    stem("M150 800C120 640 190 480 140 300") + stem("M250 800C290 660 230 560 290 430") + stem("M90 800C70 700 40 640 62 540") + stem("M205 800C215 640 215 300 262 190") +
    at(168, 560, leaf(110, 26), 1, -58) + at(256, 640, leaf(100, 24), 1, 52) + at(222, 380, leaf(92, 22), 1, 56) + at(80, 690, leaf(80, 20), 1, -48) +
    at(140, 304, lotus(), 1.35, -6) + at(290, 434, lotus(), 1.08, 8) + at(62, 544, bud(), 1.15, -8) + at(262, 196, bud(), 1.3, 9) +
    dust(3, 60, 20, 90, 380, 480) + ripples(420, 812) +
    at(330, 798, pad(76, 20)) + at(70, 806, pad(66, 17)) + at(152, 800, jarCandle(""), 1.25) + at(236, 803, pillar(120, "#FDEBED")) + at(284, 808, pillar(76, "#F3E3C4")) + at(376, 800, lotus(), 0.5)
)
const sceneGifts = svg(
  "0 0 420 860",
  stem("M270 800C310 640 220 480 280 330") + stem("M160 800C120 680 180 590 125 470") + stem("M330 800C350 700 380 660 356 580") + stem("M215 800C205 640 200 350 150 230") +
    at(262, 580, leaf(110, 26), 1, 58) + at(152, 660, leaf(100, 24), 1, -54) + at(200, 420, leaf(92, 22), 1, -56) + at(346, 700, leaf(76, 19), 1, 46) +
    at(280, 334, lotus(), 1.35, 7) + at(125, 474, lotus(), 1.05, -9) + at(356, 584, bud(), 1.15, 9) + at(150, 236, bud(), 1.3, -10) +
    dust(8, 60, 20, 110, 380, 480) + ripples(420, 812) +
    at(86, 798, pad(76, 20)) + at(352, 806, pad(62, 17)) + at(268, 802, gift(), 1.25) + at(178, 804, spray(), 1.05) + at(98, 806, mushroom(1)) + at(352, 800, lotus(), 0.48)
)
// Top corner spray (drawn for the left edge, mirrored for the right one).
const corner = svg(
  "0 0 240 260",
  stem("M-10 40C50 50 90 80 112 122") + stem("M-10 90C20 120 40 150 44 190") + stem("M40 -10C80 10 130 20 176 40") +
    at(60, 60, leaf(84, 20), 1, 28) + at(20, 128, leaf(80, 20), 1, 74) + at(100, 14, leaf(66, 17), 1, 128) + at(20, 60, leaf(74, 18), 1, 160) +
    at(38, 78, lotus(), 1.02, 122) + at(176, 40, bud(), 0.8, 104) + at(44, 188, bud(), 0.85, 168) + dust(5, 34, 10, 10, 220, 230)
)
// End of the product list on phones and tablets.
const pond = svg(
  "0 0 480 190",
  FLAME_CSS + dust(12, 40, 20, 10, 440, 120) + ripples(480, 150) + at(92, 146, pad(74, 18)) + at(392, 148, pad(72, 18)) + at(330, 142, pad(48, 12)) +
    at(92, 140, lotus(), 0.95) + at(172, 150, pillar(62, "#FDEBED")) + at(222, 154, jarCandle(""), 1.05) + at(278, 154, spray(), 0.85) + at(326, 152, mushroom(0.7)) + at(402, 142, lotus(), 0.82, 4)
)
// Closes each section heading: a bud on a thin gold stem.
const sprig = svg(
  "0 0 120 24",
  `<path d="M0 12H84" stroke="${GOLD}" stroke-opacity=".7" stroke-width="1.2" stroke-linecap="round"/>${at(34, 12, leaf(14, 4), 1, 50)}${at(34, 12, leaf(14, 4), 1, 130)}${at(84, 12, `<g stroke-width="4">${[-52, 52, -26, 26, 0].map((a) => petal(a ? 14 : 17, 4.5, a, "#F9DADF", false)).join("")}</g>`, 1, 90)}`
)

// Categories on the home page: long leaves on a stem. Drawn with the base on the right, where the
// stem runs in this RTL site. The label sits on the leaf, so its middle stays free of veins.
function longLeaf(w, h) {
  const m = h / 2
  const edge = `M${w - 2} ${m}C${n(w * 0.9)} ${n(h * 0.02)} ${n(w * 0.3)} ${n(-h * 0.12)} 3 ${m}C${n(w * 0.3)} ${n(h * 1.12)} ${n(w * 0.9)} ${n(h * 0.98)} ${w - 2} ${m}Z`
  // Points on the upper edge, with a short vein running in from each.
  const y = (t) => 3 * (1 - t) ** 2 * t * (h * 0.02) + 3 * (1 - t) * t * t * (-h * 0.12) + ((1 - t) ** 3 + t ** 3) * m
  const x = (t) => (1 - t) ** 3 * (w - 2) + 3 * (1 - t) ** 2 * t * w * 0.9 + 3 * (1 - t) * t * t * w * 0.3 + t ** 3 * 3
  const veins = [0.3, 0.42, 0.54, 0.66, 0.78]
    .map((t) => `M${n(x(t))} ${n(y(t) + 5)}q${n(h * 0.1)} ${n(h * 0.05)} ${n(h * 0.2)} ${n(h * 0.17)}M${n(x(t))} ${n(h - y(t) - 5)}q${n(h * 0.1)} ${n(-h * 0.05)} ${n(h * 0.2)} ${n(-h * 0.17)}`)
    .join("")
  return svg(
    `0 0 ${w} ${h}`,
    `<path fill="#DDE7D3" stroke="${LEAF}" stroke-width="2" stroke-linejoin="round" d="${edge}"/><path fill="none" stroke="${LEAF}" stroke-opacity=".5" stroke-width="1.6" stroke-linecap="round" d="${veins}M${w - 4} ${m}H${n(w - h * 0.3)}M6 ${m}H${n(h * 0.45)}"/>`
  )
}
// The stem repeats, so each tile starts and ends at the same point and slope.
const stemDown = svg("0 0 24 128", stem("M12 0C20 32 20 32 12 64S4 96 12 128"))
const stemAcross = svg("0 0 128 24", stem("M0 12C32 20 32 20 64 12S96 4 128 12"))

// --- Marble ---------------------------------------------------------------------------------
// Her card's marble: soft rose and gold veins running diagonally over ivory, gold dust on the
// veins. Kept light enough for body text to pass AA anywhere on it.
async function marble(width, height, file) {
  const r = random(21)
  const grid = Array.from({ length: 65536 }, r)
  const value = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
    const g = (a, b) => grid[((b & 255) << 8) | (a & 255)]
    return (g(xi, yi) * (1 - u) + g(xi + 1, yi) * u) * (1 - v) + (g(xi, yi + 1) * (1 - u) + g(xi + 1, yi + 1) * u) * v
  }
  const fbm = (x, y) => value(x, y) * 0.5 + value(x * 2.1 + 9, y * 2.1) * 0.27 + value(x * 4.3, y * 4.3 + 5) * 0.15 + value(x * 8.7, y * 8.7) * 0.08
  const px = Buffer.alloc(width * height * 3)
  const mix = (a, b, t) => a + (b - a) * t
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const X = x / 900, Y = y / 900
      // Along the vein direction noise is stretched; across it, it is tight.
      const along = X * 0.72 - Y * 0.7, across = X * 0.7 + Y * 0.72
      const wx = fbm(along * 2.2 + 3, across * 2.6 + 7) - 0.5, wy = fbm(along * 2 + 40, across * 2.4 + 21) - 0.5
      const f = fbm(along * 1.3 + wx * 1.6 + 11, across * 3.4 + wy * 2.2 + 2)
      const h = fbm(along * 1.6 + wy * 1.8 + 70, across * 4.6 + wx * 2 + 31)
      const cloud = Math.max(0, Math.min(1, (f - 0.5) * 4.2))
      const vein = Math.max(0, 1 - Math.abs(f - 0.5) * 34)
      const gold = Math.max(0, Math.min(1, (h - 0.56) * 6)) 
      const goldVein = Math.max(0, 1 - Math.abs(h - 0.56) * 46)
      let c = [251, 247, 242]
      const rose = Math.min(1, cloud * 0.55 + vein * 0.6)
      c = [mix(c[0], 242, rose), mix(c[1], 216, rose), mix(c[2], 221, rose)]
      const go = Math.min(1, gold * 0.4 + goldVein * 0.6)
      c = [mix(c[0], 238, go), mix(c[1], 219, go), mix(c[2], 186, go)]
      if (r() < (goldVein + gold * 0.35) * 0.03) c = [206, 160, 84]
      px.set(c.map(Math.round), (y * width + x) * 3)
    }
  }
  await sharp(px, { raw: { width, height, channels: 3 } }).blur(1.2).webp({ quality: 78, effort: 6 }).toFile(file)
}

// --- Files ----------------------------------------------------------------------------------
const brand = (name) => `${root}public/brand/${name}`
const png = (body, size, file) => sharp(Buffer.from(body), { density: 144 }).resize(size.w, size.h).png({ compressionLevel: 9 }).toFile(file)
// The mark centred on ivory; `room` is the share of the square it fills.
const tile = (room, stroke, radius = 0) => {
  const side = 900 / room
  return svg(`${n(620 - side / 2)} ${n(340 - side / 2)} ${n(side)} ${n(side)}`, `<rect x="${n(620 - side / 2)}" y="${n(340 - side / 2)}" width="${n(side)}" height="${n(side)}" rx="${n(side * radius)}" fill="${IVORY}"/>${mark(PINK, stroke)}`)
}

await Promise.all([
  writeFile(brand("logo.svg"), svg("15 20 1212 1036", fullLogo)),
  writeFile(brand("scene-candles.svg"), sceneCandles),
  writeFile(brand("scene-gifts.svg"), sceneGifts),
  writeFile(brand("corner.svg"), corner),
  writeFile(brand("pond.svg"), pond),
  writeFile(brand("sprig.svg"), sprig),
  writeFile(brand("leaf.svg"), longLeaf(640, 128)),
  writeFile(brand("stem-down.svg"), stemDown),
  writeFile(brand("stem-across.svg"), stemAcross),
  marble(1000, 1400, brand("marble.webp")),
  // Small sizes get a heavier line, or the mark fades away in a browser tab.
  writeFile(`${root}src/app/icon.svg`, tile(0.88, 46, 0.2)),
  writeFile(`${root}public/icons/icon.svg`, tile(0.76, 20)),
  png(tile(0.76, 22), { w: 180, h: 180 }, `${root}public/icons/apple-touch-icon.png`),
  png(tile(0.76, 22), { w: 192, h: 192 }, `${root}public/icons/icon-192.png`),
  png(tile(0.76, 18), { w: 512, h: 512 }, `${root}public/icons/icon-512.png`),
  png(tile(0.6, 18), { w: 512, h: 512 }, `${root}public/icons/icon-maskable-512.png`),
])

// Link preview on WhatsApp and Instagram: the logo on her marble, a corner spray on each side.
const spraySize = 380
const sprayPng = await sharp(Buffer.from(corner), { density: 200 }).resize(spraySize).png().toBuffer()
await sharp(brand("marble.webp"))
  .resize(1200, 630, { fit: "cover" })
  .composite([
    { input: sprayPng, top: 0, left: 0 },
    { input: await sharp(sprayPng).flop().toBuffer(), top: 0, left: 1200 - spraySize },
    { input: await sharp(Buffer.from(svg("15 20 1212 1036", fullLogo)), { density: 144 }).resize({ height: 460 }).png().toBuffer(), gravity: "centre" },
  ])
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(`${root}src/app/opengraph-image.jpg`)

console.log("brand files built")

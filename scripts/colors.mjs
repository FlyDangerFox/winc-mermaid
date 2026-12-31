// SPDX-License-Identifier: LicenseRef-MITNC-1.0

import puppeteer from 'puppeteer'
import { browserEnv } from '../plugins/mermaid-export/engine.mjs'

// Decode the actual Winc image with a browser canvas. No image files or source
// text leave the machine, and no second PNG decoding library is needed.
export async function countColors(png, colors) {
  const browser = await puppeteer.launch({ executablePath: browserEnv().PUPPETEER_EXECUTABLE_PATH })
  try {
    const page = await browser.newPage()
    return await page.evaluate(async (base64, colors) => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + base64
      await image.decode()
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, image.width, image.height).data
      const counts = new Map(colors.map(color => [parseInt(color.slice(1), 16), 0]))
      for (let i = 0; i < pixels.length; i += 4) {
        const rgb = (pixels[i] << 16) + (pixels[i + 1] << 8) + pixels[i + 2]
        if (counts.has(rgb) && pixels[i + 3] === 255) counts.set(rgb, counts.get(rgb) + 1)
      }
      return Object.fromEntries(colors.map(color => [color, counts.get(parseInt(color.slice(1), 16))]))
    }, png.toString('base64'), colors)
  } finally {
    await browser.close()
  }
}

#!/usr/bin/env node
/**
 * make-icons.js
 * Generates the three TabSense PNG icons using the `canvas` npm package.
 * Run from the TabSense root: node make-icons.js
 *
 * Install canvas first: npm install canvas
 * (One-time only, not needed to use the extension itself)
 */

const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

function generateIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');

  // Background circle — teal gradient
  const gradient = ctx.createRadialGradient(
    size * 0.4, size * 0.35, 0,
    size * 0.5, size * 0.5, size * 0.55
  );
  gradient.addColorStop(0, '#14C68A');
  gradient.addColorStop(1, '#0A7D5E');

  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2);
  ctx.fillStyle = gradient;
  ctx.fill();

  // "TS" text
  const fontSize = Math.round(size * 0.38);
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TS', size / 2, size / 2 + size * 0.02);

  return canvas.toBuffer('image/png');
}

const sizes = [16, 48, 128];
const outDir = path.join(__dirname, 'icons');

sizes.forEach(size => {
  const buffer = generateIcon(size);
  const outPath = path.join(outDir, `icon${size}.png`);
  fs.writeFileSync(outPath, buffer);
  console.log(`✓ Generated ${outPath}`);
});

console.log('\n✅ All icons generated. You can now load TabSense in Chrome.');

import fs from "node:fs/promises";
import sharp from "sharp";

const glyph = "M3 26V10l5-4 8 9 8-9 5 4v16h-5V13l-8 9-8-9v13z";
const mark = (size, background, foreground) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${background ? `<rect width="32" height="32" rx="7" fill="${background}"/>` : ""}<path fill="${foreground}" d="${glyph}"/></svg>`
  );

const appImage = (size) =>
  sharp(mark(size, "#191A24", "#A594FF"))
    .png()
    .toBuffer();
const png = await appImage(1024);
await Promise.all([
  fs.writeFile("resources/icon.png", png),
  fs.writeFile("build/icon.png", png),
  sharp(mark(32, null, "#F6F5F9"))
    .png()
    .toFile("resources/tray-icon.png"),
  sharp(mark(32, null, "#191A24"))
    .png()
    .toFile("resources/tray-icon-dark.png"),
]);

const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = await Promise.all(sizes.map(appImage));
const directory = Buffer.alloc(6 + sizes.length * 16);
directory.writeUInt16LE(1, 2);
directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
for (const [index, size] of sizes.entries()) {
  const entry = 6 + index * 16;
  directory[entry] = directory[entry + 1] = size % 256;
  directory.writeUInt16LE(1, entry + 4);
  directory.writeUInt16LE(32, entry + 6);
  directory.writeUInt32LE(images[index].length, entry + 8);
  directory.writeUInt32LE(offset, entry + 12);
  offset += images[index].length;
}
await fs.writeFile("build/icon.ico", Buffer.concat([directory, ...images]));

const macSizes = [
  [16, "icp4"],
  [32, "icp5"],
  [64, "icp6"],
  [128, "ic07"],
  [256, "ic08"],
  [512, "ic09"],
  [1024, "ic10"],
];
const icons = await Promise.all(
  macSizes.map(async ([size, name]) => {
    const image = await appImage(size);
    const header = Buffer.alloc(8);
    header.write(name);
    header.writeUInt32BE(image.length + 8, 4);
    return Buffer.concat([header, image]);
  })
);
const header = Buffer.alloc(8);
header.write("icns");
header.writeUInt32BE(
  icons.reduce((sum, image) => sum + image.length, 8),
  4
);
await fs.writeFile("build/icon.icns", Buffer.concat([header, ...icons]));

const width = 164;
const height = 314;
const sidebar =
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
  <rect width="164" height="314" fill="#191A24"/>
  <path d="M20 236h124" stroke="#30313D"/>
  <g transform="translate(43 91) scale(2.45)"><path d="${glyph}" fill="#A594FF"/></g>
  <text x="82" y="202" text-anchor="middle" fill="#F6F5F9" font-size="21" font-family="Segoe UI, sans-serif">Melo</text>
</svg>`);
const pixels = await sharp(sidebar).removeAlpha().raw().toBuffer();
const bmp = Buffer.alloc(54 + width * height * 3);
bmp.write("BM");
bmp.writeUInt32LE(bmp.length, 2);
bmp.writeUInt32LE(54, 10);
bmp.writeUInt32LE(40, 14);
bmp.writeInt32LE(width, 18);
bmp.writeInt32LE(height, 22);
bmp.writeUInt16LE(1, 26);
bmp.writeUInt16LE(24, 28);
for (let row = 0; row < height; row++) {
  for (let column = 0; column < width; column++) {
    const source = 3 * (row * width + column);
    const destination = 54 + 3 * ((height - row - 1) * width + column);
    bmp[destination] = pixels[source + 2];
    bmp[destination + 1] = pixels[source + 1];
    bmp[destination + 2] = pixels[source];
  }
}
await fs.writeFile("build/installerSidebar.bmp", bmp);

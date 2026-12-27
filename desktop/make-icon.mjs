// Draws icon.ico and the extension's icon from src/app/icon.svg. Run `npm run icon` here after changing the logo.
import { readFileSync, writeFileSync } from "node:fs";
import { app, BrowserWindow } from "electron";

const SIZES = [16, 24, 32, 48, 64, 128, 256];
const svg = readFileSync(new URL("../src/app/icon.svg", import.meta.url)).toString("base64");

async function draw() {
  const window = new BrowserWindow({ show: false });
  await window.loadURL("about:blank");
  const images = await window.webContents.executeJavaScript(`(async () => {
    const logo = new Image();
    logo.src = "data:image/svg+xml;base64,${svg}";
    await logo.decode();
    return ${JSON.stringify(SIZES)}.map((size) => {
      const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
      canvas.getContext("2d").drawImage(logo, 0, 0, size, size);
      return canvas.toDataURL("image/png").split(",")[1];
    });
  })()`);

  // An .ico is a short index followed by the images, which can be PNGs as they are.
  const pngs = images.map((data) => Buffer.from(data, "base64"));
  const index = Buffer.alloc(6 + 16 * pngs.length);
  index.writeUInt16LE(1, 2);
  index.writeUInt16LE(pngs.length, 4);
  let offset = index.length;
  pngs.forEach((png, i) => {
    const at = 6 + 16 * i;
    index.writeUInt8(SIZES[i] % 256, at);
    index.writeUInt8(SIZES[i] % 256, at + 1);
    index.writeUInt16LE(1, at + 4);
    index.writeUInt16LE(32, at + 6);
    index.writeUInt32LE(png.length, at + 8);
    index.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  writeFileSync(new URL("./icon.ico", import.meta.url), Buffer.concat([index, ...pngs]));
  writeFileSync(new URL("../extension/icon.png", import.meta.url), pngs[SIZES.indexOf(128)]);
}

app
  .whenReady()
  .then(draw)
  .then(
    () => app.quit(),
    (error) => {
      console.error(error);
      app.exit(1);
    },
  );

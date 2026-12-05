// QR code for juror mode. Usage: node scripts/make-qr.mjs [url]   (default: this laptop on the local network, port 3200)
// Writes docs/qr-juror.png. For a hosted demo pass its URL, e.g. https://your-app.vercel.app/?mode=juror
import os from "node:os";
import fs from "node:fs";
import QRCode from "qrcode";

const lan = Object.values(os.networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal)?.address ?? "localhost";
const url = process.argv[2] ?? `http://${lan}:3200/?mode=juror`;
fs.mkdirSync("docs", { recursive: true });
await QRCode.toFile("docs/qr-juror.png", url, { width: 640, margin: 2, color: { dark: "#0E5F7A", light: "#FFFFFF" } });
console.log(`docs/qr-juror.png -> ${url}`);

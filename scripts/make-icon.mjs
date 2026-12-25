import './icons.mjs';
import {readFile,writeFile} from 'node:fs/promises';
const png=await readFile('public/icon-256.png');const h=Buffer.alloc(22);
h.writeUInt16LE(1,2);h.writeUInt16LE(1,4);h.writeUInt16LE(1,10);h.writeUInt16LE(32,12);h.writeUInt32LE(png.length,14);h.writeUInt32LE(22,18);
await writeFile('app-icon.ico',Buffer.concat([h,png]));await writeFile('app-icon.png',png);

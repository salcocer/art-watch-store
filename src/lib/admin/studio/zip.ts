// A minimal ZIP writer (files stored as they are: JPEG and MP4 don't compress further).

import { crc32 } from "./dial";

export async function zip(files: { name: string; data: Blob | string }[]) {
  const encoder = new TextEncoder();
  const body: BlobPart[] = [];
  const index: BlobPart[] = [];
  let offset = 0;
  let indexSize = 0;
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const f of files) {
    const name = encoder.encode(f.name);
    const data = typeof f.data === "string" ? encoder.encode(f.data) : new Uint8Array(await f.data.arrayBuffer());
    const crc = crc32(data);
    const header = (central: boolean) => {
      const h = new DataView(new ArrayBuffer(central ? 46 : 30));
      let p = 0;
      const u16 = (v: number) => (h.setUint16(p, v, true), (p += 2));
      const u32 = (v: number) => (h.setUint32(p, v, true), (p += 4));
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20);
      u16(0x0800); // names are UTF-8
      u16(0);
      u16(time);
      u16(date);
      u32(crc);
      u32(data.length);
      u32(data.length);
      u16(name.length);
      u16(0);
      if (central) {
        u16(0);
        u16(0);
        u16(0);
        u32(0);
        u32(offset);
      }
      return h.buffer;
    };
    index.push(header(true), name);
    body.push(header(false), name, data);
    offset += 30 + name.length + data.length;
    indexSize += 46 + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, indexSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...body, ...index, end.buffer], { type: "application/zip" });
}

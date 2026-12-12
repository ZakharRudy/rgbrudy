import { decode, hsv, rgb, neutral, type Point } from "./engine";

// Samples span the entire hue circle, with headroom for positive S/V corrections.
export const targets = Array.from({ length: 20 }, (_, i) =>
  rgb({ h: i * 18, s: 0.74, v: 0.8 }),
);
export function fit(points: Point[]) {
  if (
    points.length !== targets.length ||
    targets.some((c, i) => points[i]?.h !== hsv(c).h)
  )
    throw Error("Нужны все образцы");
  return { ...neutral, points: points.map((p) => ({ ...p })) };
}
export const positionsFor = (n: number) =>
  Array.from({ length: n }, (_, i) => Math.round((i * 100) / (n - 1)));
export function extract(data: Uint8ClampedArray) {
  const bins = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    if (data[i + 3] < 128 || Math.max(r, g, b) < 30) continue;
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bucket = bins.get(key) || [0, 0, 0, 0];
    bucket[0] += r;
    bucket[1] += g;
    bucket[2] += b;
    bucket[3]++;
    bins.set(key, bucket);
  }
  const chosen: number[][] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((a, b) => b[3] - a[3])) {
    const color = [r, g, b].map((x) => Math.round(x / n));
    if (chosen.every((c) => Math.hypot(...color.map((x, i) => x - c[i])) > 52))
      chosen.push(color);
    if (chosen.length === 6) break;
  }
  if (chosen.length < 2)
    throw Error("Попробуйте фото с более различимыми цветами");
  return chosen.map(
    (c) => "#" + c.map((x) => x.toString(16).padStart(2, "0")).join(""),
  );
}
export function describe(raw: string) {
  const { op, payload } = decode(raw);
  const word = (i: number) => parseInt(payload.slice(i, i + 4), 16);
  if (op === "04" && payload.length === 12)
    return (
      "Вся лента · H " +
      word(0) +
      "° · S " +
      word(4) / 10 +
      "% · хвост " +
      payload.slice(8)
    );
  if (op === "06" && payload.length === 4)
    return "Номер эффекта " + word(0) + " · палитры в пакете нет";
  if (op === "05" && payload.length === 4)
    return "Яркость " + word(0) / 10 + "%";
  if (op === "08" && payload.length === 2) return "Скорость " + word(0);
  return (
    "Операция " + op + " · данные " + payload + " · назначение требует проверки"
  );
}
// Android btsnoop v1, HCI UART (1002). Only complete outbound ATT writes.
export function readSnoop(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  if (
    buffer.byteLength < 16 ||
    view.getBigUint64(0) !== 0x6274736e6f6f7000n ||
    view.getUint32(8) !== 1 ||
    view.getUint32(12) !== 1002
  )
    throw Error("Нужен Android btsnoop_hci.log (H4)");
  const rows: string[] = [];
  let skipped = 0;
  for (let offset = 16; offset < buffer.byteLength;) {
    if (offset + 24 > buffer.byteLength)
      throw Error("Обрезан заголовок записи");
    const n = view.getUint32(offset + 4),
      flags = view.getUint32(offset + 8);
    const p = offset + 24;
    offset = p + n;
    if (offset > buffer.byteLength) throw Error("Обрезана запись");
    if (flags & 1 || n < 5 || view.getUint8(p) !== 2) continue;
    const le = (i: number) => view.getUint16(p + i, true);
    if (
      (le(1) & 0x3000) === 0x1000 ||
      n < 10 ||
      le(3) !== n - 5 ||
      le(5) !== n - 9
    ) {
      skipped++;
      continue;
    }
    if (
      le(7) !== 4 ||
      ![0x12, 0x52].includes(view.getUint8(p + 9)) ||
      n < 16 ||
      view.getUint8(p + 12) !== 0xbc ||
      n > 271
    )
      continue;
    const hex = Array.from(new Uint8Array(buffer, p + 12, n - 12), (x) =>
      x.toString(16).padStart(2, "0"),
    )
      .join("")
      .toUpperCase();
    let info: string;
    try {
      info = describe(hex);
    } catch {
      info = "Нестандартный кадр";
    }
    rows.push(
      "ACL " +
        (le(1) & 4095) +
        " · handle 0x" +
        le(10).toString(16) +
        " · " +
        hex +
        " · " +
        info,
    );
    if (rows.length >= 500) break;
  }
  return [
    "Записи BC (до 500): " +
      rows.length +
      " · пропущено фрагментов ACL: " +
      skipped,
    ...rows,
  ].join("\n");
}

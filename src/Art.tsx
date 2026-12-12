import React, { memo, useLayoutEffect, useRef } from "react";
import { hsv, mix, rgb } from "./engine";
export const Art = memo(function Art({
  colors,
  index,
  wide = false,
}: {
  colors: string[];
  index: number;
  wide?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext("2d")!,
      w = wide ? 1760 : 540,
      h = wide ? 480 : 298;
    canvas.width = w;
    canvas.height = h;
    let seed = (index + 1) * 823;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const blend = (a: string, b: string, t: number) =>
      rgb(mix(hsv(a), hsv(b), t));
    const [a, b, c, d] = [
      colors[0],
      colors[1],
      colors[2] || colors[0],
      colors.at(-1)!,
    ];
    if (index >= 15 && index <= 24) {
      const base = ctx.createLinearGradient(0, 0, w, h);
      colors.forEach((c, i) => base.addColorStop(i / (colors.length - 1), c));
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      for (let j = 0; j < colors.length; j++) {
        const x = w * ((j + 0.35) / colors.length),
          y = h * (0.38 + 0.24 * Math.cos(j * 2 + index));
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.8 + rnd());
        ctx.scale((w / colors.length) * 1.25, h * 0.84);
        const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        light.addColorStop(0, colors[j]);
        light.addColorStop(0.4, colors[j]);
        light.addColorStop(1, colors[j] + "00");
        ctx.fillStyle = light;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
      for (let j = 0; j < 5; j++) {
        ctx.beginPath();
        const phase = rnd() * 6;
        for (let i = 0; i <= w; i += 2)
          ctx.lineTo(
            i,
            h *
              (0.35 +
                0.14 * j +
                0.15 * Math.sin((i / w) * 6 + phase) +
                0.055 * Math.cos((i / w) * 12 + phase)),
          );
        ctx.lineTo(w, h);
        ctx.lineTo(0, h);
        ctx.closePath();
        const g = ctx.createLinearGradient(
          0,
          h * (0.24 + j * 0.14),
          0,
          h * (0.75 + j * 0.14),
        );
        g.addColorStop(0, "#ffffff50");
        g.addColorStop(0.27, colors[(j + 1) % colors.length] + "44");
        g.addColorStop(1, "#11102b88");
        ctx.fillStyle = g;
        ctx.fill();
      }
      return;
    }
    const dark = blend(a, "#050e10", 0.78);
    const x = wide ? w * 0.713 : w * (0.31 + rnd() * 0.45),
      y = h * (wide ? 0.39 : 0.3 + rnd() * 0.13);
    const sky = ctx.createRadialGradient(x, y, 0, x, y, w * 0.64);
    const sunset = [2, 3, 5, 7, 8, 9, 11, 12].includes(index);
    [
      blend(c, "#fff3bb", 0.72),
      sunset ? b : c,
      sunset ? a : b,
      a,
      dark,
    ].forEach((v, i) => sky.addColorStop([0, 0.16, 0.37, 0.67, 1][i], v));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    function disc(x: number, y: number, r: number, color: string) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = "#fffab8";
    ctx.shadowBlur = 42;
    disc(x, y, h * (wide ? 0.115 : 0.103), "#fff9d8");
    ctx.shadowBlur = 0;
    const forest = [0, 1, 4, 10, 13, 14].includes(index);
    function pine(X: number, Y: number, H: number) {
      ctx.beginPath();
      ctx.moveTo(X, Y - H);
      for (const side of [-1, 1]) {
        for (let i = 1; i <= 12; i++) {
          const j = side === 1 ? 13 - i : i;
          ctx.lineTo(
            X + side * H * j * (0.008 + rnd() * 0.009),
            Y - H + (H * j) / 12,
          );
          ctx.lineTo(X + side * H * j * 0.006, Y - H + (H * j) / 12);
        }
        if (side === -1) ctx.lineTo(X, Y);
      }
      ctx.fill();
    }
    for (let layer = 0; layer < 7; layer++) {
      const phase = rnd() * 7;
      ctx.fillStyle = blend(sunset ? d : a, dark, 0.1 + layer * 0.14);
      ctx.globalAlpha = 0.35 + layer * 0.103;
      let noise = 0;
      for (let i = 0; i < w; i++) {
        noise = noise * 0.955 + (rnd() - 0.5) * (forest ? 4 : 1.6);
        const z = i / w;
        const top =
          h *
            (0.51 +
              layer * 0.081 -
              0.29 * Math.abs(z - x / w) +
              0.078 * Math.sin(z * 9 + phase) +
              0.03 * Math.cos(z * 17 + layer) +
              0.018 * Math.cos(z * 29 + phase)) +
          noise;
        ctx.fillRect(i, top, 1, h);
        if (forest && layer > 1 && rnd() < 0.35)
          pine(i, top + 2, (0.1 + rnd()) * h * 0.005 * layer ** 2);
      }
    }
    ctx.globalAlpha = 1;
    function branch(X: number, Y: number, length: number, angle: number) {
      ctx.save();
      ctx.translate(X, Y);
      ctx.rotate(angle);
      ctx.strokeStyle = dark;
      ctx.lineWidth = length * 0.009;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-length * 0.1, -length * 0.55, 0, -length);
      ctx.stroke();
      for (let j = 0; j < 10; j++) {
        const t = (j + 1) / 11;
        ctx.save();
        ctx.translate(-0.2 * length * t * (1 - t), -t * length);
        ctx.rotate((j % 2 ? 1 : -1) * (0.5 + rnd() * 0.7));
        const L = length * (0.44 - 0.23 * t) * (0.8 + rnd() * 0.5),
          B = L * (forest ? 0.31 : 0.18);
        const g = ctx.createLinearGradient(-B, 0, B, -L);
        g.addColorStop(0, dark);
        g.addColorStop(0.52, blend(dark, a, 0.37));
        g.addColorStop(0.54, blend(dark, a, 0.12));
        g.addColorStop(1, blend(dark, b, 0.37));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-B, -L * 0.2, -B, -L * 0.55, 0, -L);
        ctx.bezierCurveTo(B, -L * 0.55, B, -L * 0.24, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    if (wide || index % 3 !== 1) {
      branch(w * 1.03, h * 1.18, h * 1.15, -0.59);
      branch(w * 0.92, h * 1.17, h * 0.77, -1.16);
      if (wide) branch(w * 1.08, -h * 0.23, h * 1.02, -2.14);
      else branch(-30, h * 1.1, h * 0.84, 0.44);
    }
    for (let i = 0; i < (wide ? 110 : 32); i++) {
      ctx.globalAlpha = 0.2 + rnd() * 0.65;
      disc(rnd() * w, rnd() * h, rnd() * 2.2, "#fff7ba");
    }
    const pixels = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (rnd() - 0.5) * 16;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
    }
    ctx.putImageData(pixels, 0, 0);
  }, [colors, index, wide]);
  return <canvas aria-hidden ref={ref} />;
});

"use client";

import { useState } from "react";

const PALETTE = [
  "#f6b73c",
  "#9a8cff",
  "#43d49b",
  "#ff6b7a",
  "#5ac8fa",
  "#e0a3ff",
];

export default function Avatar({
  src,
  symbol,
  size = 22,
}: {
  src: string;
  symbol: string;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const color =
    PALETTE[
      [...symbol].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTE.length
    ];

  if (failed || !src) {
    return (
      <span
        className="num inline-flex shrink-0 items-center justify-center rounded-full font-semibold"
        style={{
          width: size,
          height: size,
          fontSize: size * 0.42,
          background: `${color}22`,
          color,
          border: `1px solid ${color}44`,
        }}
      >
        {(symbol[0] ?? "?").toUpperCase()}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full"
      style={{ width: size, height: size }}
    />
  );
}

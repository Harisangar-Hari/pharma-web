"use client";

import Image from "next/image";
import { useState } from "react";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [active, setActive] = useState(0);
  const list = images.length > 0 ? images : ["/placeholder.svg"];

  return (
    <div className="space-y-3">
      <div className="relative aspect-square overflow-hidden rounded-3xl border border-[color:var(--color-border)] bg-[radial-gradient(circle_at_30%_20%,#ffffff,#eaf2fc)] shadow-[0_1px_2px_rgba(11,31,58,0.04),0_24px_48px_-32px_rgba(21,60,124,0.4)]">
        <Image
          src={list[active]}
          alt={name}
          fill
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      {list.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {list.map((img, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              aria-label={`View image ${i + 1}`}
              className={`relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                i === active
                  ? "border-[color:var(--color-primary)]"
                  : "border-[color:var(--color-border)]"
              }`}
            >
              <Image
                src={img}
                alt=""
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

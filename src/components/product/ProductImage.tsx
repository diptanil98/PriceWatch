"use client";

import { useState } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils/cn";

export function ProductImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <div
      className={cn(
        "bg-surface-2 border-border relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg border",
        className,
      )}
    >
      {src && !failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes="120px"
          className="object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Package className="text-muted size-1/2" aria-label={alt} />
      )}
    </div>
  );
}

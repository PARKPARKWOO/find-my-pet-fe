"use client";

import Image, { type ImageProps } from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";

type Props = Omit<ImageProps, "src"> & { src: string };
const refreshAfter = 55 * 60 * 1000;

export default function PostPhoto(props: Props) {
  if (!props.src) return <Unavailable />;
  if (!props.src.startsWith("/media/lost/")) return <Image {...props} alt={props.alt} />;
  return <RenewablePhoto key={props.src} {...props} />;
}

function Unavailable() {
  return (
    <span role="status" data-photo-unavailable className="flex h-full w-full items-center justify-center bg-surface-canvas text-center text-xs text-content-muted">
      사진을 불러올 수 없어요
    </span>
  );
}

function RenewablePhoto({ src, alt, className, style, loading }: Props) {
  const [attempt, setAttempt] = useState(0);
  const [revision, setRevision] = useState(0);
  const lastLoad = useRef<number | null>(null);

  useEffect(() => {
    function refresh() {
      if (document.hidden || !navigator.onLine) return;
      if (lastLoad.current !== null && Date.now() - lastLoad.current < refreshAfter) return;
      if (!attempt && lastLoad.current === null) return;
      lastLoad.current = null;
      setAttempt(0);
      setRevision(n => n + 1);
    }
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [attempt]);

  // The browser may have finished an SSR image before React attached.
  // Inspect it without reassigning src (which would duplicate a failed GET).
  const check = useCallback((image: HTMLImageElement | null) => {
    if (!image?.complete) return;
    if (image.naturalWidth) lastLoad.current = Date.now();
    else setAttempt(attempt + 1);
  }, [attempt]);

  if (attempt > 1) return <Unavailable />;
  const url = revision || attempt ? `${src}?refresh=${revision}-${attempt}` : src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={url} ref={check} src={url} alt={alt} loading={loading ?? "lazy"} decoding="async"
      className={className} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", ...style }}
      onLoad={() => { lastLoad.current = Date.now(); }}
      onError={() => { lastLoad.current = null; setAttempt(attempt + 1); }}
    />
  );
}

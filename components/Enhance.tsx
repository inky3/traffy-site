"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Things a Notion site can't do: reading-progress bar, back-to-top,
 * click-to-zoom images and gentle reveal on scroll.
 */
export default function Enhance() {
  const path = usePathname();
  const [zoom, setZoom] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - innerHeight;
      setProgress(h > 0 ? scrollY / h : 0);
    };
    const onClick = (e: MouseEvent) => {
      const img = (e.target as HTMLElement).closest(".n-zoom img") as HTMLImageElement | null;
      if (img && !img.closest("a")) setZoom(img.currentSrc || img.src);
    };
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }),
      { rootMargin: "0px 0px -6% 0px" },
    );
    document.querySelectorAll("[data-reveal]:not(.in)").forEach((el) => io.observe(el));
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick);
    return () => { removeEventListener("scroll", onScroll); document.removeEventListener("click", onClick); io.disconnect(); };
  }, [path]);

  useEffect(() => {
    if (!zoom) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setZoom(null);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, [zoom]);

  return (
    <>
      <div className="n-progress" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <button className={`n-totop${progress > 0.15 ? " show" : ""}`} onClick={() => scrollTo({ top: 0, behavior: "smooth" })} aria-label="กลับขึ้นด้านบน">↑</button>
      {zoom && (
        <div className="n-lightbox" role="dialog" aria-modal="true" aria-label="ภาพขยาย" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="" />
          <button aria-label="ปิด" onClick={() => setZoom(null)}>×</button>
        </div>
      )}
    </>
  );
}

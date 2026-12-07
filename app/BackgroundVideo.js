"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

// Looping park-picnic video behind every page. Only loaded on larger screens
// (laptops, projectors), and skipped when the viewer prefers reduced motion or
// has data saver on, so players on phones and mobile data don't download it.
// Video: "Happy family having a picnic outdoors" from Mixkit (Mixkit License).
export default function BackgroundVideo() {
  const [show, setShow] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const bigScreen = window.matchMedia("(min-width: 768px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const saveData = Boolean(navigator.connection?.saveData);
    const update = () => setShow(bigScreen.matches && !reducedMotion.matches && !saveData);
    update();
    bigScreen.addEventListener("change", update);
    reducedMotion.addEventListener("change", update);
    return () => {
      bigScreen.removeEventListener("change", update);
      reducedMotion.removeEventListener("change", update);
    };
  }, []);

  // The in-game player screen stays plain so the question is easy to read.
  if (!show || pathname?.startsWith("/play/")) return null;

  return (
    <video
      className="fixed inset-0 -z-10 w-full h-full object-cover"
      src="/media/picnic.mp4"
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
    />
  );
}

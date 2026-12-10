"use client";

import { useEffect, useRef, useState } from "react";

const footage = [
  {
    src: "/media/wire-assembly-footage.mp4",
    poster: "/media/wire-assembly-poster.jpg",
  },
  {
    src: "/media/wire-harness-footage.mp4",
    poster: "/media/wire-harness-poster.jpg",
  },
  {
    src: "/media/cable-reel-footage.mp4",
    poster: "/media/cable-reel-poster.jpg",
  },
];

export default function HeroCableVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activeFootage, setActiveFootage] = useState(0);
  const [videoReady, setVideoReady] = useState(false);
  const currentFootage = footage[activeFootage];

  useEffect(() => {
    const video = videoRef.current;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    function syncPlayback() {
      if (!video) return;
      if (reducedMotion.matches) {
        video.pause();
        video.currentTime = 0;
        setVideoReady(false);
        return;
      }

      void video.play().catch(() => {
        setVideoReady(false);
      });
    }

    syncPlayback();
    reducedMotion.addEventListener("change", syncPlayback);
    return () => reducedMotion.removeEventListener("change", syncPlayback);
  }, [activeFootage]);

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 h-full w-full overflow-hidden bg-cover bg-center"
      style={{ backgroundImage: `url("${currentFootage.poster}")` }}
    >
      <video
        key={currentFootage.src}
        ref={videoRef}
        className={`absolute inset-0 h-full w-full object-cover object-center brightness-150 saturate-125 transition-opacity duration-700 ${
          videoReady ? "opacity-100" : "opacity-0"
        }`}
        muted
        playsInline
        preload="metadata"
        poster={currentFootage.poster}
        tabIndex={-1}
        onPlaying={() => setVideoReady(true)}
        onEnded={() => {
          setVideoReady(false);
          setActiveFootage((index) => (index + 1) % footage.length);
        }}
      >
        <source src={currentFootage.src} type="video/mp4" />
      </video>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,23,42,0.76)_0%,rgba(15,23,42,0.58)_40%,rgba(15,23,42,0.2)_72%,rgba(15,23,42,0.08)_100%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(0deg,rgba(15,23,42,0.34)_0%,transparent_42%,rgba(15,23,42,0.08)_100%)]" />
      <div className="absolute inset-0 opacity-[0.04] [background-image:linear-gradient(rgba(255,255,255,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.16)_1px,transparent_1px)] [background-size:58px_58px] [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
    </div>
  );
}

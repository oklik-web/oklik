import { useState, useEffect, useRef, useCallback } from "react";
import { GrainGradient } from '@paper-design/shaders-react';
import { useMotionValue, useSpring, motion } from "framer-motion";

// ─── COLOR TOKENS ─────────────────────────────────────────────────────────────
const C = {
  accent: "#11E7E7",
  bg: "#0A0A0A",
  surface: "#111111",
  textPrimary: "#F5FAFA",
  muted: "#7B9A9A",
  border: "#1A1A1A",
};

// ─── WEBGL DETECTION ──────────────────────────────────────────────────────────
const supportsWebGL = (() => {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl") || canvas.getContext("experimental-webgl"));
  } catch { return false; }
})();
const useShaderFallback = !supportsWebGL || window.innerWidth < 768;

// ─── DIRECTIONAL HOVER HELPERS ────────────────────────────────────────────────
const setDHPos = (el, clientX, clientY) => {
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${((clientX - r.left) / r.width) * 100}%`);
  el.style.setProperty("--my", `${((clientY - r.top) / r.height) * 100}%`);
};
const dhMove  = (e) => setDHPos(e.currentTarget, e.clientX, e.clientY);
const dhLeave = (e) => setDHPos(e.currentTarget, e.clientX, e.clientY);

// ─── GLOBAL STYLES ────────────────────────────────────────────────────────────
const globalCSS = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=Unbounded:wght@700;900&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html { scroll-behavior: smooth; }

  body {
    font-family: 'Inter', sans-serif;
    background: #0A0A0A;
    color: #F5FAFA;
    overflow-x: hidden;
  }

  ::selection { background: #11E7E733; color: #11E7E7; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: #0A0A0A; }
  ::-webkit-scrollbar-thumb { background: #1A1A1A; border-radius: 2px; }
  ::-webkit-scrollbar-thumb:hover { background: #11E7E7; }

  .scroll-progress {
    position: fixed; top: 0; left: 0; height: 2px;
    background: #11E7E7; z-index: 1000;
    transition: width 0.4s cubic-bezier(0.23, 1, 0.32, 1);
    box-shadow: 0 0 8px #11E7E780;
  }

  nav {
    position: fixed; top: 0; left: 0; right: 0; z-index: 100;
    padding: 0 clamp(24px, 5vw, 80px); height: 64px;
    display: flex; align-items: center; justify-content: space-between;
    transition: background 0.3s ease, border-color 0.3s ease, backdrop-filter 0.3s ease;
    border-bottom: 1px solid transparent;
  }
  nav.scrolled {
    background: #0A0A0AE6; backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px); border-color: #1A1A1A;
  }

  .wordmark {
    font-size: 20px; font-weight: 700; color: #11E7E7;
    letter-spacing: -0.02em; cursor: pointer; text-decoration: none;
    text-shadow: 0 1px 6px rgba(0,0,0,0.7);
  }

  .nav-links { display: flex; gap: 32px; list-style: none; }
  .nav-links a {
    color: #E0EDED; text-decoration: none; font-size: 14px; font-weight: 400;
    transition: color 0.2s ease; letter-spacing: 0.01em;
    text-shadow: 0 0 8px rgba(0,0,0,0.8);
    background: rgba(10, 10, 10, 0.3);
    padding: 4px 12px;
    border-radius: 4px;
  }
  /* CHANGE 2: nav hover → #0A0A0A (black) */
  .nav-links a:hover { color: #0A0A0A; }

  /* ── HERO ── */
  .hero {
    position: relative; width: 100%; height: 100vh; min-height: 600px;
    display: flex; align-items: center; justify-content: center; overflow: hidden;
  }
  .hero-shader-wrap {
    position: absolute; inset: 0; z-index: 0; overflow: hidden;
    will-change: transform;
  }
  .hero-shader-wrap.shader-idle { will-change: auto; }
  .hero-shader-fallback {
    position: absolute; inset: 0; z-index: 0;
    background:
      radial-gradient(ellipse 80% 60% at 10% 10%,  #11E7E720 0%, transparent 55%),
      radial-gradient(ellipse 60% 50% at 90%  5%,  #11E7E716 0%, transparent 50%),
      radial-gradient(ellipse 70% 55% at 85% 90%,  #11E7E71A 0%, transparent 55%),
      radial-gradient(ellipse 50% 45% at  5% 85%,  #11E7E714 0%, transparent 50%),
      #0A0A0A;
  }
.hero-content {
    position: relative; z-index: 1; text-align: center;
    padding: 0 clamp(24px, 6vw, 120px); max-width: none;
  }
  .hero-headline {
    font-family: 'Unbounded', sans-serif; line-height: 1.05;
    letter-spacing: -0.03em; margin-bottom: 20px;
  }
  .hero-headline .word-big {
    display: block; font-size: clamp(64px, 11vw, 128px);
    font-weight: 900; color: #11E7E7;
  }
  .hero-headline .word-rest {
    display: block; font-size: clamp(27px, 2.2vw, 33px);
    font-weight: 700; color: #F5FAFA; white-space: nowrap; letter-spacing: 0.01em;
  }
  .hero-headline .word-rest em { font-style: normal; color: #11E7E7; }
  .hero-subhead {
    font-size: clamp(15px, 2vw, 19px); color: #7B9A9A;
    line-height: 1.6; max-width: 560px; margin: 0 auto 40px; font-weight: 400;
  }
  .hero-cta { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; }

  .btn {
    display: inline-flex; align-items: center; gap: 8px;
    padding: 14px 28px; border-radius: 8px; font-size: 15px; font-weight: 500;
    cursor: pointer; text-decoration: none;
    transition: transform 0.18s cubic-bezier(0.23, 1, 0.32, 1),
                box-shadow 0.18s ease, border-color 0.18s ease, color 0.18s ease;
    border: none; letter-spacing: -0.01em;
  }
  .btn:active { transform: scale(0.97); }
  .btn-primary { background: #11E7E7; color: #0A0A0A; }
  .btn-primary:hover { box-shadow: 0 0 24px #11E7E750; transform: translateY(-1px); }
  .btn-outline { background: transparent; color: #F5FAFA; border: 1px solid #1A1A1A; }
  .btn-outline:hover { border-color: #11E7E7; color: #11E7E7; transform: translateY(-1px); }

  /* ── TICKER ── */
  .ticker-wrap {
    overflow: hidden; border-top: 1px solid #1A1A1A;
    border-bottom: 1px solid #1A1A1A; padding: 14px 0; background: #111111;
  }
  .ticker-track {
    display: flex; width: max-content;
    animation: ticker 20s linear infinite;
    will-change: transform;
  }
  .ticker-track.ticker-paused {
    animation-play-state: paused;
    will-change: auto;
  }
  .ticker-item {
    display: flex; align-items: center; gap: 20px; padding: 0 20px 0 0;
    font-size: 13px; font-weight: 500; letter-spacing: 0.12em;
    text-transform: uppercase; color: #7B9A9A; white-space: nowrap;
  }
  .ticker-dot { width: 4px; height: 4px; border-radius: 50%; background: #11E7E7; flex-shrink: 0; }
  /* CHANGE 3: ticker translateX -33.33% for 3× duplication */
  @keyframes ticker {
    0%   { transform: translateX(0); }
    100% { transform: translateX(-33.33%); }
  }

   /* ── SECTIONS ── */
  section {
    padding: clamp(64px, 10vw, 120px) clamp(24px, 5vw, 80px);
    max-width: 1200px; margin: 0 auto;
    content-visibility: auto;
    contain-intrinsic-size: 0 600px;
  }
  .hero-section-wrapper { max-width: none; }
  .hero-section-wrapper { content-visibility: visible; }

  .section-label {
    font-size: 12px; font-weight: 600; letter-spacing: 0.14em;
    text-transform: uppercase; color: #11E7E7; margin-bottom: 16px;
  }
  .section-title {
    font-size: clamp(28px, 4vw, 48px); font-weight: 700;
    letter-spacing: -0.025em; line-height: 1.15; margin-bottom: 16px;
  }
  .section-sub { font-size: 16px; color: #7B9A9A; line-height: 1.6; max-width: 520px; margin-bottom: 56px; }

  /* ── PROCESS ── */
  .process-grid {
    display: grid; grid-template-columns: 1fr 1fr 1fr;
    background: #111111; border: 1px solid #1A1A1A;
    border-radius: 16px; overflow: hidden;
  }
  .process-card {
    background: transparent; padding: 40px 36px;
    position: relative; transition: background 0.2s ease;
    border-right: 1px solid #1A1A1A;
  }
  .process-card:last-child { border-right: none; }
  .process-card:hover { background: #161616; }
  /* Process container wraps backplate + bar */
  .process-container {
    position: relative;
    margin-bottom: 8px;
  }
  /* CHANGE 1: bar hidden by default, appears on container hover */
  .process-bar {
    position: absolute;
    bottom: -20px;
    height: 3px;
    width: 26.67%;
    background: #11E7E7;
    border-radius: 2px;
    box-shadow: 0 0 8px rgba(17,231,231,0.4);
    transition: left 0.4s cubic-bezier(0.23, 1, 0.32, 1), opacity 0.3s ease;
    pointer-events: none;
    opacity: 0;
  }
  .process-container:hover .process-bar { opacity: 1; }
  .process-day {
    display: inline-flex; align-items: center; gap: 6px;
    font-size: 11px; font-weight: 600; letter-spacing: 0.1em;
    text-transform: uppercase; color: #11E7E7;
    background: #11E7E714; padding: 4px 10px; border-radius: 4px; margin-bottom: 24px;
  }
  .process-num {
    font-size: 48px; font-weight: 700; color: #2E4A4A; line-height: 1;
    margin-bottom: 12px; letter-spacing: -0.04em;
    transition: color 0.3s ease, text-shadow 0.3s ease;
  }
  .process-card:hover .process-num { color: #11E7E7; text-shadow: 0 0 20px rgba(17,231,231,0.4); }
  .process-step-title { font-size: 20px; font-weight: 600; margin-bottom: 10px; letter-spacing: -0.02em; }
  .process-desc { font-size: 14px; color: #7B9A9A; line-height: 1.6; }
  .process-card-content { position: relative; z-index: 1; }

  /* ── PORTFOLIO ── */
  .portfolio-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 24px; }
  .project-card {
    border: 1px solid #1A1A1A; border-radius: 16px; overflow: hidden; background: #111111;
    transition: border-color 0.2s ease, transform 0.2s cubic-bezier(0.23, 1, 0.32, 1);
  }
  .project-card:hover { border-color: #11E7E740; transform: translateY(-2px); }
  .project-thumb {
    aspect-ratio: 16 / 9; background: #0f1a1a;
    display: flex; align-items: center; justify-content: center;
    position: relative; overflow: hidden;
  }
  .project-thumb::before {
    content: ''; position: absolute; inset: 0;
    background: radial-gradient(ellipse at 30% 40%, #11E7E718 0%, transparent 60%);
  }
  .project-thumb-icon { font-size: 40px; opacity: 0.15; }
  .project-thumb-label {
    position: absolute; bottom: 16px; left: 16px;
    font-size: 11px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase;
    color: #11E7E7; background: #11E7E718; border: 1px solid #11E7E730;
    padding: 4px 10px; border-radius: 4px;
  }
  .project-info { padding: 20px 24px; display: flex; align-items: center; justify-content: space-between; }
  .project-name { font-size: 16px; font-weight: 600; letter-spacing: -0.02em; margin-bottom: 2px; }
  .project-type { font-size: 13px; color: #7B9A9A; }
  .project-link {
    font-size: 13px; font-weight: 500; color: #11E7E7; text-decoration: none;
    display: flex; align-items: center; gap: 4px;
    padding: 8px 14px; border: 1px solid #11E7E730; border-radius: 6px;
    transition: all 0.18s ease; flex-shrink: 0;
  }
  .project-link:hover { background: #11E7E714; border-color: #11E7E7; }

  /* ── PRICING ── */
  .pricing-grid {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 32px; perspective: 1200px; align-items: stretch;
  }
  .tilt-card-wrap { perspective: 800px; height: 100%; }
  .tilt-card {
    position: relative; border: 1px solid #1A1A1A; border-radius: 20px;
    background: #111111; padding: 0; cursor: default; transform-style: preserve-3d;
    transition: transform 0.08s ease-out, border-color 0.2s ease;
    overflow: hidden; will-change: transform; height: 100%;
    display: flex; flex-direction: column;
  }
  .tilt-card.featured { border-color: #11E7E750; background: linear-gradient(145deg, #131f1f 0%, #111111 100%); }
  .tilt-card:hover { border-color: #11E7E760; }
  .card-content { position: relative; padding: 36px 32px; display: flex; flex-direction: column; flex: 1; }
  .pricing-badge {
    display: inline-flex; align-items: center; gap: 5px;
    font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase;
    color: #0A0A0A; background: #11E7E7; padding: 4px 10px; border-radius: 4px;
    margin-bottom: 20px; position: relative; z-index: 1;
  }
  .pricing-tier { font-size: 24px; font-weight: 700; letter-spacing: -0.03em; margin-bottom: 4px; }
  .pricing-scope { font-size: 13px; color: #7B9A9A; line-height: 1.5; margin-bottom: 28px; min-height: 40px; }
  .pricing-divider { height: 1px; background: #1A1A1A; margin-bottom: 24px; }
  .pricing-price { font-size: 32px; font-weight: 700; letter-spacing: -0.03em; color: #F5FAFA; line-height: 1; margin-bottom: 4px; }
  .pricing-price span { font-size: 16px; font-weight: 400; color: #7B9A9A; }
  .pricing-from { font-size: 12px; color: #7B9A9A; margin-bottom: 24px; }
  .pricing-features { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-top: auto; }
  .pricing-feature { display: flex; align-items: flex-start; gap: 10px; font-size: 13px; color: #7B9A9A; line-height: 1.4; }
  .tilt-card:hover .pricing-tier,
  .tilt-card:hover .pricing-price,
  .tilt-card:hover .pricing-from,
  .tilt-card:hover .pricing-scope,
  .tilt-card:hover .pricing-feature { color: #111111; }
  .tilt-card.featured:hover .pricing-tier,
  .tilt-card.featured:hover .pricing-price,
  .tilt-card.featured:hover .pricing-from,
  .tilt-card.featured:hover .pricing-scope,
  .tilt-card.featured:hover .pricing-feature { color: #0F1A1A; }
  .feature-check {
    width: 16px; height: 16px; border-radius: 50%; background: #2A4A4A;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }
  .feature-check::after {
    content: ''; width: 5px; height: 3px;
    border-left: 1.5px solid #B0CACA; border-bottom: 1.5px solid #B0CACA;
    transform: rotate(-45deg) translateY(-1px); display: block;
    transition: border-color 0.2s ease;
  }
  .tilt-card:hover .feature-check { background: rgba(0,0,0,0.15); }
  .tilt-card:hover .feature-check::after { border-left-color: #0A0A0A; border-bottom-color: #0A0A0A; }

  /* ── CONTACTS ── */
  .contacts-spheres-wrap {
    display: flex; align-items: center; justify-content: center;
    gap: 64px; margin-bottom: 72px; flex-wrap: wrap; padding: 0 24px;
  }
  .sphere-outer {
    position: relative; display: inline-flex; align-items: center;
    justify-content: center; flex-shrink: 0;
  }
  .sphere-lg-outer { margin-top: 32px; margin-right: 80px; }
  .sphere-md-outer { margin-top: -32px; margin-right: 60px; }
  .sphere-sm-outer { margin-top: 72px; align-self: flex-start; }
  .sphere {
    border-radius: 50%; background: #111111; border: 1px solid #2D6A6A;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; padding: 24px; position: relative; overflow: hidden;
    transition: border-color 0.2s ease; flex-shrink: 0;
    text-decoration: none; color: inherit; z-index: 1;
  }
  .sphere:hover { border-color: #11E7E7; }
  .sphere-lg { width: 360px; height: 360px; }
  .sphere-md { width: 280px; height: 280px; }
  .sphere-sm { width: 210px; height: 210px; }
  .sphere-icon { margin-bottom: 10px; flex-shrink: 0; }

  /* Base SVG transitions */
  .sphere svg path,
  .sphere svg rect,
  .sphere svg circle { transition: stroke 0.25s ease, transform 0.3s ease; transform-box: fill-box; transform-origin: center; }

  /* CHANGE 4: icon animations on hover */
  /* Telegram — paper plane moves right-up */
  .sphere-lg:hover svg path { transform: translate(3px, -3px); }
  /* Email — flap rotates open (only the diagonal flap path = second path) */
  .sphere-md:hover svg path:nth-child(2) { transform: rotate(-5deg); }
  /* Clock — minute hand rotates 30deg */
  .sphere-sm:hover svg path { transform: rotate(30deg); }

  .sphere-title {
    font-size: 13px; font-weight: 700; color: #F5FAFA; letter-spacing: -0.01em;
    margin-bottom: 4px; line-height: 1.2; transition: color 0.25s ease;
  }
  .sphere-sm .sphere-title { font-size: 15px; }
  .sphere-sub {
    font-size: 10px; color: #7B9A9A; letter-spacing: 0.04em; line-height: 1.4;
    transition: color 0.25s ease;
  }
  .sphere:hover .sphere-title { color: #0A0A0A; }
  .sphere:hover .sphere-sub   { color: #1A3A3A; }
  .sphere:hover svg path,
  .sphere:hover svg rect,
  .sphere:hover svg circle { stroke: #0A0A0A; }
  .sphere-qr { margin-top: 10px; opacity: 0.55; border-radius: 4px; overflow: hidden; }

  /* ── CONTACTS BG ELEMENTS ── */
  #contacts { position: relative; }
  .contacts-glow {
    position: absolute; inset: 0; z-index: 0; pointer-events: none;
    background: radial-gradient(ellipse 600px 400px at center, #11E7E715 0%, transparent 70%);
  }
  .contacts-ring {
    position: absolute; z-index: 0; pointer-events: none;
    width: 700px; height: 700px;
    top: 50%; left: 50%;
    margin: -350px 0 0 -350px;
    border-radius: 50%;
    background: transparent;
    border: 1px solid #11E7E730;
    animation: contacts-ring-pulse 3s ease-in-out infinite;
  }
  @keyframes contacts-ring-pulse {
    0%, 100% { opacity: 0.3; }
    50%       { opacity: 0.6; }
  }
  .contacts-tagline {
    text-align: center; font-size: clamp(15px, 2vw, 18px); color: #7B9A9A;
    max-width: 480px; margin: 0 auto; line-height: 1.6;
  }
  .contacts-tagline em { font-style: normal; color: #F5FAFA; font-weight: 500; }

  /* CHANGE 5: mobile contacts — horizontal row, smaller sizes */
  @media (max-width: 600px) {
    .contacts-spheres-wrap {
      flex-direction: row;
      align-items: center;
      justify-content: center;
      gap: 16px;
      flex-wrap: nowrap;
    }
    .sphere-lg-outer, .sphere-md-outer, .sphere-sm-outer { margin: 0; }
    .sphere-lg { width: 200px; height: 200px; }
    .sphere-md { width: 160px; height: 160px; }
    .sphere-sm { width: 130px; height: 130px; }
  }

  /* ── FOOTER ── */
  footer {
    border-top: 1px solid #1A1A1A; padding: 32px clamp(24px, 5vw, 80px);
    display: flex; align-items: center; justify-content: space-between;
    flex-wrap: wrap; gap: 12px;
  }
  .footer-copy { font-size: 13px; color: #7B9A9A; }
  .footer-mark { font-size: 14px; font-weight: 700; color: #11E7E7; letter-spacing: -0.02em; }

  /* ── CURSOR ── */
  * { cursor: none !important; }
  .cursor-ball { position: fixed; top: 0; left: 0; pointer-events: none; z-index: 9999; will-change: transform; }
  .cursor-ball-inner {
    width: 28px; height: 28px; border-radius: 50%;
    background: rgba(17, 231, 231, 0.28);
    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(17, 231, 231, 0.55);
    box-shadow: 0 0 14px rgba(17,231,231,0.35), 0 0 40px rgba(17,231,231,0.12);
    transform: translate(-50%, -50%);
    transition: width 0.15s cubic-bezier(0.23,1,0.32,1),
                height 0.15s cubic-bezier(0.23,1,0.32,1),
                opacity 0.15s ease;
  }
  .cursor-ball-inner.on-dh { opacity: 0; }
  .cursor-ball-inner.hovering { width: 44px; height: 44px; }
  .cursor-ripple {
    position: fixed; border-radius: 50%; background: transparent;
    border: 1.5px solid rgba(17, 231, 231, 0.65); pointer-events: none; z-index: 9998;
    animation: ripple-out 0.5s cubic-bezier(0.23,1,0.32,1) forwards;
  }
  @keyframes ripple-out {
    0%   { width: 8px;  height: 8px;  margin-left: -4px;  margin-top: -4px;  opacity: 1; }
    100% { width: 80px; height: 80px; margin-left: -40px; margin-top: -40px; opacity: 0; }
  }

  /* ── DIRECTIONAL HOVER ── */
  .dh { position: relative; overflow: hidden; }
  .dh::before {
    content: ''; position: absolute; inset: 0; pointer-events: none;
    background: #11E7E7;
    clip-path: circle(0% at var(--mx, 50%) var(--my, 50%));
    mix-blend-mode: difference;
    transition: clip-path 0.4s cubic-bezier(0.23, 1, 0.32, 1);
    z-index: 0;
  }
  .dh:hover::before { clip-path: circle(80% at var(--mx, 50%) var(--my, 50%)); }
  .dh > * { position: relative; }

  /* ── SCROLL REVEAL ── */
  .reveal {
    opacity: 0; transform: translateY(24px);
    transition: opacity 0.55s cubic-bezier(0.23, 1, 0.32, 1),
                transform 0.55s cubic-bezier(0.23, 1, 0.32, 1);
  }
  .reveal.visible { opacity: 1; transform: translateY(0); }
  .reveal-delay-1 { transition-delay: 0.08s; }
  .reveal-delay-2 { transition-delay: 0.16s; }
  .reveal-delay-3 { transition-delay: 0.24s; }

  @media (max-width: 640px) {
    .nav-links { display: none; }
    .hero-cta { flex-direction: column; align-items: center; }
    .process-grid { grid-template-columns: 1fr; }
    .process-card { border-right: none; border-bottom: 1px solid #1A1A1A; }
    .process-card:last-child { border-bottom: none; }
    footer { flex-direction: column; text-align: center; }
  }
  @media (prefers-reduced-motion: reduce) {
    .ticker-track { animation: none; }
    .reveal { opacity: 1; transform: none; transition: none; }
    .tilt-card { transition: border-color 0.2s ease; }
    * { animation-duration: 0.001ms !important; }
  }
`;

// ─── SPHERE CARD ──────────────────────────────────────────────────────────────
function SphereCard({ children, as: Tag = "div", className = "", delay = 0, style = {}, ...rest }) {
  const ref = useRef(null);
  const rafRef = useRef(null);

  const onMouseMove = useCallback((e) => {
    dhMove(e);
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      ref.current.style.transform = `rotateX(${y * -8}deg) rotateY(${x * 8}deg) scale(1.05)`;
    });
  }, []);

  const onMouseLeave = useCallback((e) => {
    dhLeave(e);
    cancelAnimationFrame(rafRef.current);
    if (ref.current) {
      ref.current.style.transform = "rotateX(0deg) rotateY(0deg) scale(1)";
      ref.current.style.transition = "transform 0.5s cubic-bezier(0.23,1,0.32,1), border-color 0.2s ease";
    }
  }, []);

  const onMouseEnter = useCallback(() => {
    if (ref.current) ref.current.style.transition = "transform 0.08s ease-out, border-color 0.2s ease";
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6, delay, ease: [0.23, 1, 0.32, 1] }}
      style={{ display: "contents" }}
    >
      <Tag
        ref={ref}
        className={className}
        style={{ transformStyle: "preserve-3d", ...style }}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onMouseEnter={onMouseEnter}
        {...rest}
      >
        {children}
      </Tag>
    </motion.div>
  );
}

// ─── CUSTOM CURSOR — throttled to RAF with 30ms gate ─────────────────────────
function CustomCursor() {
  const innerRef = useRef(null);
  const mouseX = useMotionValue(typeof window !== "undefined" ? window.innerWidth / 2 : 0);
  const mouseY = useMotionValue(typeof window !== "undefined" ? window.innerHeight / 2 : 0);
  const x = useSpring(mouseX, { stiffness: 700, damping: 42, mass: 0.4 });
  const y = useSpring(mouseY, { stiffness: 700, damping: 42, mass: 0.4 });

  useEffect(() => {
    const DH_SEL   = ".dh";
    const GROW_SEL = ".project-card";
    let lastTime = 0, rafId = null, pendingX = 0, pendingY = 0;
    const flush = () => { mouseX.set(pendingX); mouseY.set(pendingY); rafId = null; };
    const onMove = (e) => {
      pendingX = e.clientX; pendingY = e.clientY;
      const now = performance.now();
      if (now - lastTime < 30) return;
      lastTime = now;
      if (!rafId) rafId = requestAnimationFrame(flush);
    };
    const onOver = (e) => {
      if (!innerRef.current) return;
      const t = e.target;
      if (t.closest(DH_SEL)) {
        innerRef.current.classList.remove("hovering");
        innerRef.current.classList.add("on-dh");
      } else if (t.closest(GROW_SEL)) {
        innerRef.current.classList.remove("on-dh");
        innerRef.current.classList.add("hovering");
      }
    };
    const onOut = (e) => {
      if (!innerRef.current) return;
      const rel = e.relatedTarget;
      if (!rel || (!rel.closest(DH_SEL) && !rel.closest(GROW_SEL)))
        innerRef.current.classList.remove("hovering", "on-dh");
    };
    const onClick = (e) => {
      const r = document.createElement("div");
      r.className = "cursor-ripple";
      r.style.left = e.clientX + "px";
      r.style.top  = e.clientY + "px";
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 520);
    };
    window.addEventListener("mousemove", onMove,  { passive: true });
    window.addEventListener("mouseover",  onOver,  { passive: true });
    window.addEventListener("mouseout",   onOut,   { passive: true });
    window.addEventListener("click",      onClick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseover",  onOver);
      window.removeEventListener("mouseout",   onOut);
      window.removeEventListener("click",      onClick);
    };
  }, [mouseX, mouseY]);

  return (
    <motion.div className="cursor-ball" style={{ x, y }}>
      <div className="cursor-ball-inner" ref={innerRef} />
    </motion.div>
  );
}

// ─── TILT CARD ────────────────────────────────────────────────────────────────
function TiltCard({ children, featured }) {
  const cardRef = useRef(null);
  const rafRef  = useRef(null);

  const onMouseMove = useCallback((e) => {
    dhMove(e);
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top)  / rect.height;
      cardRef.current.style.transform =
        `rotateX(${(y - 0.5) * -18}deg) rotateY(${(x - 0.5) * 18}deg) scale(1.05)`;
    });
  }, []);

  const onMouseLeave = useCallback((e) => {
    dhLeave(e);
    cancelAnimationFrame(rafRef.current);
    if (cardRef.current) {
      cardRef.current.style.transform = "rotateX(0deg) rotateY(0deg) scale(1)";
      cardRef.current.style.transition = "transform 0.5s cubic-bezier(0.23,1,0.32,1), border-color 0.2s ease";
    }
  }, []);

  const onMouseEnter = useCallback(() => {
    if (cardRef.current) cardRef.current.style.transition = "transform 0.08s ease-out, border-color 0.2s ease";
  }, []);

  return (
    <div className="tilt-card-wrap">
      <div
        ref={cardRef}
        className={`tilt-card dh${featured ? " featured" : ""}`}
        onMouseMove={onMouseMove}
        onMouseLeave={onMouseLeave}
        onMouseEnter={onMouseEnter}
      >
        <div className="card-content">{children}</div>
      </div>
    </div>
  );
}

// ─── SCROLL REVEAL HOOK ───────────────────────────────────────────────────────
function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal");
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("visible"); obs.unobserve(e.target); }
      }),
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function OklickPortfolio() {
  const [scrolled,      setScrolled]      = useState(false);
  const [scrollPct,     setScrollPct]     = useState(0);
  const [shaderVisible, setShaderVisible] = useState(true);

  const tickerRef     = useRef(null);
  const heroRef       = useRef(null);
  const shaderWrapRef = useRef(null);
  const headlineRef   = useRef(null);

  useReveal();

  useEffect(() => {
    const style = document.createElement("style");
    style.textContent = globalCSS;
    document.head.appendChild(style);
    return () => document.head.removeChild(style);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      setScrolled(window.scrollY > 40);
      setScrollPct(Math.min(100, Math.max(0, (window.scrollY / (doc.scrollHeight - doc.clientHeight)) * 100)));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const hero = heroRef.current;
    const wrap = shaderWrapRef.current;
    if (!hero) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        setShaderVisible(visible);
        if (wrap) {
          if (visible) wrap.classList.remove("shader-idle");
          else wrap.classList.add("shader-idle");
        }
      },
      { threshold: 0.01 }
    );
    obs.observe(hero);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const ticker = tickerRef.current;
    if (!ticker) return;
    const track = ticker.querySelector(".ticker-track");
    if (!track) return;
    const obs = new IntersectionObserver(
      ([entry]) => { track.classList.toggle("ticker-paused", !entry.isIntersecting); },
      { threshold: 0 }
    );
    obs.observe(ticker);
    return () => obs.disconnect();
  }, []);

  // CHANGE 3: triple tickerSet for truly seamless loop; keyframes translateX(-33.33%)
  const tickerWords = ["лендинги","SEO","каталоги","квизы","магазины","веб-приложения","дизайн","анимации"];
  const tickerSet   = [...tickerWords, ...tickerWords, ...tickerWords];

  const pricingPlans = [
    { name: "Эконом",   scope: "Лендинг, до 5 секций",                 price: "30 000",  features: ["Адаптив для мобильных","Одна итерация правок","Базовое SEO","Деплой на хостинг"] },
    { name: "Стандарт", scope: "Многостраничный, до 10 страниц",        price: "80 000",  featured: true, badge: "Популярное", features: ["Все из Эконома","Неограниченные правки","Аналитика и метрики","Техподдержка 30 дней"] },
    { name: "Макс",     scope: "Веб-приложение, панель администратора", price: "200 000", features: ["Все из Стандарта","Кастомный дизайн-системы","CMS / база данных","SLA и сопровождение"] },
  ];

  const shaderW = Math.round(window.innerWidth  / 2);
  const shaderH = Math.round(window.innerHeight / 2);

  return (
    <>
      <CustomCursor />
      <div className="scroll-progress" style={{ width: `${scrollPct}%` }} />

      {/* Nav → semantic <header> */}
      <header role="banner">
        <nav className={scrolled ? "scrolled" : ""} aria-label="Основная навигация">
          <a className="wordmark dh" href="#hero" onMouseMove={dhMove} onMouseLeave={dhLeave}
             aria-label="Оклик — на главную"
             onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            Оклик
          </a>
          <ul className="nav-links">
            {[["Процесс","#process"],["Работы","#portfolio"],["Тарифы","#pricing"],["Контакты","#contacts"]].map(([label, href]) => (
              <li key={href}>
                <a className="dh" href={href} onMouseMove={dhMove} onMouseLeave={dhLeave}
                   onClick={(e) => { e.preventDefault(); document.querySelector(href)?.scrollIntoView({ behavior: "smooth" }); }}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main id="main-content">

      {/* Hero */}
      <section aria-label="Главный экран" className="hero hero-section-wrapper" id="hero" ref={heroRef}>
        {useShaderFallback ? (
          <div className="hero-shader-fallback" aria-hidden="true" />
        ) : (
          <div ref={shaderWrapRef} className="hero-shader-wrap" aria-hidden="true">
            {shaderVisible && (
              <GrainGradient
                width={shaderW} height={shaderH}
                colors={["#11E7E7"]} colorBack="#000000"
                softness={0.5} intensity={0.5} noise={0.25}
                shape="corners" speed={2}
                style={{ width: "100%", height: "100%", display: "block" }}
              />
            )}
          </div>
        )}
        <div className="hero-content" style={{ position: "relative", zIndex: 1 }}>
          <h1 className="hero-headline" ref={headlineRef}>
            <span className="word-big">Сайты,</span>
            <span className="word-rest">которые&nbsp;<em>приносят&nbsp;результат</em></span>
          </h1>
          <p className="hero-subhead">
            Разрабатываю лендинги, магазины и веб-приложения.<br />
            Чистый код, осмысленный дизайн.
          </p>
          <div className="hero-cta">
            <a className="btn btn-primary dh" href="#pricing" onMouseMove={dhMove} onMouseLeave={dhLeave}
               onClick={(e) => { e.preventDefault(); document.querySelector("#pricing")?.scrollIntoView({ behavior: "smooth" }); }}>
              Посмотреть тарифы
            </a>
            <a className="btn btn-outline dh" href="#contacts" onMouseMove={dhMove} onMouseLeave={dhLeave}
               onClick={(e) => { e.preventDefault(); document.querySelector("#contacts")?.scrollIntoView({ behavior: "smooth" }); }}>
              Написать мне
            </a>
          </div>
        </div>
      </section>{/* /hero */}

      {/* Ticker — aria-hidden: purely decorative */}
      <div className="ticker-wrap" ref={tickerRef} aria-hidden="true">
        <div className="ticker-track">
          {tickerSet.map((word, i) => (
            <div key={i} className="ticker-item">
              <span className="ticker-dot" />
              <span>{word}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Process */}
      <section id="process" aria-label="Процесс работы">
        <div className="reveal">
          <p className="section-label">Как это работает</p>
          <h2 className="section-title">Три дня от задачи до сайта</h2>
          <p className="section-sub">Никаких бесконечных согласований. Чёткий ритм — и результат у вас в руках.</p>
        </div>
        {(() => {
       const [activeIdx, setActiveIdx] = useState(1);
          const barLeft = `calc(${activeIdx} * 33.3333% + 3.3333%)`;
          return (
            <div className="process-container">
              <div className="process-grid reveal">
                {[
                  { num: "01", day: "День 1", title: "Бриф",         desc: "Описываете задачу — я задаю 3 уточняющих вопроса. Без лишней бюрократии, только суть." },
                  { num: "02", day: "День 2", title: "Дизайн и код", desc: "Получаете ссылку на тестовый сайт. Смотрите, трогаете, пишете что поменять." },
                  { num: "03", day: "День 3", title: "Готово",        desc: "Правки, деплой на ваш домен — показываете клиентам. Проект ваш." },
                ].map((step, i) => (
                  <div
                    key={i}
                    className={`process-card reveal reveal-delay-${i + 1}`}
                    onMouseEnter={() => setActiveIdx(i)}
                    onMouseLeave={() => setActiveIdx(1)}
                  >
                    <div className="process-card-content">
                      <div className="process-day">{step.day}</div>
                      <div className="process-num">{step.num}</div>
                      <div className="process-step-title">{step.title}</div>
                      <p className="process-desc">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="process-bar" style={{ left: barLeft }} aria-hidden="true" />
            </div>
          );
        })()}
      </section>

      {/* Portfolio */}
      <section id="portfolio" aria-label="Портфолио проектов" style={{ borderTop: "1px solid #1A1A1A" }}>
        <div className="reveal">
          <p className="section-label">Работы</p>
          <h2 className="section-title">Примеры проектов</h2>
          <p className="section-sub">Каждый — с нуля, под конкретную задачу.</p>
        </div>
        <div className="portfolio-grid">
          {[
            { name: "Alfa Fitness", type: "Лендинг",         icon: "🏋️" },
            { name: "GreenShop",   type: "Интернет-магазин", icon: "🌿" },
          ].map((project, i) => (
            <article key={i} className={`project-card reveal reveal-delay-${i + 1}`}
              aria-label={`Проект: ${project.name} — ${project.type}`}>
              <div className="project-thumb" role="img"
                   aria-label={`Превью проекта ${project.name}`}>
                <span className="project-thumb-icon" aria-hidden="true">{project.icon}</span>
                <span className="project-thumb-label">{project.type}</span>
              </div>
              <div className="project-info">
                <div>
                  <div className="project-name">{project.name}</div>
                  <div className="project-type">{project.type}</div>
                </div>
                <a href="#" className="project-link" onClick={(e) => e.preventDefault()}>Посмотреть →</a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" aria-label="Тарифы и цены" style={{ borderTop: "1px solid #1A1A1A" }}>
        <div className="reveal">
          <p className="section-label">Тарифы</p>
          <h2 className="section-title">Сколько стоит</h2>
          <p className="section-sub">Фиксированная цена. Без «всплывающих» расходов.</p>
        </div>
        <div className="pricing-grid">
          {pricingPlans.map((plan, i) => (
            <div key={i} className={`reveal reveal-delay-${i + 1}`}
              aria-label={`Тариф ${plan.name}: от ${plan.price} ₽`}>
              <TiltCard featured={plan.featured}>
                {plan.badge && <div className="pricing-badge">✦ {plan.badge}</div>}
                <div className="pricing-tier">{plan.name}</div>
                <div className="pricing-scope">{plan.scope}</div>
                <div className="pricing-divider" />
                <div className="pricing-price">от {plan.price} <span>₽</span></div>
                <div className="pricing-from">фиксированная цена</div>
                <ul className="pricing-features">
                  {plan.features.map((f, j) => (
                    <li key={j} className="pricing-feature">
                      <span className="feature-check" />
                      {f}
                    </li>
                  ))}
                </ul>
              </TiltCard>
            </div>
          ))}
        </div>
      </section>

      {/* Contacts */}
      <section id="contacts" aria-label="Контакты" style={{ borderTop: "1px solid #1A1A1A" }}>
        <div className="contacts-glow" aria-hidden="true" />
        <motion.div
          className="contacts-ring"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
        <div className="reveal">
          <p className="section-label">Контакты</p>
          <h2 className="section-title">Начнём?</h2>
        </div>

        <div className="contacts-spheres-wrap">
          {/* Large — Telegram */}
          <div className="sphere-outer sphere-lg-outer">
            <SphereCard as="a" href="https://t.me/oklik" target="_blank" rel="noopener noreferrer"
              className="sphere sphere-lg dh" delay={0}>
              <div className="sphere-icon" aria-label="Telegram">
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none" role="img" aria-label="Иконка Telegram">
                  <title>Telegram</title>
                  <path d="M3 17.25L9.75 19.5L13.5 30L18 24.75L25.5 30L33 6L3 17.25Z"
                    stroke="#11E7E7" strokeWidth="1.5" strokeLinejoin="round" fill="none"/>
                  <path d="M9.75 19.5L25.5 9" stroke="#11E7E7" strokeWidth="1.5" strokeLinecap="round"/>
                </svg>
              </div>
              <div className="sphere-title">@oklik</div>
              <div className="sphere-sub">Основной способ связи</div>
              <div className="sphere-qr">
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
                  {[0,30].map(ox => [0,30].map(oy => (
                    <g key={`${ox}-${oy}`} transform={`translate(${ox},${oy})`}>
                      <rect x="1" y="1" width="16" height="16" rx="2" stroke="#7B9A9A" strokeWidth="1.5" fill="none"/>
                      <rect x="5" y="5" width="8" height="8" rx="1" fill="#7B9A9A"/>
                    </g>
                  )))}
                  {[18,21,24,18,24,27,21].map((x,i) => (
                    <rect key={i} x={x} y={[18,18,18,21,21,21,24][i]}
                      width="2.5" height="2.5" rx="0.5" fill="#7B9A9A" opacity="0.7"/>
                  ))}
                </svg>
              </div>
            </SphereCard>
          </div>

          {/* Right column */}
          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {/* Medium — Email */}
            <div className="sphere-outer sphere-md-outer">
              <SphereCard as="a" href="mailto:hello@oklik.dev"
                className="sphere sphere-md dh" delay={0.15}>
                <div className="sphere-icon" aria-label="Email">
                  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" role="img" aria-label="Иконка Email">
                    <title>Email</title>
                    <rect x="2" y="6" width="24" height="16" rx="2" stroke="#11E7E7" strokeWidth="1.5" fill="none"/>
                    <path d="M2 8L14 16L26 8" stroke="#11E7E7" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <div className="sphere-title" style={{ fontSize: 10 }}>hello@oklik.dev</div>
                <div className="sphere-sub">Для документов</div>
              </SphereCard>
            </div>

            {/* Small — response time */}
            <div className="sphere-outer sphere-sm-outer" style={{ marginTop: 32, marginLeft: "auto" }}>
              <SphereCard as="div" className="sphere sphere-sm dh" delay={0.3}>
                <div className="sphere-icon" aria-label="Время ответа">
                  <svg width="22" height="22" viewBox="0 0 22 22" fill="none" role="img" aria-label="Иконка часов">
                    <title>Время ответа</title>
                    <circle cx="11" cy="11" r="9" stroke="#11E7E7" strokeWidth="1.5"/>
                    <path d="M11 6V11L14.5 13.5" stroke="#11E7E7" strokeWidth="1.5" strokeLinecap="round"/>
                  </svg>
                </div>
                <div className="sphere-title">&lt; 1 час</div>
                <div className="sphere-sub">Ответ</div>
              </SphereCard>
            </div>
          </div>
        </div>

        <motion.p
          className="contacts-tagline"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.5, ease: [0.23, 1, 0.32, 1] }}
        >
          Напишите задачу —{" "}
          <em>я скажу, что получится и сколько стоит.</em>
        </motion.p>
          </section>

      </main>{/* /main-content */}

      <footer role="contentinfo" aria-label="Подвал сайта">
        <span className="footer-mark">Оклик</span>
        <span className="footer-copy">© 2025 — Веб-студия одного человека</span>
      </footer>
    </>
  );
}
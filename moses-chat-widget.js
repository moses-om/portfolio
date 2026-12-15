/**
 * Moses AI Assistant Widget (Phase 9A.2 — Conversational Portfolio Guide)
 * Purpose-built portfolio discovery interface inspired by Apple Intelligence,
 * Notion AI, Perplexity, and Linear. Communicates with /api/chat (Gemini Backend).
 */
(function () {
  'use strict';

  if (document.getElementById('moses-local-assistant')) return;

  const API_BASE = window.MOSES_AI_API_URL || (
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
      ? (window.location.hostname === '127.0.0.1' ? 'http://127.0.0.1:3001' : 'http://localhost:3001')
      : 'https://moses-ai-backend.onrender.com'
  );
  const API_ENDPOINT = `${API_BASE.replace(/\/$/, '')}/api/chat`;
  let conversationHistory = [];
  const sessionPresentedTopics = new Set();

  // Strict allowlist for internal portfolio section navigation
  const PORTFOLIO_SECTIONS = ['hero', 'about', 'skills', 'projects', 'experience', 'research', 'contact'];

  // ═══════════════════════════════════════════════
  // 1. SCOPED CSS
  // ═══════════════════════════════════════════════
  const style = document.createElement('style');
  style.id = 'moses-local-assistant-styles';
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Google+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,700&family=Google+Sans+Text:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,700&family=DM+Mono:wght@400;500&display=swap');

    /* ─── ROOT CONTAINER (UNLOCKED AT LAST SECTION: #contact) ─── */
    #moses-local-assistant {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 999999;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 14px;
      opacity: 0;
      pointer-events: none;
    }

    /* ─── SPACELIKE SIDE-ENTRY, REST HOLD & FLUID CONTINUOUS DROP (5.2s) ───
         Act 1 (0→18%):   Glides into view from right edge near mid-screen (~0.95s)
         Act 2 (18→38%):  Longer patient rest hold at right edge before drop (~1.05s)
         Act 3 (38→80%):  ONE SINGLE CONTINUOUS SLOW DESCENT — zero stops, pure fluid momentum (~2.2s)
         Act 4 (80→100%): Cushioned dynamic bounce, soft compression & settled rest (~1.0s)
    ─────────────────────────────────────────────────── */
    @keyframes mosesSideDropEntry {
      /* Act 1: Glides gently into view from right */
      0% {
        opacity: 0;
        transform: translate3d(80px, -45vh, 0) scale(0.7);
        filter: brightness(1.4);
        animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1);
      }
      18% {
        opacity: 1;
        transform: translate3d(0, -45vh, 0) scale(1.0);
        filter: brightness(1.06);
        animation-timing-function: linear;
      }

      /* Act 2: Longer Patient Rest Hold before descent */
      38% {
        opacity: 1;
        transform: translate3d(0, -45vh, 0) scale(1.0);
        filter: brightness(1.06);
        /* Single continuous smooth S-curve ease-in-out for the entire drop */
        animation-timing-function: cubic-bezier(0.38, 0, 0.22, 1);
      }

      /* Act 3: ONE SINGLE UNINTERRUPTED SMOOTH DESCENT DIRECT TO DOCK */
      80% {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1.0);
        filter: brightness(1.18) drop-shadow(0 0 16px rgba(254, 240, 138, 0.55));
        animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1);
      }

      /* Act 4: Cushioned Dynamic Landing Bounce & Settle */
      88% {
        opacity: 1;
        transform: translate3d(0, -11px, 0) scale(1.05);
        filter: brightness(1.08) drop-shadow(0 0 8px rgba(251, 191, 36, 0.25));
        animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1);
      }
      94% {
        opacity: 1;
        transform: translate3d(0, 2.5px, 0) scale(0.975);
        filter: brightness(1.02);
        animation-timing-function: cubic-bezier(0.33, 1, 0.68, 1);
      }
      100% {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1.0);
        filter: brightness(1.0);
      }
    }

    #moses-local-assistant.launching {
      animation: mosesSideDropEntry 5.2s forwards;
      pointer-events: none;
    }

    #moses-local-assistant.launched {
      opacity: 1;
      transform: translate3d(0, 0, 0) scale(1);
      pointer-events: auto;
    }

    /* ─── APPLE INTELLIGENCE PHOTONIC ARRIVAL DISPERSION ─── */
    .moses-warp-ring {
      position: absolute;
      top: 0;
      left: 0;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      z-index: 0;
      background: radial-gradient(circle, rgba(254, 240, 138, 0.8) 0%, rgba(245, 158, 11, 0.35) 30%, rgba(217, 107, 130, 0.18) 55%, transparent 72%);
      filter: blur(8px);
      will-change: transform, opacity, filter;
    }

    .moses-warp-ring::before {
      content: '';
      position: absolute;
      inset: 6px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(255, 255, 255, 0.95) 0%, rgba(254, 240, 138, 0.65) 35%, transparent 70%);
      filter: blur(4px);
      opacity: 0;
      will-change: transform, opacity;
    }

    .moses-warp-ring::after {
      content: '';
      position: absolute;
      inset: -14px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(254, 240, 138, 0.45) 0%, rgba(245, 158, 11, 0.22) 35%, rgba(139, 32, 53, 0.14) 58%, transparent 74%);
      filter: blur(16px);
      opacity: 0;
      will-change: transform, opacity;
    }

    #moses-local-assistant.launching .moses-warp-ring {
      animation: mosesPhotonicBloom 1.35s cubic-bezier(0.16, 1, 0.3, 1) 4.15s forwards;
    }

    #moses-local-assistant.launching .moses-warp-ring::before {
      animation: mosesPhotonicCoreFlash 1.1s cubic-bezier(0.2, 0.8, 0.25, 1) 4.15s forwards;
    }

    #moses-local-assistant.launching .moses-warp-ring::after {
      animation: mosesPhotonicAmbientField 1.45s cubic-bezier(0.12, 0.9, 0.2, 1) 4.18s forwards;
    }

    @keyframes mosesPhotonicBloom {
      0% {
        transform: scale(0.4);
        opacity: 0.95;
        filter: blur(6px);
      }
      45% {
        opacity: 0.65;
        filter: blur(10px);
      }
      100% {
        transform: scale(2.8);
        opacity: 0;
        filter: blur(16px);
      }
    }

    @keyframes mosesPhotonicCoreFlash {
      0% {
        transform: scale(0.3);
        opacity: 1;
      }
      35% {
        transform: scale(1.4);
        opacity: 0.75;
      }
      100% {
        transform: scale(2.2);
        opacity: 0;
      }
    }

    @keyframes mosesPhotonicAmbientField {
      0% {
        transform: scale(0.6);
        opacity: 0.85;
      }
      50% {
        opacity: 0.45;
      }
      100% {
        transform: scale(3.2);
        opacity: 0;
      }
    }

    /* ─── INTRO SPEECH BUBBLE ─── */
    .moses-intro-bubble {
      position: absolute;
      /* sits above the launcher; launcher is ~60px, gap is 14px */
      bottom: calc(100% + 18px);
      right: 0;
      background: linear-gradient(135deg, #0D1B3E 0%, #071024 55%, #1F0712 100%);
      border: 1.5px solid rgba(212, 160, 23, 0.6);
      border-radius: 14px 14px 4px 14px;
      padding: 10px 18px;
      color: rgba(255, 255, 255, 0.93);
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.8rem;
      font-weight: 400;
      letter-spacing: 0.01em;
      white-space: nowrap;
      box-shadow:
        0 8px 28px rgba(0, 0, 0, 0.5),
        0 0 0 1px rgba(212, 160, 23, 0.12),
        0 2px 8px rgba(212, 160, 23, 0.18);
      transform-origin: bottom right;
      opacity: 0;
      pointer-events: auto;
      cursor: pointer;
      z-index: 1;
      transition:
        transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
        border-color 0.25s ease,
        box-shadow 0.25s ease,
        background 0.25s ease;
    }

    .moses-intro-bubble:hover {
      transform: translateY(-4px) scale(1.05);
      border-color: rgba(255, 215, 0, 0.95);
      background: linear-gradient(135deg, #11224D 0%, #0A1633 55%, #2B0A19 100%);
      box-shadow:
        0 14px 38px rgba(3, 7, 18, 0.75),
        0 0 22px rgba(212, 160, 23, 0.45),
        inset 0 1px 1px rgba(255, 255, 255, 0.3);
    }

    /* Triangle pointer — points down-right toward the orb */
    .moses-intro-bubble::after {
      content: '';
      position: absolute;
      bottom: -7px;
      right: 18px;
      width: 0;
      height: 0;
      border-left: 7px solid transparent;
      border-right: 0px solid transparent;
      border-top: 7px solid rgba(212, 160, 23, 0.6);
      transition: border-top-color 0.25s ease;
    }

    .moses-intro-bubble:hover::after {
      border-top-color: rgba(255, 215, 0, 0.95);
    }

    .moses-intro-bubble.show {
      animation: mosesIntroIn 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
    }

    .moses-intro-bubble.hide {
      animation: mosesIntroOut 0.4s ease-in forwards;
    }

    @keyframes mosesIntroIn {
      0%   { opacity: 0; transform: scale(0.65) translateY(10px); filter: blur(2px); }
      60%  { opacity: 1; transform: scale(1.04) translateY(-2px); filter: blur(0); }
      100% { opacity: 1; transform: scale(1)    translateY(0);     filter: blur(0); }
    }

    @keyframes mosesIntroOut {
      0%   { opacity: 1; transform: scale(1)    translateY(0);    filter: blur(0); }
      100% { opacity: 0; transform: scale(0.88) translateY(-8px); filter: blur(1px); }
    }

    /* ─── FLOATING LAUNCHER (60px) ─── */
    .moses-launcher {
      position: relative;
      z-index: 1;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background:
        radial-gradient(circle at 30% 25%, rgba(255, 215, 0, 0.28), transparent 45%),
        radial-gradient(circle at 75% 80%, rgba(107, 26, 42, 0.35), transparent 50%),
        linear-gradient(145deg, #0D1B3E 0%, #071024 60%, #1F0712 100%);
      border: 1.5px solid rgba(212, 160, 23, 0.45);
      box-shadow:
        0 10px 28px rgba(3, 7, 18, 0.55),
        0 2px 10px rgba(212, 160, 23, 0.18),
        inset 0 1.5px 1px rgba(255, 255, 255, 0.25);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition:
        transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
        box-shadow 0.25s ease,
        border-color 0.25s ease;
      outline: none;
      overflow: visible;
      animation: mosesLauncherIdle 4s ease-in-out infinite;
      will-change: transform;
    }

    @keyframes mosesLauncherIdle {
      0%, 100% {
        transform: translate3d(0, 0, 0) scale(1);
      }
      50% {
        transform: translate3d(0, -3px, 0) scale(1.02);
      }
    }

    /* When Chat Panel is Open -> Freeze Background Launcher Loops for Zero Overhead */
    #moses-local-assistant.panel-open .moses-launcher {
      animation-play-state: paused !important;
    }
    #moses-local-assistant.panel-open .moses-launcher-core {
      animation-play-state: paused !important;
    }
    #moses-local-assistant.panel-open .moses-launcher-particle {
      animation-play-state: paused !important;
    }

    .moses-launcher:hover {
      transform: translate3d(0, -4px, 0) scale(1.05);
      border-color: rgba(255, 215, 0, 0.75);
      box-shadow:
        0 16px 36px rgba(3, 7, 18, 0.68),
        0 4px 16px rgba(212, 160, 23, 0.30),
        inset 0 1.5px 1px rgba(255, 255, 255, 0.45);
    }

    .moses-launcher:active {
      transform: translate3d(0, -1px, 0) scale(0.96);
      transition-duration: 0.08s;
    }

    .moses-launcher:focus-visible {
      outline: 2.5px solid #D4A017;
      outline-offset: 4px;
    }

    /* ─── 3D SPHERICAL CORE (DEEP SPACE FLOATING ORB) ─── */
    .moses-launcher-core {
      position: relative;
      width: 84%;
      height: 84%;
      border-radius: 50%;
      background:
        radial-gradient(circle at 35% 22%, rgba(255, 255, 255, 0.58) 0%, rgba(255, 215, 0, 0.38) 16%, transparent 45%),
        radial-gradient(circle at 50% 50%, rgba(212, 160, 23, 0.30) 0%, transparent 62%),
        radial-gradient(circle at 74% 78%, rgba(107, 26, 42, 0.52) 0%, transparent 55%),
        radial-gradient(circle at 50% 50%, #172B54 0%, #081226 58%, #030712 100%);
      box-shadow:
        inset 0 2.5px 4px rgba(255, 255, 255, 0.52),
        inset 0 0 16px rgba(212, 160, 23, 0.42),
        inset 0 -12px 22px rgba(0, 0, 0, 0.85),
        0 6px 18px rgba(0, 0, 0, 0.45);
      transition: transform 0.22s cubic-bezier(0.25, 1, 0.5, 1);
      animation: mosesSpaceOrbFloat 4.8s ease-in-out infinite;
      will-change: transform;
      overflow: hidden;
    }

    @keyframes mosesSpaceOrbFloat {
      0%, 100% {
        transform: translate3d(0, 0, 0) scale(1);
      }
      50% {
        transform: translate3d(0, -2px, 0) scale(1.018);
      }
    }

    .moses-launcher-core::before {
      content: '';
      position: absolute;
      inset: 6%;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 22%, rgba(255, 255, 255, 0.45), transparent 45%);
      opacity: 0.95;
      pointer-events: none;
    }



    /* ─── 3D WHITE SPHERICAL SATELLITE BALL (EXACT SAME 3D SHADING AS GOLDEN BALL) ─── */
    .moses-moon-system {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 4;
      opacity: 0;
      transform: scale(0.5);
      transition: opacity 0.9s cubic-bezier(0.16, 1, 0.3, 1), transform 0.9s cubic-bezier(0.16, 1, 0.3, 1);
    }

    /* Appears smoothly 1.5s after golden Earth ball has settled */
    #moses-local-assistant.orbits-active .moses-moon-system {
      opacity: 1;
      transform: scale(1);
    }

    /* Positioned at center of golden Earth, translated dynamically via zero-G physics loop */
    .moses-moon-static {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 14px;
      height: 14px;
      margin-top: -7px;
      margin-left: -7px;
      border-radius: 50%;
      background:
        radial-gradient(circle at 35% 22%, rgba(255, 255, 255, 1) 0%, rgba(241, 245, 249, 0.85) 24%, transparent 55%),
        radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.65) 0%, transparent 65%),
        radial-gradient(circle at 74% 78%, rgba(148, 163, 184, 0.55) 0%, transparent 55%),
        radial-gradient(circle at 50% 50%, #FFFFFF 0%, #E2E8F0 60%, #94A3B8 100%);
      box-shadow:
        inset 0 1.5px 2.5px rgba(255, 255, 255, 0.95),
        inset 0 -3px 6px rgba(15, 23, 42, 0.75),
        0 3px 8px rgba(0, 0, 0, 0.5);
      pointer-events: none;
      transform: translate3d(20px, -20px, 0);
      will-change: transform;
    }

    .moses-moon-static::before {
      content: '';
      position: absolute;
      inset: 8%;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 22%, rgba(255, 255, 255, 0.75), transparent 45%);
      opacity: 0.95;
      pointer-events: none;
    }

    /* ─── CLICK INTERACTION: SPACELIKE ELASTIC PULSE & CELESTIAL RESPONSE ─── */
    /* ─── CLICK INTERACTION: SPACELIKE ELASTIC PULSE ─── */
    .moses-launcher.bouncing {
      animation: mosesLauncherPulse 0.38s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }

    .moses-launcher.bouncing .moses-launcher-core {
      animation: mosesCorePulse 0.38s cubic-bezier(0.16, 1, 0.3, 1) !important;
    }

    @keyframes mosesLauncherPulse {
      0% {
        transform: scale(1);
      }
      35% {
        transform: scale(0.93);
      }
      65% {
        transform: scale(1.05);
      }
      100% {
        transform: scale(1);
      }
    }

    @keyframes mosesCorePulse {
      0% {
        transform: scale(1);
        filter: brightness(1);
      }
      35% {
        transform: scale(0.88);
        filter: brightness(1.22);
      }
      65% {
        transform: scale(1.07);
        filter: brightness(1.30) drop-shadow(0 0 12px rgba(255, 215, 0, 0.45));
      }
      100% {
        transform: scale(1);
        filter: brightness(1);
      }
    }

    /* ─── SUBTLE MAGNETIC MICRO-SPARKS ─── */
    .moses-launcher-sparks {
      position: absolute;
      inset: -8px;
      border-radius: 50%;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.3s ease;
      will-change: transform, opacity;
      z-index: 10;
    }

    .moses-launcher.sparking .moses-launcher-sparks {
      opacity: 0.65;
    }

    .moses-launcher-spark {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 1.8px;
      height: 7px;
      margin-top: -3.5px;
      margin-left: -0.9px;
      background: linear-gradient(to bottom, rgba(255, 255, 255, 0.9) 0%, rgba(255, 215, 0, 0.6) 70%, transparent 100%);
      border-radius: 999px;
      box-shadow: 0 0 5px rgba(255, 215, 0, 0.4), 0 0 2px rgba(255, 255, 255, 0.6);
      transform-origin: center bottom;
      opacity: 0;
      will-change: transform, opacity;
    }

    .moses-launcher.sparking .moses-launcher-spark.spark-1 {
      animation: mosesSparkSubtle1 0.6s ease-out infinite;
    }
    .moses-launcher.sparking .moses-launcher-spark.spark-2 {
      animation: mosesSparkSubtle2 0.75s ease-out infinite 0.12s;
    }
    .moses-launcher.sparking .moses-launcher-spark.spark-3 {
      animation: mosesSparkSubtle3 0.68s ease-out infinite 0.25s;
    }

    @keyframes mosesSparkSubtle1 {
      0% { transform: rotate(-15deg) translateY(-14px) scaleY(0.4); opacity: 0; }
      45% { transform: rotate(-10deg) translateY(-22px) scaleY(1); opacity: 0.55; }
      100% { transform: rotate(-5deg) translateY(-28px) scaleY(0.3); opacity: 0; }
    }

    @keyframes mosesSparkSubtle2 {
      0% { transform: rotate(10deg) translateY(-14px) scaleY(0.4); opacity: 0; }
      45% { transform: rotate(18deg) translateY(-24px) scaleY(1); opacity: 0.50; }
      100% { transform: rotate(24deg) translateY(-30px) scaleY(0.3); opacity: 0; }
    }

    @keyframes mosesSparkSubtle3 {
      0% { transform: rotate(-30deg) translateY(-14px) scaleY(0.4); opacity: 0; }
      45% { transform: rotate(-22deg) translateY(-20px) scaleY(1); opacity: 0.48; }
      100% { transform: rotate(-16deg) translateY(-26px) scaleY(0.3); opacity: 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      .moses-launcher,
      .moses-launcher-core,
      .moses-launcher-orbit,
      .moses-launcher-filament {
        animation: none !important;
      }

      .moses-launcher {
        transition-duration: 0.15s;
      }

      .moses-launcher:hover {
        transform: scale(1.04);
      }

      .moses-launcher-orbit {
        transform: translate(-50%, -50%) translateX(24px);
      }
    }



    /* ─── ASSISTANT PANEL (PREMIUM WHITE & MAROON WITH OBSIDIAN HUD) ─── */
    .moses-panel {
      width: 430px;
      max-width: calc(100vw - 32px);
      height: 650px;
      max-height: calc(100vh - 90px);
      background: #FFFFFF;
      border-radius: 22px;
      border: none;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      box-shadow:
        0 32px 85px rgba(5, 11, 26, 0.28),
        0 12px 30px rgba(107, 26, 42, 0.12);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      display: none;
      transform-origin: bottom right;
      transition: transform 0.42s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.42s ease;
      will-change: transform, opacity, filter, box-shadow;
    }

    .moses-panel.open {
      display: flex;
      animation: mosesPanelDisplaceOpen 0.42s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    .moses-panel.closing {
      display: flex !important;
      animation: mosesPanelDisplaceClose 0.22s cubic-bezier(0.4, 0, 1, 1) forwards;
      pointer-events: none;
    }

    @keyframes mosesPanelDisplaceOpen {
      0% {
        opacity: 0;
        transform: translate3d(0, 18px, 0) scale(0.93);
        filter: blur(5px) brightness(1.04);
      }
      50% {
        filter: blur(0px) brightness(1.02);
      }
      100% {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
        filter: blur(0px) brightness(1);
      }
    }

    @keyframes mosesPanelDisplaceClose {
      0% {
        opacity: 1;
        transform: translate3d(0, 0, 0) scale(1);
        filter: blur(0px);
      }
      100% {
        opacity: 0;
        transform: translate3d(0, 16px, 0) scale(0.95);
        filter: blur(4px);
      }
    }

    /* ─── HEADER (EXPANDED 3D NEURAL SPHERE CHAMBER) ─── */
    .moses-header {
      background: linear-gradient(135deg, #070E1E 0%, #0D1B3E 45%, #2B0715 80%, #070E1E 100%);
      background-size: 260% 260%;
      animation: miraHeaderGradientFlow 14s ease-in-out infinite;
      padding: 22px 18px 18px;
      min-height: 110px;
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
      border-bottom: 1.5px solid rgba(212, 160, 23, 0.25);
      box-sizing: border-box;
    }

    @keyframes miraHeaderGradientFlow {
      0%, 100% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
    }

    #miraHeaderCanvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 0;
      opacity: 0.95;
    }

    .moses-header-info {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 3px;
      width: 100%;
      pointer-events: none;
    }

    .moses-header-title {
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 1.15rem;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: #FFFFFF;
      text-align: center;
      text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
      line-height: 1.2;
    }

    .moses-header-dpoe {
      font-family: 'DM Mono', monospace;
      font-size: 0.68rem;
      background: transparent;
      color: rgba(254, 226, 226, 0.82);
      border: none;
      padding: 0;
      letter-spacing: 0.035em;
      font-weight: 500;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.7);
      box-shadow: none;
    }

    .moses-header-meta {
      display: none !important;
    }

    .moses-status-indicator {
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .moses-status-dot {
      width: 6px;
      height: 6px;
      background: #10B981;
      border-radius: 50%;
      display: inline-block;
      box-shadow: 0 0 8px rgba(16, 185, 129, 0.8);
      transition: background 0.3s ease, box-shadow 0.3s ease;
    }

    .moses-status-dot.thinking {
      background: #D4A017;
      box-shadow: 0 0 10px rgba(212, 160, 23, 0.95);
      animation: mosesStatusPulse 1.2s infinite ease-in-out;
    }

    .moses-status-dot.executing {
      background: #38BDF8;
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.95);
      animation: mosesStatusPulse 0.7s infinite ease-in-out;
    }

    @keyframes mosesStatusPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.35; transform: scale(0.8); }
    }

    .moses-close-btn {
      position: absolute;
      top: 14px;
      right: 14px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: rgba(255, 255, 255, 0.85);
      width: 30px;
      height: 30px;
      border-radius: 8px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.88rem;
      transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease, border-color 0.15s ease;
      outline: none;
      flex-shrink: 0;
      z-index: 100;
      pointer-events: auto;
    }

    .moses-close-btn svg {
      transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      transform-origin: center;
      display: block;
    }

    .moses-close-btn:hover {
      background: rgba(212, 160, 23, 0.25);
      border-color: rgba(212, 160, 23, 0.7);
      color: #FFFFFF;
      transform: scale(1.08);
    }

    .moses-close-btn:hover svg {
      transform: rotate(-90deg);
    }

    .moses-close-btn:active svg {
      transform: rotate(-90deg) scale(0.88);
      transition-duration: 0.12s;
    }

    .moses-close-btn:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
    }

    /* ─── MESSAGES AREA (WHITE & MAROON LUXURY CHAMBER) ─── */
    .moses-messages {
      flex: 1;
      padding: 20px 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
      background: #FAFAFA;
    }

    .moses-messages::-webkit-scrollbar { width: 5px; }
    .moses-messages::-webkit-scrollbar-track { background: transparent; }
    .moses-messages::-webkit-scrollbar-thumb { background: rgba(107, 26, 42, 0.18); border-radius: 4px; }
    .moses-messages::-webkit-scrollbar-thumb:hover { background: rgba(107, 26, 42, 0.4); }

    /* ─── MESSAGE BUBBLES ─── */
    .moses-msg {
      max-width: 90%;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.875rem;
      line-height: 1.6;
      word-break: break-word;
    }

    .moses-msg.bot {
      color: #1C1917;
      align-self: flex-start;
      padding: 0;
      background: transparent;
    }

    .moses-msg.bot.moses-thinking-msg {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      padding: 0 !important;
    }

    .moses-msg.bot p { margin: 0 0 8px 0; }
    .moses-msg.bot p:last-child { margin-bottom: 0; }

    .moses-msg.bot ol {
      list-style-type: decimal !important;
      margin: 8px 0 12px 0;
      padding-left: 22px;
    }

    .moses-msg.bot ol > li {
      list-style-type: decimal !important;
      margin-bottom: 6px;
      line-height: 1.55;
    }

    .moses-msg.bot ul {
      list-style-type: disc !important;
      margin: 6px 0 10px 0;
      padding-left: 20px;
    }

    .moses-msg.bot ul > li {
      list-style-type: disc !important;
      margin-bottom: 4px;
      line-height: 1.55;
    }

    .moses-msg.bot ul.moses-sublist {
      list-style-type: disc !important;
      margin: 4px 0 8px 0;
      padding-left: 18px;
    }

    .moses-msg.bot ul.moses-sublist > li {
      list-style-type: disc !important;
      margin-bottom: 3px;
      font-size: 0.95em;
      color: rgba(28, 25, 23, 0.9);
    }

    .moses-msg.bot strong { color: #6B1A2A; font-weight: 600; }

    .moses-msg.bot code {
      background: rgba(107, 26, 42, 0.06);
      color: #6B1A2A;
      border: 1px solid rgba(107, 26, 42, 0.14);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: 'DM Mono', ui-monospace, monospace;
      font-size: 0.84em;
    }

    /* ─── INTERACTIVE SECTION BUTTON PILLS (NO HASHTAGS, NO URL PREVIEW) ─── */
    .moses-section-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 3px;
      color: #6B1A2A !important;
      font-family: inherit !important;
      font-weight: 500 !important;
      font-size: 0.86em !important;
      text-decoration: none !important;
      background: rgba(107, 26, 42, 0.04) !important;
      border: 1px solid rgba(107, 26, 42, 0.16) !important;
      padding: 2px 9px !important;
      border-radius: 6px !important;
      cursor: pointer !important;
      line-height: 1.4 !important;
      transition: background 0.22s ease, color 0.22s ease, border-color 0.22s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1) !important;
      vertical-align: baseline;
      margin: 0 3px;
      outline: none;
      -webkit-appearance: none;
      appearance: none;
      box-sizing: border-box;
    }

    .moses-section-link:hover {
      background: rgba(107, 26, 42, 0.09) !important;
      color: #521320 !important;
      border-color: rgba(107, 26, 42, 0.32) !important;
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(107, 26, 42, 0.12);
    }

    .moses-section-link:active {
      transform: translateY(0);
    }

    /* Prevent double-border box if nested inside code tag */
    .moses-msg.bot code:has(.moses-section-link),
    .moses-msg.bot code .moses-section-link {
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
    }

    .moses-ext-link {
      color: #172B54;
      font-weight: 600;
      text-decoration: underline;
      text-underline-offset: 2px;
      cursor: pointer;
    }

    .moses-ext-link:hover {
      color: #6B1A2A;
    }

    /* Agentic UI Bridge spotlight pulse for highlighted skills/elements */
    @keyframes mosesAgenticPulse {
      0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(217, 107, 130, 0.7); }
      50% { transform: scale(1.04); box-shadow: 0 0 24px 6px rgba(217, 107, 130, 0.45); }
      100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(217, 107, 130, 0); }
    }
    .moses-agentic-spotlight {
      animation: mosesAgenticPulse 1.8s ease-in-out 2 !important;
      outline: 2px solid #D96B82 !important;
      outline-offset: 4px !important;
      position: relative !important;
      z-index: 20 !important;
      transition: all 0.3s ease !important;
    }

    .moses-msg.user {
      background: linear-gradient(135deg, #0D1B3E 0%, #172B54 100%);
      color: #FFFFFF;
      align-self: flex-end;
      padding: 10px 15px;
      border-radius: 16px 16px 4px 16px;
      border: 1px solid rgba(212, 160, 23, 0.35);
      box-shadow: 0 3px 12px rgba(13, 27, 62, 0.18);
    }

    /* ─── WELCOME STATE ─── */
    .moses-welcome {
      align-self: stretch;
      text-align: left;
      padding: 0 !important;
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      transition: opacity 0.35s ease;
    }


    .moses-welcome-heading {
      font-size: 1.18rem;
      font-weight: 600;
      color: #0D1B3E;
      margin: 0 0 6px 0;
      letter-spacing: -0.02em;
    }

    .moses-welcome-body {
      font-size: 0.85rem;
      color: #57534E;
      line-height: 1.5;
      margin: 0 0 16px 0;
    }

    /* ─── DISCOVERY SECTION ─── */
    .moses-discover-label {
      font-size: 0.7rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #6B1A2A;
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    /* ─── DISCOVERY QUESTION PROMPTS (CLEAN FLAT CASCADING HOVER) ─── */
    .moses-discover-questions {
      display: flex;
      flex-direction: column;
      gap: 3px;
      transition: opacity 0.35s ease;
    }

    .moses-discover-q {
      background: transparent;
      border: none;
      border-bottom: 1px solid rgba(0, 0, 0, 0.04);
      color: #292524;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.815rem;
      font-weight: 400;
      padding: 8px 4px;
      margin: 0;
      border-radius: 0;
      cursor: pointer;
      text-align: left;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1),
                  background 0.22s ease,
                  color 0.22s ease,
                  padding-left 0.28s cubic-bezier(0.16, 1, 0.3, 1);
      line-height: 1.4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
      box-sizing: border-box;
      position: relative;
    }

    .moses-discover-q:last-child {
      border-bottom: none;
    }

    .moses-discover-q:hover {
      background: rgba(107, 26, 42, 0.03);
      color: #6B1A2A;
      font-weight: 500;
      transform: translateX(8px);
      padding-left: 10px;
    }

    .moses-discover-q:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
      border-radius: 4px;
    }

    .moses-discover-q .moses-q-arrow {
      flex-shrink: 0;
      width: 14px;
      height: 14px;
      stroke: #8C1D40;
      fill: none;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: stroke 0.22s ease, transform 0.28s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .moses-discover-q:hover .moses-q-arrow {
      stroke: #6B1A2A;
      transform: translateX(4px) scale(1.15);
      filter: drop-shadow(0 0 3px rgba(107, 26, 42, 0.3));
    }

    /* ─── FOLLOW-UP CHIPS (Phase 9A.3+) ─── */
    .moses-followups {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid rgba(0, 0, 0, 0.06);
    }

    .moses-followup-chip {
      background: #FFFFFF;
      border: 1px solid rgba(107, 26, 42, 0.2);
      color: #44403C;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.76rem;
      font-weight: 400;
      padding: 6px 12px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.18s ease;
    }

    .moses-followup-chip:hover {
      background: #6B1A2A;
      border-color: #6B1A2A;
      color: #FFFFFF;
      box-shadow: 0 2px 8px rgba(107, 26, 42, 0.25);
    }

    .moses-followup-chip:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
    }

    /* ─── GROUNDED PROACTIVITY SUGGESTION (Phase: Proactivity UI) ─── */
    .moses-followup-container {
      margin-top: 10px;
      padding-top: 8px;
      border-top: 1px solid rgba(107, 26, 42, 0.08);
      display: flex;
      flex-direction: column;
      animation: mosesFollowUpFadeIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes mosesFollowUpFadeIn {
      0% {
        opacity: 0;
        transform: translateY(6px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .moses-followup-btn {
      align-self: flex-start;
      background: rgba(107, 26, 42, 0.04);
      border: 1px solid rgba(107, 26, 42, 0.16);
      color: #521320;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.785rem;
      font-weight: 500;
      line-height: 1.45;
      padding: 6px 11px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      text-align: left;
      transition: background 0.2s ease, border-color 0.2s ease, color 0.2s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease, opacity 0.2s ease;
      outline: none;
      box-sizing: border-box;
      max-width: 100%;
    }

    .moses-followup-btn:hover:not(:disabled) {
      background: rgba(107, 26, 42, 0.08);
      border-color: rgba(107, 26, 42, 0.32);
      color: #380B14;
      transform: translateY(-1px);
      box-shadow: 0 2px 8px rgba(107, 26, 42, 0.10);
    }

    .moses-followup-btn:active:not(:disabled) {
      transform: translateY(0);
    }

    .moses-followup-btn:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
    }

    .moses-followup-btn .moses-followup-arrow {
      flex-shrink: 0;
      width: 12px;
      height: 12px;
      stroke: #8C1D40;
      fill: none;
      stroke-width: 2.2;
      stroke-linecap: round;
      stroke-linejoin: round;
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.2s ease;
      user-select: none;
      -webkit-user-select: none;
      -moz-user-select: none;
      -ms-user-select: none;
      pointer-events: none;
      speak: never;
    }

    .moses-followup-btn:hover:not(:disabled) .moses-followup-arrow {
      stroke: #521320;
      transform: translateX(2.5px);
    }

    .moses-followup-btn.clicked,
    .moses-followup-btn:disabled {
      opacity: 0.45;
      cursor: default;
      pointer-events: none;
      border-style: dashed;
    }

    /* ─── STAGGERED SMOOTH REVEAL ENTRANCE ─── */
    .moses-welcome .moses-welcome-heading,
    .moses-welcome .moses-welcome-body,
    .moses-welcome .moses-discover-label,
    .moses-welcome .moses-discover-q,
    .moses-welcome .moses-grounded-note {
      opacity: 0;
      transform: translateY(12px);
    }

    .moses-panel.open .moses-welcome .moses-welcome-heading,
    .moses-panel.open .moses-welcome .moses-welcome-body,
    .moses-panel.open .moses-welcome .moses-discover-label,
    .moses-panel.open .moses-welcome .moses-discover-q,
    .moses-panel.open .moses-welcome .moses-grounded-note,
    .moses-welcome.animating .moses-welcome-heading,
    .moses-welcome.animating .moses-welcome-body,
    .moses-welcome.animating .moses-discover-label,
    .moses-welcome.animating .moses-discover-q,
    .moses-welcome.animating .moses-grounded-note {
      animation: mosesWelcomeFadeIn 0.55s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    .moses-panel.open .moses-welcome .moses-welcome-heading,
    .moses-welcome.animating .moses-welcome-heading { animation-delay: 0.08s; }

    .moses-panel.open .moses-welcome .moses-welcome-body,
    .moses-welcome.animating .moses-welcome-body { animation-delay: 0.16s; }

    .moses-panel.open .moses-welcome .moses-discover-label,
    .moses-welcome.animating .moses-discover-label { animation-delay: 0.24s; }

    .moses-panel.open .moses-welcome .moses-discover-q:nth-child(1),
    .moses-welcome.animating .moses-discover-q:nth-child(1) { animation-delay: 0.30s; }

    .moses-panel.open .moses-welcome .moses-discover-q:nth-child(2),
    .moses-welcome.animating .moses-discover-q:nth-child(2) { animation-delay: 0.36s; }

    .moses-panel.open .moses-welcome .moses-discover-q:nth-child(3),
    .moses-welcome.animating .moses-discover-q:nth-child(3) { animation-delay: 0.42s; }

    .moses-panel.open .moses-welcome .moses-discover-q:nth-child(4),
    .moses-welcome.animating .moses-discover-q:nth-child(4) { animation-delay: 0.48s; }

    .moses-panel.open .moses-welcome .moses-discover-q:nth-child(5),
    .moses-welcome.animating .moses-discover-q:nth-child(5) { animation-delay: 0.54s; }

    .moses-panel.open .moses-welcome .moses-grounded-note,
    .moses-welcome.animating .moses-grounded-note { animation-delay: 0.60s; }

    @keyframes mosesWelcomeFadeIn {
      0% {
        opacity: 0;
        transform: translateY(12px);
      }
      100% {
        opacity: 1;
        transform: translateY(0);
      }
    }

    /* ─── MODERN MINIMALIST LIGHT MAROON THINKING LINES ─── */
    .moses-thinking {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      padding: 4px 6px;
      background: transparent !important;
      border: none !important;
      border-radius: 0 !important;
      box-shadow: none !important;
    }

    .moses-thinking-lines {
      display: inline-flex;
      align-items: center;
      gap: 5.5px;
      height: 18px;
    }

    .moses-thinking-line {
      width: 1.5px;
      border-radius: 999px;
      background: rgba(107, 26, 42, 0.45);
      animation: mosesMaroonLineHarmonic 1.0s cubic-bezier(0.4, 0, 0.2, 1) infinite alternate;
    }

    .moses-thinking-line:nth-child(1) { animation-delay: 0.0s; height: 7px; }
    .moses-thinking-line:nth-child(2) { animation-delay: 0.15s; height: 13px; background: rgba(107, 26, 42, 0.7); }
    .moses-thinking-line:nth-child(3) { animation-delay: 0.3s; height: 18px; background: rgba(107, 26, 42, 0.9); }
    .moses-thinking-line:nth-child(4) { animation-delay: 0.45s; height: 14px; background: rgba(107, 26, 42, 0.75); }
    .moses-thinking-line:nth-child(5) { animation-delay: 0.6s; height: 8px; background: rgba(107, 26, 42, 0.5); }

    @keyframes mosesMaroonLineHarmonic {
      0% { transform: scaleY(0.45); opacity: 0.35; background: rgba(107, 26, 42, 0.3); }
      100% { transform: scaleY(1.15); opacity: 1; background: rgba(107, 26, 42, 0.88); box-shadow: 0 0 5px rgba(107, 26, 42, 0.2); }
    }

    /* ─── TYPEWRITER CURSOR (INLINE WITH WORDS) ─── */
    .moses-cursor {
      display: inline-block;
      width: 2px;
      height: 1.15em;
      background: #6B1A2A;
      box-shadow: 0 0 4px rgba(107, 26, 42, 0.5);
      margin-left: 2px;
      vertical-align: -0.15em;
      border-radius: 1px;
      animation: mosesCursorBlink 0.65s infinite ease-in-out;
    }

    @keyframes mosesCursorBlink {
      0%, 100% { opacity: 1; }
      50% { opacity: 0; }
    }

    /* ─── INTERNAL PORTFOLIO NAVIGATION LINKS ─── */
    .moses-section-link {
      display: inline-flex;
      align-items: center;
      gap: 3px;
      color: #6B1A2A;
      background: rgba(107, 26, 42, 0.06);
      border: 1px solid rgba(107, 26, 42, 0.2);
      border-radius: 6px;
      padding: 1px 7px;
      font-family: 'Google Sans', 'Google Sans Text', inherit;
      font-size: 0.82em;
      text-decoration: none;
      font-weight: 500;
      transition: all 0.2s ease;
      cursor: pointer;
    }

    .moses-section-link:hover {
      background: rgba(107, 26, 42, 0.12);
      border-color: #6B1A2A;
      color: #4A0F1C;
      transform: translateY(-1px);
      box-shadow: 0 2px 6px rgba(107, 26, 42, 0.15);
    }

    .moses-section-link:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
      border-radius: 4px;
    }

    /* ─── COMPOSER AREA (COMMAND CONSOLE) ─── */
    .moses-composer-wrap {
      background: #FFFFFF;
      border-top: 1px solid rgba(0, 0, 0, 0.06);
      padding: 10px 14px 14px;
      transition: border-color 0.3s ease, box-shadow 0.3s ease;
    }

    .moses-composer-wrap.active-typing {
      border-top-color: rgba(107, 26, 42, 0.35);
      box-shadow: inset 0 1px 8px rgba(107, 26, 42, 0.05);
    }

    .moses-composer-hint {
      font-size: 0.74rem;
      font-family: 'DM Mono', monospace;
      font-weight: 500;
      color: #78716C;
      text-align: center;
      padding: 0;
      margin-bottom: 6px;
      letter-spacing: 0.02em;
    }

    .moses-grounded-note {
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.82rem;
      color: #57534E;
      text-align: center;
      margin-top: 32px;
      margin-bottom: 6px;
      padding: 10px 10px 0;
      border-top: 1px dashed rgba(0, 0, 0, 0.08);
      line-height: 1.45;
    }

    /* ─── TYPEWRITER ANIMATION ─── */
    .moses-welcome-typewriter {
      font-size: 0.88rem;
      font-weight: 500;
      color: #6B1A2A;
      margin-top: 2px;
      margin-bottom: 8px;
      min-height: 1.4em;
      display: inline-flex;
      align-items: center;
      gap: 1px;
    }

    .moses-typewriter-cursor {
      display: inline-block;
      width: 2px;
      height: 1.1em;
      background-color: #6B1A2A;
      margin-left: 2px;
      animation: mosesCursorBlink 0.75s infinite;
      vertical-align: middle;
    }

    .moses-composer {
      padding: 0;
      background: transparent;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .moses-composer-input {
      flex: 1;
      border: 1px solid rgba(0, 0, 0, 0.12);
      background: #FBFBFB;
      border-radius: 12px;
      padding: 10px 14px;
      font-family: 'Google Sans', 'Google Sans Text', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 0.875rem;
      outline: none;
      color: #1C1917;
      transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }

    .moses-composer-input::placeholder {
      color: #A8A29E;
      font-weight: 400;
    }

    .moses-composer-input:focus {
      background: #FFFFFF;
      border-color: #6B1A2A;
      box-shadow: 0 0 0 3px rgba(107, 26, 42, 0.1), 0 0 12px rgba(107, 26, 42, 0.1);
    }

    .moses-send-btn {
      background: linear-gradient(135deg, #6B1A2A 0%, #8C1D40 100%);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.2);
      width: 38px;
      height: 38px;
      border-radius: 11px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      flex-shrink: 0;
      box-shadow: 0 2px 10px rgba(107, 26, 42, 0.25);
      font-weight: bold;
    }

    .moses-send-btn:hover {
      background: linear-gradient(135deg, #8C1D40 0%, #A3204C 100%);
      color: #FFFFFF;
      transform: translateY(-1px) scale(1.05);
      box-shadow: 0 4px 14px rgba(107, 26, 42, 0.35);
    }

    .moses-send-btn:active {
      transform: translateY(0) scale(0.96);
      box-shadow: 0 2px 6px rgba(107, 26, 42, 0.2);
    }

    .moses-send-btn:focus-visible {
      outline: 2px solid #D4A017;
      outline-offset: 2px;
    }

    .moses-send-btn svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 2.2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }

    /* ─── MOBILE RESPONSIVE ─── */
    @media (max-width: 480px) {
      #moses-local-assistant { bottom: 16px; right: 16px; }
      .moses-panel {
        width: calc(100vw - 24px);
        height: calc(100vh - 100px);
        max-height: calc(100vh - 100px);
        border-radius: 16px;
      }
      .moses-messages { padding: 16px 12px; }
      .moses-discover-q { font-size: 0.78rem; padding: 9px 12px; }
      .moses-followup-chip { font-size: 0.72rem; padding: 5px 10px; }
      .moses-composer-hint,
      .moses-grounded-note { font-size: 0.72rem; }
    }

    /* ─── REDUCED MOTION ─── */
    @media (prefers-reduced-motion: reduce) {
      .moses-launcher,
      .moses-panel,
      .moses-panel.open,
      .moses-panel.closing,
      .moses-quantum-bar,
      .moses-cursor,
      .moses-status-dot.thinking,
      .moses-welcome .moses-welcome-heading,
      .moses-welcome .moses-welcome-body,
      .moses-welcome .moses-discover-label,
      .moses-welcome .moses-discover-q,
      .moses-welcome .moses-grounded-note {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
      .moses-launcher,
      .moses-panel,
      .moses-discover-q,
      .moses-followup-chip,
      .moses-send-btn,
      .moses-close-btn,
      .moses-composer-input,
      .moses-section-link {
        transition-duration: 0.01ms !important;
      }
    }
  `;
  document.head.appendChild(style);

  // ═══════════════════════════════════════════════
  // 2. HTML MARKUP
  // ═══════════════════════════════════════════════
  const wrapper = document.createElement('div');
  wrapper.id = 'moses-local-assistant';
  wrapper.innerHTML = `
    <!-- Panel -->
    <div class="moses-panel" id="mosesPanel" role="dialog" aria-label="MIRA Intelligence Assistant" aria-modal="false">
      <div class="moses-header">
        <canvas id="miraHeaderCanvas"></canvas>
        <div class="moses-header-info">
          <div class="moses-header-title">MIRA Intelligence</div>
          <div class="moses-header-dpoe">Decoupled Portfolio Orchestration Engine (DPOE)</div>
          <div class="moses-header-meta">
            <span class="moses-status-indicator">
              <span class="moses-status-dot" id="mosesStatusDot"></span>
              <span id="mosesStatusText" role="status" aria-live="polite" aria-atomic="true">Ready</span>
            </span>
            <span>&nbsp;&nbsp;·&nbsp;&nbsp;Conversational Portfolio Guide</span>
          </div>
        </div>
        <button class="moses-close-btn" id="mosesCloseBtn" aria-label="Close assistant">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="4" x2="12" y2="12"/><line x1="12" y1="4" x2="4" y2="12"/></svg>
        </button>
      </div>

      <div class="moses-messages" id="mosesMessages" role="log" aria-live="polite" aria-relevant="additions text" aria-label="Conversation">
        <div class="moses-msg bot moses-welcome">
          <p class="moses-welcome-heading">Explore Moses's work</p>
          <p class="moses-welcome-body">Ask me anything about his projects, experience, research, technical capabilities, or how he could contribute to your team or research.</p>
          <p class="moses-discover-label">Try asking</p>
          <div class="moses-discover-questions">
            <button class="moses-discover-q" data-query="What would Moses bring to a data or BI engineering team?">
              <svg class="moses-q-arrow" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              What would Moses bring to a data or BI team?
            </button>
            <button class="moses-discover-q" data-query="Which projects best demonstrate Moses's technical and engineering skills?">
              <svg class="moses-q-arrow" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              Which projects demonstrate his engineering skills?
            </button>
            <button class="moses-discover-q" data-query="Could Moses contribute to a research project? What areas of research is he interested in?">
              <svg class="moses-q-arrow" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              Could Moses contribute to a research project?
            </button>
            <button class="moses-discover-q" data-query="How has Moses used data to solve real-world problems?">
              <svg class="moses-q-arrow" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              How has he used data to solve real problems?
            </button>
            <button class="moses-discover-q" data-query="What is Moses's professional and educational background?">
              <svg class="moses-q-arrow" viewBox="0 0 24 24"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
              What is Moses's background?
            </button>
          </div>
          <div class="moses-grounded-note">Grounded in Moses’s portfolio, projects, research, and professional experience.</div>
        </div>
      </div>

      <div class="moses-composer-wrap">
        <div class="moses-composer-hint">Ask a simple question — or go deeper.</div>
        <form class="moses-composer" id="mosesForm">
          <input type="text" class="moses-composer-input" id="mosesInput" placeholder="Ask about a project, skill, or opportunity…" autocomplete="off" aria-label="Ask MIRA Intelligence a question" />
          <button type="submit" class="moses-send-btn" id="mosesSendBtn" aria-label="Send message">
            <svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </form>
      </div>
    </div>

    <!-- Launcher -->
    <div style="position: relative; display: flex; align-items: center; justify-content: center;">
      <!-- Expanding Quantum Arrival Shockwave Ring -->
      <span class="moses-warp-ring" aria-hidden="true"></span>

      <button class="moses-launcher" id="mosesLauncher" aria-label="Open MIRA Intelligence Assistant" title="MIRA Intelligence">
        <!-- 3D White Spherical Satellite Ball (Static Establishment) -->
        <span class="moses-moon-system" aria-hidden="true">
          <span class="moses-moon-static"></span>
        </span>

        <!-- 3D Spherical Core (Golden Earth) -->
        <span class="moses-launcher-core" aria-hidden="true"></span>
      </button>
    </div>
  `;
  document.body.appendChild(wrapper);

  // ═══════════════════════════════════════════════
  // 3. ELEMENT REFERENCES
  // ═══════════════════════════════════════════════
  const panel = document.getElementById('mosesPanel');
  const launcher = document.getElementById('mosesLauncher');
  const closeBtn = document.getElementById('mosesCloseBtn');
  const messages = document.getElementById('mosesMessages');
  const form = document.getElementById('mosesForm');
  const input = document.getElementById('mosesInput');
  const statusDot = document.getElementById('mosesStatusDot');
  const statusTxt = document.getElementById('mosesStatusText');

  // ═══════════════════════════════════════════════
  // 4. STATUS MANAGEMENT
  // ═══════════════════════════════════════════════
  function setStatus(state) {
    if (!statusDot || !statusTxt) return;
    if (state === 'thinking') {
      statusDot.className = 'moses-status-dot thinking';
      statusTxt.textContent = 'Thinking\u2026';
      if (window.miraSetThinkingState) window.miraSetThinkingState('thinking');
    } else if (state === 'waking') {
      statusDot.className = 'moses-status-dot thinking';
      statusTxt.textContent = 'Waking assistant engine\u2026';
      if (window.miraSetThinkingState) window.miraSetThinkingState('thinking');
    } else if (state === 'executing') {
      statusDot.className = 'moses-status-dot executing';
      statusTxt.textContent = 'Executing\u2026';
      if (window.miraSetThinkingState) window.miraSetThinkingState('executing');
    } else {
      statusDot.className = 'moses-status-dot';
      statusTxt.textContent = 'Ready';
      if (window.miraSetThinkingState) window.miraSetThinkingState(false);
    }
  }

  // ═══════════════════════════════════════════════
  // 5. PANEL TOGGLE & JET PLANE ENGINE SYNTHESIS
  // ═══════════════════════════════════════════════
  let transitioning = false;
  let audioCtx = null;
  let jetNoiseBuffer = null;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function getJetNoiseBuffer(ctx) {
    if (!jetNoiseBuffer) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.9);
      jetNoiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = jetNoiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
    }
    return jetNoiseBuffer;
  }

  function playCyberneticChirp(isOpen) {
    // Sound effects disabled per user request
    return;
  }

  function togglePanel(show) {
    if (transitioning) return;
    const isOpen = panel.classList.contains('open') && !panel.classList.contains('closing');
    const shouldOpen = typeof show === 'boolean' ? show : !isOpen;

    if (shouldOpen) {
      forceUnlockAssistantNow();
      if (currentIntroBubble) {
        currentIntroBubble.remove();
        currentIntroBubble = null;
      }
      if (isOpen) return;
      wrapper.classList.add('panel-open');
      panel.classList.remove('closing');
      panel.classList.add('open');

      // Trigger smooth staggered cascade reveal animation for welcome card on open
      const welcome = panel.querySelector('.moses-welcome');
      if (welcome && !panel.querySelector('.moses-msg:not(.moses-welcome)')) {
        welcome.classList.remove('animating');
        void welcome.offsetWidth;
        welcome.classList.add('animating');
      }

      // Surge neural ball spin speed immediately on launch, then decelerate after text reveals
      if (window.miraStartCanvas) window.miraStartCanvas();
      if (window.miraTriggerLaunchSpin) window.miraTriggerLaunchSpin();
      if (window.miraResizeCanvas) window.miraResizeCanvas();
      input.focus();
    } else {
      if (!isOpen) return;
      transitioning = true;
      wrapper.classList.remove('panel-open');
      panel.classList.add('closing');
      if (window.miraResetCanvas) window.miraResetCanvas();
      setTimeout(() => {
        panel.classList.remove('open', 'closing');
        transitioning = false;
        if (window.miraStopCanvas) window.miraStopCanvas();
      }, 220);
    }
  }

  // Zero-G Celestial Moon Physics (Stays where mouse leaves it, 0% Idle GPU/CPU)
  const coreEl = launcher ? launcher.querySelector('.moses-launcher-core') : null;
  const moonEl = launcher ? launcher.querySelector('.moses-moon-static') : null;
  const MAGNETIC_RADIUS = 340;
  const ORBIT_RADIUS = 27; // Constant natural orbital distance around golden Earth

  let currentMoonX = 20;
  let currentMoonY = -20;
  let targetMoonX = 20;
  let targetMoonY = -20;
  let isPhysicsLoopRunning = false;

  function wakePhysicsLoop() {
    if (!isPhysicsLoopRunning) {
      isPhysicsLoopRunning = true;
      requestAnimationFrame(updateMoonPhysics);
    }
  }

  document.addEventListener('mousemove', (e) => {
    if (!launcher || wrapper.classList.contains('panel-open') || launcher.classList.contains('bouncing')) return;
    const rect = launcher.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const dx = e.clientX - centerX;
    const dy = e.clientY - centerY;
    const dist = Math.hypot(dx, dy);

    if (dist > 0 && dist < MAGNETIC_RADIUS) {
      const angle = Math.atan2(dy, dx);
      const pull = Math.pow(1 - dist / MAGNETIC_RADIUS, 1.1);

      // Target position along the orbit circle
      targetMoonX = Math.cos(angle) * ORBIT_RADIUS;
      targetMoonY = Math.sin(angle) * ORBIT_RADIUS;

      // Golden Earth core gently shifts slightly towards cursor
      const corePullX = (dx / dist) * pull * 6;
      const corePullY = (dy / dist) * pull * 6;
      if (coreEl) {
        coreEl.style.transform = `translate3d(${corePullX.toFixed(2)}px, ${corePullY.toFixed(2)}px, 0)`;
      }

      wakePhysicsLoop();
    } else {
      // When mouse leaves the tracking zone, golden core gently returns to center,
      // but the Moon stays precisely wherever it was left!
      if (coreEl && coreEl.style.transform) {
        coreEl.style.transform = '';
      }
    }
  }, { passive: true });

  // Ultra-Optimized Zero-G Physics Loop (Self-Sleeping on Rest for 0% GPU/CPU Usage)
  function updateMoonPhysics() {
    if (!moonEl || wrapper.classList.contains('panel-open')) {
      isPhysicsLoopRunning = false;
      return;
    }

    // Smooth organic damping lerp
    currentMoonX += (targetMoonX - currentMoonX) * 0.085;
    currentMoonY += (targetMoonY - currentMoonY) * 0.085;

    moonEl.style.transform = `translate3d(${currentMoonX.toFixed(2)}px, ${currentMoonY.toFixed(2)}px, 0)`;

    // Check if Moon has smoothly settled at its final stationary spot
    const deltaToTarget = Math.hypot(targetMoonX - currentMoonX, targetMoonY - currentMoonY);
    if (deltaToTarget < 0.05) {
      // Settled perfectly: lock coordinates and sleep the RAF loop (0% GPU/CPU usage!)
      currentMoonX = targetMoonX;
      currentMoonY = targetMoonY;
      moonEl.style.transform = `translate3d(${currentMoonX.toFixed(2)}px, ${currentMoonY.toFixed(2)}px, 0)`;
      isPhysicsLoopRunning = false;
      return;
    }

    requestAnimationFrame(updateMoonPhysics);
  }

  // Smooth 3D Spring Bounce Click Interaction
  launcher.addEventListener('click', (e) => {
    e.stopPropagation();
    if (launcher.classList.contains('bouncing')) return;
    const isOpen = panel.classList.contains('open') && !panel.classList.contains('closing');

    // Trigger spring bounce animation
    launcher.classList.add('bouncing');
    launcher.addEventListener('animationend', () => {
      launcher.classList.remove('bouncing');
    }, { once: true });

    togglePanel(!isOpen);
  });

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePanel(false);
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('open')) {
      togglePanel(false);
    }
  });

  // Close when clicking outside the assistant panel
  document.addEventListener('click', (e) => {
    if (!panel || !panel.classList.contains('open') || panel.classList.contains('closing')) return;
    if (!wrapper.contains(e.target)) {
      togglePanel(false);
    }
  });

  // ═══════════════════════════════════════════════
  // 6. SUGGESTION BUTTONS & PUBLIC QUERY LAUNCHER
  // ═══════════════════════════════════════════════
  window.openMiraWithQuery = function (q) {
    togglePanel(true);
    if (q) {
      input.value = q;
      handleSend();
    }
  };

  wrapper.addEventListener('click', (e) => {
    const btn = e.target.closest('.moses-discover-q');
    if (btn) {
      const q = btn.getAttribute('data-query');
      if (q) {
        input.value = q;
        handleSend();
      }
    }
  });

  // ═══════════════════════════════════════════════
  // 7. FORM SUBMISSION & AGENT STREAMING
  // ═══════════════════════════════════════════════
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSend();
  });

  function insertCursorInMarkdown(html) {
    if (!html) return '<span class="moses-cursor"></span>';
    // If html ends with a block closing tag, insert cursor right before it so it sits inline with the last word
    if (html.endsWith('</p>')) {
      return html.slice(0, -4) + '<span class="moses-cursor"></span></p>';
    }
    if (html.endsWith('</li>')) {
      return html.slice(0, -5) + '<span class="moses-cursor"></span></li>';
    }
    if (html.endsWith('</div>')) {
      return html.slice(0, -6) + '<span class="moses-cursor"></span></div>';
    }
    return html + '<span class="moses-cursor"></span>';
  }

  function createTypewriterStream(targetEl, onDone) {
    let buffer = '';
    let currentLength = 0;
    let isFinished = false;
    let isTicking = false;
    let isCancelled = false;
    let tickTimer = null;
    const targetDurationMs = 850; // Target total presentation ~0.85s
    const tickIntervalMs = 18;     // 18ms per frame (~55fps)
    const targetTicks = Math.max(1, Math.floor(targetDurationMs / tickIntervalMs)); // ~47 ticks

    function tick() {
      if (isCancelled) return;

      if (currentLength < buffer.length) {
        // Bounded adaptive step: scales dynamically with total text length so reveal finishes in ~0.8s - 1.2s
        const step = Math.max(1, Math.ceil(buffer.length / targetTicks));

        currentLength = Math.min(buffer.length, currentLength + step);
        const activeSlice = buffer.substring(0, currentLength);
        targetEl.innerHTML = insertCursorInMarkdown(formatMarkdown(activeSlice));
        messages.scrollTop = messages.scrollHeight;
      }

      if (currentLength >= buffer.length && isFinished) {
        targetEl.innerHTML = formatMarkdown(buffer);
        messages.scrollTop = messages.scrollHeight;
        isTicking = false;
        tickTimer = null;
        if (onDone) onDone(buffer);
      } else {
        tickTimer = setTimeout(tick, tickIntervalMs);
      }
    }

    return {
      write(chunk) {
        if (isCancelled) return;
        buffer += chunk;
        if (!isTicking) {
          isTicking = true;
          tick();
        }
      },
      setAll(text) {
        if (isCancelled) return;
        buffer = text;
        if (!isTicking) {
          isTicking = true;
          tick();
        }
      },
      end() {
        if (isCancelled) return;
        isFinished = true;
        if (!isTicking) {
          isTicking = true;
          tick();
        }
      },
      cancel() {
        isCancelled = true;
        if (tickTimer) clearTimeout(tickTimer);
        tickTimer = null;
        isTicking = false;
      }
    };
  }

  function handleSend() {
    const text = input.value.trim();
    if (!text) return;


    // Append User Message
    appendMsg(escapeHtml(text), 'user');
    input.value = '';
    setStatus('thinking');

    // Show Widened Modern Minimalist Light Maroon Thinking Lines (No text label)
    const thinkingEl = appendMsg(`
      <div class="moses-thinking">
        <div class="moses-thinking-lines">
          <span class="moses-thinking-line"></span>
          <span class="moses-thinking-line"></span>
          <span class="moses-thinking-line"></span>
          <span class="moses-thinking-line"></span>
          <span class="moses-thinking-line"></span>
        </div>
      </div>
    `, 'bot', 'moses-thinking-msg');

    // Build Request Payload with session-scoped usedTopics
    const payload = {
      message: text,
      history: conversationHistory.slice(-8),
      usedTopics: Array.from(sessionPresentedTopics)
    };

    // Setup Request Lifecycle: 4.5s Slow-Request Timer & 60s Hard Abort Timeout
    const controller = new AbortController();
    let isTimedOut = false;

    const slowTimer = setTimeout(() => {
      setStatus('waking');
    }, 4500);

    const abortTimer = setTimeout(() => {
      isTimedOut = true;
      controller.abort();
    }, 60000);
    let activeBotMessage = null;
    let activeStreamWriter = null;

    // Call Backend Streaming / Query Endpoint with SSE negotiation
    fetch(API_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json'
      },
      body: JSON.stringify(Object.assign({}, payload, { stream: true })),
      signal: controller.signal
    })
      .then(async (res) => {
        if (!res.ok) {
          let message = `MIRA returned an error (${res.status}).`;
          try {
            const errorData = await res.json();
            if (errorData && typeof errorData.error === 'string' && errorData.error.trim()) {
              message = errorData.error.trim();
            }
          } catch (parseError) {
            console.warn('MIRA returned an unreadable error response:', parseError);
          }
          const requestError = new Error(message);
          requestError.status = res.status;
          throw requestError;
        }
        const contentType = res.headers.get('content-type') || '';

        // Handle SSE Stream
        if (contentType.includes('text/event-stream')) {
          if (thinkingEl) thinkingEl.remove();
          setStatus('executing');

          let followUpData = null;
          let agenticAction = null;

          const botMsgEl = appendMsg('', 'bot');
          activeBotMessage = botMsgEl;
          const streamWriter = createTypewriterStream(botMsgEl, (finalText) => {
            activeBotMessage = null;
            activeStreamWriter = null;
            conversationHistory.push({ role: 'user', content: text });
            conversationHistory.push({ role: 'assistant', content: finalText });
            setStatus('ready');

            // Render grounded proactivity follow-up if received during stream
            if (followUpData && typeof followUpData.text === 'string' && followUpData.text.trim()) {
              renderFollowUp(botMsgEl, followUpData);
            }

            // Dispatch Agentic UI Action on client page
            if (agenticAction) {
              executeAgenticAction(agenticAction);
            }
          });
          activeStreamWriter = streamWriter;

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let eventBuffer = '';
          let streamDone = false;

          function processSseEvent(eventText) {
            const dataStr = eventText
              .split('\n')
              .filter(line => line.startsWith('data:'))
              .map(line => line.slice(5).replace(/^ /, ''))
              .join('\n');
            if (!dataStr) return false;
            if (dataStr === '[DONE]') return true;

            let parsed;
            try {
              parsed = JSON.parse(dataStr);
            } catch (parseError) {
              console.error('MIRA sent an invalid streaming event:', parseError);
              throw new Error('MIRA returned an unreadable streaming response. Please try again.');
            }
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
              throw new Error('MIRA returned an invalid streaming event. Please try again.');
            }

            if (typeof parsed.delta === 'string' && parsed.delta) streamWriter.write(parsed.delta);
            if (parsed.followUp) followUpData = parsed.followUp;
            if (parsed.action) agenticAction = parsed.action;
            return false;
          }

          while (!streamDone) {
            const { value, done } = await reader.read();
            const decoded = done ? decoder.decode() : decoder.decode(value, { stream: true });
            eventBuffer = (eventBuffer + decoded).replace(/\r\n/g, '\n');

            let eventBoundary;
            while ((eventBoundary = eventBuffer.indexOf('\n\n')) !== -1) {
              const eventText = eventBuffer.slice(0, eventBoundary);
              eventBuffer = eventBuffer.slice(eventBoundary + 2);
              if (processSseEvent(eventText)) {
                streamDone = true;
                break;
              }
            }

            if (done) break;
          }

          if (!streamDone && eventBuffer.trim()) streamDone = processSseEvent(eventBuffer);
          if (!streamDone) throw new Error('MIRA streaming response ended before completion.');
          streamWriter.end();
        } else {
          // Standard JSON response fallback with typewriter animation
          const data = await res.json();
          if (thinkingEl) thinkingEl.remove();
          setStatus('executing');
          const reply = data.reply || data.response || "I'm sorry, I couldn't process that request.";
          const botMsgEl = appendMsg('', 'bot');
          activeBotMessage = botMsgEl;
          const streamWriter = createTypewriterStream(botMsgEl, (finalText) => {
            activeBotMessage = null;
            activeStreamWriter = null;
            conversationHistory.push({ role: 'user', content: text });
            conversationHistory.push({ role: 'assistant', content: finalText });
            setStatus('ready');

            // Render grounded proactivity follow-up if provided by backend
            if (data.followUp && typeof data.followUp.text === 'string' && data.followUp.text.trim()) {
              renderFollowUp(botMsgEl, data.followUp);
            }

            // Dispatch Agentic UI Action on client page
            if (data.action) {
              executeAgenticAction(data.action);
            }
          });
          activeStreamWriter = streamWriter;
          streamWriter.setAll(reply);
          streamWriter.end();
        }
      })
      .catch((err) => {
        console.warn('MIRA chat fallback error:', err);
        if (activeStreamWriter) activeStreamWriter.cancel();
        if (activeBotMessage) activeBotMessage.remove();
        if (thinkingEl) thinkingEl.remove();
        let message;
        if (isTimedOut || (err && err.name === 'AbortError')) {
          message = "I'm taking longer than expected to respond. Please try again in a moment.";
        } else if (err && err.status === 429) {
          message = 'MIRA is receiving too many requests right now. Please wait a moment and try again.';
        } else if (err && err.status === 503 && err.message) {
          message = err.message;
        } else if (err && err.status >= 400 && err.status < 500 && err.message) {
          message = err.message;
        } else if (err && err.status >= 500) {
          message = 'MIRA is temporarily unavailable. Please try again shortly or reach out directly to Moses.';
        } else {
          message = 'I apologize, but I could not connect to MIRA. Please try again or reach out directly to Moses via the contact section below.';
        }
        appendMsg(escapeHtml(message), 'bot');
        setStatus('ready');
      })
      .finally(() => {
        clearTimeout(slowTimer);
        clearTimeout(abortTimer);
      });
  }

  // ═══════════════════════════════════════════════
  // 8. AGENTIC UI BRIDGE: INTERACTIVE ACTION DISPATCHER
  // ═══════════════════════════════════════════════
  const KNOWN_PROJECT_IDS = new Set(['ashesi', 'tec', 'mira', 'kepler', 'chatporter', 'pwc', 'deloitte', 'accenture', 'ba', 'tata']);
  const KNOWN_RESEARCH_IDS = new Set(['dpoe-paper', 'kepler-paper', 'agl-case', 'spaulding-reimbursement', 'mayhem-market', 'competency-education']);

  function executeAgenticAction(action) {
    if (!action || typeof action !== 'object') return;
    try {
      // Action 1: Open project detail modal with Kilimani smooth push navigation
      if (action.type === 'open_project' && action.projectId) {
        const cleanPId = action.projectId.replace(/^project[-:]/, '').toLowerCase();
        if (KNOWN_PROJECT_IDS.has(cleanPId) && typeof window.openProject === 'function') {
          console.log(`[Agentic Bridge] Opening project detail view: "${cleanPId}"`);
          window.openProject(cleanPId, true);
        }
      }
      // Action 2: Open research paper modal
      else if (action.type === 'open_research' && action.paperId) {
        const cleanRId = action.paperId.replace(/^research[-:]/, '').toLowerCase();
        if (KNOWN_RESEARCH_IDS.has(cleanRId) && typeof window.openResearch === 'function') {
          console.log(`[Agentic Bridge] Opening research publication modal: "${cleanRId}"`);
          window.openResearch(cleanRId, true);
        }
      }
      // Action 3: Spotlight and highlight specific skills on page
      else if (action.type === 'highlight_skills' && Array.isArray(action.skills)) {
        highlightPortfolioSkills(action.skills);
      }
      // Action 4: Smooth scroll viewport to target portfolio section
      else if (action.type === 'scroll_to' && action.section) {
        const secId = action.section.replace(/^#+/, '').toLowerCase();
        restoreHomeView();
        const secEl = document.getElementById(secId);
        if (secEl) {
          console.log(`[Agentic Bridge] Scrolling smoothly to section: "#${secId}"`);
          requestAnimationFrame(() => {
            secEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          });
        }
      }
    } catch (err) {
      console.warn('[Agentic Bridge Dispatch Error]:', err);
    }
  }

  function restoreHomeView() {
    const projectView = document.getElementById('projectView');
    const allProjectsView = document.getElementById('allProjectsView');
    const allResearchView = document.getElementById('allResearchView');
    const researchView = document.getElementById('researchView');
    const homeView = document.getElementById('homeView');

    if (projectView && projectView.classList.contains('active')) {
      projectView.classList.remove('active');
      const modalBody = document.getElementById('modalBody');
      if (modalBody) modalBody.replaceChildren();
    }
    if (researchView && researchView.classList.contains('active')) {
      researchView.classList.remove('active');
      researchView.style.position = '';
      const researchBody = document.getElementById('researchBody');
      if (researchBody) researchBody.replaceChildren();
    }
    if (allProjectsView && allProjectsView.classList.contains('active')) {
      allProjectsView.classList.remove('active');
    }
    if (allResearchView && allResearchView.classList.contains('active')) {
      allResearchView.classList.remove('active');
    }
    if (homeView) homeView.classList.remove('is-hidden');
    document.body.classList.remove('is-project-active');
  }

  function highlightPortfolioSkills(skillKeywords) {
    if (!Array.isArray(skillKeywords) || skillKeywords.length === 0) return;
    const lowerKeywords = skillKeywords.map(k => k.toLowerCase());

    restoreHomeView();
    const candidateElements = document.querySelectorAll('.skill-card, .tech-pill, .badge, [data-skill]');
    const matched = [];

    candidateElements.forEach(el => {
      const text = (el.textContent || '').toLowerCase();
      if (lowerKeywords.some(k => text.includes(k))) {
        matched.push(el);
      }
    });

    if (matched.length > 0) {
      console.log(`[Agentic Bridge] Spotlighting ${matched.length} skill badges for: ${skillKeywords.join(', ')}`);
      // Scroll first matching skill card smoothly into view
      matched[0].scrollIntoView({ behavior: 'smooth', block: 'center' });

      matched.forEach(el => {
        el.classList.add('moses-agentic-spotlight');
        setTimeout(() => {
          el.classList.remove('moses-agentic-spotlight');
        }, 3600);
      });
    }
  }

  // ═══════════════════════════════════════════════
  // 9. INTERNAL SECTION & AGENTIC ACTION INTERCEPTOR
  // ═══════════════════════════════════════════════
  wrapper.addEventListener('click', (e) => {
    const link = e.target.closest('.moses-section-link');
    if (link) {
      e.preventDefault();
      const rawSec = link.getAttribute('data-section') || link.getAttribute('href') || '';
      const cleanTarget = rawSec.replace(/^#+/, '').trim().toLowerCase();
      if (!cleanTarget) return;

      // Check if target is a project anchor (e.g. "project-ashesi", "project:ashesi", or raw "ashesi")
      const projId = cleanTarget.replace(/^project[-:]/, '');
      if (KNOWN_PROJECT_IDS.has(projId) && typeof window.openProject === 'function') {
        window.openProject(projId, true);
        return;
      }

      // Check if target is a research paper anchor (e.g. "research-dpoe-paper", "dpoe-paper")
      const paperId = cleanTarget.replace(/^research[-:]/, '');
      if (KNOWN_RESEARCH_IDS.has(paperId) && typeof window.openResearch === 'function') {
        window.openResearch(paperId, true);
        return;
      }

      // Otherwise standard section scroll navigation: restore home view and scroll smoothly
      restoreHomeView();
      const targetEl = document.getElementById(cleanTarget);
      if (targetEl) {
        requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }
  });

  // ═══════════════════════════════════════════════
  // 10. MARKDOWN FORMATTER HELPER
  // ═══════════════════════════════════════════════
  const KNOWN_PORTFOLIO_SECTIONS = {
    'projects': 'Projects',
    'project': 'Projects',
    'skills': 'Skills',
    'skill': 'Skills',
    'about': 'About',
    'experience': 'Experience',
    'research': 'Research',
    'contact': 'Contact',
    'education': 'Education',
    'certifications': 'Certifications'
  };

  function formatInlineMarkdown(text) {
    if (!text) return '';
    let out = text;

    // 1. Handle markdown section links first: [Text](#section) -> interactive button pill (no URL preview)
    out = out.replace(/\[([^\]]+)\]\((#[^)]+)\)/g, (match, label, href) => {
      const secId = href.replace(/^#+/, '').trim().toLowerCase();
      const displayLabel = label.replace(/^#+/, '').trim();
      return `<button type="button" class="moses-section-link" data-section="${secId}">${displayLabel}</button>`;
    });

    // 2. Handle external web links: [Text](https://...)
    out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, href) => {
      return `<a href="${href.trim()}" target="_blank" rel="noopener noreferrer" class="moses-ext-link">${label}</a>`;
    });

    // 3. Handle standalone hashtags: "#projects" -> clickable interactive button "Projects" (no hashtag, no URL preview)
    out = out.replace(/#([a-zA-Z0-9_-]+)/g, (match, rawSec) => {
      const lower = rawSec.toLowerCase();
      const title = KNOWN_PORTFOLIO_SECTIONS[lower] || (rawSec.charAt(0).toUpperCase() + rawSec.slice(1));
      return `<button type="button" class="moses-section-link" data-section="${lower}">${title}</button>`;
    });

    // 4. Bold, Italic, Inline Code
    out = out
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, (match, codeContent) => {
        if (codeContent.includes('moses-section-link')) return codeContent;
        return `<code class="moses-code">${codeContent}</code>`;
      });

    // 5. Clean up any residual double-border box if code tag wrapped the button
    out = out.replace(/<code[^>]*>\s*(<button[^>]+class="moses-section-link"[^>]*>.*?<\/button>)\s*<\/code>/gi, '$1');

    return out;
  }

  function formatMarkdown(text) {
    if (!text) return '';
    const lines = text.split('\n');
    let out = '';
    let inUl = false;
    let inOl = false;
    let inOlLi = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        if (inUl && !inOl) { out += '</ul>'; inUl = false; }
        continue;
      }

      const bulletMatch = line.match(/^[-*]\s+(.*)/);
      const numMatch = line.match(/^(\d+)\.\s+(.*)/);

      if (numMatch) {
        const itemNum = numMatch[1];
        if (inUl) { out += '</ul>'; inUl = false; }
        if (inOlLi) { out += '</li>'; inOlLi = false; }
        if (!inOl) { out += `<ol start="${itemNum}">`; inOl = true; }
        out += `<li value="${itemNum}">${formatInlineMarkdown(numMatch[2])}`;
        inOlLi = true;
      } else if (bulletMatch) {
        if (inOl) {
          if (!inUl) { out += '<ul class="moses-sublist">'; inUl = true; }
          out += `<li>${formatInlineMarkdown(bulletMatch[1])}</li>`;
        } else {
          if (!inUl) { out += '<ul>'; inUl = true; }
          out += `<li>${formatInlineMarkdown(bulletMatch[1])}</li>`;
        }
      } else {
        if (inUl) { out += '</ul>'; inUl = false; }
        if (inOlLi) { out += '</li>'; inOlLi = false; }
        if (inOl) { out += '</ol>'; inOl = false; }
        out += `<p>${formatInlineMarkdown(line)}</p>`;
      }
    }

    if (inUl) out += '</ul>';
    if (inOlLi) out += '</li>';
    if (inOl) out += '</ol>';

    return out;
  }

  function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
  }

  // ═══════════════════════════════════════════════
  // 10.5 GROUNDED PROACTIVITY SUGGESTION RENDERER
  // ═══════════════════════════════════════════════
  function renderFollowUp(botMsgEl, followUp) {
    if (!followUp || typeof followUp.text !== 'string' || !followUp.text.trim()) return;
    if (botMsgEl.querySelector('.moses-followup-container')) return;

    if (followUp.topic) {
      sessionPresentedTopics.add(followUp.topic);
    }

    const followUpText = followUp.text.trim();
    const container = document.createElement('div');
    container.className = 'moses-followup-container';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'moses-followup-btn';
    btn.setAttribute('aria-label', `Explore follow-up: ${followUpText}`);

    const textSpan = document.createElement('span');
    textSpan.className = 'moses-followup-text';
    textSpan.textContent = followUpText;

    const arrowSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrowSvg.setAttribute('class', 'moses-followup-arrow');
    arrowSvg.setAttribute('viewBox', '0 0 24 24');
    arrowSvg.setAttribute('aria-hidden', 'true');
    arrowSvg.setAttribute('focusable', 'false');
    arrowSvg.setAttribute('tabindex', '-1');

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M5 12h14M12 5l7 7-7 7');
    arrowSvg.appendChild(path);

    btn.appendChild(textSpan);
    btn.appendChild(arrowSvg);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (btn.disabled || btn.classList.contains('clicked')) return;
      btn.disabled = true;
      btn.classList.add('clicked');

      input.value = followUpText;
      handleSend();
    });

    container.appendChild(btn);
    botMsgEl.appendChild(container);
    messages.scrollTop = messages.scrollHeight;
  }

  // ═══════════════════════════════════════════════
  // 11. APPEND MESSAGE HELPER
  // ═══════════════════════════════════════════════
  function appendMsg(content, type, extraClass = '') {
    const el = document.createElement('div');
    el.className = `moses-msg ${type} ${extraClass}`.trim();
    el.innerHTML = content;
    messages.appendChild(el);
    messages.scrollTop = messages.scrollHeight;
    return el;
  }

  // ═══════════════════════════════════════════════
  // 12. PERMANENT UNLOCK CONTROLLER (LAST SECTION: #contact TRIGGER)
  // ═══════════════════════════════════════════════
  const assistantContainer = document.getElementById('moses-local-assistant');
  let hasUnlockedAssistant = false;

  function forceUnlockAssistantNow() {
    if (!assistantContainer) return;
    hasUnlockedAssistant = 'launched';
    assistantContainer.classList.remove('launching');
    assistantContainer.classList.add('launched', 'orbits-active');
  }

  // ─── Spacelike Side-Entry, Rest Hold & Fluid Drop (5.2s) ─────
  function triggerArcLaunch() {
    if (!assistantContainer || hasUnlockedAssistant === 'launched') return;
    hasUnlockedAssistant = 'launched';

    assistantContainer.classList.remove('launching');
    assistantContainer.classList.add('launching');

    // Matches 5.2s spacelike side-entry, rest hold & continuous fluid drop
    setTimeout(() => {
      assistantContainer.classList.remove('launching');
      assistantContainer.classList.add('launched');

      // Wait 1.5s after golden ball has settled before revealing 4 orbits & 4 spherical balls
      setTimeout(() => {
        assistantContainer.classList.add('orbits-active');
      }, 1500);

      // After ball lands, show welcome speech bubble
      setTimeout(playIntroBubbles, 350);
    }, 5200);
  }

  // ─── Intro Speech Bubble Sequence ──────────────────────────────
  let currentIntroBubble = null;

  function showIntroBubble(text, holdMs, onDone) {
    if (currentIntroBubble) {
      currentIntroBubble.remove();
      currentIntroBubble = null;
    }
    const bubble = document.createElement('div');
    bubble.className = 'moses-intro-bubble';

    const spanText = document.createElement('span');
    spanText.className = 'moses-intro-typewriter-text';
    const cursorEl = document.createElement('span');
    cursorEl.className = 'moses-typewriter-cursor';

    bubble.appendChild(spanText);
    bubble.appendChild(cursorEl);

    // Insert before launcher container so it stacks cleanly above it
    const launcherParent = assistantContainer.querySelector('.moses-launcher').parentElement;
    assistantContainer.insertBefore(bubble, launcherParent);

    // Clicking the speech bubble opens the assistant
    bubble.addEventListener('click', (e) => {
      e.stopPropagation();
      togglePanel(true);
    });

    void bubble.offsetWidth; // force reflow before animation
    bubble.classList.add('show');
    currentIntroBubble = bubble;

    let charI = 0;
    function typeIntroChar() {
      if (currentIntroBubble !== bubble) return;
      if (charI <= text.length) {
        spanText.textContent = text.substring(0, charI);
        charI++;
        setTimeout(typeIntroChar, 26);
      } else {
        if (holdMs > 0) {
          setTimeout(() => {
            if (currentIntroBubble === bubble) {
              bubble.classList.remove('show');
              bubble.classList.add('hide');
              bubble.addEventListener('animationend', () => {
                if (currentIntroBubble === bubble) currentIntroBubble = null;
                bubble.remove();
                if (onDone) onDone();
              }, { once: true });
            }
          }, holdMs);
        } else if (onDone) {
          onDone();
        }
      }
    }

    typeIntroChar();
  }

  function playIntroBubbles() {
    showIntroBubble("Hello there, I'm MIRA", 2300, () => {
      setTimeout(() => {
        showIntroBubble("I can help you explore Moses's portfolio", 0, null);
      }, 250);
    });
  }

  function checkScrollVisibility() {
    if (!assistantContainer || hasUnlockedAssistant) return;

    // Guard 1: Only check when user is on the main homepage view
    const homeView = document.getElementById('homeView');
    if (homeView && homeView.classList.contains('is-hidden')) return;

    // Guard 2: The user MUST have scrolled significantly down the page (> 2200px)
    // Strictly prevents any premature or false trigger near the top of the page on load
    const currentY = window.scrollY || window.pageYOffset || 0;
    if (currentY < 2200) return;

    const scrollBottom = currentY + window.innerHeight;
    const docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    const contactSection = document.getElementById('contact');
    const footer = document.querySelector('footer');

    let nearBottom = false;

    // Require contactSection to actually exist, be rendered in layout, and have height
    if (contactSection && contactSection.offsetParent !== null) {
      const rect = contactSection.getBoundingClientRect();
      if (rect.height > 0 && rect.top <= window.innerHeight * 0.75 && rect.bottom >= 0) {
        nearBottom = true;
      }
    }

    if (!nearBottom && footer && footer.offsetParent !== null) {
      const fRect = footer.getBoundingClientRect();
      if (fRect.height > 0 && fRect.top <= window.innerHeight) {
        nearBottom = true;
      }
    }

    if (!nearBottom && (docHeight - scrollBottom) <= 350 && docHeight > 4000) {
      nearBottom = true;
    }

    if (nearBottom) {
      hasUnlockedAssistant = true;
      window.removeEventListener('scroll', handleScrollVisibility);
      // Wait 7 seconds after user reaches bottom/contact area before launching
      setTimeout(() => {
        triggerArcLaunch();
      }, 7000);
    }
  }

  let scrollTicking = false;
  function handleScrollVisibility() {
    if (!scrollTicking) {
      window.requestAnimationFrame(() => {
        checkScrollVisibility();
        scrollTicking = false;
      });
      scrollTicking = true;
    }
  }

  window.addEventListener('scroll', handleScrollVisibility, { passive: true });

  // IntersectionObserver for 100% reliable trigger on modern browsers
  if ('IntersectionObserver' in window) {
    const unlockObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const homeView = document.getElementById('homeView');
        const isHomeVisible = !homeView || !homeView.classList.contains('is-hidden');
        const currentY = window.scrollY || window.pageYOffset || 0;

        // Strict guard: Only unlock if element is genuinely intersecting AND user has scrolled deeply on homepage
        if (entry.isIntersecting && !hasUnlockedAssistant && isHomeVisible && currentY > 2200) {
          hasUnlockedAssistant = true;
          unlockObserver.disconnect();
          window.removeEventListener('scroll', handleScrollVisibility);
          // Wait 7 seconds after user reaches bottom/contact area before launching
          setTimeout(() => {
            triggerArcLaunch();
          }, 7000);
        }
      });
    }, { threshold: 0.15 });

    const contactEl = document.getElementById('contact');
    const footerEl = document.querySelector('footer');
    if (contactEl) unlockObserver.observe(contactEl);
    if (footerEl) unlockObserver.observe(footerEl);
  }

  // Initial check on load
  checkScrollVisibility();

  // ═══════════════════════════════════════════════
  // MIRA INTELLIGENCE 3D PARAMETRIC TOPOLOGICAL WIREFRAME CORE
  // ═══════════════════════════════════════════════
  (function initMiraHeaderNeuralCanvas() {
    const canvas = document.getElementById('miraHeaderCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    let W = 430, H = 110;
    let t = 0;
    let isTyping = false;
    let currentSpeedFactor = 1.0;
    let launchPulse = 0.0;
    let launchOpenTime = 0;
    let currentState = false; // 'thinking' | 'executing' | false

    // State Weight Interpolation (Smooth continuous crossfade)
    let wIdle = 1.0;
    let wTyping = 0.0;
    let wThinking = 0.0;
    let wExecuting = 0.0;

    // Mesh Resolution
    const LAT_COUNT = 22; // Latitude isolines
    const LON_COUNT = 36; // Longitude meridians

    // State Color Palettes
    // 1. Idle: Electric Cyan
    const PALETTE_IDLE = {
      primary: [0, 242, 254],
      secondary: [34, 211, 238],
      deep: [12, 74, 110],
      highlight: [240, 253, 250]
    };

    // 2. Typing: Vibrant Neon Orange
    const PALETTE_TYPING = {
      primary: [255, 138, 0],
      secondary: [251, 146, 60],
      deep: [154, 52, 18],
      highlight: [254, 243, 199]
    };

    // 3. Thinking: Luminous Crimson Red
    const PALETTE_THINKING = {
      primary: [239, 68, 68],
      secondary: [248, 113, 113],
      deep: [136, 19, 55],
      highlight: [254, 226, 226]
    };

    // 4. Executing: Electric Emerald Green
    const PALETTE_EXECUTING = {
      primary: [16, 185, 129],
      secondary: [52, 211, 153],
      deep: [6, 78, 59],
      highlight: [209, 250, 229]
    };

    function rgba(c, a) {
      return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
    }

    function blendStateColors(key) {
      const c1 = PALETTE_IDLE[key];
      const c2 = PALETTE_TYPING[key];
      const c3 = PALETTE_THINKING[key];
      const c4 = PALETTE_EXECUTING[key];
      return [
        Math.round(c1[0] * wIdle + c2[0] * wTyping + c3[0] * wThinking + c4[0] * wExecuting),
        Math.round(c1[1] * wIdle + c2[1] * wTyping + c3[1] * wThinking + c4[1] * wExecuting),
        Math.round(c1[2] * wIdle + c2[2] * wTyping + c3[2] * wThinking + c4[2] * wExecuting)
      ];
    }

    function lerpColor(c1, c2, ratio) {
      const r = Math.max(0, Math.min(1, ratio));
      return [
        Math.round(c1[0] + (c2[0] - c1[0]) * r),
        Math.round(c1[1] + (c2[1] - c1[1]) * r),
        Math.round(c1[2] + (c2[2] - c1[2]) * r)
      ];
    }

    let lastActivityTime = performance.now();
    let wDormant = 0.0; // 0.0 (active standard sphere) -> 1.0 (slower, stretched dormant resonance)
    const ghostHistory = [];
    const MAX_GHOST_HISTORY = 10;

    window.miraRegisterActivity = function () {
      lastActivityTime = performance.now();
    };

    window.miraSetThinkingState = function (state) {
      currentState = state;
      lastActivityTime = performance.now();
    };
    window.miraSetTyping = function (val) {
      isTyping = val;
      if (val) lastActivityTime = performance.now();
    };

    let isCanvasRunning = false;
    let canvasRafId = null;

    window.miraStartCanvas = function () {
      if (!isCanvasRunning) {
        isCanvasRunning = true;
        if (window.miraResizeCanvas) window.miraResizeCanvas();
        if (!canvasRafId) {
          canvasRafId = requestAnimationFrame(draw);
        }
      }
    };

    window.miraStopCanvas = function () {
      isCanvasRunning = false;
      if (canvasRafId) {
        cancelAnimationFrame(canvasRafId);
        canvasRafId = null;
      }
    };

    window.miraTriggerLaunchSpin = function () {
      if (window.miraStartCanvas) window.miraStartCanvas();
      launchPulse = 1.0;
      launchOpenTime = performance.now();
      lastActivityTime = performance.now() + 5600; // start 7s countdown after entrance sequence settles
    };

    window.miraResetCanvas = function () {
      launchOpenTime = 0;
      wDormant = 0.0;
      ghostHistory.length = 0;
    };

    function resizeCanvas() {
      const parent = canvas.parentElement;
      W = (parent && parent.clientWidth) || 430;
      H = (parent && parent.clientHeight) || 110;
      if (W < 50) W = 430;
      if (H < 20) H = 110;
      canvas.width = W * DPR;
      canvas.height = H * DPR;
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    window.miraResizeCanvas = resizeCanvas;
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Dynamic grid vertices container [LAT_COUNT][LON_COUNT]
    const grid = [];
    for (let i = 0; i < LAT_COUNT; i++) {
      grid[i] = [];
      for (let j = 0; j < LON_COUNT; j++) {
        grid[i][j] = {
          x: 0, y: 0, z: 0,
          projX: 0, projY: 0,
          depth: 0, scale: 1
        };
      }
    }

    // Ambient floating background particles
    const N_BG = 20;
    const bgParticles = [];
    for (let i = 0; i < N_BG; i++) {
      bgParticles.push({
        x: Math.random() * (W || 430),
        y: Math.random() * (H || 110),
        vx: (Math.random() - 0.5) * 0.15,
        vy: (Math.random() - 0.5) * 0.15,
        r: Math.random() * 1.2 + 0.6,
        phase: Math.random() * Math.PI * 2
      });
    }

    let rotY = 0;
    let rotX = 0.22;
    let rotZ = 0.08;

    function draw() {
      // 1. Calculate Target State Weights (Priority: Executing > Thinking > Typing > Idle)
      const targetExecuting = (currentState === 'executing') ? 1.0 : 0.0;
      const targetThinking = (currentState === 'thinking' && !targetExecuting) ? 1.0 : 0.0;
      const targetTyping = (isTyping && !targetExecuting && !targetThinking) ? 1.0 : 0.0;
      const targetIdle = (targetExecuting === 0 && targetThinking === 0 && targetTyping === 0) ? 1.0 : 0.0;

      // Smooth continuous exponential crossfade between states (~350ms transition)
      const LERP_RATE = 0.055;
      wIdle += (targetIdle - wIdle) * LERP_RATE;
      wTyping += (targetTyping - wTyping) * LERP_RATE;
      wThinking += (targetThinking - wThinking) * LERP_RATE;
      wExecuting += (targetExecuting - wExecuting) * LERP_RATE;

      // Smooth greeting illumination pulse
      if (launchPulse > 0) {
        const elapsed = (performance.now() - launchOpenTime) / 1000;
        if (elapsed < 0.6) {
          launchPulse = 1.0;
        } else if (elapsed < 3.2) {
          const progress = (elapsed - 0.6) / 2.6;
          launchPulse = 0.5 * (1 + Math.cos(progress * Math.PI));
        } else {
          launchPulse = 0;
        }
      }

      // ─── CINEMATIC ENTRANCE ZOOM & CHOREOGRAPHY (BOUNDING SQUASH & RELEASE) ───
      let entryScale = 1.0;
      let entryOpacity = 1.0;
      let entrySpinBonus = 0.0;
      let motionFactor = 1.0;
      let rippleElapsed = 0;

      if (launchOpenTime > 0) {
        const elapsed = performance.now() - launchOpenTime;
        const DELAY = 60; // ms initial delay
        const FLIGHT_TIME = 450; // ms descent swoop to touch down
        const TOUCHDOWN_TIME = DELAY + FLIGHT_TIME;
        const BOUNCE_DURATION = 320; // ms bounding impact
        const STILL_DURATION = 150; // ms brief settle hold

        if (elapsed < DELAY) {
          entryOpacity = 0.0;
          entryScale = 2.8;
          motionFactor = 0.0;
        } else if (elapsed < TOUCHDOWN_TIME) {
          // 1. Swooping flight approach: smooth descent from scale 2.8 down to 1.0 at contact
          const flightP = (elapsed - DELAY) / FLIGHT_TIME;
          entryOpacity = Math.min(1.0, flightP / 0.22);
          entryScale = 1.0 + 1.8 * Math.pow(1 - flightP, 1.7);
          entrySpinBonus = Math.max(0, 1 - flightP) * 0.024;
          motionFactor = 0.0;
        } else if (elapsed < TOUCHDOWN_TIME + BOUNCE_DURATION) {
          // 2. Bounding Touchdown Effect (Shrink upon landing, then release outwards with ripple)
          const impactElapsed = elapsed - TOUCHDOWN_TIME;
          rippleElapsed = impactElapsed;
          const bProg = impactElapsed / BOUNCE_DURATION;

          // Water impact bounce curve:
          // Quick impact squash/shrink (0 -> ~110ms) down to scale ~0.80,
          // followed by elastic rebound release (~110ms -> 300ms) up to scale ~1.06 in sync with ripple,
          // then soft harmonic damping settling to 1.0
          const bounceOscillation = -Math.sin(bProg * Math.PI * 2.6) * Math.exp(-bProg * 3.8);
          entryScale = 1.0 + 0.22 * bounceOscillation;
          entryOpacity = 1.0;
          entrySpinBonus = 0.0;
          motionFactor = 0.0;
        } else if (elapsed < TOUCHDOWN_TIME + BOUNCE_DURATION + STILL_DURATION) {
          // 3. Resting still hold
          entryScale = 1.0;
          entryOpacity = 1.0;
          entrySpinBonus = 0.0;
          motionFactor = 0.0;
          rippleElapsed = elapsed - TOUCHDOWN_TIME;
        } else {
          // 4. Awakening to continuous active motion
          entryScale = 1.0;
          entryOpacity = 1.0;
          entrySpinBonus = 0.0;
          motionFactor = Math.min(1.0, (elapsed - (TOUCHDOWN_TIME + BOUNCE_DURATION + STILL_DURATION)) / 650);
          rippleElapsed = elapsed - TOUCHDOWN_TIME;
        }
      } else {
        // If panel is not open, keep figure hidden
        entryOpacity = 0.0;
        motionFactor = 0.0;
      }

      // If hidden during initial wait, clear canvas and continue loop
      if (entryOpacity < 0.001) {
        ctx.clearRect(0, 0, W, H);
        requestAnimationFrame(draw);
        return;
      }

      // ─── SMART ACTIVITY & 7-SECOND INACTIVITY DORMANT CONTEMPLATION ───
      const IDLE_TIMEOUT = 7000; // 7 seconds of inactivity
      const now = performance.now();
      const isActivelyBusy = (currentState === 'thinking' || currentState === 'executing' || isTyping);
      if (isActivelyBusy) {
        lastActivityTime = now;
      }

      const idleDuration = now - lastActivityTime;
      const targetDormant = (idleDuration > IDLE_TIMEOUT && !isActivelyBusy && motionFactor >= 0.99) ? 1.0 : 0.0;

      // Smooth continuous organic transition (~650ms ease)
      const DORMANT_LERP = targetDormant > wDormant ? 0.025 : 0.065;
      wDormant += (targetDormant - wDormant) * DORMANT_LERP;

      // Inactivity speeds: Slow down movements to a meditative calm 0.45x when dormant
      const dormantSpeedFactor = 1.0 - 0.55 * wDormant;
      const targetSpeed = (1.0 * wIdle + 2.2 * wTyping + 3.4 * wThinking + 3.8 * wExecuting + launchPulse * 0.25) * dormantSpeedFactor;
      currentSpeedFactor += (targetSpeed - currentSpeedFactor) * 0.08;

      // Compound gyroscopic rotation with entrance spin surge and motionFactor
      t += (0.014 * motionFactor + entrySpinBonus) * currentSpeedFactor;
      rotY += (0.0075 * motionFactor + entrySpinBonus) * currentSpeedFactor;
      rotX = 0.24 + Math.sin(t * 0.35) * 0.14 * motionFactor;
      rotZ = Math.cos(t * 0.28) * 0.10 * motionFactor;

      ctx.clearRect(0, 0, W, H);

      // Stretches outwards smoothly as it enters dormant contemplation state
      const stretchRadial = 1.0 + 0.22 * wDormant;
      const baseR = Math.min(W * 0.21, H * 0.40, 43);
      const effectiveR = baseR * entryScale * stretchRadial;
      const cx = W / 2;
      const cy = H / 2;
      const focalLength = 170;

      // Interpolate full color palette across 4 states
      const primaryColor = blendStateColors('primary');
      const secondaryColor = blendStateColors('secondary');
      const deepColor = blendStateColors('deep');
      const highlightColor = blendStateColors('highlight');
      const brightnessBoost = 1.0 + wTyping * 0.25 + wThinking * 0.30 + wExecuting * 0.40 + launchPulse * 0.28;

      // ──────────────────────────────────────────────
      // 1. AMBIENT BACKGROUND PARTICLES
      // ──────────────────────────────────────────────
      for (let i = 0; i < bgParticles.length; i++) {
        const p = bgParticles[i];
        p.x += p.vx * currentSpeedFactor * motionFactor;
        p.y += p.vy * currentSpeedFactor * motionFactor;

        if (p.x < 0) p.x = W;
        if (p.x > W) p.x = 0;
        if (p.y < 0) p.y = H;
        if (p.y > H) p.y = 0;

        const pulse = 0.6 + 0.4 * Math.sin(t * 0.8 + p.phase);
        ctx.fillStyle = rgba(primaryColor, 0.18 * pulse * brightnessBoost * entryOpacity);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ──────────────────────────────────────────────
      // 2. COMPUTE 3D TOPOLOGICAL MESH WITH STATE-SPECIFIC WAVE PATTERNS
      // ──────────────────────────────────────────────
      const cosY = Math.cos(rotY), sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      const cosZ = Math.cos(rotZ), sinZ = Math.sin(rotZ);

      // Precessing energy vortex center coordinates on sphere
      const vorCX = Math.cos(t * 0.42) * 0.70;
      const vorCY = Math.sin(t * 0.30) * 0.45;
      const vorCZ = Math.sin(t * 0.42) * 0.70;

      // Organic fluid bounce ripple wave parameter (soft oceanic impact)
      let meshRippleAmp = 0;
      let meshWaveFront = 0;
      if (rippleElapsed > 0 && rippleElapsed < 2200) {
        const mProg = rippleElapsed / 2200;
        // Peak ripple wave emerges right as the ball releases from its compression
        const attack = Math.sin(Math.min(1.0, mProg / 0.14) * Math.PI * 0.5);
        const decay = Math.pow(1 - mProg, 1.9);
        meshRippleAmp = attack * decay * 0.13;
        meshWaveFront = mProg * 4.8;
      }

      // Outward anisotropic stretch factors when dormant
      const stretchX = 1.0 + 0.14 * wDormant;
      const stretchY = 1.0 + 0.04 * wDormant;
      const stretchZ = 1.0 + 0.14 * wDormant;

      for (let i = 0; i < LAT_COUNT; i++) {
        const latAngle = (i / (LAT_COUNT - 1)) * Math.PI;
        const sinLat = Math.sin(latAngle);
        const cosLat = Math.cos(latAngle);

        for (let j = 0; j < LON_COUNT; j++) {
          const lonAngle = (j / LON_COUNT) * Math.PI * 2;
          const sinLon = Math.sin(lonAngle);
          const cosLon = Math.cos(lonAngle);

          // Base unit sphere coordinates
          const origX = sinLat * cosLon;
          const origY = cosLat;
          const origZ = sinLat * sinLon;

          // Distinct wave pattern for each state:
          // Pattern A (Idle): Smooth rolling fluid harmonics
          const waveIdle = (Math.sin(origX * 3.2 + origY * 2.5 + t * 1.5) * 0.085 + Math.cos(origY * 3.0 - origZ * 2.8 - t * 1.2) * 0.065) * motionFactor;

          // Pattern B (Typing - Orange): Fast interactive synaptic micro-flutter ripples
          const waveTyping = (Math.sin(origX * 5.8 + origY * 4.2 + t * 2.8) * 0.10 + Math.cos(origZ * 5.0 - origX * 3.5 - t * 2.5) * 0.08) * motionFactor;

          // Pattern C (Thinking - Red): Deep, rhythmic cranial breathing pulse + expanded vortex depression
          const thinkPulse = Math.sin(t * 2.2) * 0.06 * motionFactor;
          const waveThinking = (Math.sin(origX * 2.6 + origZ * 2.4 + t * 1.0) * 0.11 + thinkPulse) * motionFactor;

          // Pattern D (Executing - Green): High-energy quantum surge wave harmonics
          const waveExecuting = (Math.sin(origX * 4.5 + origY * 4.5 + t * 3.4) * 0.12 + Math.cos(origY * 4.0 - origZ * 3.8 - t * 3.0) * 0.09) * motionFactor;

          // Calm meditative dormant breathing wave
          const waveDormant = (Math.sin(origX * 2.2 + origZ * 2.0 + t * 0.8) * 0.10 + Math.cos(origY * 2.5 - t * 0.6) * 0.07) * wDormant * motionFactor;

          // Fluid mesh bounce ripple traversing sphere
          let meshRipple = 0;
          if (meshRippleAmp > 0.0005) {
            const distFromEq = Math.abs(origY);
            const wDiff = distFromEq * 2.3 - meshWaveFront;
            meshRipple = Math.sin(wDiff * 7.0) * Math.exp(-wDiff * wDiff * 3.4) * meshRippleAmp;
          }

          // Smoothly blend wave displacements according to state weights
          const blendedWave = waveIdle * wIdle + waveTyping * wTyping + waveThinking * wThinking + waveExecuting * wExecuting;

          // Swirling vortex depression & state-modulated concentric ripples
          const dx = origX - vorCX;
          const dy = origY - vorCY;
          const dz = origZ - vorCZ;
          const distToVortex = Math.sqrt(dx * dx + dy * dy + dz * dz);

          const vortexDepthScale = 0.22 * wIdle + 0.18 * wTyping + 0.36 * wThinking + 0.28 * wExecuting;
          const vortexRippleFreq = 16.0 * wIdle + 22.0 * wTyping + 12.0 * wThinking + 24.0 * wExecuting;
          const vortexRippleSpeed = 3.2 * wIdle + 4.6 * wTyping + 2.2 * wThinking + 5.2 * wExecuting;

          const vortexRipple = Math.cos(distToVortex * vortexRippleFreq - t * vortexRippleSpeed);
          const vortexStrength = Math.exp(-(distToVortex * distToVortex) / 0.38);
          const vortexDisplacement = -vortexDepthScale * vortexStrength * (1.0 + 0.35 * vortexRipple);

          // Net radial displacement with internal bounce ripple and dormant wave
          const netR = effectiveR * (1.0 + blendedWave + vortexDisplacement + meshRipple + waveDormant);

          // Scaled 3D position with outward stretch
          const x0 = origX * netR * stretchX;
          const y0 = origY * netR * stretchY;
          const z0 = origZ * netR * stretchZ;

          // 3D Rotation (Y -> X -> Z)
          let x1 = x0 * cosY - z0 * sinY;
          let z1 = x0 * sinY + z0 * cosY;

          let y1 = y0 * cosX - z1 * sinX;
          let z2 = y0 * sinX + z1 * cosX;

          let x2 = x1 * cosZ - y1 * sinZ;
          let y2 = x1 * sinZ + y1 * cosZ;

          // Perspective Projection
          const scale = focalLength / (focalLength + z2 * 0.85);
          const projX = cx + x2 * scale;
          const projY = cy + y2 * scale;
          const depth = (z2 / effectiveR + 1) / 2; // 0 (back) to 1 (front)

          const vert = grid[i][j];
          vert.x = x2;
          vert.y = y2;
          vert.z = z2;
          vert.projX = projX;
          vert.projY = projY;
          vert.depth = Math.max(0, Math.min(1, depth));
          vert.scale = scale;
          vert.vortexFactor = vortexStrength;
        }
      }

      // Record snapshot for path ghost echo trail in default resting and active modes
      if (motionFactor > 0.05 && entryOpacity > 0.2) {
        const snapshot = [];
        for (let i = 0; i < LAT_COUNT; i++) {
          snapshot[i] = [];
          for (let j = 0; j < LON_COUNT; j++) {
            const v = grid[i][j];
            snapshot[i][j] = {
              projX: v.projX,
              projY: v.projY,
              depth: v.depth,
              vortexFactor: v.vortexFactor
            };
          }
        }
        ghostHistory.push(snapshot);
        if (ghostHistory.length > MAX_GHOST_HISTORY) {
          ghostHistory.shift();
        }
      } else {
        ghostHistory.length = 0;
      }

      // ──────────────────────────────────────────────
      // 3. DRAW VOLUMETRIC QUANTUM CORE GLOW & OCEANIC SURFACE RIPPLE RINGS
      // ──────────────────────────────────────────────
      const coreR = effectiveR * (1.30 + 0.15 * wDormant);
      const coreGrad = ctx.createRadialGradient(cx, cy, effectiveR * 0.15, cx, cy, coreR);
      coreGrad.addColorStop(0, rgba(primaryColor, 0.15 * brightnessBoost * entryOpacity));
      coreGrad.addColorStop(0.5, rgba(deepColor, 0.07 * brightnessBoost * entryOpacity));
      coreGrad.addColorStop(1, rgba(primaryColor, 0));
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Draw concentric oceanic surface ripples in sync with the bounding release
      if (rippleElapsed > 0 && rippleElapsed < 2200) {
        const rProg = rippleElapsed / 2200;
        for (let ring = 0; ring < 2; ring++) {
          const ringDelay = ring * 0.12;
          if (rProg > ringDelay) {
            const pRing = (rProg - ringDelay) / (1 - ringDelay);
            const ringRadius = baseR * (0.8 + pRing * 2.8);
            const ringAlpha = Math.sin(pRing * Math.PI) * Math.pow(1 - pRing, 1.4) * 0.45 * entryOpacity;
            if (ringAlpha > 0.005) {
              ctx.strokeStyle = rgba(primaryColor, ringAlpha);
              ctx.lineWidth = Math.max(0.6, (1.8 * (1 - pRing)) * DPR * 0.7);
              ctx.beginPath();
              ctx.ellipse(cx, cy + baseR * 0.35, ringRadius, ringRadius * 0.42, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }
      }

      // ──────────────────────────────────────────────
      // 4A. DRAW ETHEREAL PATH GHOST TRAIL (DEFAULT RESTING & MORPHING ECHO)
      // ──────────────────────────────────────────────
      if (ghostHistory.length >= 4) {
        const ghostIndices = [
          Math.max(0, ghostHistory.length - 8),
          Math.max(0, ghostHistory.length - 4)
        ];

        ghostIndices.forEach((idx, gStep) => {
          const gGrid = ghostHistory[idx];
          if (!gGrid) return;
          const ghostFade = (gStep === 0 ? 0.08 : 0.14) * entryOpacity * (0.85 + 0.35 * wIdle);

          // Ghost Latitude Rings
          for (let i = 1; i < LAT_COUNT - 1; i += 2) {
            for (let j = 0; j < LON_COUNT; j++) {
              const nextJ = (j + 1) % LON_COUNT;
              const p1 = gGrid[i][j];
              const p2 = gGrid[i][nextJ];
              if (!p1 || !p2) continue;

              const avgDepth = (p1.depth + p2.depth) / 2;
              const alpha = Math.pow(avgDepth, 1.45) * ghostFade;
              if (alpha < 0.005) continue;

              ctx.strokeStyle = rgba(primaryColor, alpha);
              ctx.lineWidth = Math.max(0.35, 0.45 * DPR * 0.65);
              ctx.beginPath();
              ctx.moveTo(p1.projX, p1.projY);
              ctx.lineTo(p2.projX, p2.projY);
              ctx.stroke();
            }
          }

          // Ghost Longitude Rings
          for (let j = 0; j < LON_COUNT; j += 2) {
            for (let i = 0; i < LAT_COUNT - 1; i++) {
              const p1 = gGrid[i][j];
              const p2 = gGrid[i + 1][j];
              if (!p1 || !p2) continue;

              const avgDepth = (p1.depth + p2.depth) / 2;
              const alpha = Math.pow(avgDepth, 1.45) * ghostFade;
              if (alpha < 0.005) continue;

              ctx.strokeStyle = rgba(secondaryColor, alpha);
              ctx.lineWidth = Math.max(0.35, 0.45 * DPR * 0.65);
              ctx.beginPath();
              ctx.moveTo(p1.projX, p1.projY);
              ctx.lineTo(p2.projX, p2.projY);
              ctx.stroke();
            }
          }
        });
      }

      // ──────────────────────────────────────────────
      // 4B. DRAW 3D TOPOLOGICAL WIREFRAME ISOLINES
      // ──────────────────────────────────────────────
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Pass A: Latitude Rings (Parallels)
      for (let i = 1; i < LAT_COUNT - 1; i++) {
        for (let j = 0; j < LON_COUNT; j++) {
          const nextJ = (j + 1) % LON_COUNT;
          const p1 = grid[i][j];
          const p2 = grid[i][nextJ];

          const avgDepth = (p1.depth + p2.depth) / 2;
          const avgVortex = (p1.vortexFactor + p2.vortexFactor) / 2;

          let alpha = Math.pow(avgDepth, 1.45) * 0.72 + 0.08;
          if (avgVortex > 0.35) alpha = Math.min(1.0, alpha + avgVortex * 0.45);
          alpha = Math.min(1.0, alpha * brightnessBoost * entryOpacity);

          const lineColor = avgVortex > 0.4 ? lerpColor(primaryColor, highlightColor, avgVortex * 0.6) : (avgDepth > 0.5 ? primaryColor : secondaryColor);

          ctx.strokeStyle = rgba(lineColor, alpha);
          ctx.lineWidth = Math.max(0.45, (0.45 + avgDepth * 0.85 + avgVortex * 0.6) * DPR * 0.70);

          ctx.beginPath();
          ctx.moveTo(p1.projX, p1.projY);
          ctx.lineTo(p2.projX, p2.projY);
          ctx.stroke();
        }
      }

      // Pass B: Longitude Rings (Meridians)
      for (let j = 0; j < LON_COUNT; j++) {
        for (let i = 0; i < LAT_COUNT - 1; i++) {
          const p1 = grid[i][j];
          const p2 = grid[i + 1][j];

          const avgDepth = (p1.depth + p2.depth) / 2;
          const avgVortex = (p1.vortexFactor + p2.vortexFactor) / 2;

          let alpha = Math.pow(avgDepth, 1.45) * 0.68 + 0.08;
          if (avgVortex > 0.35) alpha = Math.min(1.0, alpha + avgVortex * 0.45);
          alpha = Math.min(1.0, alpha * brightnessBoost * entryOpacity);

          const lineColor = avgVortex > 0.4 ? lerpColor(primaryColor, highlightColor, avgVortex * 0.6) : (avgDepth > 0.5 ? primaryColor : secondaryColor);

          ctx.strokeStyle = rgba(lineColor, alpha);
          ctx.lineWidth = Math.max(0.45, (0.45 + avgDepth * 0.85 + avgVortex * 0.6) * DPR * 0.70);

          ctx.beginPath();
          ctx.moveTo(p1.projX, p1.projY);
          ctx.lineTo(p2.projX, p2.projY);
          ctx.stroke();
        }
      }

      // ──────────────────────────────────────────────
      // 5. DRAW FRONT-FACING VERTEX SPARKS & VORTEX CONTOURS
      // ──────────────────────────────────────────────
      for (let i = 2; i < LAT_COUNT - 2; i += 2) {
        for (let j = 0; j < LON_COUNT; j += 2) {
          const p = grid[i][j];
          if (p.depth > 0.52 || p.vortexFactor > 0.30) {
            const nodeAlpha = Math.min(1.0, ((p.depth - 0.5) * 1.6 + p.vortexFactor * 0.5) * brightnessBoost * entryOpacity);
            const nodeR = (1.1 + p.vortexFactor * 1.4) * p.scale;

            ctx.fillStyle = rgba(highlightColor, nodeAlpha * 0.9);
            ctx.beginPath();
            ctx.arc(p.projX, p.projY, nodeR, 0, Math.PI * 2);
            ctx.fill();

            // Specular glint
            if (p.depth > 0.75) {
              ctx.fillStyle = rgba(primaryColor, nodeAlpha * 0.5);
              ctx.beginPath();
              ctx.arc(p.projX, p.projY, nodeR * 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }

      if (isCanvasRunning) {
        canvasRafId = requestAnimationFrame(draw);
      } else {
        canvasRafId = null;
      }
    }

    // 0% Idle GPU/CPU: Canvas does not run until panel is opened or launch pulse triggers
  })();

  const inputEl = document.getElementById('mosesInput');
  const composerWrap = document.querySelector('.moses-composer-wrap');
  let typingTimer = null;
  let lastKeystrokeTime = 0;

  function setTypingVisuals(active) {
    if (composerWrap) {
      if (active) composerWrap.classList.add('active-typing');
      else composerWrap.classList.remove('active-typing');
    }
  }

  if (panel) {
    panel.addEventListener('pointerdown', () => {
      if (window.miraRegisterActivity) window.miraRegisterActivity();
    });
    panel.addEventListener('keydown', () => {
      if (window.miraRegisterActivity) window.miraRegisterActivity();
    });
  }

  if (inputEl) {
    inputEl.addEventListener('input', () => {
      const now = performance.now();
      const dt = lastKeystrokeTime > 0 ? (now - lastKeystrokeTime) : 300;
      lastKeystrokeTime = now;

      if (window.miraRegisterActivity) window.miraRegisterActivity();

      // Calculate keystroke velocity (gentle subtle luminescence & slight breathing acceleration)
      const velocity = dt > 0 ? Math.min(1.22, Math.max(1.0, 1 + 50 / (dt + 250))) : 1.05;
      if (window.miraSetTypingVelocity) window.miraSetTypingVelocity(velocity);
      if (window.miraSetTyping) window.miraSetTyping(true);

      setTypingVisuals(true);

      if (typingTimer) clearTimeout(typingTimer);
      typingTimer = setTimeout(() => {
        if (window.miraSetTyping) window.miraSetTyping(false);
        if (window.miraSetTypingVelocity) window.miraSetTypingVelocity(1.0);
        setTypingVisuals(false);
      }, 1100);
    });

    inputEl.addEventListener('focus', () => {
      if (window.miraRegisterActivity) window.miraRegisterActivity();
      if (inputEl.value.trim().length > 0) setTypingVisuals(true);
    });

    inputEl.addEventListener('blur', () => {
      if (window.miraSetTyping) window.miraSetTyping(false);
      if (window.miraSetTypingVelocity) window.miraSetTypingVelocity(1.0);
      setTypingVisuals(false);
    });

    if (form) {
      form.addEventListener('submit', () => {
        if (window.miraRegisterActivity) window.miraRegisterActivity();
        if (window.miraSetTyping) window.miraSetTyping(false);
        if (window.miraSetTypingVelocity) window.miraSetTypingVelocity(1.0);
        setTypingVisuals(false);
      });
    }
  }

  // Global helper for opening MIRA assistant directly
  window.openMosesChat = function (queryText) {
    forceUnlockAssistantNow();
    togglePanel(true);
    if (queryText && typeof queryText === 'string') {
      setTimeout(() => {
        const inp = document.getElementById('mosesInput');
        if (inp) {
          inp.value = queryText;
          inp.focus();
        }
      }, 280);
    }
  };

  // Global helper for portfolio contextual prompt chips
  window.miraAsk = function (queryText) {
    if (!queryText || typeof queryText !== 'string') return;
    forceUnlockAssistantNow();
    togglePanel(true);
    setTimeout(() => {
      const inp = document.getElementById('mosesInput');
      if (inp) {
        inp.value = queryText;
        inp.focus();
        setTimeout(() => {
          handleSend();
        }, 220);
      }
    }, 280);
  };
  window.openMosesAssistantWithQuery = window.miraAsk;
})();

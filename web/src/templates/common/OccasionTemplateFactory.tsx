import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import type { TemplateData } from '../adapter';
import { useCelebrationState } from './useMasterWeddingState';
import {
  OccasionBodySections,
  type OccasionLayoutVariant,
} from './OccasionCommonSections';
import {
  BirthdaySceneBackdrop,
  InteractiveBeatPadStage,
  InteractiveBirthdayCake,
  PoppableBalloonsStage,
  type BirthdayThemeVariant,
} from './BirthdayInteractiveWidgets';
import { GateTheme } from './ThemedGateScreen';
import {
  AmbientCelebrationParticles,
  CelebrationTiltCard3D,
  OccasionCrestSvg,
  OccasionGate3D,
  type OccasionCrestKind,
  type OccasionGateStyle,
  type OccasionParticleMood,
} from './OccasionStagePrimitives';
import { OCCASION_HERO_IMAGES, getOccasionSampleData, normalizeOccasionKey } from '@invitehub/shared';
import './occasionStage.css';

export interface ThemedPresetPalette {
  bg: string;
  surface: string;
  card: string;
  ink: string;
  muted: string;
  accent: string;
  accent2: string;
  border: string;
  btnBg: string;
  btnInk: string;
  glass?: string;
  hairline?: string;
  badgeBg?: string;
  badgeInk?: string;
}

const PRESET_CSS_PALETTES: Record<string, ThemedPresetPalette> = {
  // Birthday
  'champagne-noir': {
    bg: '#120d1b',
    surface: '#1d152b',
    card: 'rgba(30, 22, 46, 0.88)',
    ink: '#fffaf0',
    muted: '#d8cee8',
    accent: '#f5c451',
    accent2: '#f97316',
    border: 'rgba(245, 196, 81, 0.35)',
    btnBg: 'linear-gradient(135deg, #f5c451 0%, #d4962a 100%)',
    btnInk: '#170f21',
  },
  'cyber-arcade': {
    bg: '#090318',
    surface: '#140832',
    card: 'rgba(18, 9, 44, 0.90)',
    ink: '#f8fafc',
    muted: '#e0aaff',
    accent: '#f72585',
    accent2: '#4cc9f0',
    border: 'rgba(76, 201, 240, 0.42)',
    btnBg: 'linear-gradient(135deg, #f72585 0%, #7209b7 50%, #4cc9f0 100%)',
    btnInk: '#ffffff',
  },
  'fairy-twilight': {
    bg: '#fdf4ff',
    surface: '#f5e8ff',
    card: 'rgba(255, 255, 255, 0.92)',
    ink: '#3b0764',
    muted: '#6b21a8',
    accent: '#db2777',
    accent2: '#9333ea',
    border: 'rgba(219, 39, 119, 0.30)',
    btnBg: 'linear-gradient(135deg, #db2777 0%, #9333ea 100%)',
    btnInk: '#ffffff',
    glass: 'rgba(59, 7, 100, 0.05)',
    hairline: 'rgba(59, 7, 100, 0.14)',
    badgeBg: 'rgba(255, 255, 255, 0.92)',
    badgeInk: '#3b0764',
  },
  'safari-sunburst': {
    bg: '#1c2416',
    surface: '#28331f',
    card: 'rgba(38, 49, 30, 0.88)',
    ink: '#fefae0',
    muted: '#dcd7b8',
    accent: '#e9c46a',
    accent2: '#f4a261',
    border: 'rgba(233, 196, 106, 0.38)',
    btnBg: 'linear-gradient(135deg, #e9c46a 0%, #e76f51 100%)',
    btnInk: '#1c2416',
  },
  'pastel-carousel': {
    bg: '#eff8ff',
    surface: '#e0f2fe',
    card: 'rgba(255, 255, 255, 0.94)',
    ink: '#0c4a6e',
    muted: '#0369a1',
    accent: '#ea580c',
    accent2: '#0284c7',
    border: 'rgba(14, 116, 144, 0.24)',
    btnBg: 'linear-gradient(135deg, #f97316 0%, #0284c7 100%)',
    btnInk: '#ffffff',
    glass: 'rgba(12, 74, 110, 0.05)',
    hairline: 'rgba(12, 74, 110, 0.14)',
    badgeBg: 'rgba(255, 255, 255, 0.94)',
    badgeInk: '#0c4a6e',
  },
  'midnight-lullaby': {
    bg: '#0b142c',
    surface: '#142347',
    card: 'rgba(20, 35, 71, 0.90)',
    ink: '#fdfaf2',
    muted: '#bfdbfe',
    accent: '#f8d47c',
    accent2: '#93c5fd',
    border: 'rgba(248, 212, 124, 0.38)',
    btnBg: 'linear-gradient(135deg, #f8d47c 0%, #93c5fd 100%)',
    btnInk: '#0b142c',
  },
  'ivory-buttercream': {
    bg: '#fffbf7',
    surface: '#fdf2ec',
    card: 'rgba(255, 255, 255, 0.94)',
    ink: '#3c2330',
    muted: '#7a5468',
    accent: '#d95884',
    accent2: '#6b9b76',
    border: 'rgba(217, 88, 132, 0.25)',
    btnBg: 'linear-gradient(135deg, #d95884 0%, #be3e6c 100%)',
    btnInk: '#ffffff',
    glass: 'rgba(60, 35, 48, 0.05)',
    hairline: 'rgba(60, 35, 48, 0.14)',
    badgeBg: 'rgba(255, 255, 255, 0.94)',
    badgeInk: '#3c2330',
  },
  'comic-pop': {
    bg: '#fffcf0',
    surface: '#fef3c7',
    card: '#ffffff',
    ink: '#0f172a',
    muted: '#334155',
    accent: '#dc2626',
    accent2: '#2563eb',
    border: '#0f172a',
    btnBg: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
    btnInk: '#ffffff',
    glass: 'rgba(15, 23, 42, 0.06)',
    hairline: 'rgba(15, 23, 42, 0.20)',
    badgeBg: '#facc15',
    badgeInk: '#0f172a',
  },
  'turquoise-pearl': {
    bg: '#eefcfb',
    surface: '#daf7f4',
    card: 'rgba(255, 255, 255, 0.92)',
    ink: '#083344',
    muted: '#155e75',
    accent: '#0d9488',
    accent2: '#f43f5e',
    border: 'rgba(13, 148, 136, 0.28)',
    btnBg: 'linear-gradient(135deg, #0d9488 0%, #0284c7 100%)',
    btnInk: '#ffffff',
    glass: 'rgba(8, 51, 68, 0.05)',
    hairline: 'rgba(8, 51, 68, 0.14)',
    badgeBg: 'rgba(255, 255, 255, 0.94)',
    badgeInk: '#083344',
  },
  'holographic-pass': {
    bg: '#0b0a12',
    surface: '#161325',
    card: 'rgba(22, 19, 37, 0.92)',
    ink: '#f8fafc',
    muted: '#cbd5e1',
    accent: '#f472b6',
    accent2: '#38bdf8',
    border: 'rgba(244, 114, 182, 0.40)',
    btnBg: 'linear-gradient(135deg, #f472b6 0%, #8b5cf6 52%, #38bdf8 100%)',
    btnInk: '#0b0a12',
  },
  'alabaster-rose': {
    bg: '#fbf6ee',
    surface: '#f3eadc',
    card: 'rgba(255, 253, 249, 0.95)',
    ink: '#2b1d17',
    muted: '#6c5347',
    accent: '#9d4e5a',
    accent2: '#5f856b',
    border: 'rgba(157, 78, 90, 0.28)',
    btnBg: 'linear-gradient(135deg, #9d4e5a 0%, #7c3541 100%)',
    btnInk: '#fffaf5',
    glass: 'rgba(43, 29, 23, 0.05)',
    hairline: 'rgba(43, 29, 23, 0.15)',
    badgeBg: 'rgba(251, 246, 238, 0.94)',
    badgeInk: '#2b1d17',
  },
  'cosmic-galaxy': {
    bg: '#070e24',
    surface: '#111b3d',
    card: 'rgba(17, 27, 61, 0.90)',
    ink: '#f8fafc',
    muted: '#bfdbfe',
    accent: '#22d3ee',
    accent2: '#a3e635',
    border: 'rgba(34, 211, 238, 0.42)',
    btnBg: 'linear-gradient(135deg, #22d3ee 0%, #3b82f6 55%, #a3e635 100%)',
    btnInk: '#060c1f',
  },
  'oak-reserve': {
    bg: '#1d110a',
    surface: '#2c190f',
    card: 'rgba(44, 25, 15, 0.90)',
    ink: '#fef3c7',
    muted: '#e7ccb0',
    accent: '#e89b3c',
    accent2: '#c26d2d',
    border: 'rgba(232, 155, 60, 0.38)',
    btnBg: 'linear-gradient(135deg, #e89b3c 0%, #b45309 100%)',
    btnInk: '#1d110a',
  },
  'heritage-emerald': {
    bg: '#0b291e',
    surface: '#123d2d',
    card: 'rgba(18, 61, 45, 0.90)',
    ink: '#fdfbf4',
    muted: '#d4e9de',
    accent: '#e5b85b',
    accent2: '#f3d89b',
    border: 'rgba(229, 184, 91, 0.42)',
    btnBg: 'linear-gradient(135deg, #e5b85b 0%, #c8963e 100%)',
    btnInk: '#0b291e',
  },
  // Anniversary
  'sterling-navy': {
    bg: '#0d1626',
    surface: '#16243d',
    card: 'rgba(22, 36, 61, 0.88)',
    ink: '#f8fafc',
    muted: '#cbd5e1',
    accent: '#e2e8f0',
    accent2: '#93c5fd',
    border: 'rgba(226, 232, 240, 0.32)',
    btnBg: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)',
    btnInk: '#0f172a',
  },
  'jubilee-emerald': {
    bg: '#091f18',
    surface: '#113328',
    card: 'rgba(17, 51, 40, 0.88)',
    ink: '#fefce8',
    muted: '#d1fae5',
    accent: '#eab308',
    accent2: '#34d399',
    border: 'rgba(234, 179, 8, 0.36)',
    btnBg: 'linear-gradient(135deg, #facc15 0%, #ca8a04 100%)',
    btnInk: '#091f18',
  },
  'ruby-velvet': {
    bg: '#260812',
    surface: '#3b0c1c',
    card: 'rgba(59, 12, 28, 0.88)',
    ink: '#fff1f2',
    muted: '#fecdd3',
    accent: '#fb7185',
    accent2: '#f5d0c5',
    border: 'rgba(251, 113, 133, 0.38)',
    btnBg: 'linear-gradient(135deg, #fb7185 0%, #e11d48 100%)',
    btnInk: '#fff1f2',
  },
  'boho-terracotta': {
    bg: '#26140f',
    surface: '#3a2018',
    card: 'rgba(58, 32, 24, 0.88)',
    ink: '#fff7ed',
    muted: '#fed7aa',
    accent: '#fb923c',
    accent2: '#fdba74',
    border: 'rgba(251, 146, 60, 0.36)',
    btnBg: 'linear-gradient(135deg, #fb923c 0%, #c2410c 100%)',
    btnInk: '#fff7ed',
  },
  // Baby Shower
  'starlight-mist': {
    bg: '#182238',
    surface: '#243252',
    card: 'rgba(36, 50, 82, 0.88)',
    ink: '#fdfaf6',
    muted: '#dbeafe',
    accent: '#fde68a',
    accent2: '#93c5fd',
    border: 'rgba(253, 230, 138, 0.36)',
    btnBg: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 100%)',
    btnInk: '#182238',
  },
  'woodland-sage': {
    bg: '#16241c',
    surface: '#21362a',
    card: 'rgba(33, 54, 42, 0.88)',
    ink: '#f7fee7',
    muted: '#d9f99d',
    accent: '#e2b488',
    accent2: '#86efac',
    border: 'rgba(226, 180, 136, 0.38)',
    btnBg: 'linear-gradient(135deg, #e2b488 0%, #b48257 100%)',
    btnInk: '#16241c',
  },
  'blush-nursery': {
    bg: '#381e28',
    surface: '#4d2937',
    card: 'rgba(77, 41, 55, 0.88)',
    ink: '#fff5f7',
    muted: '#fbcfe8',
    accent: '#f9a8d4',
    accent2: '#fed7aa',
    border: 'rgba(249, 168, 212, 0.38)',
    btnBg: 'linear-gradient(135deg, #f9a8d4 0%, #f472b6 100%)',
    btnInk: '#381e28',
  },
  'honey-meadow': {
    bg: '#2c240f',
    surface: '#3f3416',
    card: 'rgba(63, 52, 22, 0.88)',
    ink: '#fefce8',
    muted: '#fef08a',
    accent: '#facc15',
    accent2: '#fb923c',
    border: 'rgba(250, 204, 21, 0.38)',
    btnBg: 'linear-gradient(135deg, #fde047 0%, #eab308 100%)',
    btnInk: '#2c240f',
  },
  // Housewarming
  'terracotta-brass': {
    bg: '#2b150e',
    surface: '#402016',
    card: 'rgba(64, 32, 22, 0.88)',
    ink: '#fff7ed',
    muted: '#fed7aa',
    accent: '#eab308',
    accent2: '#fb923c',
    border: 'rgba(234, 179, 8, 0.36)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    btnInk: '#2b150e',
  },
  'nordic-olive': {
    bg: '#1c241d',
    surface: '#2a362b',
    card: 'rgba(42, 54, 43, 0.88)',
    ink: '#f8fafc',
    muted: '#d1d5db',
    accent: '#d4a373',
    accent2: '#a3b18a',
    border: 'rgba(212, 163, 115, 0.35)',
    btnBg: 'linear-gradient(135deg, #e9c46a 0%, #d4a373 100%)',
    btnInk: '#1c241d',
  },
  'haveli-saffron': {
    bg: '#340b15',
    surface: '#4c111f',
    card: 'rgba(76, 17, 31, 0.88)',
    ink: '#fffbeb',
    muted: '#fde68a',
    accent: '#f59e0b',
    accent2: '#fb7185',
    border: 'rgba(245, 158, 11, 0.38)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    btnInk: '#340b15',
  },
  'coastal-seaglass': {
    bg: '#0a262b',
    surface: '#113a41',
    card: 'rgba(17, 58, 65, 0.88)',
    ink: '#f0fdfa',
    muted: '#99f6e4',
    accent: '#5eead4',
    accent2: '#fcd34d',
    border: 'rgba(94, 234, 212, 0.35)',
    btnBg: 'linear-gradient(135deg, #5eead4 0%, #14b8a6 100%)',
    btnInk: '#0a262b',
  },
  // Party
  'ultraviolet-night': {
    bg: '#100724',
    surface: '#1c0d3d',
    card: 'rgba(28, 13, 61, 0.88)',
    ink: '#f8fafc',
    muted: '#e9d5ff',
    accent: '#d946ef',
    accent2: '#22d3ee',
    border: 'rgba(217, 70, 239, 0.42)',
    btnBg: 'linear-gradient(135deg, #d946ef 0%, #22d3ee 100%)',
    btnInk: '#ffffff',
  },
  'disco-chrome': {
    bg: '#130b20',
    surface: '#221438',
    card: 'rgba(34, 20, 56, 0.88)',
    ink: '#ffffff',
    muted: '#f5d0fe',
    accent: '#f43f5e',
    accent2: '#a855f7',
    border: 'rgba(244, 63, 94, 0.4)',
    btnBg: 'linear-gradient(135deg, #f43f5e 0%, #a855f7 100%)',
    btnInk: '#ffffff',
  },
  'speakeasy-amber': {
    bg: '#120f0b',
    surface: '#1f1a12',
    card: 'rgba(31, 26, 18, 0.90)',
    ink: '#fef3c7',
    muted: '#fde68a',
    accent: '#d4af37',
    accent2: '#b45309',
    border: 'rgba(212, 175, 55, 0.38)',
    btnBg: 'linear-gradient(135deg, #eab308 0%, #a16207 100%)',
    btnInk: '#120f0b',
  },
  'poolside-aqua': {
    bg: '#062830',
    surface: '#0a3f4b',
    card: 'rgba(10, 63, 75, 0.88)',
    ink: '#f0fdfa',
    muted: '#a5f3fc',
    accent: '#ff7e67',
    accent2: '#2dd4bf',
    border: 'rgba(45, 212, 191, 0.38)',
    btnBg: 'linear-gradient(135deg, #ff7e67 0%, #fbbf24 100%)',
    btnInk: '#062830',
  },
  // Religious
  'saffron-kumkum': {
    bg: '#380e08',
    surface: '#51160d',
    card: 'rgba(81, 22, 13, 0.90)',
    ink: '#fffbeb',
    muted: '#fde68a',
    accent: '#f59e0b',
    accent2: '#fb7185',
    border: 'rgba(245, 158, 11, 0.4)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #d97706 100%)',
    btnInk: '#380e08',
  },
  'darbar-kesari': {
    bg: '#0d1933',
    surface: '#152852',
    card: 'rgba(21, 40, 82, 0.90)',
    ink: '#fffbeb',
    muted: '#fde68a',
    accent: '#f59e0b',
    accent2: '#60a5fa',
    border: 'rgba(245, 158, 11, 0.4)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #ea580c 100%)',
    btnInk: '#0d1933',
  },
  'cathedral-sapphire': {
    bg: '#0f1730',
    surface: '#19254a',
    card: 'rgba(25, 37, 74, 0.88)',
    ink: '#f8fafc',
    muted: '#dbeafe',
    accent: '#e7c572',
    accent2: '#93c5fd',
    border: 'rgba(231, 197, 114, 0.36)',
    btnBg: 'linear-gradient(135deg, #fde68a 0%, #ca8a04 100%)',
    btnInk: '#0f1730',
  },
  'noor-emerald': {
    bg: '#08241c',
    surface: '#0e3b2e',
    card: 'rgba(14, 59, 46, 0.88)',
    ink: '#ecfdf5',
    muted: '#a7f3d0',
    accent: '#e6c27a',
    accent2: '#34d399',
    border: 'rgba(230, 194, 122, 0.36)',
    btnBg: 'linear-gradient(135deg, #e6c27a 0%, #c0913d 100%)',
    btnInk: '#08241c',
  },
  // Family Celebration
  'banyan-emerald': {
    bg: '#0c241b',
    surface: '#13382c',
    card: 'rgba(19, 56, 44, 0.88)',
    ink: '#fefce8',
    muted: '#d1fae5',
    accent: '#d4a853',
    accent2: '#34d399',
    border: 'rgba(212, 168, 83, 0.36)',
    btnBg: 'linear-gradient(135deg, #eab308 0%, #b4842c 100%)',
    btnInk: '#0c241b',
  },
  'sepia-archive': {
    bg: '#23160f',
    surface: '#352217',
    card: 'rgba(53, 34, 23, 0.88)',
    ink: '#fef3c7',
    muted: '#e7d5be',
    accent: '#ddb57b',
    accent2: '#f59e0b',
    border: 'rgba(221, 181, 123, 0.35)',
    btnBg: 'linear-gradient(135deg, #ddb57b 0%, #b77935 100%)',
    btnInk: '#23160f',
  },
  'carnival-meadow': {
    bg: '#401111',
    surface: '#5c1a1a',
    card: 'rgba(92, 26, 26, 0.88)',
    ink: '#fffbeb',
    muted: '#fde68a',
    accent: '#fbbf24',
    accent2: '#4ade80',
    border: 'rgba(251, 191, 36, 0.38)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #f97316 100%)',
    btnInk: '#401111',
  },
  'diwali-amber': {
    bg: '#260a1c',
    surface: '#3d112d',
    card: 'rgba(61, 17, 45, 0.88)',
    ink: '#fffbeb',
    muted: '#fde68a',
    accent: '#f59e0b',
    accent2: '#fb7185',
    border: 'rgba(245, 158, 11, 0.4)',
    btnBg: 'linear-gradient(135deg, #fbbf24 0%, #ea580c 100%)',
    btnInk: '#260a1c',
  },
  // Other / Gala
  'sapphire-aura': {
    bg: '#081128',
    surface: '#101f44',
    card: 'rgba(16, 31, 68, 0.88)',
    ink: '#f8fafc',
    muted: '#dbeafe',
    accent: '#e0b96b',
    accent2: '#60a5fa',
    border: 'rgba(224, 185, 107, 0.36)',
    btnBg: 'linear-gradient(135deg, #e0b96b 0%, #b88b37 100%)',
    btnInk: '#081128',
  },
  'crystal-emerald': {
    bg: '#061c18',
    surface: '#0b2f28',
    card: 'rgba(11, 47, 40, 0.88)',
    ink: '#ecfdf5',
    muted: '#a7f3d0',
    accent: '#c9e4de',
    accent2: '#34d399',
    border: 'rgba(201, 228, 222, 0.35)',
    btnBg: 'linear-gradient(135deg, #6ee7b7 0%, #10b981 100%)',
    btnInk: '#061c18',
  },
  'vision-indigo': {
    bg: '#060a1a',
    surface: '#0e1736',
    card: 'rgba(14, 23, 54, 0.88)',
    ink: '#f8fafc',
    muted: '#bae6fd',
    accent: '#38bdf8',
    accent2: '#818cf8',
    border: 'rgba(56, 189, 248, 0.38)',
    btnBg: 'linear-gradient(135deg, #38bdf8 0%, #6366f1 100%)',
    btnInk: '#ffffff',
  },
  'atlas-cognac': {
    bg: '#1c120d',
    surface: '#2b1c15',
    card: 'rgba(43, 28, 21, 0.88)',
    ink: '#fef3c7',
    muted: '#e7d5be',
    accent: '#d99b52',
    accent2: '#fb923c',
    border: 'rgba(217, 155, 82, 0.36)',
    btnBg: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
    btnInk: '#1c120d',
  },
  // Engagement
  'garnet-champagne': {
    bg: '#25060f',
    surface: '#3b0b18',
    card: 'rgba(59, 11, 24, 0.90)',
    ink: '#fff5f7',
    muted: '#f7cad6',
    accent: '#f3c78b',
    accent2: '#fda4af',
    border: 'rgba(243, 199, 139, 0.38)',
    btnBg: 'linear-gradient(135deg, #f3c78b 0%, #d4af37 100%)',
    btnInk: '#25060f',
  },
  'saffron-sandstone': {
    bg: '#fdf5e8',
    surface: '#f6e4c8',
    card: 'rgba(255, 250, 242, 0.94)',
    ink: '#3f180b',
    muted: '#7c3a1d',
    accent: '#b91c1c',
    accent2: '#d97706',
    border: 'rgba(185, 28, 28, 0.25)',
    btnBg: 'linear-gradient(135deg, #b91c1c 0%, #d97706 100%)',
    btnInk: '#fffaf2',
    glass: 'rgba(63, 24, 11, 0.05)',
    hairline: 'rgba(185, 28, 28, 0.14)',
    badgeBg: 'rgba(255, 250, 242, 0.92)',
    badgeInk: '#3f180b',
  },
  'midnight-platinum': {
    bg: '#090d1f',
    surface: '#131b3a',
    card: 'rgba(19, 27, 58, 0.90)',
    ink: '#f8fafc',
    muted: '#cbd5e1',
    accent: '#fde68a',
    accent2: '#e2e8f0',
    border: 'rgba(253, 230, 138, 0.36)',
    btnBg: 'linear-gradient(135deg, #fde68a 0%, #cbd5e1 100%)',
    btnInk: '#090d1f',
  },
  'sage-alabaster': {
    bg: '#faf8f2',
    surface: '#eef4ec',
    card: 'rgba(255, 253, 249, 0.94)',
    ink: '#1f3327',
    muted: '#4d6657',
    accent: '#3d6b56',
    accent2: '#c06c7a',
    border: 'rgba(61, 107, 86, 0.26)',
    btnBg: 'linear-gradient(135deg, #3d6b56 0%, #2a4c3c 100%)',
    btnInk: '#faf8f2',
    glass: 'rgba(31, 51, 39, 0.05)',
    hairline: 'rgba(61, 107, 86, 0.14)',
    badgeBg: 'rgba(255, 253, 249, 0.92)',
    badgeInk: '#1f3327',
  },
  'emerald-pearl': {
    bg: '#051912',
    surface: '#0b2e22',
    card: 'rgba(11, 46, 34, 0.90)',
    ink: '#f8f4e8',
    muted: '#d1fae5',
    accent: '#e5b85b',
    accent2: '#f3e5ab',
    border: 'rgba(229, 184, 91, 0.38)',
    btnBg: 'linear-gradient(135deg, #e5b85b 0%, #c8963e 100%)',
    btnInk: '#051912',
  },
};

export type BirthdayHeroLayout =
  | 'split'
  | 'magazine'
  | 'comic_grid'
  | 'festival_pass'
  | 'storybook_card';

export interface ThemedTemplateConfig {
  slug: string;
  category: string;
  themeName: string;
  gateTheme?: GateTheme;
  gateStyle?: OccasionGateStyle;
  crestKind?: OccasionCrestKind;
  particleMood?: OccasionParticleMood;
  musicalScale?: 'royal' | 'celebration' | 'lullaby' | 'devotional' | 'groovy' | 'jazz' | 'orchestral';
  birthdayVariant?: BirthdayThemeVariant;
  heroLayout?: BirthdayHeroLayout;
  layoutVariant?: OccasionLayoutVariant;
  defaultSectionOrder?: readonly string[];
  balloonVariant?: 'balloons' | 'planets' | 'pearls' | 'vinyl' | 'sparkles';
  balloonNotes?: Array<{ label: string; text: string }>;
  badgeText: string;
  badgeEmoji?: string;
  colors: {
    bg: string;
    bgGradient: string;
    cardBg: string;
    cardBorder: string;
    primaryText: string;
    accentText: string;
    mutedText: string;
    highlightBg: string;
    buttonGradient: string;
    buttonText: string;
    sealBorder: string;
    sealGlow: string;
    sealBg: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  seal: {
    eyebrow: string;
    title: string;
    subtitle: string;
    actionText: string;
    iconSvg: React.ReactNode;
  };
  ambientStyle: 'temple' | 'festive' | 'celestial' | 'jazz' | 'orchestral' | 'lullaby' | 'shehnai' | 'mantra' | 'lounge';
  audioLabel: string;
  countdownLabel: string;
  messageHeading: string;
  rsvpType: 'standard' | 'dietary' | 'branch' | 'vip';
  closingQuote: string;
  closingSub: string;
  defaultData: {
    groom: string;
    bride?: string;
    tagline: string;
    message: string;
    events: Array<{
      key: string;
      title: string;
      date: string;
      time: string;
      venue: string;
      address: string;
      description: string;
    }>;
  };
}

const SECTION_REVEAL = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

function inferVisualDefaults(category: string, gateTheme?: GateTheme): {
  gateStyle: OccasionGateStyle;
  crestKind: OccasionCrestKind;
  particleMood: OccasionParticleMood;
  musicalScale: 'royal' | 'celebration' | 'lullaby' | 'devotional' | 'groovy' | 'jazz' | 'orchestral';
} {
  if (gateTheme === 'arcade') {
    return { gateStyle: 'arcade_cabinet', crestKind: 'arcade_coin', particleMood: 'synth_grid', musicalScale: 'groovy' };
  }
  if (gateTheme === 'storybook') {
    return { gateStyle: 'storybook_popup', crestKind: 'storybook_butterfly', particleMood: 'confetti_spark', musicalScale: 'celebration' };
  }
  if (gateTheme === 'safari') {
    return { gateStyle: 'gift_box', crestKind: 'safari_sun', particleMood: 'confetti_spark', musicalScale: 'celebration' };
  }
  switch (normalizeOccasionKey(category)) {
    case 'engagement':
      return { gateStyle: 'velvet_locket', crestKind: 'solitaire_ring', particleMood: 'petals_champagne', musicalScale: 'orchestral' };
    case 'birthday':
      return { gateStyle: 'gift_box', crestKind: 'cake_candle', particleMood: 'confetti_spark', musicalScale: 'celebration' };
    case 'anniversary':
      return { gateStyle: 'velvet_locket', crestKind: 'jubilee_rings', particleMood: 'petals_champagne', musicalScale: 'jazz' };
    case 'baby_shower':
      return { gateStyle: 'storybook_popup', crestKind: 'crescent_lullaby', particleMood: 'stars_clouds', musicalScale: 'lullaby' };
    case 'housewarming':
      return { gateStyle: 'sanctuary_doors', crestKind: 'brass_key_diya', particleMood: 'embers_marigold', musicalScale: 'devotional' };
    case 'party':
      return { gateStyle: 'neon_shutter', crestKind: 'disco_mirrorball', particleMood: 'mirrorball_rays', musicalScale: 'groovy' };
    case 'religious':
      return { gateStyle: 'mandap_sanctum', crestKind: 'sacred_lotus', particleMood: 'embers_marigold', musicalScale: 'devotional' };
    case 'family_celebration':
      return { gateStyle: 'heirloom_folio', crestKind: 'banyan_lineage', particleMood: 'lantern_leaves', musicalScale: 'jazz' };
    default:
      return { gateStyle: 'crystal_monolith', crestKind: 'sapphire_laurel', particleMood: 'aurora_crystals', musicalScale: 'orchestral' };
  }
}

export function createThemedTemplate(config: ThemedTemplateConfig) {
  return function CelebrationShowcaseTemplate({ data }: { data: TemplateData }) {
    const isThumbnail = Boolean((data as any)?._isThumbnail);
    const occKey = normalizeOccasionKey(data.occasionType || config.category);
    const inferred = useMemo(
      () => inferVisualDefaults(occKey, config.gateTheme),
      [occKey]
    );
    const occFallbackSample = useMemo(
      () => getOccasionSampleData(occKey, config.slug),
      [occKey]
    );
    const heroDefault =
      occFallbackSample.customFields.hero?.hero_photo ||
      OCCASION_HERO_IMAGES[occKey] ||
      OCCASION_HERO_IMAGES.other;

    const s = useCelebrationState(data, {
      defaultHeroPhoto: heroDefault,
      defaultPreset: occFallbackSample.customFields.settings?.theme_color,
      revealDelayMs: 650,
      occasionType: occKey,
      musicalScale: config.musicalScale || inferred.musicalScale,
    });

    const paletteOverride = PRESET_CSS_PALETTES[s.themePreset];
    const cssVars = useMemo(() => {
      const base: Record<string, string> = {
        '--occ-bg': paletteOverride?.bg || config.colors.bg,
        '--occ-surface': paletteOverride?.surface || config.colors.cardBg,
        '--occ-card': paletteOverride?.card || `${config.colors.cardBg}e6`,
        '--occ-ink': paletteOverride?.ink || config.colors.primaryText,
        '--occ-muted': paletteOverride?.muted || config.colors.mutedText,
        '--occ-accent': paletteOverride?.accent || config.colors.accentText,
        '--occ-accent-2': paletteOverride?.accent2 || config.colors.cardBorder,
        '--occ-border': paletteOverride?.border || `${config.colors.cardBorder}66`,
        '--occ-btn-bg': paletteOverride?.btnBg || config.colors.buttonGradient,
        '--occ-btn-ink': paletteOverride?.btnInk || config.colors.buttonText,
        '--occ-glass': paletteOverride?.glass || 'rgba(255, 255, 255, 0.05)',
        '--occ-hairline': paletteOverride?.hairline || 'rgba(255, 255, 255, 0.12)',
        '--occ-badge-bg': paletteOverride?.badgeBg || 'rgba(0, 0, 0, 0.56)',
        '--occ-badge-ink': paletteOverride?.badgeInk || paletteOverride?.ink || config.colors.primaryText,
        '--occ-font-display': config.fonts.heading,
        '--occ-font-body': config.fonts.body,
      };
      return base as React.CSSProperties;
    }, [paletteOverride]);

    const { t, heroCfg, p1, p2, coupleLine, isPairOccasion } = s;

    const displayPrimaryName = s.isNonEmpty(p1) ? p1 : config.defaultData.groom;
    const displaySecondary = s.isNonEmpty(p2) ? p2 : config.defaultData.bride || '';
    const displayTagline =
      heroCfg.tagline || data.couple?.tagline || config.defaultData.tagline;
    const displayInviteLine = heroCfg.invite_line || '';
    const gateDateCity = [
      s.weddingDate ? s.formatFriendlyDate(s.weddingDate, s.lang) : '',
      s.weddingCity,
    ]
      .filter(s.isNonEmpty)
      .join(' • ');

    return (
      <div
        className="ih-stage-root"
        data-theme={s.themePreset}
        data-occasion={occKey}
        lang={s.lang}
        style={cssVars}
      >
        {!isThumbnail && (
          <AmbientCelebrationParticles
            mood={config.particleMood || inferred.particleMood}
          />
        )}

        {!isThumbnail && config.birthdayVariant && (
          <BirthdaySceneBackdrop variant={config.birthdayVariant} />
        )}

        {s.previewMode && !isThumbnail && data.previewWatermark !== '' && (
          <div className="relative z-40 py-1.5 text-center text-[11px] font-bold uppercase tracking-[0.25em] bg-amber-500/90 text-slate-950">
            {data.previewWatermark || t('preview.watermark')}
          </div>
        )}

        {/* 3D Animated Entrance Portal */}
        {!s.curtainOpen && !isThumbnail && (
          <OccasionGate3D
            gateStyle={config.gateStyle || inferred.gateStyle}
            crestKind={config.crestKind || inferred.crestKind}
            isOpening={s.isOpeningDoor}
            onOpen={s.handleOpenInvitation}
            soundEnabled={s.soundEffectsEnabled}
            eyebrow={heroCfg.blessing_line || config.seal.eyebrow}
            title={
              isPairOccasion && displaySecondary
                ? `${displayPrimaryName} & ${displaySecondary}`
                : displayPrimaryName
            }
            subtitle={displayTagline}
            metaLine={gateDateCity}
            ctaLabel={config.seal.actionText || t('curtain.openCta')}
            badgeEmoji={config.badgeEmoji}
          />
        )}

        {/* Sticky Navigation Rail */}
        {!isThumbnail && (
          <nav className="sticky top-0 z-40 backdrop-blur-xl border-b border-[var(--occ-border)] bg-[var(--occ-bg)]/82">
            <div className="px-4 sm:px-8 h-16 flex items-center justify-between gap-3">
              <a href="#section-hero" className="flex items-center gap-2.5 min-w-0">
                <span className="text-[var(--occ-accent)] shrink-0">
                  <OccasionCrestSvg
                    kind={config.crestKind || inferred.crestKind}
                    className="w-7 h-7"
                  />
                </span>
                <span className="ih-stage-display font-semibold text-sm sm:text-base tracking-wide text-[var(--occ-ink)] truncate">
                  {coupleLine || displayPrimaryName}
                </span>
              </a>

              <div className="hidden lg:flex items-center gap-5 text-xs font-medium tracking-wider uppercase text-[var(--occ-muted)]">
                {s.navItems.slice(0, 7).map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="hover:text-[var(--occ-accent)] transition-colors whitespace-nowrap"
                  >
                    {item.label}
                  </a>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {s.hasRsvp && (
                  <a
                    href="#section-rsvp"
                    className="px-3.5 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-widest shrink-0 shadow-md transition-transform hover:scale-105 whitespace-nowrap"
                    style={{
                      background: 'var(--occ-btn-bg)',
                      color: 'var(--occ-btn-ink)',
                    }}
                  >
                    {t('nav.rsvpBtn')}
                  </a>
                )}
                {s.navItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => s.setMobileNavOpen((v) => !v)}
                    className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[var(--occ-border)] text-[var(--occ-ink)] hover:bg-[var(--occ-card)] transition-colors"
                    aria-label={s.mobileNavOpen ? 'Close menu' : 'Open menu'}
                    aria-expanded={s.mobileNavOpen}
                  >
                    {s.mobileNavOpen ? (
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
            {s.mobileNavOpen && (
              <div className="lg:hidden border-t border-[var(--occ-border)] bg-[var(--occ-bg)]/95 px-4 py-3 flex flex-col gap-1.5">
                {s.navItems.slice(0, 8).map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={() => s.setMobileNavOpen(false)}
                    className="py-2 text-xs font-semibold uppercase tracking-wider text-[var(--occ-ink)] hover:text-[var(--occ-accent)] border-b border-[var(--occ-border)]/40 last:border-b-0"
                  >
                    {item.label}
                  </a>
                ))}
              </div>
            )}
          </nav>
        )}

        {/* SECTION: HERO BANNER */}
        <header
          id="section-hero"
          className="relative z-10 py-14 sm:py-20 px-4 sm:px-8 max-w-6xl mx-auto"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 text-center lg:text-left">
              <div
                className={`inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.24em] mb-5 ${
                  config.heroLayout === 'comic_grid'
                    ? 'px-4 py-1.5 rounded-md border-2 border-black bg-[#facc15] text-black shadow-[3px_3px_0_#000]'
                    : config.heroLayout === 'magazine'
                    ? 'pb-2 border-b border-[var(--occ-border)] text-[var(--occ-accent)] tracking-[0.3em]'
                    : config.heroLayout === 'festival_pass'
                    ? 'px-4 py-1.5 rounded-lg border border-[var(--occ-accent)] bg-[var(--occ-surface)] font-mono text-[var(--occ-accent)]'
                    : 'px-4 py-1.5 rounded-full border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)]'
                }`}
              >
                {config.badgeEmoji && (
                  <span
                    className={
                      config.heroLayout === 'comic_grid'
                        ? 'px-1.5 py-0.5 rounded bg-white border border-black leading-none'
                        : undefined
                    }
                  >
                    {config.badgeEmoji}
                  </span>
                )}
                <span>{heroCfg.blessing_line || config.badgeText}</span>
              </div>

              {s.isNonEmpty(heroCfg.intro_line) && (
                <p className="text-xs uppercase tracking-[0.22em] text-[var(--occ-muted)] font-semibold mb-3">
                  {heroCfg.intro_line}
                </p>
              )}

              <h1
                className={`ih-stage-display text-4xl sm:text-5xl lg:text-6xl leading-[1.08] tracking-tight text-[var(--occ-ink)] mb-4 ${
                  config.heroLayout === 'comic_grid'
                    ? 'font-black uppercase'
                    : config.heroLayout === 'magazine'
                    ? 'font-normal italic sm:text-6xl lg:text-7xl'
                    : 'font-bold'
                }`}
              >
                {isPairOccasion && displaySecondary ? (
                  <>
                    {displayPrimaryName}{' '}
                    <span className="text-[var(--occ-accent)] font-normal italic ih-stage-serif">
                      &amp;
                    </span>{' '}
                    {displaySecondary}
                  </>
                ) : (
                  <>
                    <span>{displayPrimaryName}</span>
                    {displaySecondary && (
                      <span className="block mt-2.5">
                        <span className="inline-block px-4 py-1 rounded-full text-base sm:text-lg font-bold tracking-widest uppercase border border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)]">
                          {displaySecondary}
                        </span>
                      </span>
                    )}
                  </>
                )}
              </h1>

              {(s.isNonEmpty(heroCfg.partner1_full_name) ||
                s.isNonEmpty(heroCfg.partner2_full_name)) && (
                <p className="text-sm text-[var(--occ-accent)] font-medium mb-4">
                  {[heroCfg.partner1_full_name, heroCfg.partner2_full_name]
                    .filter(s.isNonEmpty)
                    .join(' • ')}
                </p>
              )}

              <p className="ih-stage-serif italic text-xl sm:text-2xl text-[var(--occ-muted)] leading-relaxed mb-4 max-w-2xl mx-auto lg:mx-0">
                &ldquo;{displayTagline}&rdquo;
              </p>

              {displayInviteLine && (
                <p className="text-sm sm:text-base text-[var(--occ-muted)]/90 leading-relaxed mb-7 max-w-xl mx-auto lg:mx-0">
                  {displayInviteLine}
                </p>
              )}

              <div className="flex flex-wrap justify-center lg:justify-start gap-2.5 mb-8">
                {s.isNonEmpty(s.weddingDate) && (
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-ink)]">
                    📅 {s.formatFriendlyDate(s.weddingDate, s.lang)}
                  </span>
                )}
                {s.isNonEmpty(s.weddingCity) && (
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-ink)]">
                    📍 {s.weddingCity}
                  </span>
                )}
                {s.isNonEmpty(heroCfg.hashtag) && (
                  <span className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] bg-[var(--occ-card)] text-[var(--occ-accent)]">
                    {heroCfg.hashtag}
                  </span>
                )}
              </div>

              {!isThumbnail && (
                <div className="flex flex-wrap justify-center lg:justify-start gap-3">
                  {s.hasEvents && (
                    <a
                      href="#section-events"
                      className={`px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] transition-transform hover:scale-105 ${
                        config.heroLayout === 'comic_grid'
                          ? 'rounded-xl border-2 border-black shadow-[4px_4px_0_#000]'
                          : 'rounded-full shadow-lg'
                      }`}
                      style={{
                        background: 'var(--occ-btn-bg)',
                        color: 'var(--occ-btn-ink)',
                      }}
                    >
                      {t('hero.exploreCta')} ✨
                    </a>
                  )}
                  {s.hasRsvp && (
                    <a
                      href="#section-rsvp"
                      className={`px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] bg-[var(--occ-card)] text-[var(--occ-accent)] hover:bg-[var(--occ-glass)] transition ${
                        config.heroLayout === 'comic_grid'
                          ? 'rounded-xl border-2 border-black shadow-[4px_4px_0_#000]'
                          : 'rounded-full border border-[var(--occ-border)]'
                      }`}
                    >
                      {t('hero.rsvpCta')}
                    </a>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <CelebrationTiltCard3D
                className={`w-full max-w-md p-3 bg-[var(--occ-card)] ${
                  config.heroLayout === 'comic_grid'
                    ? 'rounded-2xl border-[3px] border-black shadow-[8px_8px_0_#000]'
                    : config.heroLayout === 'magazine'
                    ? 'rounded-xl border border-[var(--occ-border)] shadow-sm'
                    : config.heroLayout === 'festival_pass'
                    ? 'rounded-3xl border-2 border-[var(--occ-accent)] shadow-2xl'
                    : 'rounded-[2rem] border border-[var(--occ-border)]'
                }`}
              >
                {config.heroLayout === 'festival_pass' && (
                  <div className="flex items-center justify-between px-3 py-1.5 mb-2 rounded-xl border border-[var(--occ-hairline)] bg-[var(--occ-surface)] text-[10px] font-mono uppercase tracking-[0.22em] text-[var(--occ-accent)]">
                    <span>ALL-ACCESS PASS</span>
                    <span>NO. {s.celebrationAge || displaySecondary || 'VIP'}</span>
                  </div>
                )}
                <div
                  className={`relative overflow-hidden ${
                    config.heroLayout === 'storybook_card'
                      ? 'rounded-t-[9rem] rounded-b-[1.5rem] aspect-[4/4.6]'
                      : config.heroLayout === 'magazine'
                      ? 'rounded-lg aspect-[4/4.8]'
                      : 'rounded-[1.5rem] aspect-[4/4.6]'
                  }`}
                >
                  <img
                    src={s.heroPhotoSrc}
                    alt={displayPrimaryName}
                    className="w-full h-full object-cover"
                    style={{ objectPosition: s.heroPhotoPosition }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between occ-depth-badge">
                    <span
                      className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-widest border border-[var(--occ-border)] backdrop-blur-md"
                      style={{
                        background: 'var(--occ-badge-bg)',
                        color: config.heroLayout === 'comic_grid' ? '#0f172a' : 'var(--occ-accent)',
                      }}
                    >
                      {s.celebrationAge || config.themeName}
                    </span>
                    <span className="text-[var(--occ-accent)]">
                      <OccasionCrestSvg
                        kind={config.crestKind || inferred.crestKind}
                        className="w-8 h-8"
                      />
                    </span>
                  </div>
                </div>
              </CelebrationTiltCard3D>
            </div>
          </div>
        </header>

        {/* SECTION: 3D FLIP COUNTDOWN */}
        {s.hasCountdown && !isThumbnail && (
          <motion.section
            {...SECTION_REVEAL}
            id="section-countdown"
            className="relative z-10 py-10 px-4 sm:px-8 max-w-4xl mx-auto text-center"
          >
            <p className="text-xs font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-5">
              {s.countdownCfg.countdown_label || config.countdownLabel}
            </p>
            {s.countdownParts.isPast ? (
              <div className="p-6 rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] text-base font-medium text-[var(--occ-ink)]">
                {s.countdownCfg.after_event_message || t('countdown.afterFallback')}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-3 sm:gap-5 max-w-xl mx-auto">
                {[
                  { val: s.countdownParts.days, label: t('countdown.days') },
                  { val: s.countdownParts.hours, label: t('countdown.hours') },
                  { val: s.countdownParts.mins, label: t('countdown.mins') },
                  { val: s.countdownParts.secs, label: t('countdown.secs') },
                ].map((unit) => (
                  <div key={unit.label} className="occ-countdown-tile py-4 sm:py-5 px-2">
                    <div className="ih-stage-display text-2xl sm:text-4xl font-bold text-[var(--occ-accent)]">
                      {String(unit.val).padStart(2, '0')}
                    </div>
                    <div className="text-[10px] sm:text-xs uppercase tracking-widest text-[var(--occ-muted)] mt-1">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.section>
        )}

        <OccasionBodySections
          s={s}
          crestKind={config.crestKind || inferred.crestKind}
          heroFallbackPhoto={heroDefault}
          isThumbnail={isThumbnail}
          audioLabel={config.audioLabel}
          layoutVariant={config.layoutVariant || 'default'}
          defaultSectionOrder={config.defaultSectionOrder}
          interactiveSlot={
            occKey === 'birthday' && !isThumbnail ? (
              <>
                <InteractiveBirthdayCake
                  honoreeName={displayPrimaryName}
                  ageLabel={s.celebrationAge || displaySecondary}
                  candleCount={s.candleCount}
                  variant={config.birthdayVariant || 'golden'}
                  soundEnabled={s.soundEffectsEnabled}
                  isThumbnail={isThumbnail}
                />
                {(config.birthdayVariant === 'arcade' || config.birthdayVariant === 'festival') && (
                  <InteractiveBeatPadStage
                    soundEnabled={s.soundEffectsEnabled}
                    isThumbnail={isThumbnail}
                  />
                )}
                {config.balloonNotes && config.balloonNotes.length > 0 && (
                  <PoppableBalloonsStage
                    notes={config.balloonNotes}
                    variant={config.balloonVariant || 'balloons'}
                    soundEnabled={s.soundEffectsEnabled}
                    isThumbnail={isThumbnail}
                  />
                )}
              </>
            ) : undefined
          }
          labels={{
            welcomeHeading: config.messageHeading,
            closingQuote: config.closingQuote,
          }}
        />
      </div>
    );
  };
}

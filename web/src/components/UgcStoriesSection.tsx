import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Maximize2,
  Pause,
  Play,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import CategoryLineIcon from './CategoryLineIcon';

export interface UgcStoryItem {
  id: string;
  occasionCategory: string;
  occasionTag: string;
  occasionPlural: string;
  title: string;
  quote: string;
  hostAttribution: string;
  hostContext: string;
  durationLabel: string;
  videoSrc: string;
  posterSrc: string;
  templateSlug: string;
  templateName: string;
  highlights: string[];
}

/**
 * Curated host & creator UGC video stories showcasing split-screen live templates
 * alongside real celebration walkthroughs. Append additional entries cleanly to scale.
 */
export const UGC_STORIES: UgcStoryItem[] = [
  {
    id: 'wedding-couple',
    occasionCategory: 'wedding',
    occasionTag: 'Wedding Suite',
    occasionPlural: 'Wedding Themes',
    title: 'Skipped Paper Printing & Got Every Guest RSVP on WhatsApp',
    quote:
      '“We were quoted thousands just to print wedding cards — we built our animated invite on The Invite Studio with music, story photos, venue maps, and instant RSVPs instead.”',
    hostAttribution: 'Aarav & Riya',
    hostContext: 'Royal Jaipur Wedding Weekend',
    durationLabel: '0:20',
    videoSrc: '/assets/ugc/wedding-couple-story.mp4',
    posterSrc: '/assets/ugc/wedding-couple-poster.jpg',
    templateSlug: 'gulab-mahal',
    templateName: 'Gulab Mahal',
    highlights: ['Royal Gate Reveal & Music', 'Multi-Event Venue Maps', 'One-Tap WhatsApp RSVP'],
  },
  {
    id: 'birthday-mom',
    occasionCategory: 'birthday',
    occasionTag: '1st Birthday Suite',
    occasionPlural: 'Birthday Themes',
    title: 'An Interactive Keepsake Even Grandparents Opened in Seconds',
    quote:
      '“Last year everyone kept calling for directions after a plain flyer. This year we built Baby Aria’s invite on The Invite Studio — countdown, candle cake, schedule, and grandma RSVPed in seconds!”',
    hostAttribution: 'Meera Kapoor',
    hostContext: "Daughter's 1st Birthday Tea Party",
    durationLabel: '0:23',
    videoSrc: '/assets/ugc/birthday-mom-story.mp4',
    posterSrc: '/assets/ugc/birthday-mom-poster.jpg',
    templateSlug: 'fairy-petal-baby-girl',
    templateName: 'Fairy Petal',
    highlights: ['Interactive Candle Cake', 'Clear Party Schedule & Map', 'Grandma-Friendly RSVP'],
  },
];

interface UgcStoryCardProps {
  story: UgcStoryItem;
  activeAudioId: string | null;
  onToggleAudio: (id: string) => void;
  onExpand: (story: UgcStoryItem) => void;
  modalOpen: boolean;
}

function UgcStoryCard({
  story,
  activeAudioId,
  onToggleAudio,
  onExpand,
  modalOpen,
}: UgcStoryCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const userPausedRef = useRef(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);

  const isSoundOn = activeAudioId === story.id && !modalOpen;

  // Auto-play silently when visible in viewport (honoring reduced-motion & manual pause)
  useEffect(() => {
    const node = cardRef.current;
    const vid = videoRef.current;
    if (!node || !vid) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting) {
          if (!prefersReduced && !userPausedRef.current && !modalOpen) {
            vid.play().catch(() => {
              /* Browser autoplay blocked cleanly; poster remains crisp */
            });
          }
        } else if (!vid.paused) {
          vid.pause();
        }
      },
      { threshold: 0.4 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [modalOpen]);

  // Pause inline preview cleanly while lightbox cinema modal is open
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    if (modalOpen && !vid.paused) {
      vid.pause();
    }
  }, [modalOpen]);

  // Sync muted state with shared activeAudioId cleanly
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !isSoundOn;
    if (isSoundOn && vid.paused) {
      userPausedRef.current = false;
      vid.play().catch(() => {});
    }
  }, [isSoundOn]);

  const handleTogglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      userPausedRef.current = false;
      vid.play().catch(() => {});
    } else {
      userPausedRef.current = true;
      vid.pause();
    }
  };

  return (
    <article
      ref={cardRef}
      data-testid={`ugc-story-card-${story.id}`}
      className="bg-[#FFFDF9] rounded-3xl border border-[#D4AF37]/35 hover:border-[#D4AF37] shadow-[0_10px_32px_rgba(15,45,86,0.06)] hover:shadow-[0_20px_44px_rgba(15,45,86,0.12)] transition-all duration-300 overflow-hidden grid grid-cols-1 md:grid-cols-[248px_1fr] xl:grid-cols-[264px_1fr]"
    >
      {/* Left 9:16 Portrait Reel Stage + Unobstructed Control Bar Below Video */}
      <div className="p-3.5 sm:p-4 bg-gradient-to-br from-[#FAF9F6] via-[#FFFDF9] to-[#F7CBD3]/20 flex flex-col items-center justify-center gap-2.5 border-b md:border-b-0 md:border-r border-[#D4AF37]/20">
        <div
          onClick={handleTogglePlay}
          className="relative w-full max-w-[264px] aspect-[9/16] rounded-[24px] overflow-hidden bg-[#0F2D56] border-2 border-[#D4AF37]/75 shadow-[0_16px_34px_-10px_rgba(15,45,86,0.28)] cursor-pointer group select-none"
        >
          <video
            ref={videoRef}
            src={story.videoSrc}
            poster={story.posterSrc}
            playsInline
            loop
            muted={!isSoundOn}
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              if (el.duration > 0) {
                setProgress((el.currentTime / el.duration) * 100);
              }
            }}
            aria-label={`${story.title} — ${story.hostAttribution} UGC video`}
            className="w-full h-full object-cover"
          />

          {/* Center Play Indicator when Paused */}
          {!isPlaying && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F2D56]/25 transition-opacity">
              <span className="w-12 h-12 rounded-full bg-[#0F2D56]/90 border-2 border-[#D4AF37] text-[#F3E5AB] flex items-center justify-center shadow-lg">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
            </div>
          )}

          {/* Slim edge scrubber along bottom bezel border */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-black/25">
            <div
              className="h-full bg-gradient-to-r from-[#F3E5AB] via-[#D4AF37] to-[#B58E24] transition-[width] duration-150"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
        </div>

        {/* Dedicated Control Pill Bar Below Bezel — Keeps Top Badge & Captions 100% Clear */}
        <div className="w-full max-w-[264px] rounded-full bg-[#0F2D56] border border-[#D4AF37]/50 px-2.5 py-1.5 flex items-center justify-between gap-1.5 shadow-sm">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? `Pause ${story.hostAttribution} video` : `Play ${story.hostAttribution} video`}
              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#FAF9F6] cursor-pointer transition"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
            </button>
            <span className="text-[10px] font-mono font-semibold text-[#F3E5AB]/90">
              {story.durationLabel}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAudio(story.id);
              }}
              aria-label={isSoundOn ? `Mute ${story.hostAttribution} video` : `Unmute ${story.hostAttribution} video`}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide transition-all cursor-pointer border ${
                isSoundOn
                  ? 'bg-[#D4AF37] text-[#0F2D56] border-[#FFFDF9]'
                  : 'bg-white/10 text-[#FAF9F6] border-[#D4AF37]/45 hover:bg-white/20'
              }`}
            >
              {isSoundOn ? (
                <>
                  <Volume2 className="w-3 h-3" />
                  <span>Sound On</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3 h-3 text-[#F3E5AB]" />
                  <span>Tap Sound</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onExpand(story);
              }}
              aria-label={`Expand ${story.hostAttribution} video fullscreen`}
              title="Watch Full Reel"
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-[#F3E5AB] border border-[#D4AF37]/45 flex items-center justify-center transition cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Story Copy & Direct Template Actions */}
      <div className="p-5 sm:p-6 flex flex-col justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FAF9F6] border border-[#D4AF37]/45 text-[10px] font-bold uppercase tracking-[0.14em] text-[#0F2D56]">
              <CategoryLineIcon category={story.occasionCategory} className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{story.occasionTag}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B58E24]">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Real Host Reel</span>
            </span>
          </div>

          <h3 className="font-serif text-xl sm:text-[22px] font-bold text-[#0F2D56] leading-snug mb-2.5">
            {story.title}
          </h3>

          <p className="text-xs sm:text-[13.5px] text-[#354A6A] leading-relaxed italic">
            {story.quote}
          </p>

          <div className="mt-3 text-xs font-semibold text-[#0F2D56]">
            {story.hostAttribution}{' '}
            <span className="text-[#B58E24] font-normal">• {story.hostContext}</span>
          </div>

          <ul className="mt-4 space-y-1.5">
            {story.highlights.map((item) => (
              <li key={item} className="flex items-center gap-2 text-xs text-[#354A6A] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-4 border-t border-[#D4AF37]/25 flex flex-wrap items-center gap-2.5">
          <Link
            to={`/templates/${story.templateSlug}`}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs tracking-wide shadow-[0_6px_18px_-5px_rgba(212,175,55,0.45)] hover:brightness-105 active:scale-95 transition-all border border-[#F3E5AB]"
          >
            <span>Preview {story.templateName}</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.4]" />
          </Link>

          <Link
            to={`/templates?category=${story.occasionCategory}`}
            className="inline-flex items-center gap-1 px-4 py-2.5 rounded-full bg-[#FAF9F6] hover:bg-[#F7CBD3]/20 border border-[#0F2D56]/20 hover:border-[#D4AF37] text-[#0F2D56] font-semibold text-xs transition-all"
          >
            <span>Explore {story.occasionPlural}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

/**
 * Interactive Homepage UGC Video Component ("Real Celebrations in Motion")
 * pairing vertical synced template/speaker reels with one-click theme previews.
 */
export default function UgcStoriesSection() {
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [modalStory, setModalStory] = useState<UgcStoryItem | null>(null);
  const [modalMuted, setModalMuted] = useState(false);
  const [modalPaused, setModalPaused] = useState(false);
  const modalVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!modalStory) return;
    setModalMuted(false);
    setModalPaused(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalStory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalStory]);

  const handleToggleAudio = (id: string) => {
    setActiveAudioId((curr) => (curr === id ? null : id));
  };

  return (
    <section
      id="stories"
      aria-labelledby="ugc-stories-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16"
    >
      {/* Unified Header Row: Real Host Walkthroughs + Verified Rating Summary */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-8">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] uppercase text-[#B58E24] mb-2">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Real Hosts &amp; Verified Reviews</span>
          </div>
          <h2
            id="ugc-stories-heading"
            className="font-serif text-3xl sm:text-4xl font-bold text-[#0F2D56]"
          >
            See The Invite Studio In Action
          </h2>
          <p className="text-sm sm:text-base text-[#4A5B78] mt-1.5 max-w-2xl">
            Watch real hosts walk through how guests open animated invitations, explore event maps, and RSVP effortlessly across timezones — tap any reel for sound.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-2.5 shrink-0">
          <div className="inline-flex flex-wrap items-center gap-2.5 px-4 py-2 rounded-2xl bg-[#FFFDF9] border border-[#D4AF37]/40 shadow-[0_6px_18px_rgba(15,45,86,0.05)]">
            <div className="flex items-center gap-0.5 text-[#D4AF37]" aria-label="4.96 out of 5 stars">
              {[0, 1, 2, 3, 4].map((i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-[#D4AF37] text-[#D4AF37]" />
              ))}
            </div>
            <span className="text-xs font-serif font-bold text-[#0F2D56]">4.96 / 5</span>
            <span className="text-[11px] text-[#4A5B78] font-medium">
              from 18,000+ Celebrations
            </span>
          </div>

          <Link
            to="/templates"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0F2D56] hover:text-[#B58E24] transition-colors whitespace-nowrap"
          >
            <span>Try a Template Yourself</span>
            <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
          </Link>
        </div>
      </div>

      {/* Adaptive Responsive Reel Grid (2-col editorial showcase, auto-scales to 3-col if 3+ added) */}
      <div
        className={`grid grid-cols-1 gap-6 sm:gap-7 ${
          UGC_STORIES.length >= 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
        }`}
      >
        {UGC_STORIES.map((story) => (
          <UgcStoryCard
            key={story.id}
            story={story}
            activeAudioId={activeAudioId}
            onToggleAudio={handleToggleAudio}
            onExpand={(s) => {
              setActiveAudioId(null);
              setModalStory(s);
            }}
            modalOpen={Boolean(modalStory)}
          />
        ))}
      </div>

      {/* Expanded Lightbox Cinema Reel Modal */}
      {modalStory && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${modalStory.hostAttribution} — ${modalStory.occasionTag}`}
          onClick={() => setModalStory(null)}
          className="fixed inset-0 z-[120] bg-[#08162D]/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[390px] flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between text-[#FAF9F6] px-1">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#F3E5AB]">
                  {modalStory.occasionTag} • {modalStory.hostAttribution}
                </p>
                <p className="font-serif text-base font-bold truncate">{modalStory.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalStory(null)}
                aria-label="Close video modal"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-[#D4AF37]/60 text-[#F3E5AB] flex items-center justify-center shrink-0 cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onClick={() => {
                const v = modalVideoRef.current;
                if (!v) return;
                if (v.paused) {
                  v.play().catch(() => {});
                  setModalPaused(false);
                } else {
                  v.pause();
                  setModalPaused(true);
                }
              }}
              className="relative w-full aspect-[9/16] max-h-[70vh] rounded-[28px] overflow-hidden bg-[#0F2D56] border-2 border-[#D4AF37] shadow-2xl cursor-pointer"
            >
              <video
                ref={modalVideoRef}
                src={modalStory.videoSrc}
                poster={modalStory.posterSrc}
                autoPlay
                playsInline
                loop
                muted={modalMuted}
                className="w-full h-full object-contain bg-[#08162D]"
              />
              {modalPaused && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0F2D56]/25">
                  <span className="w-14 h-14 rounded-full bg-[#0F2D56]/90 border-2 border-[#D4AF37] text-[#F3E5AB] flex items-center justify-center shadow-lg">
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  </span>
                </div>
              )}
            </div>

            {/* Clean Cinema Controls Below Modal Video — Captions Remain Unobstructed */}
            <div className="flex items-center justify-between w-full px-3 py-2 rounded-full bg-[#0F2D56] border border-[#D4AF37]/60 text-xs">
              <button
                type="button"
                onClick={() => {
                  const v = modalVideoRef.current;
                  if (!v) return;
                  if (v.paused) {
                    v.play().catch(() => {});
                    setModalPaused(false);
                  } else {
                    v.pause();
                    setModalPaused(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-[#FAF9F6] font-semibold px-2.5 py-1 rounded-full hover:bg-white/10 cursor-pointer"
              >
                {modalPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{modalPaused ? 'Play' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={() => setModalMuted((m) => !m)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37] text-[#0F2D56] font-bold cursor-pointer"
              >
                {modalMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{modalMuted ? 'Muted' : 'Sound On'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 w-full">
              <Link
                to={`/templates/${modalStory.templateSlug}`}
                onClick={() => setModalStory(null)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] text-[#0F2D56] font-bold text-xs shadow-lg hover:brightness-105 transition border border-[#F3E5AB]"
              >
                <span>Customize {modalStory.templateName}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to={`/templates?category=${modalStory.occasionCategory}`}
                onClick={() => setModalStory(null)}
                className="inline-flex items-center px-5 py-2.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 text-[#FAF9F6] font-semibold text-xs transition"
              >
                <span>See All {modalStory.occasionPlural}</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}


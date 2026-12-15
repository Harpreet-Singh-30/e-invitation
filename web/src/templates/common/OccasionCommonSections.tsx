import { motion } from 'framer-motion';
import { useCelebrationState } from './useMasterWeddingState';
import FloatingMusicButton from './FloatingMusicButton';
import FooterSocialLinks from './FooterSocialLinks';
import { SharedLightboxModal, SharedVideoModal } from './MediaModals';
import {
  CelebrationEventPoster3D,
  CelebrationTiltCard3D,
  OccasionCrestSvg,
  type OccasionCrestKind,
} from './OccasionStagePrimitives';

export type CelebrationStateReturn = ReturnType<typeof useCelebrationState>;

export const OCCASION_SECTION_REVEAL = {
  initial: { opacity: 0, y: 22 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 'some' as const },
  transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const },
};

export type OccasionLayoutVariant = 'default' | 'comic' | 'couture' | 'festival' | 'storybook';

export const DEFAULT_OCCASION_SECTION_ORDER = [
  'welcome',
  'family',
  'story',
  'events',
  'gallery',
  'video',
  'rsvp',
  'guest_info',
  'contact',
  'guestbook',
] as const;

export interface OccasionBodyProps {
  s: CelebrationStateReturn;
  crestKind: OccasionCrestKind;
  heroFallbackPhoto: string;
  isThumbnail?: boolean;
  audioLabel?: string;
  layoutVariant?: OccasionLayoutVariant;
  defaultSectionOrder?: readonly string[];
  interactiveSlot?: React.ReactNode;
  labels?: {
    welcomeHeading?: string;
    familyEyebrow?: string;
    familyTitle?: string;
    storyEyebrow?: string;
    storyTitle?: string;
    eventsEyebrow?: string;
    eventsTitle?: string;
    rsvpEyebrow?: string;
    rsvpTitle?: string;
    guestbookTitle?: string;
    closingQuote?: string;
  };
}

/**
 * Shared 3D interactive section stack rendering Welcome, Family/Hosts, Story & Milestones,
 * Collector Event Posters, Filterable Gallery Albums, Centered Videos, Live DB RSVP,
 * Guest Info Accordion, Hospitality Contacts, Guestbook Wishes & Floating Music Suite.
 * Supports host-configurable section ordering and theme-specific layout variants.
 */
export function OccasionBodySections({
  s,
  crestKind,
  heroFallbackPhoto,
  isThumbnail = false,
  audioLabel = 'Celebration Suite',
  layoutVariant = 'default',
  defaultSectionOrder,
  interactiveSlot,
  labels = {},
}: OccasionBodyProps) {
  const { t, isNonEmpty } = s;
  if (isThumbnail && !s.isScrollableThumbnail) return null;

  const isComic = layoutVariant === 'comic';
  const isCouture = layoutVariant === 'couture';
  const cardSurfaceClass = isComic
    ? 'border-[3px] border-black shadow-[6px_6px_0_#000] rounded-2xl'
    : isCouture
    ? 'border border-[var(--occ-border)] rounded-xl shadow-sm'
    : 'border border-[var(--occ-border)] rounded-[2rem]';

  const activeOrderSource =
    s.sectionOrder && s.sectionOrder.length > 0
      ? s.sectionOrder
      : defaultSectionOrder && defaultSectionOrder.length > 0
      ? [...defaultSectionOrder]
      : [...DEFAULT_OCCASION_SECTION_ORDER];

  const orderedSectionKeys: string[] = [];
  for (const key of activeOrderSource) {
    if (!orderedSectionKeys.includes(key)) orderedSectionKeys.push(key);
  }
  for (const key of DEFAULT_OCCASION_SECTION_ORDER) {
    if (!orderedSectionKeys.includes(key)) orderedSectionKeys.push(key);
  }

  const mealOptions: string[] = Array.isArray(s.rsvpCfg.meal_options)
    ? s.rsvpCfg.meal_options
    : ['Vegetarian', 'Non-Vegetarian', 'Vegan'];

  const renderSection = (sectionKey: string): React.ReactNode => {
    switch (sectionKey) {
      case 'welcome':
        return (
          s.hasWelcome && (
            <motion.section
              key="welcome"
              {...OCCASION_SECTION_REVEAL}
              id="section-welcome"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-3xl mx-auto"
            >
              <CelebrationTiltCard3D
                intensity={isCouture ? 2 : 5}
                className={`${cardSurfaceClass} bg-[var(--occ-card)] p-7 sm:p-11 text-center`}
              >
                <div className="flex justify-center mb-3 text-[var(--occ-accent)]">
                  <OccasionCrestSvg kind={crestKind} className="w-10 h-10" />
                </div>
                <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[var(--occ-accent)] mb-2">
                  {labels.welcomeHeading || t('welcome.eyebrow')}
                </p>
                {isNonEmpty(s.welcomeCfg.welcome_title) && (
                  <h2 className="ih-stage-display text-2xl sm:text-3xl font-semibold text-[var(--occ-ink)] mb-5">
                    {s.welcomeCfg.welcome_title}
                  </h2>
                )}
                <div className="space-y-4 text-sm sm:text-base text-[var(--occ-muted)] leading-relaxed whitespace-pre-line">
                  {s.welcomeMsgFallback}
                </div>
                {isNonEmpty(s.welcomeCfg.closing_note) && (
                  <p className="ih-stage-serif italic text-lg text-[var(--occ-accent)] mt-6">
                    {s.welcomeCfg.closing_note}
                  </p>
                )}
              </CelebrationTiltCard3D>
            </motion.section>
          )
        );
      case 'family':
        return (
          s.hasFamily && (
            <motion.section
              key="family"
              {...OCCASION_SECTION_REVEAL}
              id="section-family"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-5xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {s.familyCfg.hosted_by || labels.familyEyebrow || t('family.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.familyCfg.family_section_title || labels.familyTitle || t('family.title')}
            </h2>
            {isNonEmpty(s.familyCfg.family_section_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] max-w-2xl mx-auto mt-2">
                {s.familyCfg.family_section_subtitle}
              </p>
            )}
            {isNonEmpty(s.familyCfg.request_line) && (
              <p className="text-sm text-[var(--occ-muted)] max-w-2xl mx-auto mt-2">
                {s.familyCfg.request_line}
              </p>
            )}
          </div>

          {(s.hasP1 || s.hasP2) && (
            <div
              className={`grid gap-6 mb-8 ${
                s.hasP1 && s.hasP2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto'
              }`}
            >
              {s.hasP1 && (
                <CelebrationTiltCard3D className="rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--occ-accent)] mb-2">
                    {s.familyCfg.side1_heading || t('family.side1')}
                  </p>
                  <h3 className="ih-stage-display text-xl font-semibold text-[var(--occ-ink)]">
                    {s.familyCfg.partner1_family_name}
                  </h3>
                  {isNonEmpty(s.familyCfg.partner1_family_city) && (
                    <p className="text-xs text-[var(--occ-muted)] mt-1">
                      {s.familyCfg.partner1_family_city}
                    </p>
                  )}
                  {isNonEmpty(s.p1Parents) && (
                    <p className="ih-stage-serif italic text-base text-[var(--occ-accent)] mt-3">
                      {s.p1Parents}
                    </p>
                  )}
                </CelebrationTiltCard3D>
              )}
              {s.hasP2 && (
                <CelebrationTiltCard3D className="rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--occ-accent)] mb-2">
                    {s.familyCfg.side2_heading || t('family.side2')}
                  </p>
                  <h3 className="ih-stage-display text-xl font-semibold text-[var(--occ-ink)]">
                    {s.familyCfg.partner2_family_name}
                  </h3>
                  {isNonEmpty(s.familyCfg.partner2_family_city) && (
                    <p className="text-xs text-[var(--occ-muted)] mt-1">
                      {s.familyCfg.partner2_family_city}
                    </p>
                  )}
                  {isNonEmpty(s.p2Parents) && (
                    <p className="ih-stage-serif italic text-base text-[var(--occ-accent)] mt-3">
                      {s.p2Parents}
                    </p>
                  )}
                </CelebrationTiltCard3D>
              )}
            </div>
          )}

          {s.familyMembers.length > 0 && (
            <div
              className={`grid gap-5 mb-6 ${
                s.familyMembers.length === 1
                  ? 'grid-cols-1 max-w-md mx-auto'
                  : s.familyMembers.length === 2
                  ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                  : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {s.familyMembers.map((member, idx) => (
                <CelebrationTiltCard3D
                  key={member.id || idx}
                  className="rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-5 flex items-center gap-4"
                >
                  {member.photo ? (
                    <img
                      src={member.photo}
                      alt={member.name}
                      className="w-16 h-16 rounded-full object-cover border-2 border-[var(--occ-border)] shrink-0"
                      style={{
                        objectPosition: s.getMemberImagePosition(member, idx),
                      }}
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full flex items-center justify-center font-bold text-lg bg-[var(--occ-surface)] border border-[var(--occ-border)] text-[var(--occ-accent)] shrink-0">
                      {s.unicodeInitial(member.name)}
                    </div>
                  )}
                  <div className="min-w-0">
                    {member.side && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--occ-accent)] block">
                        {member.side}
                      </span>
                    )}
                    <h4 className="font-semibold text-[var(--occ-ink)] truncate">
                      {member.name}
                    </h4>
                    {member.relation && (
                      <p className="text-xs text-[var(--occ-muted)] truncate">
                        {member.relation}
                      </p>
                    )}
                  </div>
                </CelebrationTiltCard3D>
              ))}
            </div>
          )}

          {s.compliments.length > 0 && (
            <div className="rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-5 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--occ-accent)] mb-2">
                {s.familyCfg.compliments_heading || t('family.compliments')}
              </p>
              <p className="text-xs sm:text-sm text-[var(--occ-muted)]">
                {s.compliments.join(' • ')}
              </p>
            </div>
          )}
            </motion.section>
          )
        );
      case 'story':
        return (
          s.hasStory && (
            <motion.section
              key="story"
              {...OCCASION_SECTION_REVEAL}
              id="section-story"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-5xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {labels.storyEyebrow || t('story.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.storyCfg.story_title || labels.storyTitle || t('story.title')}
            </h2>
            {isNonEmpty(s.storyCfg.story_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.storyCfg.story_subtitle}
              </p>
            )}
          </div>

          {s.storyParas.length > 0 && (
            <div className="max-w-3xl mx-auto text-center space-y-4 text-sm sm:text-base text-[var(--occ-muted)] leading-relaxed mb-10">
              {s.storyParas.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          )}

          {s.milestones.length > 0 && (
            <>
              {isNonEmpty(s.storyCfg.milestones_heading) && (
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--occ-accent)] text-center mb-5">
                  {s.storyCfg.milestones_heading}
                </p>
              )}
              <div
                className={`grid gap-6 ${
                  s.milestones.length === 1
                    ? 'grid-cols-1 max-w-md mx-auto'
                    : s.milestones.length === 2
                    ? 'grid-cols-1 md:grid-cols-2 max-w-3xl mx-auto'
                    : 'grid-cols-1 md:grid-cols-3'
                }`}
              >
                {s.milestones.map((ms, idx) => (
                  <CelebrationTiltCard3D
                    key={ms.id || idx}
                    className="rounded-3xl overflow-hidden border border-[var(--occ-border)] bg-[var(--occ-card)] h-full flex flex-col"
                  >
                    {ms.photo && (
                      <div className="h-44 overflow-hidden">
                        <img
                          src={ms.photo}
                          alt={ms.label || `Milestone ${idx + 1}`}
                          className="w-full h-full object-cover"
                          style={{
                            objectPosition: s.getMilestoneImagePosition(ms, idx, ms.photo),
                          }}
                        />
                      </div>
                    )}
                    <div className="p-5 flex-1">
                      {ms.date && (
                        <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--occ-accent)]">
                          {ms.date}
                        </span>
                      )}
                      {ms.label && (
                        <h3 className="ih-stage-display text-lg font-semibold text-[var(--occ-ink)] mt-1 mb-2">
                          {ms.label}
                        </h3>
                      )}
                      {ms.description && (
                        <p className="text-xs sm:text-sm text-[var(--occ-muted)] leading-relaxed">
                          {ms.description}
                        </p>
                      )}
                    </div>
                  </CelebrationTiltCard3D>
                ))}
              </div>
            </>
          )}
            </motion.section>
          )
        );
      case 'events':
        return (
          s.hasEvents && (
            <motion.section
              key="events"
              {...OCCASION_SECTION_REVEAL}
              id="section-events"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-5xl mx-auto"
            >
          <div className="text-center mb-10">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {labels.eventsEyebrow || t('events.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.custom.events_section?.events_title || labels.eventsTitle || t('events.title')}
            </h2>
            {isNonEmpty(s.custom.events_section?.events_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.custom.events_section.events_subtitle}
              </p>
            )}
          </div>

          <div className="space-y-6">
            {s.visibleEvents.map((ev, idx) => (
              <CelebrationEventPoster3D
                key={ev.id || ev.key || idx}
                ev={ev}
                index={idx}
                fallbackPhoto={heroFallbackPhoto}
                posterPosition={s.getEventImagePosition(
                  ev,
                  idx,
                  ev.posterImageUrl || heroFallbackPhoto
                )}
                onDownloadIcs={s.downloadIcs}
                labels={{
                  dateLabel: t('events.dateLabel'),
                  timeLabel: t('events.timeLabel'),
                  venueLabel: t('events.venueLabel'),
                  dressCodeLabel: t('events.dressCodeLabel'),
                  addCalendar: t('events.addCalendar'),
                  openMaps: t('events.openMaps'),
                  addressLocked: t('events.addressLocked'),
                  addressUnlockedBadge: t('events.addressUnlockedBadge'),
                }}
              />
            ))}
          </div>
            </motion.section>
          )
        );
      case 'gallery':
        return (
          s.hasGallery && (
            <motion.section
              key="gallery"
              {...OCCASION_SECTION_REVEAL}
              id="section-gallery"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-6xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {t('gallery.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.galleryCfg.gallery_title || t('gallery.title')}
            </h2>
            {isNonEmpty(s.galleryCfg.gallery_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.galleryCfg.gallery_subtitle}
              </p>
            )}

            {s.rawAlbums.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 mt-6">
                <button
                  type="button"
                  onClick={() => s.setActiveAlbum('All')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    s.activeAlbum === 'All'
                      ? 'text-[var(--occ-btn-ink)]'
                      : 'border border-[var(--occ-border)] text-[var(--occ-muted)]'
                  }`}
                  style={s.activeAlbum === 'All' ? { background: 'var(--occ-btn-bg)' } : undefined}
                >
                  {t('gallery.allAlbum')} ({s.rawGalleryPhotos.length})
                </button>
                {s.rawAlbums.map((alb) => (
                  <button
                    key={alb.id || alb.album_name}
                    type="button"
                    onClick={() => s.setActiveAlbum(alb.album_name)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      s.activeAlbum === alb.album_name
                        ? 'text-[var(--occ-btn-ink)]'
                        : 'border border-[var(--occ-border)] text-[var(--occ-muted)]'
                    }`}
                    style={
                      s.activeAlbum === alb.album_name
                        ? { background: 'var(--occ-btn-bg)' }
                        : undefined
                    }
                  >
                    {alb.album_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div
            className={`grid gap-5 ${
              s.filteredPhotos.length === 1
                ? 'grid-cols-1 max-w-md mx-auto'
                : s.filteredPhotos.length === 2
                ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {s.filteredPhotos.map((ph, idx) => (
              <CelebrationTiltCard3D
                key={ph.id || idx}
                className="rounded-3xl overflow-hidden border border-[var(--occ-border)] bg-[var(--occ-card)] cursor-pointer group"
              >
                <button
                  type="button"
                  onClick={() => s.setLightboxIdx(idx)}
                  className="w-full text-left block cursor-pointer"
                >
                  <div className="aspect-[4/3] overflow-hidden relative">
                    <img
                      src={ph.image}
                      alt={ph.caption || `Memory ${idx + 1}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      style={{ objectPosition: s.getGalleryImagePosition(ph, idx) }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                    {ph.caption && (
                      <p className="absolute bottom-3 left-4 right-4 text-xs text-white/95 font-medium line-clamp-2">
                        {ph.caption}
                      </p>
                    )}
                  </div>
                </button>
              </CelebrationTiltCard3D>
            ))}
          </div>
            </motion.section>
          )
        );
      case 'video':
        return (
          s.hasVideo && (
            <motion.section
              key="video"
              {...OCCASION_SECTION_REVEAL}
              id="section-video"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-5xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {t('video.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.videoCfg.video_section_title || t('video.title')}
            </h2>
            {isNonEmpty(s.videoCfg.video_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.videoCfg.video_subtitle}
              </p>
            )}
          </div>

          <div
            className={`grid gap-6 justify-items-center ${
              s.rawVideos.length === 1
                ? 'grid-cols-1 max-w-3xl mx-auto'
                : s.rawVideos.length === 2
                ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {s.rawVideos.map((vid, idx) => (
              <CelebrationTiltCard3D
                key={vid.id || idx}
                className="w-full max-w-xl rounded-3xl overflow-hidden border border-[var(--occ-border)] bg-[var(--occ-card)]"
              >
                <div className="relative aspect-video bg-black/50 flex items-center justify-center overflow-hidden">
                  <img
                    src={vid.thumbnail || s.heroPhotoSrc}
                    alt={vid.video_title}
                    className="w-full h-full object-cover opacity-80"
                    style={{
                      objectPosition: s.getVideoImagePosition(
                        vid,
                        idx,
                        vid.thumbnail || s.heroPhotoSrc
                      ),
                    }}
                  />
                  <div className="absolute inset-0 bg-black/35 flex flex-col items-center justify-center p-4 text-center">
                    <button
                      type="button"
                      onClick={() => s.setActiveVideo(vid)}
                      className="w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-transform hover:scale-110 cursor-pointer"
                      style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
                      aria-label={`Play ${vid.video_title}`}
                    >
                      <span className="text-xl ml-1">▶</span>
                    </button>
                    <span className="mt-3 text-sm font-semibold text-white">
                      {vid.video_title}
                    </span>
                  </div>
                </div>
              </CelebrationTiltCard3D>
            ))}
          </div>
            </motion.section>
          )
        );
      case 'rsvp':
        return (
          s.hasRsvp && (
            <motion.section
              key="rsvp"
              {...OCCASION_SECTION_REVEAL}
              id="section-rsvp"
              className="relative z-10 py-14 px-4 sm:px-8 max-w-2xl mx-auto"
            >
              <div className={`${cardSurfaceClass} bg-[var(--occ-card)] p-7 sm:p-10 shadow-2xl`}>
            <div className="text-center mb-6">
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
                {labels.rsvpEyebrow || 'RSVP'}
              </p>
              <h2 className="ih-stage-display text-3xl font-semibold text-[var(--occ-ink)] mt-1">
                {s.rsvpCfg.rsvp_title || labels.rsvpTitle || t('rsvp.title')}
              </h2>
              {isNonEmpty(s.rsvpCfg.rsvp_intro) && (
                <p className="text-sm text-[var(--occ-muted)] mt-2">{s.rsvpCfg.rsvp_intro}</p>
              )}
              {s.rsvpDeadline && (
                <p className="text-xs font-semibold text-[var(--occ-accent)] mt-2">
                  {t('rsvp.deadlinePrefix')}: {s.formatFriendlyDate(s.rsvpDeadline, s.lang)}
                </p>
              )}
            </div>

            {s.rsvpSubmitted ? (
              <div className="p-6 rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-surface)] text-center space-y-3">
                <div className="text-3xl">✨</div>
                <h3 className="ih-stage-display text-xl font-semibold text-[var(--occ-accent)]">
                  {t('rsvp.confirmedTitle')}
                </h3>
                <p className="text-sm text-[var(--occ-muted)]">
                  {s.rsvpCfg.confirmation_message || 'Thank you! Your RSVP has been recorded.'}
                </p>
                <button
                  type="button"
                  onClick={() => s.setRsvpSubmitted(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold border border-[var(--occ-border)] text-[var(--occ-accent)] cursor-pointer"
                >
                  {t('rsvp.modifyBtn')}
                </button>
              </div>
            ) : (
              <form onSubmit={s.handleRsvpSubmit} className="space-y-4">
                {s.rsvpHousehold ? (
                  <div className="p-3.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--occ-ink)]">
                      {s.rsvpHousehold.householdName || 'Guest Party'}
                    </span>
                    <span className="text-[var(--occ-accent)]">
                      Max {s.rsvpHousehold.maxGuests || s.rsvpGuests} {t('rsvp.guestPlural')}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      value={s.rsvpGuestName}
                      onChange={(e) => s.setRsvpGuestName(e.target.value)}
                      placeholder={t('rsvp.namePlaceholder')}
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="tel"
                        value={s.rsvpPhone}
                        onChange={(e) => s.setRsvpPhone(e.target.value)}
                        placeholder={t('rsvp.phonePlaceholder')}
                        className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                      />
                      <input
                        type="email"
                        value={s.rsvpEmail}
                        onChange={(e) => s.setRsvpEmail(e.target.value)}
                        placeholder={t('rsvp.emailPlaceholder')}
                        className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => s.setRsvpAttending(true)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      s.rsvpAttending
                        ? 'border-[var(--occ-accent)] bg-[var(--occ-surface)] text-[var(--occ-ink)]'
                        : 'border-[var(--occ-border)] bg-[var(--occ-bg)] text-[var(--occ-muted)]'
                    }`}
                  >
                    ✓ {t('rsvp.attendingLabel')}
                  </button>
                  <button
                    type="button"
                    onClick={() => s.setRsvpAttending(false)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      !s.rsvpAttending
                        ? 'border-[var(--occ-accent)] bg-[var(--occ-surface)] text-[var(--occ-ink)]'
                        : 'border-[var(--occ-border)] bg-[var(--occ-bg)] text-[var(--occ-muted)]'
                    }`}
                  >
                    ✕ {t('rsvp.regretsLabel')}
                  </button>
                </div>

                {s.rsvpAttending && s.rsvpEvents.length > 0 && (
                  <div className="space-y-2">
                    {s.rsvpEvents.map((ev) => {
                      const evId = ev.id || ev.name || '';
                      const isAtt = ev.id ? s.rsvpAttendance[ev.id] !== false : true;
                      return (
                        <label
                          key={evId}
                          className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-xs text-[var(--occ-ink)] cursor-pointer"
                        >
                          <span>{ev.name || ev.title}</span>
                          <input
                            type="checkbox"
                            checked={isAtt}
                            onChange={(e) => {
                              if (!ev.id) return;
                              s.setRsvpAttendance((prev) => ({
                                ...prev,
                                [ev.id!]: e.target.checked,
                              }));
                            }}
                          />
                        </label>
                      );
                    })}
                  </div>
                )}

                {s.rsvpCfg.ask_guest_count !== false && (
                  <select
                    value={s.rsvpGuests}
                    onChange={(e) => s.setRsvpGuests(Number(e.target.value))}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                  >
                    {Array.from(
                      { length: Math.max(1, s.rsvpHousehold?.maxGuests || 6) },
                      (_, i) => i + 1
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? t('rsvp.guestSingular') : t('rsvp.guestPlural')}
                      </option>
                    ))}
                  </select>
                )}

                {s.rsvpCfg.ask_meal_preference !== false && mealOptions.length > 0 && (
                  <select
                    value={s.rsvpMeal}
                    onChange={(e) => s.setRsvpMeal(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                  >
                    <option value="">{t('rsvp.mealLabel')}</option>
                    {mealOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}

                {s.rsvpCfg.ask_accommodation && (
                  <select
                    value={s.rsvpAccom}
                    onChange={(e) => s.setRsvpAccom(e.target.value === 'yes' ? 'yes' : 'no')}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                  >
                    <option value="no">{t('rsvp.accomNo')}</option>
                    <option value="yes">{t('rsvp.accomYes')}</option>
                  </select>
                )}

                {s.rsvpCfg.custom_question && (
                  <input
                    type="text"
                    value={s.rsvpQuestionAns}
                    onChange={(e) => s.setRsvpQuestionAns(e.target.value)}
                    placeholder={s.rsvpCfg.custom_question}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                  />
                )}

                <textarea
                  rows={2}
                  value={s.rsvpMessage}
                  onChange={(e) => s.setRsvpMessage(e.target.value)}
                  placeholder={t('rsvp.msgLabel')}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                />

                {s.rsvpError && <p className="text-xs text-rose-500 font-medium">{s.rsvpError}</p>}

                <button
                  type="submit"
                  disabled={s.rsvpBusy}
                  className="w-full py-3.5 rounded-full text-xs sm:text-sm font-bold uppercase tracking-[0.2em] cursor-pointer"
                  style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
                >
                  {t('rsvp.submitBtn')}
                </button>
              </form>
            )}
          </div>
        </motion.section>
          )
        );
      case 'guest_info':
        return (
          s.hasGuestInfo && (
            <motion.section
              key="guest_info"
              {...OCCASION_SECTION_REVEAL}
              id="section-guest_info"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-4xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {t('guestInfo.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.giCfg.guest_info_title || t('guestInfo.title')}
            </h2>
            {isNonEmpty(s.giCfg.guest_info_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.giCfg.guest_info_subtitle}
              </p>
            )}
          </div>

          <div className="space-y-3">
            {s.infoBlocks.map((block, idx) => {
              const isOpen = s.openAccIdx === idx;
              return (
                <div
                  key={block.id || idx}
                  className="rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => s.setOpenAccIdx(isOpen ? -1 : idx)}
                    className="w-full px-6 py-4 flex items-center justify-between text-left cursor-pointer"
                  >
                    <span className="font-semibold text-[var(--occ-ink)]">{block.title}</span>
                    <span className="text-[var(--occ-accent)] text-lg">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-[var(--occ-muted)] leading-relaxed">
                      {block.body}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
            </motion.section>
          )
        );
      case 'contact':
        return (
          s.hasContact && (
            <motion.section
              key="contact"
              {...OCCASION_SECTION_REVEAL}
              id="section-contact"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-4xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {t('contact.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.contactCfg.contact_title || t('contact.title')}
            </h2>
            {isNonEmpty(s.contactCfg.contact_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.contactCfg.contact_subtitle}
              </p>
            )}
          </div>

          <div
            className={`grid gap-5 ${
              s.contacts.length === 1 ? 'grid-cols-1 max-w-md mx-auto' : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {s.contacts.map((c, idx) => (
              <div
                key={c.id || idx}
                className="rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 text-center space-y-2"
              >
                {c.label && (
                  <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--occ-accent)]">
                    {c.label}
                  </span>
                )}
                <h3 className="ih-stage-display text-lg font-semibold text-[var(--occ-ink)]">
                  {c.name}
                </h3>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {c.phone && (
                    <a
                      href={`tel:${c.phone.replace(/\s+/g, '')}`}
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold border border-[var(--occ-border)] text-[var(--occ-accent)]"
                    >
                      📞 {t('contact.callBtn')}
                    </a>
                  )}
                  {c.whatsapp && (
                    <a
                      href={`https://wa.me/${c.whatsapp.replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-600 text-white"
                    >
                      💬 {t('contact.whatsappBtn')}
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
            </motion.section>
          )
        );
      case 'guestbook':
        return (
          s.hasGuestbook && (
            <motion.section
              key="guestbook"
              {...OCCASION_SECTION_REVEAL}
              id="section-guestbook"
              className="relative z-10 py-12 px-4 sm:px-8 max-w-5xl mx-auto"
            >
          <div className="text-center mb-8">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--occ-accent)]">
              {t('guestbook.eyebrow')}
            </p>
            <h2 className="ih-stage-display text-3xl sm:text-4xl font-semibold text-[var(--occ-ink)] mt-1">
              {s.gbCfg.guestbook_title || labels.guestbookTitle || t('guestbook.title')}
            </h2>
            {isNonEmpty(s.gbCfg.guestbook_subtitle) && (
              <p className="text-sm text-[var(--occ-muted)] mt-2">
                {s.gbCfg.guestbook_subtitle}
              </p>
            )}
          </div>

          {s.localWishes.length > 0 && (
            <div
              className={`grid gap-5 mb-8 ${
                s.localWishes.length === 1 ? 'grid-cols-1 max-w-xl mx-auto' : 'grid-cols-1 md:grid-cols-2'
              }`}
            >
              {s.localWishes.map((w, idx) => (
                <CelebrationTiltCard3D
                  key={w.id || idx}
                  className="rounded-2xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6"
                >
                  <p className="ih-stage-serif italic text-base text-[var(--occ-ink)] leading-relaxed mb-3">
                    &ldquo;{w.message}&rdquo;
                  </p>
                  <div className="text-xs font-semibold text-[var(--occ-accent)]">
                    {w.name}
                    {w.relation && (
                      <span className="text-[var(--occ-muted)] font-normal"> • {w.relation}</span>
                    )}
                  </div>
                </CelebrationTiltCard3D>
              ))}
            </div>
          )}

          {s.allowWishes && (
            <form
              onSubmit={s.handleWishSubmit}
              className="max-w-xl mx-auto rounded-3xl border border-[var(--occ-border)] bg-[var(--occ-card)] p-6 space-y-3"
            >
              <h3 className="text-sm font-semibold text-[var(--occ-ink)]">
                {t('guestbook.leaveTitle')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={s.wishName}
                  onChange={(e) => s.setWishName(e.target.value)}
                  placeholder={t('guestbook.yourName')}
                  className="px-3.5 py-2 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                />
                <input
                  type="text"
                  value={s.wishRel}
                  onChange={(e) => s.setWishRel(e.target.value)}
                  placeholder={t('guestbook.relationOpt')}
                  className="px-3.5 py-2 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
                />
              </div>
              <textarea
                rows={2}
                required
                value={s.wishMsg}
                onChange={(e) => s.setWishMsg(e.target.value)}
                placeholder={t('guestbook.yourWish')}
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--occ-bg)] border border-[var(--occ-border)] text-sm text-[var(--occ-ink)]"
              />
              {s.wishStatus && <p className="text-xs text-[var(--occ-accent)]">{s.wishStatus}</p>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-full text-xs font-bold uppercase tracking-widest cursor-pointer"
                style={{ background: 'var(--occ-btn-bg)', color: 'var(--occ-btn-ink)' }}
              >
                {t('guestbook.sendBtn')}
              </button>
            </form>
          )}
            </motion.section>
          )
        );
      default:
        return null;
    }
  };

  return (
    <>
      {interactiveSlot && (
        <div className="relative z-10 py-8 px-4 sm:px-8 max-w-5xl mx-auto space-y-6">
          {interactiveSlot}
        </div>
      )}

      {orderedSectionKeys.map((secKey) => renderSection(secKey))}

      {/* FOOTER */}
      <footer
        id="section-footer"
        className="relative z-10 py-12 px-4 text-center border-t border-[var(--occ-border)] bg-[var(--occ-surface)]/80"
      >
        <p className="ih-stage-display text-lg font-semibold text-[var(--occ-accent)] mb-1">
          {s.footerNames || s.coupleLine || s.p1}
        </p>
        <p className="ih-stage-serif italic text-sm text-[var(--occ-muted)] mb-3">
          {s.footerCfg.footer_message || labels.closingQuote || ''}
        </p>
        <FooterSocialLinks
          links={s.footerSocialLinks}
          className="flex items-center justify-center gap-3 my-4"
          itemClassName="w-9 h-9 rounded-full border border-[var(--occ-border)] text-[var(--occ-accent)] flex items-center justify-center hover:opacity-80 transition"
        />
        {s.showBranding && (
          <p className="text-[11px] uppercase tracking-widest text-[var(--occ-muted)]/70">
            Crafted on {s.brandName}
          </p>
        )}
      </footer>

      {!isThumbnail && (
        <>
          <FloatingMusicButton
            playing={s.musicPlaying}
            onClick={() => s.toggleMusic()}
            label={s.musicPlaying ? t('audio.playing') : audioLabel}
            musicTitle={s.musicTitle}
            buttonClassName="border-[var(--occ-border)] bg-[var(--occ-surface)] text-[var(--occ-accent)]"
          />
          <SharedLightboxModal
            photo={s.lightboxIdx !== null ? s.filteredPhotos[s.lightboxIdx] : null}
            onClose={() => s.setLightboxIdx(null)}
          />
          <SharedVideoModal
            video={s.activeVideo}
            previewMode={s.previewMode}
            fallbackThumb={s.heroPhotoSrc}
            thumbPosition={
              s.activeVideo
                ? s.getVideoImagePosition(
                    s.activeVideo,
                    s.rawVideos.indexOf(s.activeVideo),
                    s.activeVideo.thumbnail || s.heroPhotoSrc
                  )
                : undefined
            }
            onClose={() => s.setActiveVideo(null)}
          />
        </>
      )}
    </>
  );
}


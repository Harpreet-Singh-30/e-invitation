import { useState, useEffect, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import BrandLogo from '../components/BrandLogo';
import CategoryLineIcon from '../components/CategoryLineIcon';

const OCCASION_TYPES = [
  { value: 'wedding', label: 'Wedding', icon: '💒', desc: 'Luxury multi-event wedding suites & traditions' },
  { value: 'engagement', label: 'Engagement', icon: '💍', desc: 'Ring ceremonies, Roka, Sagai & proposal soirées' },
  { value: 'birthday', label: 'Birthday', icon: '🎂', desc: 'Milestone celebrations, kids parties & soirées' },
  { value: 'anniversary', label: 'Anniversary', icon: '💝', desc: 'Silver, golden & romantic milestones' },
  { value: 'baby_shower', label: 'Baby Shower', icon: '👶', desc: 'Warm blessings & starlight lullabies' },
  { value: 'housewarming', label: 'Housewarming', icon: '🏠', desc: 'Griha Pravesh & new home celebrations' },
  { value: 'party', label: 'Party', icon: '🎉', desc: 'Cocktail evenings, retro disco & VIP bashes' },
  { value: 'religious', label: 'Religious Celebration', icon: '🙏', desc: 'Poojas, Kirtans, Communions & Eid Galas' },
  { value: 'family_celebration', label: 'Family Celebration', icon: '👨‍👩‍👧‍👦', desc: 'Reunions, picnics & Diwali Milan' },
  { value: 'other', label: 'Other', icon: '✨', desc: 'Galas, summits, honors & special gatherings' },
];

const TEMPLATE_NAMES: Record<string, string> = {
  'royal-jaipur': 'Royal Jaipur (Master Wedding)',
  'udaipur-editorial': 'Udaipur Editorial (Luxury Couture)',
  'bhangra-mela': 'Patiala Di Baraat (Punjabi Mela)',
  'temple-kanjeevaram': 'Kanchipuram Sanctuary (Temple Silk)',
  'mughal-charbagh': 'Noor-e-Charbagh (Moonlit Courtyard)',
  'kalamkari-atelier': 'Pichwai & Kalamkari Atelier',
  'gulab-mahal': 'Gulab Mahal (Ivory Floral Romance)',
  'art-deco-noir': 'Art Deco Noir',
  'imperial-burgundy': 'Imperial Burgundy',
  'botanical-romance': 'Botanical Romance',
  'phulkari-celebration': 'Phulkari Celebration',
  'coastal-pearl': 'Coastal Pearl',
  'ivory-kayal': 'Ivory Kayal',
  'marigold-courtyard': 'Marigold Courtyard',
  'midnight-vows': 'Midnight Vows',
  // Birthday (All Life Stages & Audiences)
  'safari-wild-one': 'Wild One Safari (Baby Boy 0–2 Yrs)',
  'little-astronaut-boy': 'Starbound Astronaut Teddy (Baby Boy 0–2 Yrs)',
  'fairy-petal-baby-girl': 'Ivory Butterfly Conservatory (Baby Girl 0–2 Yrs)',
  'toddler-cloud-bounce': 'Cloud Carousel & Balloons (Toddlers 2–3 Yrs)',
  'comic-superhero-hq': 'Superhero Comic Issue #7 (Boys 3–12 Yrs)',
  'cosmic-quest-kids': 'Cosmic Quest & Gaming Lab (Boys 8–11 Yrs)',
  'enchanted-storybook-birthday': 'Storybook Fairy & Wonder (Girls 3–6 Yrs)',
  'mermaid-lagoon-girls': 'Iridescent Mermaid Lagoon (Girls 3–12 Yrs)',
  'retro-synth-arcade': 'Neon Synthwave Arcade (Teens 13–17 Yrs)',
  'velvet-festival-pass': 'VIP Backstage Festival Pass (Teens 13–19 Yrs)',
  'golden-milestone': 'Golden Rooftop Soirée (Men & Young Adults 20+ Yrs)',
  'vintage-distillery-milestone': 'Oak & Amber Supper Club (Men 30–55 Yrs)',
  'couture-botanical-women': 'Parisian Botanical Couture (Women 20+ Yrs)',
  'emerald-heirloom-jubilee': 'Warm Heritage Golden Years (Seniors 60+ Yrs)',
  'birthday-joy': 'Golden Rooftop Soirée (Youngster 18–29 Yrs)',
  // Engagement
  'velvet-ring-exchange': 'Velvet Ring Exchange',
  'roka-marigold-courtyard': 'Saffron Roka Courtyard',
  'starlight-rooftop-soiree': 'Starlight Rooftop Proposal',
  'botanical-promise-garden': 'Conservatory Promise Brunch',
  'emerald-pearl-sagai': 'Emerald & Pearl Sagai',
  // Anniversary
  'silver-jubilee': 'Silver Jubilee Elegance',
  'golden-jubilee-50th': '50th Golden Jubilee',
  'ruby-romance-40th': 'Ruby Romance 40th',
  'boho-sunset-vows': 'Bohemian Sunset Vows',
  'monochrome-film-noir-anniversary': 'Cinematic Noir Anniversary',
  // Baby Shower
  'celestial-lullaby': 'Celestial Lullaby',
  'woodland-fable-shower': 'Woodland Fable Shower',
  'royal-little-prince-princess': 'Royal Nursery Crown',
  'sunshine-meadow-shower': 'Here Comes The Sun',
  'boho-rainbow-miracle': 'Boho Rainbow Miracle',
  // Housewarming
  'hearth-heritage': 'Hearth & Heritage',
  'scandi-minimal-haven': 'Scandi Minimalist Sanctuary',
  'rajasthani-jharokha-griha': 'Rajasthani Jharokha Griha',
  'urban-terrace-soiree': 'Urban Terrace Loft',
  'coastal-breeze-home': 'Coastal Sea Breeze Haven',
  // Party
  'midnight-soiree': 'Velvet Midnight Soirée',
  'tropical-sunset-luau': 'Tropical Sunset Luau',
  'studio54-disco-glam': 'Studio 54 Disco Glam',
  'speakeasy-roaring-twenties': 'Roaring 20s Speakeasy',
  'poolside-sun-drenched-bash': 'Palm Springs Poolside Bash',
  // Religious
  'divya-mandap': 'Divya Mandap',
  'shree-ganesh-vandana': 'Shree Ganesh Sthapana',
  'waheguru-anand-blessings': 'Akhand Path & Kirtan Darbar',
  'cathedral-grace-communion': 'Sacred Holy Communion',
  'noor-e-mehfil-nikah-eid': 'Noor-e-Mehfil Islamic Gala',
  // Family Celebration
  'heritage-reunion': 'Heritage Family Reunion',
  'vintage-roots-family-archive': 'Vintage Roots Family Archive',
  'sunlit-picnic-carnival': 'Sunlit Lawn Carnival',
  'festive-diwali-family-milan': 'Diwali Sneh Milan',
  'generations-anchored-reunion': 'Nautical Generations Anchorage',
  // Other
  'aura-grand-gala': 'Aura Grand Gala',
  'commencement-excellence': 'Commencement Academic Honors',
  'philanthropy-crystal-ball': 'Crystal Philanthropy Ball',
  'tech-summit-future-vision': 'Executive Tech Vision Summit',
  'bon-voyage-wanderlust': 'Bon Voyage & Wanderlust',
  // Legacy
  'royal-maroon': 'Imperial Burgundy (Legacy)',
  'modern-floral': 'Botanical Romance (Legacy)',
  'classic-gold': 'Art Deco Noir (Legacy)',
};

export default function CreateInvitation() {
  const [title, setTitle] = useState('');
  const [occasionType, setOccasionType] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [selectedThemeId, setSelectedThemeId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Check for pre-selected template, occasion, and title from preview/storage
  useEffect(() => {
    const preselectedTemplate = sessionStorage.getItem('selectedTemplate');
    const preselectedOccasion = sessionStorage.getItem('selectedOccasion');
    const preselectedThemeId = sessionStorage.getItem('selectedThemeId');
    const preselectedTitle = sessionStorage.getItem('invitationTitle');

    if (preselectedTemplate) {
      setSelectedTemplate(preselectedTemplate);
    }

    if (preselectedOccasion) {
      setOccasionType(preselectedOccasion);
    }

    if (preselectedThemeId) {
      setSelectedThemeId(preselectedThemeId);
    }

    if (preselectedTitle) {
      setTitle(preselectedTitle);
    }
  }, []);

  const handleCategorySelect = (categoryValue: string) => {
    setOccasionType(categoryValue);
    if (title.trim()) {
      sessionStorage.setItem('invitationTitle', title.trim());
    }
    sessionStorage.setItem('selectedOccasion', categoryValue);
    // Explicitly navigate to the category templates page as requested
    navigate(`/templates?category=${categoryValue}`);
  };

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    if (newTitle.trim()) {
      sessionStorage.setItem('invitationTitle', newTitle.trim());
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    // If no template is selected yet, redirect to category templates page
    if (!selectedTemplate) {
      if (occasionType) {
        handleCategorySelect(occasionType);
      } else {
        navigate('/templates');
      }
      return;
    }

    // Client-side validation
    if (!title.trim() || !occasionType) {
      setError('Please provide an invitation title');
      return;
    }

    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters');
      return;
    }

    if (title.length > 255) {
      setError('Title must be less than 255 characters');
      return;
    }

    setLoading(true);

    try {
      const payload: any = {
        title: title.trim(),
        occasionType,
      };

      if (selectedTemplate) {
        payload.themeId = selectedTemplate;
      } else if (selectedThemeId) {
        payload.themeId = selectedThemeId;
      }

      const response = await api.post('/api/host/invitations', payload);

      // Clear session storage on successful creation
      sessionStorage.removeItem('selectedTemplate');
      sessionStorage.removeItem('selectedOccasion');
      sessionStorage.removeItem('selectedThemeId');
      sessionStorage.removeItem('invitationTitle');

      // Redirect to editor for the newly created invitation
      const invitationId = response.data.invitation.id;
      navigate(`/invitations/${invitationId}/edit`, { replace: true });
    } catch (err: any) {
      console.error('Create invitation error:', err);
      const message = err.response?.data?.message || 'Failed to create invitation. Please try again.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen tis-ivory-bg text-[#0F2D56] flex flex-col font-sans">
      {/* Header */}
      <header className="bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#D4AF37]/30 sticky top-0 z-20 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center justify-between gap-4">
            {selectedTemplate ? (
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-xs sm:text-sm">
                <Link to="/templates" className="text-[#0F2D56]/75 hover:text-[#B58E24] transition font-semibold shrink-0">
                  Themes
                </Link>
                {occasionType && (
                  <>
                    <span className="text-[#D4AF37] shrink-0" aria-hidden="true">›</span>
                    <Link
                      to={`/templates?category=${encodeURIComponent(occasionType)}`}
                      className="text-[#0F2D56]/75 hover:text-[#B58E24] transition font-semibold shrink-0"
                    >
                      {OCCASION_TYPES.find((o) => o.value === occasionType)?.label || occasionType}
                    </Link>
                  </>
                )}
                <span className="text-[#D4AF37] shrink-0" aria-hidden="true">›</span>
                <Link
                  to={`/templates/${selectedTemplate}${occasionType ? `?category=${encodeURIComponent(occasionType)}` : ''}`}
                  className="text-[#0F2D56]/75 hover:text-[#B58E24] transition font-semibold truncate max-w-[140px] sm:max-w-[220px]"
                >
                  {TEMPLATE_NAMES[selectedTemplate] || selectedTemplate}
                </Link>
                <span className="text-[#D4AF37] shrink-0 hidden sm:inline" aria-hidden="true">›</span>
                <span className="font-bold text-[#0F2D56] hidden sm:inline shrink-0">Customize</span>
              </nav>
            ) : (
              <Link to="/dashboard" className="flex items-center space-x-2 text-[#0F2D56]/75 hover:text-[#0F2D56] transition">
                <svg className="w-4 h-4 text-[#D4AF37]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="font-semibold text-xs sm:text-sm">Back to Dashboard</span>
              </Link>
            )}
            <BrandLogo to="/" variant="horizontal" theme="light" showTagline={false} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Step Indicator */}
        <div className="mb-10 max-w-xl mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                !selectedTemplate ? 'bg-[#D4AF37] text-[#0F2D56] ring-4 ring-[#D4AF37]/20' : 'bg-[#0F2D56] text-[#F3E5AB]'
              }`}>
                {selectedTemplate ? '✓' : '1'}
              </span>
              <span className={`text-xs font-semibold ${!selectedTemplate ? 'text-[#0F2D56]' : 'text-[#4A5B78]'}`}>
                1. Select Category
              </span>
            </div>
            <div className={`h-0.5 flex-1 mx-3 ${selectedTemplate ? 'bg-[#D4AF37]' : 'bg-[#D4AF37]/25'}`} />
            <div className="flex items-center space-x-2">
              <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                selectedTemplate ? 'bg-[#D4AF37] text-[#0F2D56] ring-4 ring-[#D4AF37]/20' : 'bg-[#EDE9DF] text-[#4A5B78]'
              }`}>
                2
              </span>
              <span className={`text-xs font-semibold ${selectedTemplate ? 'text-[#0F2D56]' : 'text-[#4A5B78]'}`}>
                2. Choose Theme
              </span>
            </div>
            <div className="h-0.5 flex-1 mx-3 bg-[#D4AF37]/25" />
            <div className="flex items-center space-x-2">
              <span className="w-8 h-8 rounded-full bg-[#EDE9DF] text-[#4A5B78] flex items-center justify-center text-xs font-bold">
                3
              </span>
              <span className="text-xs font-semibold text-[#4A5B78]">
                3. Customize
              </span>
            </div>
          </div>
        </div>

        {/* STATE A: A Template has already been selected */}
        {selectedTemplate ? (
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/40 rounded-3xl p-8 md:p-12 shadow-[0_20px_50px_-12px_rgba(15,45,86,0.12)]">
            <div className="text-center mb-8">
              <span className="px-3.5 py-1 bg-[#F7CBD3]/25 text-[#0F2D56] text-xs font-semibold rounded-full border border-[#D4AF37]/45">
                Step 2 Complete • Theme Selected
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0F2D56] mt-3 mb-2 font-serif">
                Name Your Invitation
              </h1>
              <p className="text-sm text-[#4A5B78] max-w-md mx-auto">
                Give your invitation a title to start customizing your guests, itinerary, and venue details.
              </p>
            </div>

            {/* Template Summary Card */}
            <div className="mb-8 p-5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="w-14 h-14 rounded-2xl bg-[#F7CBD3]/25 border border-[#D4AF37]/50 flex items-center justify-center text-[#B58E24] shadow-xs">
                  <CategoryLineIcon category={occasionType} className="w-7 h-7" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#B58E24]">Selected Design</span>
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#0F2D56] text-[#F3E5AB] capitalize font-semibold">
                      {occasionType.replace('_', ' ')}
                    </span>
                  </div>
                  <h3 className="text-lg font-serif font-bold text-[#0F2D56] mt-0.5">
                    {TEMPLATE_NAMES[selectedTemplate] || selectedTemplate}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/templates?category=${occasionType || 'all'}`)}
                  className="px-4 py-2 text-xs font-semibold text-[#0F2D56] hover:text-[#B58E24] bg-[#FFFDF9] border border-[#D4AF37]/50 rounded-full transition cursor-pointer"
                >
                  Change Theme ↻
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
                  {error}
                </div>
              )}

              <div>
                <label htmlFor="title-input" className="block text-sm font-semibold text-[#0F2D56] mb-2">
                  Invitation Title <span className="text-[#B58E24]">*</span>
                </label>
                <input
                  id="title-input"
                  type="text"
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="e.g., Sarah & James Wedding, Aarav's 30th Birthday Bash"
                  disabled={loading}
                  autoFocus
                  maxLength={255}
                  className="w-full px-4 py-3.5 bg-white border border-[#D4AF37]/45 rounded-xl text-[#0F2D56] placeholder-[#4A5B78]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] focus:border-transparent transition text-base"
                />
                <p className="mt-2 text-xs text-[#4A5B78]">
                  This will be the main title displayed on your live invitation and guest gate screen.
                </p>
              </div>

              <div className="pt-6 border-t border-[#D4AF37]/25 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTemplate(null);
                    sessionStorage.removeItem('selectedTemplate');
                    sessionStorage.removeItem('selectedThemeId');
                  }}
                  className="px-4 py-2.5 text-xs font-semibold text-[#4A5B78] hover:text-[#0F2D56] transition cursor-pointer"
                >
                  ← Pick Different Occasion
                </button>

                <button
                  type="submit"
                  disabled={loading || !title.trim() || title.trim().length < 3}
                  className="px-7 py-3 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-sm transition shadow-gold-soft border border-[#F3E5AB] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <span className="flex items-center space-x-2">
                      <svg className="animate-spin h-4 w-4 text-[#0F2D56]" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Creating Invitation...</span>
                    </span>
                  ) : (
                    <span>Create Invitation & Open Editor →</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* STATE B: User is picking an Occasion Category */
          <div className="bg-[#FFFDF9] border border-[#D4AF37]/40 rounded-3xl p-8 md:p-12 shadow-[0_20px_50px_-12px_rgba(15,45,86,0.12)]">
            <div className="text-center mb-10">
              <span className="px-3.5 py-1 bg-[#F7CBD3]/25 text-[#0F2D56] text-xs font-semibold rounded-full border border-[#D4AF37]/45">
                Step 1 • Select Category
              </span>
              <h1 className="text-3xl sm:text-4xl font-bold text-[#0F2D56] mt-3 mb-2 font-serif">
                Select Your Occasion
              </h1>
              <p className="text-sm text-[#4A5B78] max-w-lg mx-auto">
                Pick the celebration you are hosting. We will open curated themes designed specifically for that moment.
              </p>
            </div>

            {/* Optional Title Input */}
            <div className="max-w-xl mx-auto mb-10">
              <label htmlFor="pre-title-input" className="block text-xs font-semibold text-[#0F2D56] mb-2">
                Event Title <span className="text-[#4A5B78] font-normal">(Optional for now, e.g. &ldquo;Aarav&apos;s 30th Birthday&rdquo;)</span>
              </label>
              <input
                id="pre-title-input"
                type="text"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="Enter event name or leave blank to decide later"
                className="w-full px-4 py-3 bg-white border border-[#D4AF37]/45 rounded-xl text-[#0F2D56] placeholder-[#4A5B78]/60 focus:outline-none focus:ring-2 focus:ring-[#D4AF37] text-sm transition"
              />
            </div>

            {/* Category Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {OCCASION_TYPES.map((occasion) => (
                <button
                  key={occasion.value}
                  type="button"
                  onClick={() => handleCategorySelect(occasion.value)}
                  className="group relative p-6 bg-[#FAF9F6] hover:bg-[#FFFDF9] border border-[#D4AF37]/30 hover:border-[#D4AF37] rounded-2xl text-left transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 flex flex-col justify-between cursor-pointer"
                >
                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-[#F7CBD3]/25 border border-[#D4AF37]/45 text-[#B58E24] flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-200">
                      <CategoryLineIcon category={occasion.value} className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif text-lg font-bold text-[#0F2D56] group-hover:text-[#B58E24] transition-colors">
                      {occasion.label}
                    </h3>
                    <p className="text-xs text-[#4A5B78] mt-1 line-clamp-2">
                      {occasion.desc}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[#D4AF37]/20 flex items-center justify-between text-xs font-semibold text-[#B58E24] group-hover:translate-x-1 transition-transform">
                    <span>Browse {occasion.label} Themes</span>
                    <span>→</span>
                  </div>
                </button>
              ))}
            </div>

            {/* Browse All Link */}
            <div className="mt-10 text-center pt-6 border-t border-[#D4AF37]/25">
              <p className="text-xs text-[#4A5B78]">
                Want to explore the entire catalog across all categories?{' '}
                <Link to="/templates" className="text-[#0F2D56] hover:text-[#B58E24] font-semibold underline underline-offset-4">
                  Browse All Themes →
                </Link>
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

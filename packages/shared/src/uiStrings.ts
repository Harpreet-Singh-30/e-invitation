import type { SupportedInvitationLanguage } from './enums.js';

export type UiStringKey =
  | 'curtain.invitedLine'
  | 'curtain.openCta'
  | 'nav.eventsBtn'
  | 'nav.rsvpBtn'
  | 'nav.welcome'
  | 'nav.family'
  | 'nav.story'
  | 'nav.events'
  | 'nav.gallery'
  | 'nav.video'
  | 'nav.rsvp'
  | 'nav.guest_info'
  | 'nav.contact'
  | 'nav.guestbook'
  | 'hero.exploreCta'
  | 'hero.rsvpCta'
  | 'hero.scrollCue'
  | 'countdown.days'
  | 'countdown.hours'
  | 'countdown.mins'
  | 'countdown.secs'
  | 'countdown.afterFallback'
  | 'welcome.eyebrow'
  | 'family.eyebrow'
  | 'family.title'
  | 'family.side1'
  | 'family.side2'
  | 'family.compliments'
  | 'story.eyebrow'
  | 'story.title'
  | 'story.milestones'
  | 'events.eyebrow'
  | 'events.title'
  | 'events.functionPrefix'
  | 'events.dateLabel'
  | 'events.timeLabel'
  | 'events.venueLabel'
  | 'events.dressCodeLabel'
  | 'events.rsvpForAddress'
  | 'events.addCalendar'
  | 'events.openMaps'
  | 'events.addressLocked'
  | 'events.addressUnlockedBadge'
  | 'events.artworkNote'
  | 'events.staticBtn'
  | 'events.gifBtn'
  | 'events.posterKicker'
  | 'gallery.eyebrow'
  | 'gallery.title'
  | 'gallery.allAlbum'
  | 'video.eyebrow'
  | 'video.title'
  | 'video.playPreview'
  | 'video.pausePreview'
  | 'rsvp.title'
  | 'rsvp.nameLabel'
  | 'rsvp.namePlaceholder'
  | 'rsvp.emailPlaceholder'
  | 'rsvp.phonePlaceholder'
  | 'rsvp.attendingLabel'
  | 'rsvp.regretsLabel'
  | 'rsvp.codeLabel'
  | 'rsvp.placeholder'
  | 'rsvp.unlockBtn'
  | 'rsvp.submitBtn'
  | 'rsvp.guestsLabel'
  | 'rsvp.guestSingular'
  | 'rsvp.guestPlural'
  | 'rsvp.mealLabel'
  | 'rsvp.accomLabel'
  | 'rsvp.accomNo'
  | 'rsvp.accomYes'
  | 'rsvp.msgLabel'
  | 'rsvp.deadlinePrefix'
  | 'rsvp.selectEvents'
  | 'rsvp.attending'
  | 'rsvp.unable'
  | 'rsvp.changeCode'
  | 'rsvp.confirmedTitle'
  | 'rsvp.modifyBtn'
  | 'gate.passwordTitle'
  | 'gate.passwordPrompt'
  | 'gate.codePrompt'
  | 'gate.unlockBtn'
  | 'gate.invalidError'
  | 'guestInfo.eyebrow'
  | 'guestInfo.title'
  | 'contact.eyebrow'
  | 'contact.title'
  | 'contact.callBtn'
  | 'contact.whatsappBtn'
  | 'guestbook.eyebrow'
  | 'guestbook.title'
  | 'guestbook.leaveTitle'
  | 'guestbook.leaveSubtitle'
  | 'guestbook.yourName'
  | 'guestbook.relationOpt'
  | 'guestbook.yourWish'
  | 'guestbook.sendBtn'
  | 'guestbook.pendingNotice'
  | 'guestbook.approvedNotice'
  | 'preview.watermark'
  | 'audio.playing'
  | 'audio.play'
  | 'expired.title'
  | 'expired.subtitle'
  | 'branding.footerLine'
  | 'ics.prodId';

export type UiStringDictionary = Record<UiStringKey, string>;

export interface UiStringReviewEntry {
  key: UiStringKey;
  en: string;
  hi: { text: string; needsNativeReview: boolean };
  pa: { text: string; needsNativeReview: boolean };
}

export const RAW_UI_STRINGS: Record<SupportedInvitationLanguage, UiStringDictionary> = {
  en: {
    'curtain.invitedLine': 'You Are Cordially Invited',
    'curtain.openCta': 'Open Invitation',
    'nav.eventsBtn': 'Our Events',
    'nav.rsvpBtn': 'RSVP',
    'nav.welcome': 'Welcome',
    'nav.family': 'Family',
    'nav.story': 'Story',
    'nav.events': 'Celebrations',
    'nav.gallery': 'Gallery',
    'nav.video': 'Films',
    'nav.rsvp': 'RSVP',
    'nav.guest_info': 'Info',
    'nav.contact': 'Contact',
    'nav.guestbook': 'Wishes',
    'hero.exploreCta': 'Explore Celebrations',
    'hero.rsvpCta': 'RSVP Now',
    'hero.scrollCue': 'Scroll to Events',
    'countdown.days': 'Days',
    'countdown.hours': 'Hours',
    'countdown.mins': 'Mins',
    'countdown.secs': 'Secs',
    'countdown.afterFallback': 'The celebration has begun!',
    'welcome.eyebrow': 'A Heartfelt Note',
    'family.eyebrow': 'Blessings & Lineage',
    'family.title': 'Our Families',
    'family.side1': "Groom's Side",
    'family.side2': "Bride's Side",
    'family.compliments': 'With Best Compliments From',
    'story.eyebrow': 'How It Began',
    'story.title': 'Our Story',
    'story.milestones': 'Our Milestones',
    'events.eyebrow': 'The Journey of Love',
    'events.title': 'Our Celebrations',
    'events.functionPrefix': 'Function',
    'events.dateLabel': 'Date',
    'events.timeLabel': 'Time',
    'events.venueLabel': 'Venue',
    'events.dressCodeLabel': 'Dress Code:',
    'events.rsvpForAddress': 'RSVP for Full Address',
    'events.addCalendar': 'Add to Calendar',
    'events.openMaps': 'View Map',
    'events.addressLocked': 'Exact venue address unlocks after RSVP',
    'events.addressUnlockedBadge': 'Unlocked via Household Code',
    'events.artworkNote': 'Original Invitation Artwork • High Fidelity',
    'events.staticBtn': 'Static Poster',
    'events.gifBtn': 'GIF Active',
    'events.posterKicker': 'THE CELEBRATION OF',
    'gallery.eyebrow': 'Memories',
    'gallery.title': 'Captured Moments',
    'gallery.allAlbum': 'All',
    'video.eyebrow': 'Cinema',
    'video.title': 'Wedding Films',
    'video.playPreview': 'Play Preview',
    'video.pausePreview': 'Pause Preview',
    'rsvp.title': 'RSVP',
    'rsvp.nameLabel': 'Your Full Name',
    'rsvp.namePlaceholder': 'Enter your full name',
    'rsvp.emailPlaceholder': 'Email (optional)',
    'rsvp.phonePlaceholder': 'Phone / WhatsApp (optional)',
    'rsvp.attendingLabel': 'Joyfully Accepting',
    'rsvp.regretsLabel': 'Regretfully Declining',
    'rsvp.codeLabel': 'Household Invitation Code',
    'rsvp.placeholder': 'Enter household invitation code',
    'rsvp.unlockBtn': 'Find Invitation',
    'rsvp.submitBtn': 'Confirm RSVP',
    'rsvp.guestsLabel': 'Guests Attending',
    'rsvp.guestSingular': 'Guest',
    'rsvp.guestPlural': 'Guests',
    'rsvp.mealLabel': 'Meal Preference',
    'rsvp.accomLabel': 'Hotel Accommodation Assistance',
    'rsvp.accomNo': 'No, arranged our own stay',
    'rsvp.accomYes': 'Yes, please share partner hotel block details',
    'rsvp.msgLabel': 'Message to the Couple',
    'rsvp.deadlinePrefix': 'Please respond by',
    'rsvp.selectEvents': 'Select Events Attending',
    'rsvp.attending': 'Attending',
    'rsvp.unable': 'Unable',
    'rsvp.changeCode': 'Change Code',
    'rsvp.confirmedTitle': 'RSVP Confirmed With Joy',
    'rsvp.modifyBtn': 'Update RSVP',
    'gate.passwordTitle': 'Private Celebration',
    'gate.passwordPrompt': 'Enter the invitation passcode to view details.',
    'gate.codePrompt': 'Enter your personal household code to enter & RSVP.',
    'gate.unlockBtn': 'Enter Celebration',
    'gate.invalidError': 'Invalid code or passcode. Please check your invitation.',
    'guestInfo.eyebrow': 'Travel & Etiquette',
    'guestInfo.title': 'Guest Information',
    'contact.eyebrow': 'We Are Here To Help',
    'contact.title': 'Hospitality & Contacts',
    'contact.callBtn': 'Call',
    'contact.whatsappBtn': 'WhatsApp',
    'guestbook.eyebrow': 'Love & Notes',
    'guestbook.title': 'Wishes & Blessings',
    'guestbook.leaveTitle': 'Leave a Blessing',
    'guestbook.leaveSubtitle': 'Write a heartfelt note for {{couple}}.',
    'guestbook.yourName': 'Your Name',
    'guestbook.relationOpt': 'Relation (Optional)',
    'guestbook.yourWish': 'Your Wish',
    'guestbook.sendBtn': 'Send Blessing',
    'guestbook.pendingNotice': 'Thank you! Your blessing awaits host approval.',
    'guestbook.approvedNotice': 'Thank you! Your blessing has been posted.',
    'preview.watermark': 'Preview – not published',
    'audio.playing': 'Wedding Music Playing',
    'audio.play': 'Play Wedding Music',
    'expired.title': 'Celebration Ended',
    'expired.subtitle': 'This invitation website has expired and is no longer accepting guest responses.',
    'branding.footerLine': 'Crafted with ❤ • Powered by {{brandName}}',
    'ics.prodId': '-//{{brandName}}//Celebration Invitation//EN',
  },
  hi: {
    'curtain.invitedLine': 'आप सादर आमंत्रित हैं',
    'curtain.openCta': 'निमंत्रण खोलें',
    'nav.eventsBtn': 'कार्यक्रम',
    'nav.rsvpBtn': 'RSVP',
    'nav.welcome': 'स्वागत',
    'nav.family': 'परिवार',
    'nav.story': 'कहानी',
    'nav.events': 'समारोह',
    'nav.gallery': 'तस्वीरें',
    'nav.video': 'वीडियो',
    'nav.rsvp': 'RSVP',
    'nav.guest_info': 'जानकारी',
    'nav.contact': 'संपर्क',
    'nav.guestbook': 'आशीर्वाद',
    'hero.exploreCta': 'कार्यक्रम देखें',
    'hero.rsvpCta': 'अभी RSVP करें',
    'hero.scrollCue': 'कार्यक्रमों पर जाएं',
    'countdown.days': 'दिन',
    'countdown.hours': 'घंटे',
    'countdown.mins': 'मिनट',
    'countdown.secs': 'सेकंड',
    'countdown.afterFallback': 'शुभ समारोह आरंभ हो चुका है!',
    'welcome.eyebrow': 'स्नेह भरा संदेश',
    'family.eyebrow': 'आशीर्वाद एवं परिवार',
    'family.title': 'हमारा परिवार',
    'family.side1': 'वर पक्ष',
    'family.side2': 'वधू पक्ष',
    'family.compliments': 'विनीत एवं स्नेहीजन',
    'story.eyebrow': 'हमारी शुरुआत',
    'story.title': 'हमारी कहानी',
    'story.milestones': 'महत्वपूर्ण पड़ाव',
    'events.eyebrow': 'प्रेम का सफर',
    'events.title': 'विवाह समारोह',
    'events.functionPrefix': 'समारोह',
    'events.dateLabel': 'दिनांक',
    'events.timeLabel': 'समय',
    'events.venueLabel': 'स्थान',
    'events.dressCodeLabel': 'परिधान:',
    'events.rsvpForAddress': 'पूरे पते के लिए RSVP करें',
    'events.addCalendar': 'कैलेंडर में जोड़ें',
    'events.openMaps': 'मानचित्र देखें',
    'events.addressLocked': 'पूरा पता RSVP के बाद खुलेगा',
    'events.addressUnlockedBadge': 'आमंत्रण कोड से अनलॉक',
    'events.artworkNote': 'विशेष आमंत्रण कलाकृति • उच्च गुणवत्ता',
    'events.staticBtn': 'स्थिर चित्र',
    'events.gifBtn': 'एनिमेशन चालू',
    'events.posterKicker': 'पावन समारोह',
    'gallery.eyebrow': 'यादें',
    'gallery.title': 'यादगार पल',
    'gallery.allAlbum': 'सभी',
    'video.eyebrow': 'चलचित्र',
    'video.title': 'विवाह वीडियो',
    'video.playPreview': 'प्रीव्यू चलाएं',
    'video.pausePreview': 'रोकें',
    'rsvp.title': 'RSVP',
    'rsvp.nameLabel': 'आपका पूरा नाम',
    'rsvp.namePlaceholder': 'अपना पूरा नाम लिखें',
    'rsvp.emailPlaceholder': 'ईमेल (वैकल्पिक)',
    'rsvp.phonePlaceholder': 'फ़ोन / WhatsApp (वैकल्पिक)',
    'rsvp.attendingLabel': 'सादर शामिल होंगे',
    'rsvp.regretsLabel': 'असमर्थ रहेंगे',
    'rsvp.codeLabel': 'परिवार निमंत्रण कोड',
    'rsvp.placeholder': 'अपना निमंत्रण कोड दर्ज करें',
    'rsvp.unlockBtn': 'निमंत्रण खोजें',
    'rsvp.submitBtn': 'RSVP पक्का करें',
    'rsvp.guestsLabel': 'शामिल होने वाले मेहमान',
    'rsvp.guestSingular': 'मेहमान',
    'rsvp.guestPlural': 'मेहमान',
    'rsvp.mealLabel': 'भोजन पसंद',
    'rsvp.accomLabel': 'होटल ठहरने की सहायता',
    'rsvp.accomNo': 'नहीं, हमने अपनी व्यवस्था कर ली है',
    'rsvp.accomYes': 'हाँ, कृपया होटल विवरण साझा करें',
    'rsvp.msgLabel': 'वर-वधू के लिए संदेश',
    'rsvp.deadlinePrefix': 'कृपया इस तिथि तक उत्तर दें:',
    'rsvp.selectEvents': 'कार्यक्रम चुनें',
    'rsvp.attending': 'शामिल होंगे',
    'rsvp.unable': 'असमर्थ',
    'rsvp.changeCode': 'कोड बदलें',
    'rsvp.confirmedTitle': 'RSVP सफलतापूर्वक दर्ज हुआ',
    'rsvp.modifyBtn': 'RSVP अपडेट करें',
    'gate.passwordTitle': 'निजी समारोह',
    'gate.passwordPrompt': 'विवरण देखने के लिए पासकोड दर्ज करें।',
    'gate.codePrompt': 'प्रवेश और RSVP के लिए अपना कोड दर्ज करें।',
    'gate.unlockBtn': 'निमंत्रण खोलें',
    'gate.invalidError': 'अमान्य कोड या पासकोड। कृपया पुनः जांचें।',
    'guestInfo.eyebrow': 'यात्रा व जानकारी',
    'guestInfo.title': 'अतिथि जानकारी',
    'contact.eyebrow': 'हम सहायता के लिए उपलब्ध हैं',
    'contact.title': 'संपर्क सूत्र',
    'contact.callBtn': 'कॉल करें',
    'contact.whatsappBtn': 'WhatsApp',
    'guestbook.eyebrow': 'शुभकामनाएं',
    'guestbook.title': 'शुभकामनाएं व आशीर्वाद',
    'guestbook.leaveTitle': 'आशीर्वाद लिखें',
    'guestbook.leaveSubtitle': '{{couple}} के लिए अपना स्नेह संदेश लिखें।',
    'guestbook.yourName': 'आपका नाम',
    'guestbook.relationOpt': 'संबंध (वैकल्पिक)',
    'guestbook.yourWish': 'आपका संदेश',
    'guestbook.sendBtn': 'आशीर्वाद भेजें',
    'guestbook.pendingNotice': 'धन्यवाद! आपका संदेश मेज़बान की स्वीकृति के बाद दिखेगा।',
    'guestbook.approvedNotice': 'धन्यवाद! आपका आशीर्वाद प्रकाशित हो गया है।',
    'preview.watermark': 'प्रीव्यू – अभी प्रकाशित नहीं हुआ',
    'audio.playing': 'संगीत बज रहा है',
    'audio.play': 'विवाह संगीत चलाएं',
    'expired.title': 'समारोह समाप्त हो चुका है',
    'expired.subtitle': 'यह निमंत्रण वेबसाइट समाप्त हो चुकी है।',
    'branding.footerLine': 'प्यार से निर्मित • {{brandName}} द्वारा संचालित',
    'ics.prodId': '-//{{brandName}}//Celebration Invitation//HI',
  },
  pa: {
    'curtain.invitedLine': 'ਤੁਹਾਨੂੰ ਨਿੱਘਾ ਸੱਦਾ ਹੈ',
    'curtain.openCta': 'ਸੱਦਾ ਖੋਲ੍ਹੋ',
    'nav.eventsBtn': 'ਸਮਾਗਮ',
    'nav.rsvpBtn': 'RSVP',
    'nav.welcome': 'ਸੁਆਗਤ',
    'nav.family': 'ਪਰਿਵਾਰ',
    'nav.story': 'ਕਹਾਣੀ',
    'nav.events': 'ਸਮਾਗਮ',
    'nav.gallery': 'ਤਸਵੀਰਾਂ',
    'nav.video': 'ਵੀਡੀਓ',
    'nav.rsvp': 'RSVP',
    'nav.guest_info': 'ਜਾਣਕਾਰੀ',
    'nav.contact': 'ਸੰਪਰਕ',
    'nav.guestbook': 'ਅਸੀਸਾਂ',
    'hero.exploreCta': 'ਸਮਾਗਮ ਵੇਖੋ',
    'hero.rsvpCta': 'ਹੁਣੇ RSVP ਕਰੋ',
    'hero.scrollCue': 'ਸਮਾਗਮ ਵੇਖੋ',
    'countdown.days': 'ਦਿਨ',
    'countdown.hours': 'ਘੰਟੇ',
    'countdown.mins': 'ਮਿੰਟ',
    'countdown.secs': 'ਸਕਿੰਟ',
    'countdown.afterFallback': 'ਖੁਸ਼ੀਆਂ ਭਰਿਆ ਸਮਾਗਮ ਸ਼ੁਰੂ ਹੋ ਗਿਆ ਹੈ!',
    'welcome.eyebrow': 'ਦਿਲੋਂ ਸੁਨੇਹਾ',
    'family.eyebrow': 'ਅਸੀਸਾਂ ਅਤੇ ਪਰਿਵਾਰ',
    'family.title': 'ਸਾਡਾ ਪਰਿਵਾਰ',
    'family.side1': 'ਲਾੜੇ ਦਾ ਪਰਿਵਾਰ',
    'family.side2': 'ਲਾੜੀ ਦਾ ਪਰਿਵਾਰ',
    'family.compliments': 'ਸ਼ੁਭ ਇੱਛਾਵਾਂ ਸਮੇਤ',
    'story.eyebrow': 'ਸਾਡੀ ਸ਼ੁਰੂਆਤ',
    'story.title': 'ਸਾਡੀ ਕਹਾਣੀ',
    'story.milestones': 'ਖ਼ਾਸ ਪਲ',
    'events.eyebrow': 'ਪਿਆਰ ਦਾ ਸਫ਼ਰ',
    'events.title': 'ਵਿਆਹ ਸਮਾਗਮ',
    'events.functionPrefix': 'ਸਮਾਗਮ',
    'events.dateLabel': 'ਤਾਰੀਖ਼',
    'events.timeLabel': 'ਸਮਾਂ',
    'events.venueLabel': 'ਸਥਾਨ',
    'events.dressCodeLabel': 'ਪਹਿਰਾਵਾ:',
    'events.rsvpForAddress': 'ਪੂਰੇ ਪਤੇ ਲਈ RSVP ਕਰੋ',
    'events.addCalendar': 'ਕੈਲੰਡਰ ਵਿੱਚ ਸ਼ਾਮਲ ਕਰੋ',
    'events.openMaps': 'ਨਕਸ਼ਾ ਵੇਖੋ',
    'events.addressLocked': 'ਪੂਰਾ ਪਤਾ RSVP ਤੋਂ ਬਾਅਦ ਖੁੱਲ੍ਹੇਗਾ',
    'events.addressUnlockedBadge': 'ਸੱਦਾ ਕੋਡ ਨਾਲ ਅਨਲੌਕ',
    'events.artworkNote': 'ਖ਼ਾਸ ਸੱਦਾ ਕਲਾਕ੍ਰਿਤੀ • ਉੱਚ ਗੁਣਵੱਤਾ',
    'events.staticBtn': 'ਸਥਿਰ ਤਸਵੀਰ',
    'events.gifBtn': 'ਐਨੀਮੇਸ਼ਨ ਚਾਲੂ',
    'events.posterKicker': 'ਸ਼ੁਭ ਸਮਾਗਮ',
    'gallery.eyebrow': 'ਯਾਦਾਂ',
    'gallery.title': 'ਖ਼ੂਬਸੂਰਤ ਪਲ',
    'gallery.allAlbum': 'ਸਾਰੇ',
    'video.eyebrow': 'ਵੀਡੀਓ',
    'video.title': 'ਵਿਆਹ ਫ਼ਿਲਮਾਂ',
    'video.playPreview': 'ਪ੍ਰੀਵਿਊ ਚਲਾਓ',
    'video.pausePreview': 'ਰੋਕੋ',
    'rsvp.title': 'RSVP',
    'rsvp.nameLabel': 'ਤੁਹਾਡਾ ਪੂਰਾ ਨਾਮ',
    'rsvp.namePlaceholder': 'ਆਪਣਾ ਪੂਰਾ ਨਾਮ ਲਿਖੋ',
    'rsvp.emailPlaceholder': 'ਈਮੇਲ (ਵਿਕਲਪਿਕ)',
    'rsvp.phonePlaceholder': 'ਫ਼ੋਨ / WhatsApp (ਵਿਕਲਪਿਕ)',
    'rsvp.attendingLabel': 'ਖ਼ੁਸ਼ੀ ਨਾਲ ਸ਼ਾਮਲ ਹੋਵਾਂਗੇ',
    'rsvp.regretsLabel': 'ਸ਼ਾਮਲ ਹੋਣ ਵਿੱਚ ਅਸਮਰੱਥ',
    'rsvp.codeLabel': 'ਪਰਿਵਾਰ ਸੱਦਾ ਕੋਡ',
    'rsvp.placeholder': 'ਆਪਣਾ ਸੱਦਾ ਕੋਡ ਦਰਜ ਕਰੋ',
    'rsvp.unlockBtn': 'ਸੱਦਾ ਲੱਭੋ',
    'rsvp.submitBtn': 'RSVP ਪੱਕਾ ਕਰੋ',
    'rsvp.guestsLabel': 'ਸ਼ਾਮਲ ਹੋਣ ਵਾਲੇ ਮਹਿਮਾਨ',
    'rsvp.guestSingular': 'ਮਹਿਮਾਨ',
    'rsvp.guestPlural': 'ਮਹਿਮਾਨ',
    'rsvp.mealLabel': 'ਖਾਣੇ ਦੀ ਪਸੰਦ',
    'rsvp.accomLabel': 'ਹੋਟਲ ਰਿਹਾਇਸ਼ ਸਹਾਇਤਾ',
    'rsvp.accomNo': 'ਨਹੀਂ, ਆਪਣਾ ਪ੍ਰਬੰਧ ਕਰ ਲਿਆ ਹੈ',
    'rsvp.accomYes': 'ਹਾਂ, ਕਿਰਪਾ ਕਰਕੇ ਹੋਟਲ ਵੇਰਵੇ ਸਾਂਝੇ ਕਰੋ',
    'rsvp.msgLabel': 'ਜੋੜੇ ਲਈ ਸੁਨੇਹਾ',
    'rsvp.deadlinePrefix': 'ਕਿਰਪਾ ਕਰਕੇ ਇਸ ਤਾਰੀਖ਼ ਤੱਕ ਜਵਾਬ ਦਿਓ:',
    'rsvp.selectEvents': 'ਸਮਾਗਮ ਚੁਣੋ',
    'rsvp.attending': 'ਸ਼ਾਮਲ ਹੋਵਾਂਗੇ',
    'rsvp.unable': 'ਅਸਮਰੱਥ',
    'rsvp.changeCode': 'ਕੋਡ ਬਦਲੋ',
    'rsvp.confirmedTitle': 'RSVP ਸਫਲਤਾਪੂਰਵਕ ਦਰਜ ਹੋਇਆ',
    'rsvp.modifyBtn': 'RSVP ਅੱਪਡੇਟ ਕਰੋ',
    'gate.passwordTitle': 'ਨਿੱਜੀ ਸਮਾਗਮ',
    'gate.passwordPrompt': 'ਵੇਰਵੇ ਵੇਖਣ ਲਈ ਪਾਸਕੋਡ ਦਰਜ ਕਰੋ।',
    'gate.codePrompt': 'ਪ੍ਰਵੇਸ਼ ਅਤੇ RSVP ਲਈ ਆਪਣਾ ਕੋਡ ਦਰਜ ਕਰੋ।',
    'gate.unlockBtn': 'ਸੱਦਾ ਖੋਲ੍ਹੋ',
    'gate.invalidError': 'ਗਲਤ ਕੋਡ ਜਾਂ ਪਾਸਕੋਡ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਜਾਂਚੋ।',
    'guestInfo.eyebrow': 'ਯਾਤਰਾ ਅਤੇ ਜਾਣਕਾਰੀ',
    'guestInfo.title': 'ਮਹਿਮਾਨ ਜਾਣਕਾਰੀ',
    'contact.eyebrow': 'ਅਸੀਂ ਮਦਦ ਲਈ ਹਾਜ਼ਰ ਹਾਂ',
    'contact.title': 'ਸੰਪਰਕ ਵੇਰਵੇ',
    'contact.callBtn': 'ਕਾਲ ਕਰੋ',
    'contact.whatsappBtn': 'WhatsApp',
    'guestbook.eyebrow': 'ਸ਼ੁਭਕਾਮਨਾਵਾਂ',
    'guestbook.title': 'ਅਸੀਸਾਂ ਅਤੇ ਸੁਨੇਹੇ',
    'guestbook.leaveTitle': 'ਅਸੀਸ ਲਿਖੋ',
    'guestbook.leaveSubtitle': '{{couple}} ਲਈ ਆਪਣਾ ਪਿਆਰ ਭਰਿਆ ਸੁਨੇਹਾ ਲਿਖੋ।',
    'guestbook.yourName': 'ਤੁਹਾਡਾ ਨਾਮ',
    'guestbook.relationOpt': 'ਰਿਸ਼ਤਾ (ਵਿਕਲਪਿਕ)',
    'guestbook.yourWish': 'ਤੁਹਾਡਾ ਸੁਨੇਹਾ',
    'guestbook.sendBtn': 'ਅਸੀਸ ਭੇਜੋ',
    'guestbook.pendingNotice': 'ਧੰਨਵਾਦ! ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਮੇਜ਼ਬਾਨ ਦੀ ਮਨਜ਼ੂਰੀ ਤੋਂ ਬਾਅਦ ਦਿਸੇਗਾ।',
    'guestbook.approvedNotice': 'ਧੰਨਵਾਦ! ਤੁਹਾਡਾ ਸੁਨੇਹਾ ਪ੍ਰਕਾਸ਼ਿਤ ਹੋ ਗਿਆ ਹੈ।',
    'preview.watermark': 'ਪ੍ਰੀਵਿਊ – ਅਜੇ ਪ੍ਰਕਾਸ਼ਿਤ ਨਹੀਂ ਹੋਇਆ',
    'audio.playing': 'ਸੰਗੀਤ ਚੱਲ ਰਿਹਾ ਹੈ',
    'audio.play': 'ਵਿਆਹ ਸੰਗੀਤ ਚਲਾਓ',
    'expired.title': 'ਸਮਾਗਮ ਸਮਾਪਤ ਹੋ ਗਿਆ ਹੈ',
    'expired.subtitle': 'ਇਹ ਸੱਦਾ ਵੈੱਬਸਾਈਟ ਦੀ ਮਿਆਦ ਪੁੱਗ ਗਈ ਹੈ।',
    'branding.footerLine': 'ਪਿਆਰ ਨਾਲ ਤਿਆਰ • {{brandName}} ਵੱਲੋਂ',
    'ics.prodId': '-//{{brandName}}//Celebration Invitation//PA',
  },
};

/** Full catalog flagging all non-English translations (`hi`/`pa`) for native speaker review (P6). */
export const UI_STRING_REVIEW_CATALOG: readonly UiStringReviewEntry[] = (
  Object.keys(RAW_UI_STRINGS.en) as UiStringKey[]
).map((key) => ({
  key,
  en: RAW_UI_STRINGS.en[key],
  hi: { text: RAW_UI_STRINGS.hi[key], needsNativeReview: true },
  pa: { text: RAW_UI_STRINGS.pa[key], needsNativeReview: true },
}));

/** Build CSV review sheet (`key,en,hi,pa,needsNativeReview`) for native translation verification. */
export function buildUiStringsReviewCsv(): string {
  const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = ['key,en,hi,pa,needsNativeReview'];
  for (const row of UI_STRING_REVIEW_CATALOG) {
    const needs = row.hi.needsNativeReview || row.pa.needsNativeReview ? 'true' : 'false';
    lines.push([esc(row.key), esc(row.en), esc(row.hi.text), esc(row.pa.text), esc(needs)].join(','));
  }
  return `${lines.join('\n')}\n`;
}

/** Resolve localized platform UI strings with English fallback and runtime brand interpolation. */
export function getUiStrings(
  language?: string | null,
  brandName = 'InviteHub',
  coupleName = 'the Couple'
): UiStringDictionary {
  const normalizedLang: SupportedInvitationLanguage =
    language === 'hi' || language === 'pa' ? language : 'en';
  const base = RAW_UI_STRINGS.en;
  const localized = RAW_UI_STRINGS[normalizedLang];
  const safeBrand = (brandName || 'InviteHub').trim() || 'InviteHub';
  const safeCouple = (coupleName || 'the Couple').trim() || 'the Couple';

  const result = {} as UiStringDictionary;
  (Object.keys(base) as UiStringKey[]).forEach((key) => {
    const raw = localized[key] || base[key];
    result[key] = raw
      .replace(/\{\{brandName\}\}/g, safeBrand)
      .replace(/\{\{couple\}\}/g, safeCouple);
  });
  return result;
}

import type {
  TemplateData as AdapterTemplateData,
  TemplateEvent as AdapterTemplateEvent,
  TemplateCouple,
  AdaptInvitationInput,
} from '../adapter';

export type TemplateEvent = Omit<AdapterTemplateEvent, 'date' | 'venue' | 'title'> & {
  date?: string;
  venue?: string;
  title?: string;
  eventDate?: string | Date;
};

export type TemplateData = Omit<AdapterTemplateData, 'events'> & {
  events: TemplateEvent[];
};

export type { TemplateCouple, AdaptInvitationInput };

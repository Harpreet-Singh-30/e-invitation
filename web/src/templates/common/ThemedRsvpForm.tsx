import type { CSSProperties, FormEvent } from 'react';
import { isNonEmpty } from './invitationRuntime';

export interface RsvpEventOption {
  id?: string;
  key?: string;
  name?: string;
  title?: string;
}

export interface RsvpFormTheme {
  containerClass?: string;
  inputClass: string;
  selectClass?: string;
  labelClass: string;
  cardClass: string;
  householdClass?: string;
  toggleActiveClass: string;
  toggleInactiveClass: string;
  eventRowClass?: string;
  eventAccentClass?: string;
  submitButtonClass: string;
  submitButtonStyle?: CSSProperties;
  outlineButtonClass: string;
  errorClass?: string;
  confirmedBoxClass?: string;
  confirmedTitleClass: string;
  confirmedBodyClass?: string;
  eventMode?: 'checkbox' | 'radio';
  maxGuestsDefault?: number;
}

export interface ThemedRsvpFormProps {
  rsvpCfg: Record<string, any>;
  rsvpHousehold: any;
  rsvpEvents: RsvpEventOption[];
  rsvpGuestName: string;
  setRsvpGuestName: (val: string) => void;
  rsvpPhone: string;
  setRsvpPhone: (val: string) => void;
  rsvpEmail: string;
  setRsvpEmail: (val: string) => void;
  rsvpAttending: boolean;
  setRsvpAttending: (val: boolean) => void;
  rsvpAttendance: Record<string, boolean>;
  setRsvpAttendance: (
    next: Record<string, boolean> | ((prev: Record<string, boolean>) => Record<string, boolean>)
  ) => void;
  rsvpGuests: number;
  setRsvpGuests: (val: number) => void;
  rsvpMeal: string;
  setRsvpMeal: (val: string) => void;
  rsvpAccom: 'yes' | 'no';
  setRsvpAccom: (val: 'yes' | 'no') => void;
  rsvpQuestionAns: string;
  setRsvpQuestionAns: (val: string) => void;
  rsvpMessage: string;
  setRsvpMessage: (val: string) => void;
  rsvpSubmitted: boolean;
  setRsvpSubmitted: (val: boolean) => void;
  rsvpBusy: boolean;
  rsvpError: string;
  handleRsvpSubmit: (e: FormEvent) => void | Promise<void>;
  t: (key: any) => string;
  theme: RsvpFormTheme;
}

/**
 * Shared adaptive RSVP form & confirmation panel supporting dynamic addition,
 * editing, and removal of RSVP fields across template themes and viewports.
 */
export function ThemedRsvpForm({
  rsvpCfg,
  rsvpHousehold,
  rsvpEvents,
  rsvpGuestName,
  setRsvpGuestName,
  rsvpPhone,
  setRsvpPhone,
  rsvpEmail,
  setRsvpEmail,
  rsvpAttending,
  setRsvpAttending,
  rsvpAttendance,
  setRsvpAttendance,
  rsvpGuests,
  setRsvpGuests,
  rsvpMeal,
  setRsvpMeal,
  rsvpAccom,
  setRsvpAccom,
  rsvpQuestionAns,
  setRsvpQuestionAns,
  rsvpMessage,
  setRsvpMessage,
  rsvpSubmitted,
  setRsvpSubmitted,
  rsvpBusy,
  rsvpError,
  handleRsvpSubmit,
  t,
  theme,
}: ThemedRsvpFormProps) {
  const mealOptions: string[] = Array.isArray(rsvpCfg.meal_options)
    ? rsvpCfg.meal_options.filter((m: unknown): m is string => typeof m === 'string' && m.trim().length > 0)
    : rsvpCfg.meal_options === undefined
    ? ['Veg', 'Non-Veg', 'Jain', 'Vegan']
    : [];

  const showGuestCount = rsvpCfg.ask_guest_count !== false;
  const showMealPref = rsvpCfg.ask_meal_preference !== false && mealOptions.length > 0;
  const showAccom = Boolean(rsvpCfg.ask_accommodation);
  const showCustomQuestion = isNonEmpty(rsvpCfg.custom_question);
  const showMessage = rsvpCfg.ask_message_to_couple !== false;

  const prefItemsCount = [showGuestCount, showMealPref, showAccom].filter(Boolean).length;
  const prefGridClass =
    prefItemsCount >= 2 ? 'grid grid-cols-1 sm:grid-cols-2 gap-3' : 'grid grid-cols-1 gap-3';

  const selectClassName = theme.selectClass || theme.inputClass;
  const eventMode = theme.eventMode || 'radio';
  const maxGuestsCap = Math.max(1, rsvpHousehold?.maxGuests || theme.maxGuestsDefault || 6);

  if (rsvpSubmitted) {
    return (
      <div
        className={
          theme.confirmedBoxClass ||
          `${theme.cardClass} p-6 sm:p-8 text-center space-y-3`
        }
      >
        <div className="text-2xl sm:text-3xl" aria-hidden="true">
          ✨
        </div>
        <h3 className={theme.confirmedTitleClass}>{t('rsvp.confirmedTitle')}</h3>
        <p className={theme.confirmedBodyClass || 'text-sm opacity-85 leading-relaxed max-w-md mx-auto'}>
          {isNonEmpty(rsvpCfg.confirmation_message)
            ? rsvpCfg.confirmation_message
            : 'Thank you! Your RSVP has been recorded.'}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setRsvpSubmitted(false)}
            className={theme.outlineButtonClass}
          >
            {t('rsvp.modifyBtn')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleRsvpSubmit}
      className={theme.containerClass || 'space-y-4 text-left'}
    >
      {/* Household badge OR direct guest identity */}
      {rsvpHousehold ? (
        <div
          className={
            theme.householdClass ||
            `${theme.cardClass} p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm`
          }
        >
          <span className="font-semibold">
            {rsvpHousehold.householdName || rsvpHousehold.name || 'Honored Guest'}
          </span>
          {rsvpHousehold.maxGuests && (
            <span className="opacity-80 font-medium">
              Max {rsvpHousehold.maxGuests} {t('rsvp.guestPlural')}
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          <div>
            <label className={theme.labelClass}>{t('rsvp.nameLabel')} *</label>
            <input
              type="text"
              required
              value={rsvpGuestName}
              onChange={(e) => setRsvpGuestName(e.target.value)}
              placeholder={t('rsvp.namePlaceholder')}
              className={theme.inputClass}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="tel"
              value={rsvpPhone}
              onChange={(e) => setRsvpPhone(e.target.value)}
              placeholder={t('rsvp.phonePlaceholder')}
              aria-label={t('rsvp.phonePlaceholder')}
              className={theme.inputClass}
            />
            <input
              type="email"
              value={rsvpEmail}
              onChange={(e) => setRsvpEmail(e.target.value)}
              placeholder={t('rsvp.emailPlaceholder')}
              aria-label={t('rsvp.emailPlaceholder')}
              className={theme.inputClass}
            />
          </div>
        </div>
      )}

      {/* Attendance segmented toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setRsvpAttending(true)}
          className={`py-2.5 px-3 border transition cursor-pointer flex items-center justify-center gap-1.5 ${
            rsvpAttending ? theme.toggleActiveClass : theme.toggleInactiveClass
          }`}
        >
          <span>✓</span>
          <span>{t('rsvp.attendingLabel')}</span>
        </button>
        <button
          type="button"
          onClick={() => setRsvpAttending(false)}
          className={`py-2.5 px-3 border transition cursor-pointer flex items-center justify-center gap-1.5 ${
            !rsvpAttending ? theme.toggleActiveClass : theme.toggleInactiveClass
          }`}
        >
          <span>✕</span>
          <span>{t('rsvp.regretsLabel')}</span>
        </button>
      </div>

      {/* Event attendance selector (dynamically shown when attending & events exist) */}
      {rsvpAttending && rsvpEvents.length > 0 && (
        <div className="space-y-2">
          <div className={theme.labelClass}>{t('rsvp.selectEvents')}</div>
          {eventMode === 'checkbox' ? (
            <div
              className={`grid gap-2 ${
                rsvpEvents.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {rsvpEvents.map((ev, idx) => {
                const evId = ev.id || ev.key || ev.name || String(idx);
                const isAtt = rsvpAttendance[evId] !== false;
                const isLastOdd =
                  rsvpEvents.length > 2 &&
                  rsvpEvents.length % 2 === 1 &&
                  idx === rsvpEvents.length - 1;
                return (
                  <label
                    key={evId}
                    className={`${
                      theme.eventRowClass || `${theme.cardClass} p-2.5 text-xs`
                    } flex items-center justify-between gap-2.5 cursor-pointer transition ${
                      isLastOdd ? 'sm:col-span-2' : ''
                    }`}
                  >
                    <span className="font-medium min-w-0 break-words">{ev.name || ev.title}</span>
                    <input
                      type="checkbox"
                      checked={isAtt}
                      className={`shrink-0 ${theme.eventAccentClass || ''}`}
                      onChange={(e) => {
                        setRsvpAttendance((prev) => ({
                          ...prev,
                          [evId]: e.target.checked,
                        }));
                      }}
                    />
                  </label>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {rsvpEvents.map((ev, idx) => {
                const evId = ev.id || ev.key || ev.name || String(idx);
                const isAtt = rsvpAttendance[evId] !== false;
                return (
                  <div
                    key={evId}
                    className={`${
                      theme.eventRowClass || `${theme.cardClass} p-3 text-xs sm:text-sm`
                    } flex flex-col sm:flex-row sm:items-center justify-between gap-2`}
                  >
                    <span className="font-medium break-words min-w-0">{ev.name || ev.title}</span>
                    <div className="flex items-center gap-4 text-xs shrink-0">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={isAtt}
                          className={theme.eventAccentClass || ''}
                          onChange={() =>
                            setRsvpAttendance((prev) => ({ ...prev, [evId]: true }))
                          }
                        />
                        <span>{t('rsvp.attending')}</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          checked={!isAtt}
                          className={theme.eventAccentClass || ''}
                          onChange={() =>
                            setRsvpAttendance((prev) => ({ ...prev, [evId]: false }))
                          }
                        />
                        <span>{t('rsvp.unable')}</span>
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dynamic preferences grid (Guest count, Meal preference, Hotel assistance) */}
      {rsvpAttending && prefItemsCount > 0 && (
        <div className={prefGridClass}>
          {showGuestCount && (
            <div>
              <label className={theme.labelClass}>{t('rsvp.guestsLabel')}</label>
              <select
                value={Math.min(Math.max(1, rsvpGuests), maxGuestsCap)}
                onChange={(e) => setRsvpGuests(Number(e.target.value) || 1)}
                className={selectClassName}
              >
                {Array.from({ length: maxGuestsCap }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? t('rsvp.guestSingular') : t('rsvp.guestPlural')}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showMealPref && (
            <div>
              <label className={theme.labelClass}>{t('rsvp.mealLabel')}</label>
              <select
                value={mealOptions.includes(rsvpMeal) ? rsvpMeal : ''}
                onChange={(e) => setRsvpMeal(e.target.value)}
                className={selectClassName}
              >
                <option value="">{t('rsvp.mealLabel')}</option>
                {mealOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showAccom && (
            <div className={prefItemsCount === 3 ? 'sm:col-span-2' : ''}>
              <label className={theme.labelClass}>{t('rsvp.accomLabel')}</label>
              <select
                value={rsvpAccom}
                onChange={(e) => setRsvpAccom(e.target.value === 'yes' ? 'yes' : 'no')}
                className={selectClassName}
              >
                <option value="no">{t('rsvp.accomNo')}</option>
                <option value="yes">{t('rsvp.accomYes')}</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* Custom Question (always shows full question label clearly above input) */}
      {showCustomQuestion && (
        <div>
          <label className={theme.labelClass}>{rsvpCfg.custom_question}</label>
          <input
            type="text"
            value={rsvpQuestionAns}
            onChange={(e) => setRsvpQuestionAns(e.target.value)}
            placeholder="Your response..."
            className={theme.inputClass}
          />
        </div>
      )}

      {/* Optional Message */}
      {showMessage && (
        <div>
          <label className={theme.labelClass}>{t('rsvp.msgLabel')}</label>
          <textarea
            rows={2}
            value={rsvpMessage}
            onChange={(e) => setRsvpMessage(e.target.value)}
            placeholder={t('rsvp.msgLabel')}
            className={theme.inputClass}
          />
        </div>
      )}

      {rsvpError && (
        <p className={theme.errorClass || 'text-xs font-semibold text-rose-500'}>
          {rsvpError}
        </p>
      )}

      <button
        type="submit"
        disabled={rsvpBusy}
        className={theme.submitButtonClass}
        style={theme.submitButtonStyle}
      >
        {rsvpBusy ? 'Submitting...' : t('rsvp.submitBtn')}
      </button>
    </form>
  );
}

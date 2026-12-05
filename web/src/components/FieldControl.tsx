import { useMemo, useState } from 'react';
import { RegistryFieldSpec } from '@invitehub/shared';
import MediaUploadField from './MediaUploadField';

const FALLBACK_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Paris',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'Australia/Sydney',
  'Pacific/Auckland',
  'UTC',
];

function getTimezoneOptions(): Array<{ id: string; label: string }> {
  let zones: string[] = FALLBACK_TIMEZONES;
  try {
    const supported = (Intl as any).supportedValuesOf?.('timeZone');
    if (Array.isArray(supported) && supported.length > 0) {
      zones = supported;
    }
  } catch {
    // Keep fallback list
  }
  const ordered = ['Asia/Kolkata', ...zones.filter((z) => z !== 'Asia/Kolkata')];
  const now = new Date();
  return ordered.map((tz) => {
    try {
      const part = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        timeZoneName: 'shortOffset',
      })
        .formatToParts(now)
        .find((p) => p.type === 'timeZoneName')?.value;
      return {
        id: tz,
        label: part ? `${tz} (${part})${tz === 'Asia/Kolkata' ? ' — IST Default' : ''}` : tz,
      };
    } catch {
      return { id: tz, label: tz };
    }
  });
}

interface FieldControlProps {
  field: RegistryFieldSpec;
  value: any;
  onChange: (value: any) => void;
  invitationId: string;
  enumOptions?: Array<{ id: string; label: string }>;
  disabled?: boolean;
  imagePosition?: string;
  onImagePositionChange?: (position: string) => void;
}

export default function FieldControl({
  field,
  value,
  onChange,
  invitationId,
  enumOptions,
  disabled = false,
  imagePosition,
  onImagePositionChange,
}: FieldControlProps) {
  const { type, label, helpText, required, limits, visibilityOnPublicApi } = field;
  const [listError, setListError] = useState('');
  const [inputValue, setInputValue] = useState('');
  const timezoneOptions = useMemo(() => (type === 'iana_timezone' ? getTimezoneOptions() : []), [type]);

  // Owner-only field indicator
  const isOwnerOnly = visibilityOnPublicApi === 'owner_only';

  const renderLabel = () => (
    <label className="block text-sm font-medium text-gray-700 mb-1">
      {label}
      {required && <span className="text-rose-600 ml-1">*</span>}
      {isOwnerOnly && (
        <span className="ml-2 text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-medium">
          Owner Only
        </span>
      )}
    </label>
  );

  const renderHelpText = () =>
    helpText ? <p className="text-xs text-gray-500 mt-1">{helpText}</p> : null;

  // Short text input
  if (type === 'short_text') {
    return (
      <div>
        {renderLabel()}
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          minLength={limits?.minLength}
          maxLength={limits?.maxLength}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder={label}
        />
        {renderHelpText()}
        {limits?.maxLength && (
          <p className="text-xs text-gray-400 mt-0.5">
            {(value || '').length} / {limits.maxLength} characters
          </p>
        )}
      </div>
    );
  }

  // Long text textarea
  if (type === 'long_text') {
    return (
      <div>
        {renderLabel()}
        <textarea
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          minLength={limits?.minLength}
          maxLength={limits?.maxLength}
          rows={4}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder={label}
        />
        {renderHelpText()}
        {limits?.maxLength && (
          <p className="text-xs text-gray-400 mt-0.5">
            {(value || '').length} / {limits.maxLength} characters
          </p>
        )}
      </div>
    );
  }

  // Email input
  if (type === 'email') {
    return (
      <div>
        {renderLabel()}
        <input
          type="email"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder="email@example.com"
        />
        {renderHelpText()}
      </div>
    );
  }

  // Phone input
  if (type === 'phone') {
    return (
      <div>
        {renderLabel()}
        <input
          type="tel"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder="+91 98765 43210"
        />
        {renderHelpText()}
      </div>
    );
  }

  // URL input
  if (type === 'url') {
    return (
      <div>
        {renderLabel()}
        <input
          type="url"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder="https://example.com"
        />
        {renderHelpText()}
      </div>
    );
  }

  // Date input
  if (type === 'date') {
    return (
      <div>
        {renderLabel()}
        <input
          type="date"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        {renderHelpText()}
      </div>
    );
  }

  // Time input
  if (type === 'time') {
    return (
      <div>
        {renderLabel()}
        <input
          type="time"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        {renderHelpText()}
      </div>
    );
  }

  // Datetime input
  if (type === 'datetime') {
    return (
      <div>
        {renderLabel()}
        <input
          type="datetime-local"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        {renderHelpText()}
      </div>
    );
  }

  // IANA timezone select dropdown (all timezones, Asia/Kolkata default)
  if (type === 'iana_timezone') {
    const currentTz = (typeof value === 'string' && value.trim()) || 'Asia/Kolkata';
    const hasCurrent = timezoneOptions.some((opt) => opt.id === currentTz);
    const optionsToRender = hasCurrent
      ? timezoneOptions
      : [{ id: currentTz, label: currentTz }, ...timezoneOptions];

    return (
      <div>
        {renderLabel()}
        <select
          value={currentTz}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed bg-white"
        >
          {optionsToRender.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        {renderHelpText()}
      </div>
    );
  }

  // Number input
  if (type === 'number') {
    return (
      <div>
        {renderLabel()}
        <input
          type="number"
          value={value || ''}
          onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
        />
        {renderHelpText()}
      </div>
    );
  }

  // Boolean toggle
  if (type === 'boolean') {
    return (
      <div className="flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0">
          {renderLabel()}
          {renderHelpText()}
        </div>
        <label className="relative inline-flex items-center cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={Boolean(value)}
            onChange={(e) => onChange(e.target.checked)}
            disabled={disabled}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-rose-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600 peer-disabled:opacity-50 peer-disabled:cursor-not-allowed"></div>
        </label>
      </div>
    );
  }

  // Enum select dropdown
  if (type === 'enum') {
    const ENUM_LABEL_MAP: Record<string, string> = {
      link: 'External Link (YouTube / Instagram Reel / Vimeo)',
      upload: 'Upload Video File (MP4 / MOV / WebM)',
    };
    const options =
      enumOptions ||
      (limits?.enumValues || []).map((val) => ({
        id: val,
        label: field.key === 'video_source' && ENUM_LABEL_MAP[val] ? ENUM_LABEL_MAP[val] : val,
      }));
    return (
      <div>
        {renderLabel()}
        <select
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
        >
          <option value="">Select {label}</option>
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
        {renderHelpText()}
      </div>
    );
  }

  // Secret input (password)
  if (type === 'secret') {
    return (
      <div>
        {renderLabel()}
        <input
          type="password"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          minLength={limits?.minLength}
          maxLength={limits?.maxLength}
          className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
          placeholder="••••••••"
        />
        {renderHelpText()}
        {limits?.minLength && (
          <p className="text-xs text-gray-400 mt-0.5">
            Minimum {limits.minLength} characters
          </p>
        )}
      </div>
    );
  }

  // String list (tags/chips)
  if (type === 'string_list') {
    const list = Array.isArray(value) ? value : [];

    const handleAdd = () => {
      const trimmed = inputValue.trim();
      if (!trimmed) return;
      if (limits?.maxItems && list.length >= limits.maxItems) {
        setListError(`Maximum ${limits.maxItems} items allowed.`);
        return;
      }
      setListError('');
      onChange([...list, trimmed]);
      setInputValue('');
    };

    const handleRemove = (index: number) => {
      setListError('');
      onChange(list.filter((_, i) => i !== index));
    };

    return (
      <div>
        {renderLabel()}
        <div className="space-y-2">
          <div className="flex gap-2 min-w-0">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAdd();
                }
              }}
              disabled={disabled}
              className="flex-1 min-w-0 px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-transparent text-sm disabled:bg-gray-100 disabled:cursor-not-allowed"
              placeholder={`Add ${label.toLowerCase()}`}
            />
            <button
              type="button"
              onClick={handleAdd}
              disabled={disabled || !inputValue.trim()}
              className="shrink-0 px-4 py-2 bg-rose-600 text-white rounded-lg text-sm font-medium hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Add
            </button>
          </div>
          {list.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {list.map((item, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 text-rose-700 rounded-full text-sm"
                >
                  {item}
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    disabled={disabled}
                    className="hover:text-rose-900 disabled:cursor-not-allowed"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
          {limits?.maxItems && (
            <p className="text-xs text-gray-400 mt-0.5">
              {list.length} / {limits.maxItems} items
            </p>
          )}
          {listError && (
            <p className="text-xs text-red-600 mt-1">{listError}</p>
          )}
        </div>
        {renderHelpText()}
      </div>
    );
  }

  // Media upload fields
  if (type === 'media_image' || type === 'media_audio' || type === 'media_video') {
    return (
      <MediaUploadField
        field={field}
        value={value}
        onChange={onChange}
        invitationId={invitationId}
        disabled={disabled}
        imagePosition={imagePosition}
        onImagePositionChange={onImagePositionChange}
      />
    );
  }

  // Repeater fields are handled separately by RepeaterControl component
  if (type === 'repeater') {
    return (
      <div>
        {renderLabel()}
        <p className="text-sm text-gray-500">
          Repeater fields are managed by the RepeaterControl component.
        </p>
        {renderHelpText()}
      </div>
    );
  }

  // Fallback for unknown types
  return (
    <div>
      {renderLabel()}
      <p className="text-sm text-red-600">Unsupported field type: {type}</p>
      {renderHelpText()}
    </div>
  );
}

import { SectionRegistryConfig } from '@invitehub/shared';

interface SectionToggleProps {
  section: SectionRegistryConfig;
  visible: boolean;
  onChange: (visible: boolean) => void;
  disabled?: boolean;
  compact?: boolean;
}

export default function SectionToggle({
  section,
  visible,
  onChange,
  disabled = false,
  compact = false,
}: SectionToggleProps) {
  const isLocked = section.locked || disabled;

  const switchControl = (
    <button
      type="button"
      role="switch"
      aria-checked={visible}
      aria-label={`Toggle ${section.label} visibility`}
      disabled={isLocked}
      onClick={() => !isLocked && onChange(!visible)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-4 focus:ring-emerald-200 ${
        visible ? 'bg-emerald-600' : 'bg-gray-300'
      } ${isLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white border border-gray-300 transition-transform ${
          visible ? 'translate-x-[22px]' : 'translate-x-[2px]'
        }`}
      />
    </button>
  );

  if (compact) {
    return (
      <div className="flex items-center gap-2.5 shrink-0">
        {isLocked ? (
          <span className="text-xs bg-gray-100 text-gray-600 border border-gray-200 px-2.5 py-1 rounded-full font-medium">
            🔒 Required
          </span>
        ) : (
          <span
            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
              visible
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-gray-100 text-gray-500 border border-gray-200'
            }`}
          >
            {visible ? 'Shown' : 'Hidden'}
          </span>
        )}
        {switchControl}
      </div>
    );
  }

  return (
    <div
      className={`p-4 border rounded-lg transition ${
        visible
          ? 'bg-emerald-50 border-emerald-200'
          : 'bg-gray-50 border-gray-200'
      } ${isLocked ? 'opacity-60' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <h3 className="font-semibold text-sm text-gray-900">{section.label}</h3>
            {isLocked && (
              <span className="text-xs bg-gray-200 text-gray-600 px-2 py-0.5 rounded-full font-medium">
                🔒 Required
              </span>
            )}
            {section.minVisibleItemsToPublish && section.minVisibleItemsToPublish > 0 && (
              <span className="text-xs bg-rose-100 text-rose-700 px-2 py-0.5 rounded-full font-medium">
                Min {section.minVisibleItemsToPublish} to publish
              </span>
            )}
          </div>
          <p className="text-xs text-gray-600">{section.emptyBehavior}</p>
          {section.navLabelKey && (
            <p className="text-xs text-gray-500 mt-1">
              Nav label: <span className="font-medium">{section.navLabelKey}</span>
            </p>
          )}
        </div>

        {switchControl}
      </div>
    </div>
  );
}

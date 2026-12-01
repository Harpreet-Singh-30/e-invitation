import { useState } from 'react';
import { RegistryFieldSpec, InvitationQuotas } from '@invitehub/shared';
import FieldControl from './FieldControl';

interface RepeaterControlProps {
  field: RegistryFieldSpec;
  value: any[];
  onChange: (items: any[]) => void;
  invitationId: string;
  quotas: InvitationQuotas;
  fieldSpecs: RegistryFieldSpec[]; // Child field specs for this repeater
  disabled?: boolean;
}

export default function RepeaterControl({
  field,
  value,
  onChange,
  invitationId,
  quotas,
  fieldSpecs,
  disabled = false,
}: RepeaterControlProps) {
  const { label, quotaKey, limits } = field;
  const items = Array.isArray(value) ? value : [];

  const maxItems = quotaKey ? quotas[quotaKey] : limits?.maxItems || 50;
  const minItems = limits?.minItems || 0;

  const [expandedIndex, setExpandedIndex] = useState<number | null>(
    items.length > 0 ? 0 : null
  );

  const handleAdd = () => {
    if (items.length >= maxItems) {
      alert(`Maximum ${maxItems} items allowed`);
      return;
    }

    // Create empty item with default values from field specs
    const newItem: Record<string, any> = {};
    fieldSpecs.forEach((spec) => {
      const fieldKey = spec.key.split('.').pop() || spec.key;
      newItem[fieldKey] = spec.defaultValue;
    });

    const newItems = [...items, newItem];
    onChange(newItems);
    setExpandedIndex(newItems.length - 1);
  };

  const handleRemove = (index: number) => {
    if (items.length <= minItems) {
      alert(`Minimum ${minItems} items required`);
      return;
    }

    if (confirm('Remove this item?')) {
      const newItems = items.filter((_, i) => i !== index);
      onChange(newItems);
      if (expandedIndex === index) {
        setExpandedIndex(newItems.length > 0 ? 0 : null);
      } else if (expandedIndex !== null && expandedIndex > index) {
        setExpandedIndex(expandedIndex - 1);
      }
    }
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...items];
    [newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]];
    onChange(newItems);
    setExpandedIndex(index - 1);
  };

  const handleMoveDown = (index: number) => {
    if (index === items.length - 1) return;
    const newItems = [...items];
    [newItems[index], newItems[index + 1]] = [newItems[index + 1], newItems[index]];
    onChange(newItems);
    setExpandedIndex(index + 1);
  };

  const handleItemChange = (index: number, fieldKey: string, fieldValue: any) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [fieldKey]: fieldValue };
    onChange(newItems);
  };

  const getItemSummary = (item: any, index: number): string => {
    // Try to build a meaningful summary from the item
    const name = item.name || item.event_name || item.title || item.video_title || item.label || item.album_name;
    const subtitle = item.subtitle || item.event_subtitle || item.relation || item.type;
    
    if (name) {
      return subtitle ? `${name} - ${subtitle}` : name;
    }
    
    return `Item ${index + 1}`;
  };

  return (
    <div className="w-full min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="min-w-0 flex-1">
          <label className="block text-sm font-medium text-gray-700">
            {label}
            {minItems > 0 && <span className="text-rose-600 ml-1">* (min {minItems})</span>}
          </label>
          <p className="text-xs text-gray-500 mt-0.5">
            {items.length} / {maxItems} items
          </p>
        </div>
        <button
          type="button"
          onClick={handleAdd}
          disabled={disabled || items.length >= maxItems}
          className="shrink-0 whitespace-nowrap px-3 py-1.5 bg-rose-600 text-white hover:bg-rose-700 rounded-lg text-xs font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1"
        >
          <span>➕</span>
          <span>Add {label.replace(/s$/, '')}</span>
        </button>
      </div>

      {items.length === 0 ? (
        <div className="p-6 border-2 border-dashed border-gray-300 rounded-lg text-center text-gray-500 text-sm">
          No items yet. Click "Add {label.replace(/s$/, '')}" to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => {
            const isExpanded = expandedIndex === index;
            const summary = getItemSummary(item, index);

            return (
              <div
                key={item.id || index}
                className="w-full min-w-0 border border-gray-200 rounded-lg bg-white overflow-hidden"
              >
                {/* Header bar */}
                <div
                  className={`flex items-center justify-between gap-2 p-2.5 sm:p-3 cursor-pointer hover:bg-gray-50 transition ${
                    isExpanded ? 'bg-gray-50 border-b border-gray-200' : ''
                  }`}
                  onClick={() => setExpandedIndex(isExpanded ? null : index)}
                >
                  <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                    <span className="shrink-0 text-xs font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded">
                      #{index + 1}
                    </span>
                    <span className="text-sm font-medium text-gray-900 truncate min-w-0">
                      {summary}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    {/* Reorder buttons */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveUp(index);
                      }}
                      disabled={disabled || index === 0}
                      className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Move up"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveDown(index);
                      }}
                      disabled={disabled || index === items.length - 1}
                      className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Move down"
                    >
                      ▼
                    </button>

                    {/* Remove button */}
                    {items.length > minItems && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemove(index);
                        }}
                        disabled={disabled}
                        className="ml-1 sm:ml-2 px-1.5 sm:px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded transition disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Remove
                      </button>
                    )}

                    {/* Expand/collapse indicator */}
                    <span className="text-gray-400 text-sm ml-0.5 sm:ml-1">
                      {isExpanded ? '▼' : '▶'}
                    </span>
                  </div>
                </div>

                {/* Expanded content */}
                {isExpanded && (
                  <div className="p-3 sm:p-4 space-y-4 bg-gray-50 min-w-0">
                    {fieldSpecs.map((spec) => {
                      const fieldKey = spec.key.split('.').pop() || spec.key;
                      const fieldValue = item[fieldKey];

                      // Conditional UI for video.videos: show video_url only if video_source === 'link'
                      if (fieldKey === 'video_url') {
                        if (item.video_source !== 'link') {
                          return null; // Hide video_url if source is not 'link'
                        }
                      }

                      // Conditional UI for video.videos: show video_file_url only if video_source === 'upload'
                      if (fieldKey === 'video_file_url') {
                        if (item.video_source !== 'upload') {
                          return null; // Hide video_file_url if source is not 'upload'
                        }
                      }

                      return (
                        <FieldControl
                          key={spec.key}
                          field={spec}
                          value={fieldValue}
                          onChange={(newValue) => handleItemChange(index, fieldKey, newValue)}
                          invitationId={invitationId}
                          disabled={disabled}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

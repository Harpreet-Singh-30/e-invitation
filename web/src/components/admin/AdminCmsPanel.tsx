import { useEffect, useState } from 'react';
import { api } from '../../lib/api';

interface Props {
  onNotify: (msg: string) => void;
}

/** Admin CMS ContentTypes, FieldDefinitions, and TaxonomyTerms panel. */
export default function AdminCmsPanel({ onNotify }: Props) {
  const [contentTypes, setContentTypes] = useState<any[]>([]);
  const [taxonomies, setTaxonomies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [newFieldTargetId, setNewFieldTargetId] = useState<string | null>(null);
  const [fieldKey, setFieldKey] = useState('');
  const [fieldLabel, setFieldLabel] = useState('');

  const [newTermTaxId, setNewTermTaxId] = useState<string | null>(null);
  const [termName, setTermName] = useState('');

  const loadCms = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ctRes, taxRes] = await Promise.all([
        api.get('/api/admin/cms/content-types'),
        api.get('/api/admin/cms/taxonomies'),
      ]);
      setContentTypes(ctRes.data.contentTypes || []);
      setTaxonomies(taxRes.data.taxonomies || []);
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Unable to load CMS definitions for your role.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCms();
  }, []);

  const handleToggleContentType = async (ct: any) => {
    try {
      await api.put(`/api/admin/cms/content-types/${ct.id}`, { isActive: !ct.isActive });
      onNotify(`ContentType "${ct.name}" ${!ct.isActive ? 'activated' : 'disabled'}`);
      void loadCms();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to update ContentType');
    }
  };

  const handleAddField = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFieldTargetId) return;
    try {
      await api.post(`/api/admin/cms/content-types/${newFieldTargetId}/fields`, {
        key: fieldKey.trim(),
        label: fieldLabel.trim(),
        fieldType: 'SHORT_TEXT',
      });
      setNewFieldTargetId(null);
      setFieldKey('');
      setFieldLabel('');
      onNotify('Field definition added & schema bumped');
      void loadCms();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to add field definition');
    }
  };

  const handleToggleField = async (field: any) => {
    try {
      await api.put(`/api/admin/cms/fields/${field.id}`, { isActive: !field.isActive });
      onNotify(`Field "${field.key}" ${!field.isActive ? 'enabled' : 'deprecated'}`);
      void loadCms();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to toggle field');
    }
  };

  const handleAddTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTermTaxId) return;
    try {
      await api.post(`/api/admin/cms/taxonomies/${newTermTaxId}/terms`, {
        name: termName.trim(),
      });
      setNewTermTaxId(null);
      setTermName('');
      onNotify('Taxonomy term added');
      void loadCms();
    } catch (err: any) {
      onNotify(err.response?.data?.message || 'Failed to add taxonomy term');
    }
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-xs text-[#4A5B78] bg-[#FFFDF9] border border-[#D4AF37]/30 rounded-2xl">
        Loading CMS &amp; taxonomies...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Content Types & Fields */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4A5B78]">
          Occasion Content Types &amp; Versioned Field Schemas
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {contentTypes.map((ct) => (
            <div
              key={ct.id}
              className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-3 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]"
            >
              <div className="flex justify-between items-start gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-lg">{ct.icon || '✨'}</span>
                    <h4 className="font-serif font-bold text-[#0F2D56] text-base">{ct.name}</h4>
                    <span className="text-[10px] font-mono bg-[#F3E5AB]/55 text-[#8A6410] border border-[#D4AF37]/40 px-2 py-0.5 rounded-full font-semibold">
                      v{ct.latestSchemaVersion}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#4A5B78] mt-1">
                    slug: {ct.slug} • {ct._count?.primaryThemes || 0} themes • {ct._count?.invitations || 0} invites
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setNewFieldTargetId(ct.id)}
                    className="px-3 py-1 bg-[#F3E5AB]/60 hover:bg-[#F3E5AB] text-[#8A6410] border border-[#D4AF37]/45 rounded-full text-[10px] font-bold cursor-pointer transition-colors"
                  >
                    + Field
                  </button>
                  <button
                    onClick={() => handleToggleContentType(ct)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold cursor-pointer border transition-colors ${
                      ct.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    {ct.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-[#D4AF37]/15 border-t border-[#D4AF37]/25 pt-2">
                {(ct.fields || []).map((f: any) => (
                  <div key={f.id} className="py-2 flex justify-between items-center text-xs gap-2">
                    <div>
                      <span className="font-mono font-semibold text-[#0F2D56]">{f.key}</span>
                      <span className="text-[#4A5B78] ml-2">— {f.label}</span>
                    </div>
                    <button
                      onClick={() => handleToggleField(f)}
                      className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold border cursor-pointer shrink-0 ${
                        f.isActive
                          ? 'bg-[#FAF9F6] text-[#4A5B78] border-[#D4AF37]/35 hover:border-[#D4AF37]'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {f.isActive ? f.fieldType : 'Deprecated'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Taxonomies */}
      <div className="space-y-4">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#4A5B78]">Taxonomies &amp; Tags</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {taxonomies.map((tax) => (
            <div
              key={tax.id}
              className="bg-[#FFFDF9] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-3 shadow-[0_12px_32px_-12px_rgba(15,45,86,0.08)]"
            >
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-serif font-bold text-[#0F2D56] text-base">{tax.name}</h4>
                  <p className="text-[11px] font-mono text-[#4A5B78]">slug: {tax.slug}</p>
                </div>
                <button
                  onClick={() => setNewTermTaxId(tax.id)}
                  className="px-3 py-1 bg-[#F3E5AB]/60 hover:bg-[#F3E5AB] text-[#8A6410] border border-[#D4AF37]/45 rounded-full text-[10px] font-bold cursor-pointer transition-colors"
                >
                  + Add Term
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(tax.terms || []).map((term: any) => (
                  <span
                    key={term.id}
                    className={`px-3 py-1 rounded-full text-[11px] font-medium border ${
                      term.isActive
                        ? 'bg-[#FAF9F6] border-[#D4AF37]/35 text-[#0F2D56]'
                        : 'bg-rose-50 border-rose-200 text-rose-700'
                    }`}
                  >
                    {term.name} ({term._count?.entityTerms || 0})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {newFieldTargetId && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Schema Field"
        >
          <form
            onSubmit={handleAddField}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <h3 className="text-lg font-serif font-bold text-[#0F2D56]">Add Schema Field</h3>
            <input
              type="text"
              required
              pattern="[a-zA-Z0-9_]+"
              placeholder="Field Key (e.g. venueDressNote)"
              value={fieldKey}
              onChange={(e) => setFieldKey(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] font-mono focus:outline-none focus:border-[#B58E24]"
            />
            <input
              type="text"
              required
              placeholder="Human Label (e.g. Dress Code Note)"
              value={fieldLabel}
              onChange={(e) => setFieldLabel(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewFieldTargetId(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] cursor-pointer"
              >
                Add Field
              </button>
            </div>
          </form>
        </div>
      )}

      {newTermTaxId && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D56]/45 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Add Taxonomy Term"
        >
          <form
            onSubmit={handleAddTerm}
            className="bg-[#FFFDF9] border border-[#D4AF37]/45 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-[0_24px_60px_-15px_rgba(15,45,86,0.28)] animate-scaleIn"
          >
            <h3 className="text-lg font-serif font-bold text-[#0F2D56]">Add Taxonomy Term</h3>
            <input
              type="text"
              required
              placeholder="Term Name (e.g. Royal Palace)"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#FAF9F6] border border-[#D4AF37]/40 rounded-xl text-xs text-[#0F2D56] focus:outline-none focus:border-[#B58E24]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewTermTaxId(null)}
                className="px-4 py-2 bg-white hover:bg-[#FAF9F6] border border-[#D4AF37]/40 text-[#0F2D56] rounded-full text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-gradient-to-r from-[#DFBA52] via-[#D4AF37] to-[#B58E24] hover:brightness-105 text-[#0F2D56] font-bold rounded-full text-xs border border-[#F3E5AB] cursor-pointer"
              >
                Add Term
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


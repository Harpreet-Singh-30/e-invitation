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
    return <div className="py-12 text-center text-xs text-slate-400">Loading CMS &amp; taxonomies...</div>;
  }

  return (
    <div className="space-y-8">
      {errorMsg && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-2xl text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Content Types & Fields */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">
          Occasion Content Types &amp; Versioned Field Schemas
        </h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {contentTypes.map((ct) => (
            <div key={ct.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{ct.icon || '✨'}</span>
                    <h4 className="font-bold text-white text-sm">{ct.name}</h4>
                    <span className="text-[10px] font-mono bg-slate-800 text-amber-300 px-2 py-0.5 rounded">
                      v{ct.latestSchemaVersion}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                    slug: {ct.slug} • {ct._count?.primaryThemes || 0} themes • {ct._count?.invitations || 0} invites
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setNewFieldTargetId(ct.id)}
                    className="px-2.5 py-1 bg-amber-500/20 text-amber-300 rounded-lg text-[10px] font-bold cursor-pointer"
                  >
                    + Field
                  </button>
                  <button
                    onClick={() => handleToggleContentType(ct)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      ct.isActive ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {ct.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-slate-800/80 border-t border-slate-800 pt-2">
                {(ct.fields || []).map((f: any) => (
                  <div key={f.id} className="py-1.5 flex justify-between items-center text-xs">
                    <div>
                      <span className="font-mono text-amber-200">{f.key}</span>
                      <span className="text-slate-400 ml-2">— {f.label}</span>
                    </div>
                    <button
                      onClick={() => handleToggleField(f)}
                      className={`text-[10px] px-2 py-0.5 rounded cursor-pointer ${
                        f.isActive ? 'bg-slate-800 text-slate-300' : 'bg-rose-500/20 text-rose-300'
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
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Taxonomies &amp; Tags</h3>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {taxonomies.map((tax) => (
            <div key={tax.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-white text-sm">{tax.name}</h4>
                  <p className="text-[11px] font-mono text-slate-400">slug: {tax.slug}</p>
                </div>
                <button
                  onClick={() => setNewTermTaxId(tax.id)}
                  className="px-2.5 py-1 bg-amber-500/20 text-amber-300 rounded-lg text-[10px] font-bold cursor-pointer"
                >
                  + Add Term
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(tax.terms || []).map((term: any) => (
                  <span
                    key={term.id}
                    className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                      term.isActive
                        ? 'bg-slate-950 border-slate-700 text-slate-200'
                        : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleAddField} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-white">Add Schema Field</h3>
            <input
              type="text"
              required
              pattern="[a-zA-Z0-9_]+"
              placeholder="Field Key (e.g. venueDressNote)"
              value={fieldKey}
              onChange={(e) => setFieldKey(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white font-mono"
            />
            <input
              type="text"
              required
              placeholder="Human Label (e.g. Dress Code Note)"
              value={fieldLabel}
              onChange={(e) => setFieldLabel(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewFieldTargetId(null)} className="px-3 py-1.5 bg-slate-800 rounded-lg text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs cursor-pointer">
                Add Field
              </button>
            </div>
          </form>
        </div>
      )}

      {newTermTaxId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={handleAddTerm} className="bg-slate-900 border border-slate-700 rounded-2xl p-6 w-full max-w-md space-y-4">
            <h3 className="text-base font-bold text-white">Add Taxonomy Term</h3>
            <input
              type="text"
              required
              placeholder="Term Name (e.g. Royal Palace)"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setNewTermTaxId(null)} className="px-3 py-1.5 bg-slate-800 rounded-lg text-xs">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 bg-amber-500 text-slate-950 font-bold rounded-lg text-xs cursor-pointer">
                Add Term
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}


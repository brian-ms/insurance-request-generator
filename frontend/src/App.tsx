import React, { useState, useRef } from 'react';

// ── Types ────────────────────────────────────────────────────────────────────

interface FileSlot { id: string; label: string; required: boolean; accept: string; multiple?: boolean; }

interface GenerateOutput {
  subject: string;
  body: string;
  docxBase64: string;
  filename: string;
}

// ── Constants ────────────────────────────────────────────────────────────────

const FILE_SLOTS: FileSlot[] = [
  { id: 'loi',   label: 'LOI / Term Sheet',       required: true,  accept: '.pdf,.docx,.doc' },
  { id: 'om',    label: 'OM / Executive Summary',  required: false, accept: '.pdf,.docx,.doc' },
  { id: 'psa',   label: 'PSA',                     required: false, accept: '.pdf,.docx,.doc' },
  { id: 'model', label: 'Model / Pro Forma',        required: false, accept: '.xlsx,.xls,.pdf' },
  { id: 'dd',    label: 'Seller DD',               required: false, accept: '.pdf,.docx,.zip,.xlsx', multiple: true },
  { id: 'plans', label: 'Plans / Survey',           required: false, accept: '.pdf,.dwg', multiple: true },
  { id: 'fema',  label: 'FEMA FIRMette(s)',         required: false, accept: '.pdf,.png,.jpg,.jpeg', multiple: true },
];

const WORKER_URL = import.meta.env.VITE_WORKER_URL || '';

// ── FileDropZone ─────────────────────────────────────────────────────────────

function FileDropZone({ slot, files, onAdd, onRemove }: {
  slot: FileSlot; files: File[];
  onAdd: (slotId: string, files: FileList) => void;
  onRemove: (slotId: string, name: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 500 }}>{slot.label}</span>
        {slot.required && <span style={{ fontSize: 11, color: 'var(--error)', fontWeight: 600 }}>required</span>}
      </div>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) onAdd(slot.id, e.dataTransfer.files); }}
        style={{
          border: `1.5px dashed ${drag ? 'var(--accent)' : files.length ? 'var(--success)' : 'var(--border)'}`,
          borderRadius: 'var(--radius)', padding: '10px 14px', cursor: 'pointer',
          background: drag ? 'rgba(79,126,248,0.07)' : 'var(--surface2)',
          minHeight: 44, transition: 'border-color 0.15s',
        }}
      >
        {files.length === 0
          ? <span style={{ fontSize: 13, color: 'var(--muted)' }}>Drop file or click to browse</span>
          : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {files.map(f => (
                <span key={f.name} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: 'var(--surface)', border: '1px solid var(--border)',
                  borderRadius: 4, padding: '2px 8px', fontSize: 12,
                }}>
                  {f.name}
                  <button onClick={e => { e.stopPropagation(); onRemove(slot.id, f.name); }}
                    style={{ background: 'none', fontSize: 14, color: 'var(--muted)', padding: 0 }}>×</button>
                </span>
              ))}
            </div>
        }
      </div>
      <input ref={inputRef} type="file" accept={slot.accept} multiple={!!slot.multiple}
        style={{ display: 'none' }}
        onChange={e => e.target.files && onAdd(slot.id, e.target.files)} />
    </div>
  );
}

// ── OutputPanel ───────────────────────────────────────────────────────────────

function OutputPanel({ output, onReset }: { output: GenerateOutput; onReset: () => void }) {
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);

  const copy = async (text: string, which: 'subject' | 'body') => {
    await navigator.clipboard.writeText(text).catch(() => {});
    if (which === 'subject') { setCopiedSubject(true); setTimeout(() => setCopiedSubject(false), 1500); }
    else { setCopiedBody(true); setTimeout(() => setCopiedBody(false), 1500); }
  };

  const downloadDocx = () => {
    const bytes = Uint8Array.from(atob(output.docxBase64), c => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = output.filename; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>Generated Insurance Request</h2>
        </div>
        <button onClick={onReset}
          style={{ background: 'var(--surface2)', color: 'var(--text)', padding: '6px 14px', border: '1px solid var(--border)', fontSize: 13 }}>
          ← New Request
        </button>
      </div>

      {/* Subject */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Subject Line</label>
          <button onClick={() => copy(output.subject, 'subject')}
            style={{ background: 'var(--surface2)', color: copiedSubject ? 'var(--success)' : 'var(--text)', padding: '4px 10px', fontSize: 12, border: '1px solid var(--border)' }}>
            {copiedSubject ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <div style={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', padding: '10px 14px', fontSize: 14, fontWeight: 500 }}>
          {output.subject}
        </div>
      </div>

      {/* Body */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Email Body</label>
          <button onClick={() => copy(output.body, 'body')}
            style={{ background: 'var(--surface2)', color: copiedBody ? 'var(--success)' : 'var(--text)', padding: '4px 10px', fontSize: 12, border: '1px solid var(--border)' }}>
            {copiedBody ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <textarea readOnly value={output.body} style={{
          background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
          padding: '12px 14px', fontSize: 13, lineHeight: 1.7, minHeight: 400, resize: 'vertical',
        }} />
      </div>

      {/* Download */}
      <button onClick={downloadDocx} style={{
        background: 'var(--accent)', color: '#fff', padding: '11px 24px',
        fontSize: 14, fontWeight: 600, width: '100%', letterSpacing: '-0.01em',
      }}>
        ↓ Download Word Document (.docx)
      </button>
    </div>
  );
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [dealName, setDealName] = useState('');
  const [address, setAddress] = useState('');
  const [priceOverride, setPriceOverride] = useState('');
  const [floodOverride, setFloodOverride] = useState('');
  const [fileMap, setFileMap] = useState<Record<string, File[]>>({});
  const [status, setStatus] = useState<'idle' | 'generating' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [output, setOutput] = useState<GenerateOutput | null>(null);

  const addFiles = (slotId: string, files: FileList) => {
    const slot = FILE_SLOTS.find(s => s.id === slotId)!;
    setFileMap(prev => ({
      ...prev,
      [slotId]: slot.multiple ? [...(prev[slotId] || []), ...Array.from(files)] : Array.from(files),
    }));
  };

  const removeFile = (slotId: string, name: string) => {
    setFileMap(prev => ({ ...prev, [slotId]: (prev[slotId] || []).filter(f => f.name !== name) }));
  };

  const allFiles = Object.values(fileMap).flat();
  const hasLOI = (fileMap['loi'] || []).length > 0;
  const canGenerate = allFiles.length > 0;
  const isLoading = status === 'generating';

  const handleGenerate = async () => {
    if (!canGenerate || isLoading) return;
    setStatus('generating');
    setErrorMsg('');
    setOutput(null);

    try {
      // Single multipart request — files + form fields together
      const form = new FormData();
      form.append('dealName', dealName.trim());
      if (address.trim()) form.append('propertyAddress', address.trim());
      if (priceOverride.trim()) form.append('purchasePriceOverride', priceOverride.trim());
      if (floodOverride.trim()) form.append('floodZoneOverride', floodOverride.trim());
      for (const file of allFiles) form.append('files', file, file.name);

      const res = await fetch(`${WORKER_URL}/generate`, { method: 'POST', body: form });
      if (!res.ok) {
        const err = await res.json() as { error: string };
        throw new Error(err.error || 'Generation failed');
      }

      const data = await res.json() as GenerateOutput;
      setOutput(data);
      setStatus('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  const handleReset = () => {
    setDealName(''); setAddress(''); setPriceOverride(''); setFloodOverride('');
    setFileMap({}); setOutput(null); setStatus('idle'); setErrorMsg('');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid var(--border)', padding: '16px 24px' }}>
        <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>Insurance Request Generator</h1>
        <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>Kit &amp; Moe — internal tool</p>
      </header>

      <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>
        {!output ? (
          <>
            {/* Deal Info */}
            <section style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>Deal Info</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    Deal Name <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional — extracted from docs if blank)</span>
                  </label>
                  <input value={dealName} onChange={e => setDealName(e.target.value)} placeholder="e.g. Woodlands Two-Pack (leave blank to auto-detect)" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>
                    Property Address <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span>
                  </label>
                  <input value={address} onChange={e => setAddress(e.target.value)} placeholder="e.g. 605 Spring Hill Dr, Spring TX" />
                </div>
              </div>
              <details>
                <summary style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 10 }}>Optional overrides</summary>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 10 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Purchase Price Override</label>
                    <input value={priceOverride} onChange={e => setPriceOverride(e.target.value)} placeholder="e.g. $8,550,000" />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Flood Zone Override</label>
                    <input value={floodOverride} onChange={e => setFloodOverride(e.target.value)} placeholder="e.g. Zone X, or See below" />
                  </div>
                </div>
              </details>
            </section>

            {/* Documents */}
            <section style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>Documents</h2>
              {!hasLOI && allFiles.length > 0 && (
                <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 'var(--radius)', padding: '10px 14px', fontSize: 13, color: 'var(--warning)', marginBottom: 14 }}>
                  ⚠ Please upload an LOI / Term Sheet to generate the insurance request.
                </div>
              )}
              {FILE_SLOTS.map(slot => (
                <FileDropZone key={slot.id} slot={slot} files={fileMap[slot.id] || []} onAdd={addFiles} onRemove={removeFile} />
              ))}
            </section>

            {/* Error */}
            {status === 'error' && (
              <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 'var(--radius)', padding: '12px 16px', fontSize: 13, color: 'var(--error)', marginBottom: 20 }}>
                {errorMsg}
              </div>
            )}

            {/* Button */}
            <button onClick={handleGenerate} disabled={!canGenerate || isLoading} style={{
              background: canGenerate && !isLoading ? 'var(--accent)' : 'var(--surface2)',
              color: canGenerate && !isLoading ? '#fff' : 'var(--muted)',
              padding: '12px 28px', fontSize: 15, fontWeight: 600, width: '100%',
              border: '1px solid var(--border)', letterSpacing: '-0.01em',
            }}>
              {isLoading ? '⟳ Generating insurance request…' : 'Generate Insurance Request'}
            </button>
            {isLoading && (
              <p style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center', marginTop: 10 }}>
                AI is reading your documents and drafting the email. Usually 15–30 seconds.
              </p>
            )}
          </>
        ) : (
          <OutputPanel output={output} onReset={handleReset} />
        )}
      </main>
    </div>
  );
}

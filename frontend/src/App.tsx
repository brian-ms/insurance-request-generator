import React, { useState, useRef } from 'react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface FileSlot {
  id: string;
  label: string;
  required: boolean;
  accept: string;
  multiple?: boolean;
}

interface UploadedFile {
  slotId: string;
  file: File;
}

interface GenerateOutput {
  subject: string;
  body: string;
  docxUrl: string;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const FILE_SLOTS: FileSlot[] = [
  { id: 'loi',    label: 'LOI / Term Sheet',         required: true,  accept: '.pdf,.docx,.doc' },
  { id: 'om',     label: 'OM / Executive Summary',   required: false, accept: '.pdf,.docx,.doc' },
  { id: 'psa',    label: 'PSA',                       required: false, accept: '.pdf,.docx,.doc' },
  { id: 'model',  label: 'Model / Pro Forma',         required: false, accept: '.xlsx,.xls,.pdf' },
  { id: 'dd',     label: 'Seller DD',                 required: false, accept: '.pdf,.docx,.zip,.xlsx', multiple: true },
  { id: 'plans',  label: 'Plans / Survey',            required: false, accept: '.pdf,.dwg', multiple: true },
  { id: 'fema',   label: 'FEMA FIRMette(s)',           required: false, accept: '.pdf,.png,.jpg,.jpeg', multiple: true },
];

const WORKER_BASE = import.meta.env.VITE_WORKER_URL || '';

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function FileDropZone({
  slot,
  files,
  onAdd,
  onRemove,
}: {
  slot: FileSlot;
  files: File[];
  onAdd: (slotId: string, files: FileList) => void;
  onRemove: (slotId: string, name: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) onAdd(slot.id, e.dataTransfer.files);
  };

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text)' }}>{slot.label}</span>
        {slot.required && (
          <span style={{ fontSize: 11, color: 'var(--error)', fontWeight: 600 }}>required</span>
        )}
      </div>

      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        style={{
          border: `1.5px dashed ${dragOver ? 'var(--accent)' : files.length ? 'var(--success)' : 'var(--border)'}`,
          borderRadius: 'var(--radius)',
          padding: '10px 14px',
          cursor: 'pointer',
          background: dragOver ? 'rgba(79,126,248,0.07)' : 'var(--surface2)',
          transition: 'border-color 0.15s, background 0.15s',
          minHeight: 44,
        }}
      >
        {files.length === 0 ? (
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>
            Drop file here or click to browse
          </span>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {files.map(f => (
              <span
                key={f.name}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: 6,
                  background: 'var(--surface)', border: '1px solid var(--border)',
                  borderRadius: 4, padding: '2px 8px', fontSize: 12, color: 'var(--text)',
                }}
              >
                {f.name}
                <button
                  onClick={e => { e.stopPropagation(); onRemove(slot.id, f.name); }}
                  style={{
                    background: 'none', fontSize: 14, color: 'var(--muted)',
                    lineHeight: 1, padding: 0, border: 'none',
                  }}
                >×</button>
              </span>
            ))}
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={slot.accept}
        multiple={slot.multiple || false}
        style={{ display: 'none' }}
        onChange={e => e.target.files && onAdd(slot.id, e.target.files)}
      />
    </div>
  );
}

function OutputPanel({ output }: { output: GenerateOutput }) {
  const [copiedSubject, setCopiedSubject] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);

  const handleCopy = async (text: string, which: 'subject' | 'body') => {
    await copyText(text);
    if (which === 'subject') { setCopiedSubject(true); setTimeout(() => setCopiedSubject(false), 1500); }
    else { setCopiedBody(true); setTimeout(() => setCopiedBody(false), 1500); }
  };

  return (
    <div style={{ marginTop: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
        <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success)' }} />
        <h2 style={{ fontSize: 16, fontWeight: 600 }}>Generated Insurance Request</h2>
      </div>

      {/* Subject */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Subject Line
          </label>
          <button
            onClick={() => handleCopy(output.subject, 'subject')}
            style={{ background: 'var(--surface2)', color: copiedSubject ? 'var(--success)' : 'var(--text)', padding: '4px 10px', fontSize: 12, border: '1px solid var(--border)' }}
          >
            {copiedSubject ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <div style={{
          background: 'var(--surface2)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', padding: '10px 14px',
          fontSize: 14, fontWeight: 500,
        }}>
          {output.subject}
        </div>
      </div>

      {/* Body */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Email Body
          </label>
          <button
            onClick={() => handleCopy(output.body, 'body')}
            style={{ background: 'var(--surface2)', color: copiedBody ? 'var(--success)' : 'var(--text)', padding: '4px 10px', fontSize: 12, border: '1px solid var(--border)' }}
          >
            {copiedBody ? '✓ Copied' : 'Copy'}
          </button>
        </div>
        <textarea
          readOnly
          value={output.body}
          style={{
            background: 'var(--surface2)', border: '1px solid var(--border)',
            borderRadius: 'var(--radius)', padding: '12px 14px',
            fontSize: 13, lineHeight: 1.7, fontFamily: 'var(--font)',
            minHeight: 380, resize: 'vertical', color: 'var(--text)',
          }}
        />
      </div>

      {/* Download */}
      <a
        href={output.docxUrl}
        download
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          background: 'var(--accent)', color: '#fff',
          padding: '10px 20px', borderRadius: 'var(--radius)',
          fontSize: 14, fontWeight: 600, textDecoration: 'none',
        }}
      >
        ↓ Download Word Document (.docx)
      </a>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [dealName, setDealName] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [priceOverride, setPriceOverride] = useState('');
  const [floodOverride, setFloodOverride] = useState('');

  // slotId → File[]
  const [fileMap, setFileMap] = useState<Record<string, File[]>>({});

  const [status, setStatus] = useState<'idle' | 'uploading' | 'generating' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [output, setOutput] = useState<GenerateOutput | null>(null);

  // ── File management ──
  const handleAddFiles = (slotId: string, files: FileList) => {
    const slot = FILE_SLOTS.find(s => s.id === slotId)!;
    setFileMap(prev => {
      const existing = prev[slotId] || [];
      const newFiles = Array.from(files);
      return {
        ...prev,
        [slotId]: slot.multiple ? [...existing, ...newFiles] : newFiles,
      };
    });
  };

  const handleRemoveFile = (slotId: string, name: string) => {
    setFileMap(prev => ({
      ...prev,
      [slotId]: (prev[slotId] || []).filter(f => f.name !== name),
    }));
  };

  const allFiles: UploadedFile[] = Object.entries(fileMap).flatMap(([slotId, files]) =>
    files.map(file => ({ slotId, file }))
  );

  const hasLOI = (fileMap['loi'] || []).length > 0;
  const canGenerate = dealName.trim().length > 0 && allFiles.length > 0;
  const isLoading = status === 'uploading' || status === 'generating';

  // ── Generate ──
  const handleGenerate = async () => {
    if (!canGenerate || isLoading) return;

    setStatus('uploading');
    setErrorMsg('');
    setOutput(null);

    try {
      // 1. Upload files
      const form = new FormData();
      for (const { file } of allFiles) form.append('files', file, file.name);

      const uploadRes = await fetch(`${WORKER_BASE}/upload`, { method: 'POST', body: form });
      if (!uploadRes.ok) {
        const err = await uploadRes.json() as { error: string };
        throw new Error(err.error || 'Upload failed');
      }
      const uploadData = await uploadRes.json() as { jobId: string; hasLOI: boolean };

      if (!uploadData.hasLOI) {
        throw new Error('Please upload an LOI / term sheet (required) to generate the insurance request.');
      }

      // 2. Generate
      setStatus('generating');
      const genRes = await fetch(`${WORKER_BASE}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: uploadData.jobId,
          dealName: dealName.trim(),
          propertyAddress: propertyAddress.trim() || undefined,
          purchasePriceOverride: priceOverride.trim() || undefined,
          floodZoneOverride: floodOverride.trim() || undefined,
        }),
      });

      if (!genRes.ok) {
        const err = await genRes.json() as { error: string };
        throw new Error(err.error || 'Generation failed');
      }

      const genData = await genRes.json() as GenerateOutput;
      setOutput(genData);
      setStatus('done');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unknown error');
      setStatus('error');
    }
  };

  // ── Reset ──
  const handleReset = () => {
    setDealName('');
    setPropertyAddress('');
    setPriceOverride('');
    setFloodOverride('');
    setFileMap({});
    setOutput(null);
    setStatus('idle');
    setErrorMsg('');
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      {/* Header */}
      <header style={{
        borderBottom: '1px solid var(--border)',
        padding: '16px 24px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div>
          <h1 style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Insurance Request Generator
          </h1>
          <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
            Kit &amp; Moe — internal tool
          </p>
        </div>
        {output && (
          <button
            onClick={handleReset}
            style={{ background: 'var(--surface2)', color: 'var(--text)', padding: '8px 16px', border: '1px solid var(--border)', fontSize: 13 }}
          >
            ← New Request
          </button>
        )}
      </header>

      {/* Main */}
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '32px 24px' }}>

        {/* Form */}
        {!output && (
          <>
            {/* Deal info */}
            <section style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                Deal Info
              </h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                    Deal Name <span style={{ color: 'var(--error)' }}>*</span>
                  </label>
                  <input
                    value={dealName}
                    onChange={e => setDealName(e.target.value)}
                    placeholder="e.g. Woodlands Two-Pack"
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                    Property Address <span style={{ color: 'var(--muted)', fontWeight: 400 }}>(optional)</span>
                  </label>
                  <input
                    value={propertyAddress}
                    onChange={e => setPropertyAddress(e.target.value)}
                    placeholder="e.g. 605 Spring Hill Dr, Spring TX"
                  />
                </div>
              </div>

              {/* Overrides (collapsible feel — just show inline) */}
              <details style={{ marginTop: 8 }}>
                <summary style={{ fontSize: 13, color: 'var(--muted)', cursor: 'pointer', userSelect: 'none' }}>
                  Optional overrides
                </summary>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 12 }}>
                  <div>
                    <label style={{ display: 'block', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                      Purchase Price Override
                    </label>
                    <input
                      value={priceOverride}
                      onChange={e => setPriceOverride(e.target.value)}
                      placeholder="e.g. $8,550,000"
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                      Flood Zone Override
                    </label>
                    <input
                      value={floodOverride}
                      onChange={e => setFloodOverride(e.target.value)}
                      placeholder="e.g. Zone X, or See below"
                    />
                  </div>
                </div>
              </details>
            </section>

            {/* File uploads */}
            <section style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                Documents
              </h2>

              {!hasLOI && allFiles.length > 0 && (
                <div style={{
                  background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)',
                  borderRadius: 'var(--radius)', padding: '10px 14px',
                  fontSize: 13, color: 'var(--warning)', marginBottom: 14,
                }}>
                  ⚠ Please upload an LOI / Term Sheet to generate the insurance request.
                </div>
              )}

              {FILE_SLOTS.map(slot => (
                <FileDropZone
                  key={slot.id}
                  slot={slot}
                  files={fileMap[slot.id] || []}
                  onAdd={handleAddFiles}
                  onRemove={handleRemoveFile}
                />
              ))}
            </section>

            {/* Error */}
            {status === 'error' && (
              <div style={{
                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
                borderRadius: 'var(--radius)', padding: '12px 16px',
                fontSize: 13, color: 'var(--error)', marginBottom: 20,
              }}>
                {errorMsg}
              </div>
            )}

            {/* Generate button */}
            <button
              onClick={handleGenerate}
              disabled={!canGenerate || isLoading}
              style={{
                background: canGenerate && !isLoading ? 'var(--accent)' : 'var(--surface2)',
                color: canGenerate && !isLoading ? '#fff' : 'var(--muted)',
                padding: '12px 28px', fontSize: 15, fontWeight: 600,
                width: '100%', border: '1px solid var(--border)',
                letterSpacing: '-0.01em',
              }}
            >
              {status === 'uploading' && '⟳ Uploading documents…'}
              {status === 'generating' && '⟳ Generating insurance request…'}
              {(status === 'idle' || status === 'error') && 'Generate Insurance Request'}
            </button>

            {isLoading && (
              <p style={{ fontSize: 12, color: 'var(--muted)', textAlign: 'center', marginTop: 10 }}>
                {status === 'uploading'
                  ? 'Uploading files to secure storage…'
                  : 'AI is reading your documents and drafting the email. This takes ~15–30 seconds.'}
              </p>
            )}
          </>
        )}

        {/* Output */}
        {output && <OutputPanel output={output} />}
      </main>
    </div>
  );
}

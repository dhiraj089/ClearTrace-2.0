import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UploadCloud,
  FileCheck,
  AlertTriangle,
  Info,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ScanLine,
  Camera,
  Image as ImageIcon,
  ZoomIn,
  X,
} from 'lucide-react';
import { getCheques } from '../services/dataService';
import { runBrowserChequeOcr, crossCheckChequeFields } from '../services/chequeOcrService';
import useViewport from '../hooks/useViewport';
import { PageHeader, SectionCard, StatusBadge, EmptyState } from '../components/ui';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const EMPTY_FIELDS = {
  account_holder_name: '',
  cheque_number: '',
  date: '',
  amount: '',
  bank_name: '',
  account_number: '',
  ifsc_code: '',
  micr_info: '',
};

const FIELD_LABELS = [
  { key: 'account_holder_name', label: 'Account Holder / Payee Name' },
  { key: 'cheque_number', label: 'Cheque Number' },
  { key: 'date', label: 'Cheque Date' },
  { key: 'amount', label: 'Amount (INR)' },
  { key: 'bank_name', label: 'Issuing Bank Name' },
  { key: 'account_number', label: 'Account Number' },
  { key: 'ifsc_code', label: 'IFSC Code' },
  { key: 'micr_info', label: 'MICR Line' },
];

export default function Cheques() {
  const navigate = useNavigate();
  const { isMobile } = useViewport();
  const [chequesList, setChequesList] = useState([]);
  const [previewUrl, setPreviewUrl] = useState('');
  const [activeFileName, setActiveFileName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(null);
  const [ocrConfidence, setOcrConfidence] = useState(null);
  const [rawOcrText, setRawOcrText] = useState('');
  const [fields, setFields] = useState(null);
  const [validation, setValidation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

  const libraryInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    getCheques()
      .then((list) => setChequesList(list || []))
      .catch((e) => console.error('Error loading sample cheques:', e));
  }, []);

  // Re-run local synthetic cross-check whenever officer edits extracted fields
  useEffect(() => {
    if (!fields) return;
    let active = true;
    crossCheckChequeFields(fields).then((res) => {
      if (active) setValidation(res);
    });
    return () => {
      active = false;
    };
  }, [fields]);

  const runOcrOnSource = async (source, name, preview) => {
    setAnalyzing(true);
    setErrorMsg(null);
    setOcrProgress({ status: 'Initializing local OCR engine...', progress: 5 });
    setActiveFileName(name);
    setPreviewUrl(preview);
    setFields(null);
    setValidation(null);
    setRawOcrText('');
    setOcrConfidence(null);

    try {
      const { extracted, rawText, confidence } = await runBrowserChequeOcr(source, setOcrProgress);
      setFields({ ...EMPTY_FIELDS, ...extracted });
      setRawOcrText(rawText);
      setOcrConfidence(confidence);
    } catch (err) {
      console.error('Client-side OCR failed:', err);
      setErrorMsg('Local OCR could not read this image. You can still enter fields manually below for review.');
      setFields({ ...EMPTY_FIELDS });
    } finally {
      setAnalyzing(false);
      setOcrProgress(null);
    }
  };

  const handleUpload = (file) => {
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMsg('Unsupported file format. Please upload a PNG, JPG, or WEBP cheque image.');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg('File exceeds 10 MB limit. Please upload a smaller image.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    runOcrOnSource(file, file.name, objectUrl);
  };

  const analyzeSample = (cheque) => {
    if (analyzing) return;
    runOcrOnSource(cheque.image_url, cheque.filename, cheque.image_url);
  };

  const handleFieldChange = (key, value) => {
    setFields((prev) => ({ ...(prev || EMPTY_FIELDS), [key]: value }));
  };

  const onDragOver = (e) => {
    e.preventDefault();
    setDragActive(true);
  };
  const onDragLeave = () => setDragActive(false);
  const onDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleUpload(e.dataTransfer.files[0]);
    }
  };
  const handleFileInput = (e) => {
    if (e.target.files && e.target.files[0]) {
      handleUpload(e.target.files[0]);
    }
    e.target.value = '';
  };

  // Determine per-field visual status based on presence and validation checks
  const getFieldTone = (key, val) => {
    if (!val) return 'uncertain';
    if (validation?.checks) {
      const lowerKey = key.replace(/_/g, ' ');
      const relatedFail = validation.checks.find(
        (c) =>
          c.status === 'FAIL' &&
          (c.check.toLowerCase().includes(lowerKey) ||
            (key === 'bank_name' && c.check.toLowerCase().includes('bank')) ||
            (key === 'ifsc_code' && c.check.toLowerCase().includes('ifsc')) ||
            (key === 'account_number' && c.check.toLowerCase().includes('account')) ||
            (key === 'account_holder_name' && c.check.toLowerCase().includes('customer')))
      );
      if (relatedFail) return 'mismatch';
    }
    return 'matched';
  };

  // Workflow step state for mobile stepper
  const activeStep = !previewUrl ? 1 : analyzing ? 3 : fields && validation ? 5 : 4;

  // =========================================================================
  // MOBILE VERTICAL WORKFLOW (< 768px)
  // =========================================================================
  if (isMobile) {
    return (
      <main className="ct-page-scroll">
        <div className="ct-page-container">
          <div className="ct-mobile-dash-header">
            <div>
              <h1 className="ct-mobile-dash-title">Cheque Intelligence</h1>
              <p className="ct-mobile-dash-sub">
                Browser-side Tesseract OCR &amp; synthetic dataset verification
              </p>
            </div>
          </div>

          {/* Stepper Indicator */}
          <div className="ct-cheque-stepper" aria-label="Cheque review workflow steps">
            {[
              { id: 1, label: '1. Upload' },
              { id: 2, label: '2. Preview' },
              { id: 3, label: '3. Extract' },
              { id: 4, label: '4. Review' },
              { id: 5, label: '5. Verify' },
            ].map((s) => (
              <span
                key={s.id}
                className={`ct-cheque-step-pill ${
                  activeStep > s.id ? 'is-done' : activeStep === s.id ? 'is-current' : ''
                }`}
              >
                {s.label}
              </span>
            ))}
          </div>

          <div className="ct-callout ct-callout-warning">
            <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <strong>Client-Side OCR Demo:</strong> Runs locally via Tesseract.js. Missing fields stay blank for manual entry and cannot verify physical cheque authenticity or real banking fraud.
            </div>
          </div>

          {/* Step 1: Upload / Capture / Select Sample */}
          <SectionCard
            title="Step 1 · Select or Capture Cheque"
            subtitle="Upload from photo library, capture with camera, or pick a synthetic sample"
          >
            <input
              ref={libraryInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileInput}
              style={{ display: 'none' }}
              disabled={analyzing}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileInput}
              style={{ display: 'none' }}
              disabled={analyzing}
            />

            <div className="ct-cheque-mobile-actions">
              <button
                type="button"
                className="ct-btn ct-btn-primary ct-cheque-upload-btn"
                onClick={() => libraryInputRef.current?.click()}
                disabled={analyzing}
              >
                <ImageIcon size={17} /> Photo Library
              </button>
              <button
                type="button"
                className="ct-btn ct-btn-secondary ct-cheque-upload-btn"
                onClick={() => cameraInputRef.current?.click()}
                disabled={analyzing}
              >
                <Camera size={17} /> Camera
              </button>
            </div>

            {chequesList.length > 0 && (
              <div style={{ marginTop: '14px' }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-navy-primary)', marginBottom: '8px' }}>
                  Or tap a synthetic sample cheque ({chequesList.length}):
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: '10px',
                    overflowX: 'auto',
                    paddingBottom: '6px',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  {chequesList.map((chq) => {
                    const isSelected = activeFileName === chq.filename;
                    return (
                      <button
                        key={chq.filename}
                        type="button"
                        onClick={() => analyzeSample(chq)}
                        disabled={analyzing}
                        style={{
                          width: '124px',
                          flexShrink: 0,
                          padding: '6px',
                          border: isSelected
                            ? '2px solid var(--color-navy-primary)'
                            : '1px solid var(--color-divider)',
                          borderRadius: 'var(--radius-md)',
                          background: isSelected ? 'var(--color-bg-selected)' : 'var(--color-bg-card)',
                          cursor: analyzing ? 'wait' : 'pointer',
                          opacity: analyzing ? 0.55 : 1,
                          textAlign: 'left',
                        }}
                      >
                        <img
                          src={chq.image_url}
                          alt={chq.filename}
                          loading="lazy"
                          style={{
                            height: '58px',
                            width: '100%',
                            objectFit: 'cover',
                            borderRadius: '3px',
                            display: 'block',
                            border: '1px solid var(--color-divider)',
                          }}
                        />
                        <div
                          className="ct-mono"
                          style={{
                            fontSize: '11px',
                            fontWeight: isSelected ? 600 : 500,
                            color: 'var(--color-navy-primary)',
                            marginTop: '4px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {chq.cheque_number}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </SectionCard>

          {/* Step 2 & 3: Preview & OCR Extraction Progress */}
          {previewUrl && (
            <SectionCard
              title="Step 2 · Preview & OCR Status"
              subtitle={activeFileName}
              headerRight={
                ocrConfidence !== null && (
                  <StatusBadge variant={ocrConfidence >= 75 ? 'success' : ocrConfidence >= 50 ? 'medium' : 'critical-soft'}>
                    OCR: {ocrConfidence}%
                  </StatusBadge>
                )
              }
            >
              <div style={{ position: 'relative' }}>
                <img
                  src={previewUrl}
                  alt={activeFileName || 'Cheque preview'}
                  onClick={() => setZoomOpen(true)}
                  style={{
                    width: '100%',
                    maxHeight: '240px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-divider)',
                    objectFit: 'contain',
                    background: '#FFFFFF',
                    cursor: 'zoom-in',
                  }}
                />
                <button
                  type="button"
                  className="ct-btn ct-btn-secondary ct-btn-sm"
                  onClick={() => setZoomOpen(true)}
                  style={{ marginTop: '8px', width: '100%', minHeight: '40px' }}
                >
                  <ZoomIn size={15} /> Zoom Cheque Image
                </button>
              </div>

              {ocrProgress && (
                <div style={{ marginTop: '14px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '12.5px',
                      color: 'var(--color-text-secondary)',
                      marginBottom: '6px',
                    }}
                  >
                    <span>{ocrProgress.status}</span>
                    <span className="ct-mono">{ocrProgress.progress}%</span>
                  </div>
                  <div
                    style={{
                      height: '7px',
                      background: 'var(--color-bg-hover)',
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${ocrProgress.progress}%`,
                        height: '100%',
                        background: 'var(--color-navy-primary)',
                        transition: 'width 180ms ease',
                      }}
                    />
                  </div>
                </div>
              )}
            </SectionCard>
          )}

          {/* Step 4: Review & Edit Extracted Fields (Single Column) */}
          <SectionCard
            title="Step 3 · Review & Correct Fields"
            subtitle="Edit any field to automatically re-run local cross-checks"
          >
            {errorMsg && (
              <div className="ct-toast ct-toast-error" style={{ marginBottom: '12px' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertTriangle size={15} /> {errorMsg}
                </span>
              </div>
            )}

            {!fields && !errorMsg ? (
              <EmptyState
                icon={ScanLine}
                title="Waiting for cheque image"
                description="Select or capture a cheque in Step 1 to extract fields."
              />
            ) : (
              fields && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {FIELD_LABELS.map(({ key, label }) => {
                    const val = fields[key] || '';
                    const tone = getFieldTone(key, val);
                    const borderColor =
                      tone === 'mismatch'
                        ? 'var(--color-fraud-red)'
                        : tone === 'uncertain'
                          ? 'var(--color-medium-border)'
                          : 'var(--color-success-border)';
                    const bgColor =
                      tone === 'mismatch'
                        ? 'var(--color-critical-bg)'
                        : tone === 'uncertain'
                          ? 'var(--color-medium-bg)'
                          : '#FFFFFF';

                    return (
                      <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <label
                          htmlFor={`m-cheque-field-${key}`}
                          style={{
                            fontSize: '12.5px',
                            fontWeight: 600,
                            color: 'var(--color-navy-primary)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <span>{label}</span>
                          {tone === 'matched' && (
                            <span style={{ fontSize: '11px', color: 'var(--color-success-text)', fontWeight: 600 }}>
                              Matched
                            </span>
                          )}
                          {tone === 'uncertain' && (
                            <span style={{ fontSize: '11px', color: 'var(--color-medium-text)', fontWeight: 600 }}>
                              Uncertain
                            </span>
                          )}
                          {tone === 'mismatch' && (
                            <span style={{ fontSize: '11px', color: 'var(--color-fraud-red)', fontWeight: 600 }}>
                              Mismatch
                            </span>
                          )}
                        </label>
                        <input
                          id={`m-cheque-field-${key}`}
                          type="text"
                          className="ct-input"
                          value={val}
                          placeholder="Not detected — enter manually"
                          onChange={(e) => handleFieldChange(key, e.target.value)}
                          style={{
                            minHeight: '44px',
                            fontSize: '15px',
                            borderColor,
                            background: bgColor,
                            fontFamily:
                              ['cheque_number', 'account_number', 'ifsc_code', 'micr_info', 'date', 'amount'].includes(key)
                                ? 'var(--font-mono)'
                                : 'inherit',
                          }}
                        />
                      </div>
                    );
                  })}

                  {rawOcrText && (
                    <details style={{ marginTop: '4px', fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--color-navy-primary)', padding: '6px 0' }}>
                        Inspect Raw OCR Text
                      </summary>
                      <pre
                        className="ct-mono"
                        style={{
                          marginTop: '6px',
                          padding: '10px',
                          background: 'var(--color-bg-subtle)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--color-divider)',
                          whiteSpace: 'pre-wrap',
                          wordBreak: 'break-word',
                          fontSize: '11.5px',
                          maxHeight: '160px',
                          overflowY: 'auto',
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {rawOcrText}
                      </pre>
                    </details>
                  )}
                </div>
              )
            )}
          </SectionCard>

          {/* Step 5 & 6: Verification Results & Customer Investigation Navigation */}
          {validation && (
            <SectionCard
              title="Step 4 · Local Dataset Verification"
              subtitle="Cross-check against synthetic customer records"
              headerRight={
                <StatusBadge
                  variant={
                    validation.summaryStatus === 'MATCHED'
                      ? 'success'
                      : validation.summaryStatus === 'MISMATCH'
                        ? 'critical-soft'
                        : 'medium'
                  }
                >
                  {validation.summaryStatus.replace(/_/g, ' ')}
                </StatusBadge>
              }
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {validation.checks.map((v, i) => {
                  const isPass = v.status === 'PASS';
                  const isFail = v.status === 'FAIL';
                  const bg = isFail
                    ? 'var(--color-critical-bg)'
                    : isPass
                      ? 'var(--color-success-bg)'
                      : 'var(--color-medium-bg)';
                  const border = isFail
                    ? 'var(--color-critical-border)'
                    : isPass
                      ? 'var(--color-success-border)'
                      : 'var(--color-medium-border)';
                  const iconColor = isFail
                    ? 'var(--color-fraud-red)'
                    : isPass
                      ? 'var(--color-success-text)'
                      : 'var(--color-medium-text)';

                  return (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '10px',
                        padding: '10px 12px',
                        border: `1px solid ${border}`,
                        borderRadius: 'var(--radius-md)',
                        fontSize: '13px',
                        background: bg,
                        color: 'var(--color-text-primary)',
                      }}
                    >
                      <div style={{ color: iconColor, flexShrink: 0, marginTop: '2px' }}>
                        {isPass ? (
                          <CheckCircle2 size={16} />
                        ) : isFail ? (
                          <XCircle size={16} />
                        ) : (
                          <AlertTriangle size={16} />
                        )}
                      </div>
                      <div style={{ minWidth: 0, wordBreak: 'break-word' }}>
                        <strong style={{ color: 'var(--color-navy-primary)' }}>{v.check}:</strong>{' '}
                        <span>{v.detail}</span>
                      </div>
                    </div>
                  );
                })}

                {validation.matchedCustomer && (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      paddingTop: '12px',
                      borderTop: '1px solid var(--color-divider)',
                    }}
                  >
                    <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                      Matched Account:{' '}
                      <strong style={{ color: 'var(--color-navy-primary)' }}>
                        {validation.matchedCustomer.full_name}
                      </strong>{' '}
                      <span className="ct-mono">({validation.matchedCustomer.customer_uuid})</span>
                    </div>
                    <button
                      type="button"
                      className="ct-btn ct-btn-primary ct-touch-btn"
                      style={{ width: '100%' }}
                      onClick={() => navigate(`/customer_summary?cust_id=${validation.matchedCustomer.customer_uuid}`)}
                    >
                      Open Customer Investigation <ExternalLink size={15} />
                    </button>
                  </div>
                )}
              </div>
            </SectionCard>
          )}
        </div>

        {/* Full-Screen Cheque Image Zoom Modal */}
        {zoomOpen && previewUrl && (
          <div
            className="ct-cheque-zoom-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Zoomed cheque preview"
            onClick={() => setZoomOpen(false)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <span className="ct-mono" style={{ color: '#FFFFFF', fontSize: '13px' }}>
                {activeFileName}
              </span>
              <button
                type="button"
                className="ct-btn ct-btn-secondary"
                onClick={() => setZoomOpen(false)}
                aria-label="Close zoom preview"
              >
                <X size={16} /> Close
              </button>
            </div>
            <div className="ct-cheque-zoom-img-wrap" onClick={(e) => e.stopPropagation()}>
              <img
                src={previewUrl}
                alt={activeFileName || 'Zoomed cheque'}
                style={{ width: '100%', maxWidth: '900px', borderRadius: '6px', background: '#FFFFFF' }}
              />
            </div>
          </div>
        )}
      </main>
    );
  }

  // =========================================================================
  // DESKTOP TWO-COLUMN DOCUMENT REVIEW WORKSPACE (Preserved)
  // =========================================================================
  return (
    <main className="ct-page-scroll">
      <div className="ct-page-container">
        <PageHeader
          title="Cheque Intelligence"
          subtitle="Browser-side Tesseract OCR extraction, manual review, and local synthetic dataset cross-checking"
        />

        {/* Clear Limitation Disclaimer */}
        <div className="ct-callout ct-callout-warning">
          <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Client-Side OCR Demonstration:</strong> Text extraction runs entirely in your browser using Tesseract.js with no backend server. Unrecognized fields remain blank for manual correction and are never fabricated. Local OCR <strong>cannot verify physical cheque authenticity, detect forgery, or confirm real banking fraud</strong>.
          </div>
        </div>

        {/* Two-Column Document Review Workspace */}
        <div className="ct-grid-2" style={{ alignItems: 'start' }}>
          {/* Left Column: Document Preview, Upload & Sample Gallery */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <SectionCard
              title="Cheque Image Review"
              subtitle="Upload a cheque image (PNG, JPG, WEBP up to 10 MB) or choose a synthetic sample below"
              headerRight={
                ocrConfidence !== null && (
                  <StatusBadge variant={ocrConfidence >= 75 ? 'success' : ocrConfidence >= 50 ? 'medium' : 'critical-soft'}>
                    OCR Confidence: {ocrConfidence}%
                  </StatusBadge>
                )
              }
            >
              <label
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
                style={{
                  border: `1.5px dashed ${dragActive ? 'var(--color-navy-primary)' : 'var(--color-border)'}`,
                  borderRadius: 'var(--radius-lg)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: previewUrl ? '14px' : '44px 24px',
                  cursor: analyzing ? 'wait' : 'pointer',
                  backgroundColor: dragActive ? 'var(--color-bg-selected)' : 'var(--color-bg-subtle)',
                  transition: 'background var(--transition-fast), border-color var(--transition-fast)',
                  textAlign: 'center',
                  minHeight: '260px',
                }}
              >
                {previewUrl ? (
                  <div style={{ width: '100%' }}>
                    <img
                      src={previewUrl}
                      alt={activeFileName || 'Cheque preview'}
                      style={{
                        width: '100%',
                        maxHeight: '300px',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid var(--color-divider)',
                        objectFit: 'contain',
                        background: '#FFFFFF',
                      }}
                    />
                    <div
                      className="ct-mono"
                      style={{
                        fontSize: '12px',
                        color: 'var(--color-text-secondary)',
                        marginTop: '10px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                      }}
                    >
                      <UploadCloud size={14} />
                      <span>{activeFileName} — click or drop another image to replace</span>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: 'var(--radius-lg)',
                        background: 'var(--color-info-bg)',
                        color: 'var(--color-navy-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '12px',
                      }}
                    >
                      <FileCheck size={24} />
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--color-navy-primary)', marginBottom: '4px' }}>
                      {analyzing ? 'Running Browser OCR...' : 'Drop cheque image here or click to browse'}
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                      PNG, JPG, or WEBP supported (maximum 10 MB)
                    </div>
                  </>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileInput}
                  style={{ display: 'none' }}
                  disabled={analyzing}
                />
              </label>

              {ocrProgress && (
                <div style={{ marginTop: '14px' }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '12px',
                      color: 'var(--color-text-secondary)',
                      marginBottom: '6px',
                    }}
                  >
                    <span>{ocrProgress.status}</span>
                    <span className="ct-mono">{ocrProgress.progress}%</span>
                  </div>
                  <div
                    style={{
                      height: '6px',
                      background: 'var(--color-bg-hover)',
                      borderRadius: '4px',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${ocrProgress.progress}%`,
                        height: '100%',
                        background: 'var(--color-navy-primary)',
                        transition: 'width 180ms ease',
                      }}
                    />
                  </div>
                </div>
              )}
            </SectionCard>

            {/* Synthetic Sample Gallery */}
            <SectionCard
              title={`Synthetic Sample Cheques (${chequesList.length})`}
              subtitle="Select any synthetic cheque image to test browser-side OCR extraction"
            >
              {chequesList.length === 0 ? (
                <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                  No synthetic sample cheques loaded.
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))',
                    gap: '10px',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    paddingRight: '4px',
                  }}
                >
                  {chequesList.map((chq) => {
                    const isSelected = activeFileName === chq.filename;
                    return (
                      <button
                        key={chq.filename}
                        type="button"
                        onClick={() => analyzeSample(chq)}
                        disabled={analyzing}
                        title={`Run browser OCR on ${chq.filename}`}
                        style={{
                          padding: '6px',
                          border: isSelected
                            ? '2px solid var(--color-navy-primary)'
                            : '1px solid var(--color-divider)',
                          borderRadius: 'var(--radius-md)',
                          background: isSelected ? 'var(--color-bg-selected)' : 'var(--color-bg-card)',
                          cursor: analyzing ? 'wait' : 'pointer',
                          opacity: analyzing ? 0.55 : 1,
                          textAlign: 'left',
                          transition: 'border-color var(--transition-fast)',
                        }}
                      >
                        <img
                          src={chq.image_url}
                          alt={chq.filename}
                          loading="lazy"
                          style={{
                            height: '56px',
                            width: '100%',
                            objectFit: 'cover',
                            borderRadius: '3px',
                            display: 'block',
                            border: '1px solid var(--color-divider)',
                          }}
                        />
                        <div
                          className="ct-mono"
                          style={{
                            fontSize: '11px',
                            fontWeight: isSelected ? 600 : 500,
                            color: 'var(--color-navy-primary)',
                            marginTop: '4px',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {chq.cheque_number}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>

          {/* Right Column: Editable Extracted Fields & Local Dataset Cross-Check */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <SectionCard
              title="Extracted Cheque Fields"
              subtitle="Review and correct OCR output; changes automatically re-run local cross-checks"
            >
              {errorMsg && (
                <div className="ct-toast ct-toast-error" style={{ marginBottom: '14px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={15} /> {errorMsg}
                  </span>
                </div>
              )}

              {!fields && !errorMsg && (
                <EmptyState
                  icon={ScanLine}
                  title="No cheque analyzed yet"
                  description="Upload a cheque image or select a synthetic sample from the gallery to extract structured fields."
                />
              )}

              {fields && (
                <>
                  <div className="ct-grid-2" style={{ gap: '12px' }}>
                    {FIELD_LABELS.map(({ key, label }) => {
                      const val = fields[key] || '';
                      const tone = getFieldTone(key, val);
                      const borderColor =
                        tone === 'mismatch'
                          ? 'var(--color-fraud-red)'
                          : tone === 'uncertain'
                            ? 'var(--color-medium-border)'
                            : 'var(--color-success-border)';
                      const bgColor =
                        tone === 'mismatch'
                          ? 'var(--color-critical-bg)'
                          : tone === 'uncertain'
                            ? 'var(--color-medium-bg)'
                            : '#FFFFFF';

                      return (
                        <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <label
                            htmlFor={`cheque-field-${key}`}
                            style={{
                              fontSize: '12px',
                              fontWeight: 500,
                              color: 'var(--color-navy-primary)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <span>{label}</span>
                            {tone === 'uncertain' && (
                              <span style={{ fontSize: '11px', color: 'var(--color-medium-text)', fontWeight: 600 }}>
                                Uncertain
                              </span>
                            )}
                            {tone === 'mismatch' && (
                              <span style={{ fontSize: '11px', color: 'var(--color-fraud-red)', fontWeight: 600 }}>
                                Mismatch
                              </span>
                            )}
                          </label>
                          <input
                            id={`cheque-field-${key}`}
                            type="text"
                            className="ct-input"
                            value={val}
                            placeholder="Not detected — enter manually"
                            onChange={(e) => handleFieldChange(key, e.target.value)}
                            style={{
                              borderColor,
                              background: bgColor,
                              fontFamily:
                                ['cheque_number', 'account_number', 'ifsc_code', 'micr_info', 'date', 'amount'].includes(key)
                                  ? 'var(--font-mono)'
                                  : 'inherit',
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  {rawOcrText && (
                    <details style={{ marginTop: '14px', fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--color-navy-primary)' }}>
                        Inspect Raw OCR Text
                      </summary>
                      <pre
                        className="ct-mono"
                        style={{
                          marginTop: '8px',
                          padding: '10px 12px',
                          background: 'var(--color-bg-subtle)',
                          borderRadius: 'var(--radius-md)',
                          border: '1px solid var(--color-divider)',
                          whiteSpace: 'pre-wrap',
                          fontSize: '11.5px',
                          maxHeight: '150px',
                          overflowY: 'auto',
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        {rawOcrText}
                      </pre>
                    </details>
                  )}
                </>
              )}
            </SectionCard>

            {/* Local Dataset Cross-Check */}
            <SectionCard
              title="Local Dataset Verification"
              subtitle="Cross-check extracted fields against local synthetic customer records"
              headerRight={
                validation && (
                  <StatusBadge
                    variant={
                      validation.summaryStatus === 'MATCHED'
                        ? 'success'
                        : validation.summaryStatus === 'MISMATCH'
                          ? 'critical-soft'
                          : 'medium'
                    }
                  >
                    {validation.summaryStatus.replace(/_/g, ' ')}
                  </StatusBadge>
                )
              }
            >
              {!validation ? (
                <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>
                  Waiting for OCR extraction to compare against local customer records.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {validation.checks.map((v, i) => {
                      const isPass = v.status === 'PASS';
                      const isFail = v.status === 'FAIL';
                      const bg = isFail
                        ? 'var(--color-critical-bg)'
                        : isPass
                          ? 'var(--color-success-bg)'
                          : 'var(--color-medium-bg)';
                      const border = isFail
                        ? 'var(--color-critical-border)'
                        : isPass
                          ? 'var(--color-success-border)'
                          : 'var(--color-medium-border)';
                      const iconColor = isFail
                        ? 'var(--color-fraud-red)'
                        : isPass
                          ? 'var(--color-success-text)'
                          : 'var(--color-medium-text)';

                      return (
                        <div
                          key={i}
                          style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '10px',
                            padding: '10px 12px',
                            border: `1px solid ${border}`,
                            borderRadius: 'var(--radius-md)',
                            fontSize: '13px',
                            background: bg,
                            color: 'var(--color-text-primary)',
                          }}
                        >
                          <div style={{ color: iconColor, flexShrink: 0, marginTop: '2px' }}>
                            {isPass ? (
                              <CheckCircle2 size={16} />
                            ) : isFail ? (
                              <XCircle size={16} />
                            ) : (
                              <AlertTriangle size={16} />
                            )}
                          </div>
                          <div>
                            <strong style={{ color: 'var(--color-navy-primary)' }}>{v.check}:</strong>{' '}
                            <span>{v.detail}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {validation.matchedCustomer && (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '10px',
                        paddingTop: '10px',
                        borderTop: '1px solid var(--color-divider)',
                      }}
                    >
                      <div style={{ fontSize: '12.5px', color: 'var(--color-text-secondary)' }}>
                        Matched Account:{' '}
                        <strong style={{ color: 'var(--color-navy-primary)' }}>
                          {validation.matchedCustomer.full_name}
                        </strong>{' '}
                        <span className="ct-mono">({validation.matchedCustomer.customer_uuid})</span>
                      </div>
                      <button
                        type="button"
                        className="ct-btn ct-btn-primary"
                        onClick={() => navigate(`/customer_summary?cust_id=${validation.matchedCustomer.customer_uuid}`)}
                      >
                        Investigate Customer <ExternalLink size={14} />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      </div>
    </main>
  );
}

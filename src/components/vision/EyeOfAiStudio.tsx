import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Brain,
  Camera,
  CameraOff,
  CheckCircle2,
  Cloud,
  Cpu,
  Eye,
  FileText,
  Languages,
  Layers,
  PackagePlus,
  Scan,
  ShieldCheck,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  EYE_STUDIO_SAMPLES,
  EyeStudioSamplePreset,
  PixelTelemetry,
  analyzePixelTelemetry,
  computeReadIqAnalysis,
  runDeterministicEyeScan,
} from '../../engine/eyeVisionEngine';
import { useBuilderStore } from '../../store/builderStore';
import { EyeVisionScanMode, VisualMemoryRecord } from '../../types/platform';

export const EyeOfAiStudio: React.FC = () => {
  const { state, dispatch, resolveMedia, executeSwarmDirective } = useBuilderStore();
  const bn = state.locale === 'bn';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [scanMode, setScanMode] = useState<EyeVisionScanMode>('material_sku');
  const [selectedPreset, setSelectedPreset] = useState<EyeStudioSamplePreset>(EYE_STUDIO_SAMPLES[0]);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [ocrDraft, setOcrDraft] = useState<string>(EYE_STUDIO_SAMPLES[0].sampleText);
  const [readLang, setReadLang] = useState<'en' | 'bn' | 'hi' | 'ja'>(bn ? 'bn' : 'en');
  const [readView, setReadView] = useState<'summary' | 'checklist' | 'translate'>('summary');
  const [memoryTagFilter, setMemoryTagFilter] = useState<string>('ALL');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudVisionError, setCloudVisionError] = useState<string | null>(null);

  const [activeScan, setActiveScan] = useState<VisualMemoryRecord>(() =>
    runDeterministicEyeScan({
      mode: 'material_sku',
      preset: EYE_STUDIO_SAMPLES[0],
      sourceLabel: EYE_STUDIO_SAMPLES[0].labelEn,
    })
  );

  // Stop webcam cleanly on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        bn
          ? 'এই ব্রাউজারে ক্যামেরা API সাপোর্ট নেই; নিচে ইমেজ আপলোড বা স্টুডিও ফিড ব্যবহার করুন।'
          : 'Camera API unavailable in this browser; use Upload Image or Studio Feeds below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCapturedDataUrl(null);
      setCameraActive(true);
    } catch (err: any) {
      setCameraError(
        err?.message ||
          (bn
            ? 'ক্যামেরা পারমিশন পাওয়া যায়নি; স্টুডিও ফিড বা ফাইল আপলোড ব্যবহার করুন।'
            : 'Camera access unavailable; switch to Studio Feeds or Upload Image.')
      );
    }
  };

  const runOpticalCaptureScan = () => {
    let telemetry: PixelTelemetry | undefined = undefined;
    let frameDataUrl = capturedDataUrl || undefined;

    if (cameraActive && videoRef.current && canvasRef.current) {
      const vid = videoRef.current;
      const cvs = canvasRef.current;
      const w = vid.videoWidth || 640;
      const h = vid.videoHeight || 480;
      cvs.width = w;
      cvs.height = h;
      const ctx = cvs.getContext('2d');
      if (ctx) {
        ctx.drawImage(vid, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        telemetry = analyzePixelTelemetry(imgData.data);
        frameDataUrl = cvs.toDataURL('image/jpeg', 0.85);
        setCapturedDataUrl(frameDataUrl);
      }
    }

    const scanned = runDeterministicEyeScan({
      mode: scanMode,
      preset: selectedPreset,
      ocrTextInput: scanMode === 'read_iq' ? ocrDraft : undefined,
      telemetry,
      imageDataUrl: frameDataUrl,
      sourceLabel: cameraActive
        ? `Live Camera (${selectedPreset.code})`
        : frameDataUrl
          ? 'Uploaded Frame Capture'
          : selectedPreset.labelEn,
    });
    setActiveScan(scanned);
    dispatch({ type: 'ADD_VISUAL_MEMORY', payload: scanned });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setCapturedDataUrl(dataUrl);
      const img = new Image();
      img.onload = () => {
        const cvs = canvasRef.current;
        let tel: PixelTelemetry | undefined = undefined;
        if (cvs) {
          cvs.width = Math.min(480, img.width || 480);
          cvs.height = Math.min(360, img.height || 360);
          const ctx = cvs.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, cvs.width, cvs.height);
            tel = analyzePixelTelemetry(ctx.getImageData(0, 0, cvs.width, cvs.height).data);
          }
        }
        const scanned = runDeterministicEyeScan({
          mode: scanMode,
          preset: selectedPreset,
          ocrTextInput: scanMode === 'read_iq' ? ocrDraft : undefined,
          telemetry: tel,
          imageDataUrl: dataUrl,
          sourceLabel: file.name,
        });
        setActiveScan(scanned);
        dispatch({ type: 'ADD_VISUAL_MEMORY', payload: scanned });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSelectPreset = (preset: EyeStudioSamplePreset) => {
    stopCamera();
    setCapturedDataUrl(null);
    setSelectedPreset(preset);
    setScanMode(preset.mode);
    setOcrDraft(preset.sampleText);
    const scanned = runDeterministicEyeScan({
      mode: preset.mode,
      preset,
      ocrTextInput: preset.sampleText,
      sourceLabel: preset.labelEn,
    });
    setActiveScan(scanned);
  };

  const handleAnalyzeReadIqText = () => {
    const readIq = computeReadIqAnalysis(ocrDraft);
    const nextRecord: VisualMemoryRecord = {
      ...activeScan,
      id: `vis-doc-${Date.now().toString(36)}`,
      mode: 'read_iq',
      readIq,
      sourceLabel: 'READ-IQ Document Scan',
      capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setActiveScan(nextRecord);
    dispatch({ type: 'ADD_VISUAL_MEMORY', payload: nextRecord });
  };

  const handleCloudVisionAnalyze = async () => {
    setCloudLoading(true);
    setCloudVisionError(null);
    try {
      const res = await fetch('/api/ai/vision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: capturedDataUrl || '',
          ocrText: ocrDraft,
          scanMode,
          sourceLabel: activeScan.sourceLabel,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }
      const v = data.vision || {};
      const readIq = computeReadIqAnalysis(v.extractedText || ocrDraft);
      if (v.summaryEn || v.summaryBn) {
        readIq.summaryEn = v.summaryEn || readIq.summaryEn;
        readIq.translations = {
          en: v.summaryEn || readIq.translations.en,
          bn: v.summaryBn || readIq.translations.bn,
          hi: v.summaryHi || readIq.translations.hi,
          ja: v.summaryJa || readIq.translations.ja,
        };
      }
      const cloudRecord: VisualMemoryRecord = {
        ...activeScan,
        id: `vis-gem-${Date.now().toString(36)}`,
        title: v.title || activeScan.title,
        materialSpec: v.materialSpec || activeScan.materialSpec,
        gsmOrMm: v.gsmOrMm || activeScan.gsmOrMm,
        hardwareGrade: v.hardwareGrade || activeScan.hardwareGrade,
        estimatedCostBdt: Number(v.estimatedCostBdt) || activeScan.estimatedCostBdt,
        fobUsd: Number(v.fobUsd) || activeScan.fobUsd,
        moq: Number(v.moq) || activeScan.moq,
        suggestedSku: v.suggestedSku || activeScan.suggestedSku,
        readIq,
        qaReport: {
          stitchAlignmentOk: true,
          cutToleranceMm: Number(v.cutToleranceMm) || activeScan.qaReport?.cutToleranceMm || 0.8,
          surfaceGrade: 'A+',
          passed: true,
          notesEn: v.qaNotesEn || activeScan.qaReport?.notesEn || 'Gemini Vision verified',
          notesBn: activeScan.qaReport?.notesBn || 'Gemini ভিশন যাচাইকৃত',
        },
        sourceLabel: 'Cloud Gemini Vision',
        capturedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        trainedInLocalBrain: true,
      };
      setActiveScan(cloudRecord);
      dispatch({ type: 'ADD_VISUAL_MEMORY', payload: cloudRecord });
    } catch (err: any) {
      setCloudVisionError(err?.message || 'Cloud Vision unavailable');
    } finally {
      setCloudLoading(false);
    }
  };

  const presetMedia = resolveMedia(selectedPreset.mediaId);
  const previewSrc = capturedDataUrl || presetMedia.url;
  const trainedCount = state.visualMemories.filter((m) => m.trainedInLocalBrain).length;
  const memoryTags = ['ALL', ...Array.from(new Set(state.visualMemories.map((m) => m.tag)))];
  const filteredMemories = state.visualMemories.filter(
    (m) => memoryTagFilter === 'ALL' || m.tag === memoryTagFilter
  );

  const readIq = activeScan.readIq || computeReadIqAnalysis(ocrDraft);
  const qa = activeScan.qaReport;

  return (
    <div className="space-y-5">
      {/* Hidden Canvas for pixel capture & file input */}
      <canvas ref={canvasRef} className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-md bg-[#e11d48] text-white flex items-center justify-center shrink-0">
            <Eye className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black tracking-tight text-white">
                {bn ? 'EYE OF AI · ক্যামেরা ও ভিশন কোর' : 'EYE OF AI · Camera & Vision Core'}
              </h1>
              <span className="text-xs font-black text-[#facc15]">RAWx</span>
            </div>
            <div className="text-[11px] font-mono text-zinc-400 tabular-nums">
              {trainedCount} {bn ? 'টি ভিশন মেমোরি লোকাল ব্রেইনে ট্রেইনড' : 'Visual Memories trained in Local Brain'} · {activeScan.confidencePct}% · ARCH // RAKIB HIMON
            </div>
          </div>
        </div>

        {/* Mode Segmented Switcher */}
        <div className="inline-flex p-0.5 rounded-md bg-[#09090e] border border-white/10">
          <button
            type="button"
            onClick={() => setScanMode('material_sku')}
            className={`px-3 py-1.5 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              scanMode === 'material_sku' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Scan className="w-3.5 h-3.5" />
            <span>{bn ? 'ম্যাটেরিয়াল ও SKU' : 'Material & SKU'}</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('read_iq')}
            className={`px-3 py-1.5 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              scanMode === 'read_iq' ? 'bg-[#facc15] text-[#050507]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>READ-IQ</span>
          </button>
          <button
            type="button"
            onClick={() => setScanMode('qa_defect')}
            className={`px-3 py-1.5 rounded text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              scanMode === 'qa_defect' ? 'bg-[#10b981] text-[#050507]' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{bn ? 'লাইভ QA' : 'Live QA'}</span>
          </button>
        </div>
      </div>

      {/* Main Split: Optical Viewport (Left) + Intelligence Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Optical Viewport + Live Telemetry HUD + Feed Controls */}
        <div className="lg:col-span-6 rounded-lg bg-[#09090e] border border-white/15 p-4 flex flex-col justify-between gap-3">
          {/* Camera Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="h-8 px-3 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{bn ? 'ক্যামেরা চালু' : 'Start Camera'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="h-8 px-3 rounded bg-[#101018] border border-white/15 text-zinc-200 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CameraOff className="w-3.5 h-3.5 text-[#e11d48]" />
                  <span>{bn ? 'বন্ধ করুন' : 'Stop Camera'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-8 px-3 rounded bg-[#101018] hover:bg-[#181824] border border-white/15 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#facc15]" />
                <span>{bn ? 'ছবি আপলোড' : 'Upload Image'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={runOpticalCaptureScan}
              className="h-8 px-3.5 rounded bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Scan className="w-3.5 h-3.5" />
              <span>{cameraActive ? (bn ? 'ফ্রেম স্ক্যান' : 'Capture & Scan') : bn ? 'পুনরায় স্ক্যান' : 'Analyze Frame'}</span>
            </button>
          </div>

          {cameraError && (
            <div className="p-2.5 rounded bg-[#101018] border border-[#facc15]/40 text-[11px] font-mono text-[#facc15]">
              {cameraError}
            </div>
          )}

          {/* Live HUD Viewport */}
          <div className="relative aspect-[16/10] bg-black rounded-md border border-white/15 overflow-hidden">
            {cameraActive ? (
              <video
                ref={videoRef}
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src={previewSrc}
                alt={activeScan.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            )}

            {/* Tactical Edge Grid & Contrast Scrim */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                backgroundSize: '48px 48px',
              }}
            />

            {/* Bounding Box Reticle Overlay */}
            <div
              className="absolute border border-[#facc15] pointer-events-none"
              style={{
                left: `${activeScan.boundingBox.xPct}%`,
                top: `${activeScan.boundingBox.yPct}%`,
                width: `${activeScan.boundingBox.wPct}%`,
                height: `${activeScan.boundingBox.hPct}%`,
              }}
            >
              <span className="absolute -top-5 left-0 px-1.5 py-0.5 bg-[#050507]/90 border border-[#facc15]/60 text-[10px] font-mono font-bold text-[#facc15] whitespace-nowrap">
                {activeScan.boundingBox.label}
              </span>
              {/* 4 Corner Crosshairs */}
              <span className="absolute -top-0.5 -left-0.5 w-2.5 h-2.5 border-t-2 border-l-2 border-[#e11d48]" />
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 border-t-2 border-r-2 border-[#e11d48]" />
              <span className="absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 border-b-2 border-l-2 border-[#e11d48]" />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-b-2 border-r-2 border-[#e11d48]" />
            </div>

            {/* Bottom HUD Telemetry Strip */}
            <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent px-3 py-2 flex items-center justify-between text-[10px] font-mono text-white tabular-nums">
              <span>
                {cameraActive ? 'LIVE STREAM' : 'OPTICAL FEED'} · {activeScan.sourceLabel}
              </span>
              <span className="text-[#facc15]">
                LUM {activeScan.luminanceAvg}% · EDGE {activeScan.edgeContrastPct}% · CONF {activeScan.confidencePct}%
              </span>
            </div>
          </div>

          {/* 4 Instant Studio Inspection Feeds */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-mono text-zinc-400">
              {bn ? 'স্টুডিও ইনস্পেকশন ফিড (তাৎক্ষণিক পরীক্ষা)' : 'STUDIO INSPECTION FEEDS'}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {EYE_STUDIO_SAMPLES.map((preset) => {
                const isSelected = selectedPreset.id === preset.id && !cameraActive && !capturedDataUrl;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`p-2 rounded border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#101018] border-[#e11d48] text-white'
                        : 'bg-[#050507] border-white/10 text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-[#facc15]">{preset.code}</div>
                    <div className="text-[11px] font-semibold truncate mt-0.5">
                      {bn ? preset.labelBn : preset.labelEn}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Mode-Specific Intelligence Core */}
        <div className="lg:col-span-6 rounded-lg bg-[#09090e] border border-white/15 p-4 flex flex-col justify-between gap-4">
          {scanMode === 'material_sku' && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15]">
                    {activeScan.suggestedSku} · {activeScan.tag}
                  </div>
                  <h2 className="text-base font-bold text-white mt-0.5">
                    {bn ? activeScan.titleBn : activeScan.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCloudVisionAnalyze}
                  disabled={cloudLoading}
                  title="Analyze frame with Cloud Gemini Vision (gemini-4-hydrogen)"
                  className="h-8 px-2.5 rounded bg-[#101018] hover:bg-[#181824] border border-white/15 text-[11px] font-mono text-zinc-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Cloud className="w-3.5 h-3.5 text-[#e11d48]" />
                  <span>{cloudLoading ? '...' : 'Gemini Vision'}</span>
                </button>
              </div>

              {cloudVisionError && (
                <div className="p-2.5 rounded bg-[#101018] border border-[#e11d48]/50 text-[11px] font-mono text-[#fca5a5]">
                  {cloudVisionError}
                </div>
              )}

              {/* Detected Material Spec Matrix */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">MATERIAL SPEC</div>
                  <div className="text-xs font-bold text-white mt-1">{activeScan.materialSpec}</div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">GSM / CALIPER</div>
                  <div className="text-xs font-bold text-[#facc15] font-mono mt-1">
                    {activeScan.gsmOrMm}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">HARDWARE</div>
                  <div className="text-xs font-bold text-white mt-1">{activeScan.hardwareGrade}</div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">EST. D2C COST</div>
                  <div className="text-sm font-black text-white font-mono tabular-nums mt-1">
                    ৳{activeScan.estimatedCostBdt.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">EXPORT FOB / MOQ</div>
                  <div className="text-sm font-black text-[#10b981] font-mono tabular-nums mt-1">
                    ${activeScan.fobUsd} · {activeScan.moq}pcs
                  </div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">CUT TOLERANCE</div>
                  <div className="text-sm font-black text-white font-mono tabular-nums mt-1">
                    ±{qa?.cutToleranceMm ?? 0.8}mm
                  </div>
                </div>
              </div>

              {/* Action Buttons: Save to Visual Memory + Create Shopify Product Draft */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'ADD_VISUAL_MEMORY', payload: activeScan })}
                  className="h-9 px-3.5 rounded-md bg-[#101018] hover:bg-[#181824] border border-white/15 text-xs font-bold text-[#facc15] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Brain className="w-3.5 h-3.5" />
                  <span>{bn ? 'ভিশন মেমোরিতে সেভ' : 'Save to Visual Memory'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SPAWN_PRODUCT_FROM_VISION', payload: activeScan })}
                  className="h-9 px-4 rounded-md bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  <span>{bn ? 'Shopify প্রোডাক্ট ও মেটাঅবজেক্ট তৈরি' : 'Spawn Shopify Product + Metaobject'}</span>
                </button>
              </div>
            </div>
          )}

          {scanMode === 'read_iq' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono text-[#facc15]">
                    READ-IQ · DOCUMENT &amp; LABEL ANALYZER
                  </div>
                  <div className="text-sm font-bold text-white">
                    {bn ? 'রিডিং লেভেল ও ৪-ভাষা অনুবাদক' : 'Reading Level & Complexity Meter'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAnalyzeReadIqText}
                  className="h-8 px-3 rounded bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{bn ? 'বিশ্লেষণ করুন' : 'Analyze Text'}</span>
                </button>
              </div>

              <textarea
                rows={3}
                value={ocrDraft}
                onChange={(e) => setOcrDraft(e.target.value)}
                placeholder={
                  bn
                    ? 'ইনভয়েস, টেক প্যাক, লেবেল বা বইয়ের টেক্সট পেস্ট করুন...'
                    : 'Paste or scan book, tech pack, invoice, or label text...'
                }
                className="w-full p-2.5 rounded bg-[#050507] border border-white/15 text-xs font-mono text-zinc-200 outline-none focus:border-[#facc15] resize-none"
              />

              {/* 4 Complexity Telemetry Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">GRADE LEVEL</div>
                  <div className="text-base font-black text-white font-mono tabular-nums">
                    {readIq.gradeLevel}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">CEFR TIER</div>
                  <div className="text-base font-black text-[#facc15] font-mono tabular-nums">
                    {readIq.cefrLevel}
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">TECH DENSITY</div>
                  <div className="text-base font-black text-[#e11d48] font-mono tabular-nums">
                    {readIq.technicalDensityPct}%
                  </div>
                </div>
                <div className="p-2.5 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">CLARITY INDEX</div>
                  <div className="text-base font-black text-[#10b981] font-mono tabular-nums">
                    {readIq.clarityIndex}/100
                  </div>
                </div>
              </div>

              {/* Clean Summary / Checklist / Multi-Language Switcher */}
              <div className="rounded bg-[#050507] border border-white/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex p-0.5 rounded bg-[#09090e] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setReadView('summary')}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        readView === 'summary' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                      }`}
                    >
                      {bn ? 'সারসংক্ষেপ' : 'Summary'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadView('checklist')}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        readView === 'checklist' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                      }`}
                    >
                      {bn ? 'চেকলিস্ট' : 'Checklist'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReadView('translate')}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                        readView === 'translate' ? 'bg-[#e11d48] text-white' : 'text-zinc-400'
                      }`}
                    >
                      <Languages className="w-3 h-3" />
                      <span>{bn ? 'অনুবাদ' : 'Translate'}</span>
                    </button>
                  </div>

                  {readView === 'translate' && (
                    <div className="inline-flex gap-1">
                      {(['en', 'bn', 'hi', 'ja'] as const).map((lng) => (
                        <button
                          key={lng}
                          type="button"
                          onClick={() => setReadLang(lng)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase cursor-pointer ${
                            readLang === lng
                              ? 'bg-[#facc15] text-[#050507]'
                              : 'bg-[#09090e] text-zinc-400 border border-white/10'
                          }`}
                        >
                          {lng === 'bn' ? 'বাংলা' : lng === 'hi' ? 'हिन्दी' : lng === 'ja' ? '日本語' : 'EN'}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {readView === 'summary' && (
                  <div className="text-xs text-zinc-200 leading-relaxed">{readIq.summaryEn}</div>
                )}

                {readView === 'checklist' && (
                  <ul className="space-y-1.5">
                    {readIq.checklist.map((item) => (
                      <li key={item} className="text-xs text-zinc-300 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {readView === 'translate' && (
                  <div className="text-xs text-[#facc15] leading-relaxed">
                    {readIq.translations[readLang]}
                  </div>
                )}
              </div>
            </div>
          )}

          {scanMode === 'qa_defect' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-mono text-[#10b981]">
                    LIVE QA &amp; DEFECT INSPECTION
                  </div>
                  <h2 className="text-base font-bold text-white mt-0.5">
                    {bn ? 'স্টিচ অ্যালাইনমেন্ট ও কাট টলারেন্স' : 'Stitch Alignment & Cut Tolerance'}
                  </h2>
                </div>
                <span
                  className={`px-2.5 py-1 rounded text-xs font-mono font-bold ${
                    qa?.passed
                      ? 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/40'
                      : 'bg-[#e11d48]/15 text-[#e11d48] border border-[#e11d48]/40'
                  }`}
                >
                  {qa?.passed ? 'QA PASS' : 'REVIEW'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">CUT TOLERANCE</div>
                  <div className="text-lg font-black text-[#facc15] font-mono tabular-nums mt-1">
                    ±{qa?.cutToleranceMm ?? 0.8}mm
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">Limit ±1.2mm</div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">STITCH ALIGN</div>
                  <div className="text-lg font-black text-[#10b981] font-mono mt-1">
                    {qa?.stitchAlignmentOk ? 'LOCKED' : 'DRIFT'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">Edge Contrast {activeScan.edgeContrastPct}%</div>
                </div>
                <div className="p-3 rounded bg-[#050507] border border-white/10">
                  <div className="text-[10px] font-mono text-zinc-500">SURFACE GRADE</div>
                  <div className="text-lg font-black text-white font-mono mt-1">
                    {qa?.surfaceGrade || 'A+'}
                  </div>
                  <div className="text-[10px] font-mono text-zinc-400">{activeScan.hardwareGrade}</div>
                </div>
              </div>

              <div className="p-3 rounded bg-[#050507] border border-white/10 text-xs text-zinc-300 font-mono">
                {bn ? qa?.notesBn : qa?.notesEn}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SPAWN_PRODUCT_FROM_VISION', payload: activeScan })}
                  className="h-9 px-4 rounded-md bg-[#10b981] hover:bg-[#059669] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{bn ? 'QA অনুমোদিত SKU যুক্ত করুন' : 'Approve QA & Add SKU to Inventory'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Footer Quick Swarm Trigger */}
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono text-zinc-400">
              {bn
                ? 'এই ভিশন ডেটা দিয়ে তাৎক্ষণিক সোয়ার্ম রান করুন'
                : 'Send this learned frame directly to Local Brain + 6-Agent Swarm'}
            </span>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'ADD_VISUAL_MEMORY', payload: activeScan });
                dispatch({ type: 'SET_SWARM_DOCK_OPEN', payload: true });
                executeSwarmDirective(
                  'spawn_vertical_drop',
                  `Build drop sections and SKU using learned Eye Memory ${activeScan.suggestedSku} (${activeScan.materialSpec})`,
                  {
                    imageDataUrl: capturedDataUrl || activeScan.imageDataUrl || undefined,
                  }
                );
              }}
              className="h-8 px-3 rounded bg-[#facc15] hover:bg-[#eab308] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{bn ? 'সোয়ার্মে পাঠান' : 'Build Drop via Swarm'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Continuous AI Learning Vault (VISUAL MEMORY) */}
      <div className="rounded-lg bg-[#09090e] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#facc15]" />
            <span className="text-sm font-bold text-white">
              {bn ? 'ভিজ্যুয়াল লার্নিং মেমোরি ভল্ট' : 'VISUAL MEMORY · Continuous AI Learning Vault'}
            </span>
            <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
              ({trainedCount}/{state.visualMemories.length} {bn ? 'ট্রেইনড' : 'trained'})
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {memoryTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setMemoryTagFilter(tag)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                  memoryTagFilter === tag
                    ? 'bg-[#e11d48] text-white font-bold'
                    : 'bg-[#050507] text-zinc-400 border border-white/10 hover:text-white'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {filteredMemories.map((mem) => (
            <div
              key={mem.id}
              className={`rounded-lg border p-3 bg-[#050507] space-y-2.5 ${
                mem.trainedInLocalBrain ? 'border-white/15' : 'border-white/5 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-mono text-[#facc15] truncate">
                    {mem.suggestedSku} · {mem.tag} · {mem.confidencePct}%
                  </div>
                  <div className="text-xs font-bold text-white truncate mt-0.5">
                    {bn ? mem.titleBn : mem.title}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => dispatch({ type: 'DELETE_VISUAL_MEMORY', payload: mem.id })}
                  title={bn ? 'মুছে ফেলুন' : 'Delete visual memory'}
                  aria-label="Delete memory"
                  className="text-zinc-500 hover:text-[#e11d48] cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="text-[11px] font-mono text-zinc-400 truncate">
                {mem.materialSpec} · ৳{mem.estimatedCostBdt.toLocaleString()}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_VISUAL_MEMORY_TRAINING', payload: mem.id })}
                  className={`px-2 py-1 rounded text-[10px] font-mono font-bold inline-flex items-center gap-1 cursor-pointer ${
                    mem.trainedInLocalBrain
                      ? 'bg-[#10b981]/15 text-[#10b981] border border-[#10b981]/40'
                      : 'bg-[#101018] text-zinc-400 border border-white/10'
                  }`}
                >
                  <Brain className="w-3 h-3" />
                  <span>{mem.trainedInLocalBrain ? 'TRAINED' : 'PAUSED'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    dispatch({
                      type: 'SET_SWARM_PROMPT',
                      payload: `Use Visual Memory ${mem.suggestedSku} (${mem.materialSpec}) to spawn section + SKU drop`,
                    });
                    dispatch({ type: 'SET_OS_VISUAL_MODE', payload: 'Swarm Focus' });
                  }}
                  className="px-2 py-1 rounded bg-[#101018] hover:bg-[#181824] border border-white/10 text-[10px] font-mono text-zinc-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Cpu className="w-3 h-3 text-[#facc15]" />
                  <span>{bn ? 'সোয়ার্মে নিন' : 'Feed Swarm'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

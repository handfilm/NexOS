import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  FolderPlus,
  Upload,
  Image as ImageIcon,
  X,
  Sparkles,
  Crop,
  Maximize2,
  Pencil,
  Palette,
  Wand2,
  Trash2,
  RotateCw,
  FlipHorizontal,
  Crosshair,
  Folder,
} from 'lucide-react';
import { AdminPersistedState, MediaFileItem } from '../adminStateStore';

export interface ShopifyContentWorkspaceProps {
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
}

type InspectorTool = 'details' | 'focal' | 'crop' | 'resize' | 'draw' | 'bg' | 'generate';

export const ShopifyContentWorkspace: React.FC<ShopifyContentWorkspaceProps> = ({
  adminState,
  onUpdateAdminState,
}) => {
  const [search, setSearch] = useState('');
  const [folderFilter, setFolderFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'image' | 'document'>('ALL');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [folderNameInput, setFolderNameInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Media Inspector state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<InspectorTool>('details');
  const [genPrompt, setGenPrompt] = useState('Studio travertine shadow + soft warm key light');
  const [drawColor, setDrawColor] = useState('#008060');
  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const selectedFile = useMemo(
    () => adminState.files.find((f) => f.id === selectedId) || null,
    [adminState.files, selectedId]
  );

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return adminState.files.filter((f) => {
      if (folderFilter !== 'ALL' && f.folder !== folderFilter) return false;
      if (typeFilter !== 'ALL' && f.type !== typeFilter) return false;
      if (!q) return true;
      return f.name.toLowerCase().includes(q) || f.altText.toLowerCase().includes(q) || f.folder.toLowerCase().includes(q);
    });
  }, [adminState.files, folderFilter, typeFilter, search]);

  const updateFile = (id: string, patch: Partial<MediaFileItem>) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      files: prev.files.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files;
    if (!picked || picked.length === 0) return;
    Array.from(picked).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === 'string' ? reader.result : '';
        const newItem: MediaFileItem = {
          id: `file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          folder: folderFilter === 'ALL' ? adminState.folders[0] || 'Studio Products' : folderFilter,
          type: file.type.startsWith('image/') ? 'image' : 'document',
          mime: file.type || 'image/jpeg',
          sizeLabel: `${Math.max(0.1, file.size / (1024 * 1024)).toFixed(2)} MB`,
          dimensions: '1600 × 1200',
          url: dataUrl,
          altText: `${file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ')} — HANDS & HEAD studio asset`,
          focalPoint: { x: 50, y: 50 },
          bgColor: '#FFFFFF',
          rotation: 0,
          flipH: false,
          cropPreset: 'original',
          widthPx: 1600,
          heightPx: 1200,
          uploadedAt: new Date().toISOString().slice(0, 10),
        };
        onUpdateAdminState((prev) => ({ ...prev, files: [newItem, ...prev.files] }));
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = folderNameInput.trim();
    if (!clean) return;
    onUpdateAdminState((prev) => ({
      ...prev,
      folders: prev.folders.includes(clean) ? prev.folders : [...prev.folders, clean],
    }));
    setFolderFilter(clean);
    setFolderNameInput('');
    setNewFolderOpen(false);
  };

  const handleSuggestAlt = () => {
    if (!selectedFile) return;
    const base = selectedFile.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' ');
    updateFile(selectedFile.id, {
      altText: `HANDS & HEAD ${base} crafted in Dhaka atelier with full-grain finish on minimalist stone backdrop`,
    });
  };

  const handleFocalClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!selectedFile || activeTool !== 'focal') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    updateFile(selectedFile.id, { focalPoint: { x, y } });
  };

  const handleGenerateVariant = () => {
    if (!selectedFile) return;
    const clone: MediaFileItem = {
      ...selectedFile,
      id: `file-gen-${Date.now()}`,
      name: `${selectedFile.name.replace(/\.[^.]+$/, '')}-ai-variant.jpg`,
      altText: `${selectedFile.altText} (${genPrompt.slice(0, 48)})`,
      bgColor: '#F5F3EE',
      uploadedAt: new Date().toISOString().slice(0, 10),
    };
    onUpdateAdminState((prev) => ({ ...prev, files: [clone, ...prev.files] }));
    setSelectedId(clone.id);
    setActiveTool('details');
  };

  const handleRemoveFile = (id: string) => {
    onUpdateAdminState((prev) => ({ ...prev, files: prev.files.filter((f) => f.id !== id) }));
    setSelectedId(null);
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    drawingRef.current = true;
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
    ctx.stroke();
  };

  return (
    <div className="space-y-4">
      <input ref={fileInputRef} type="file" multiple accept="image/*,.pdf" onChange={handleUploadFiles} className="hidden" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Files</h1>
          <p className="text-xs text-[#616161]">
            {adminState.files.length} studio assets · Focal points, crop, resize, draw &amp; AI alt text optimization
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setNewFolderOpen(true)} className="shopify-btn-secondary">
            <FolderPlus className="w-3.5 h-3.5" />
            New folder
          </button>
          <button type="button" onClick={() => fileInputRef.current?.click()} className="shopify-btn-primary">
            <Upload className="w-3.5 h-3.5" />
            Upload files
          </button>
        </div>
      </div>

      {/* Folder Pills + Toolbar */}
      <div className="shopify-card p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFolderFilter('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
              folderFilter === 'ALL' ? 'bg-[#303030] text-white' : 'bg-[#F1F1F1] text-[#616161] hover:text-[#303030]'
            }`}
          >
            All folders ({adminState.files.length})
          </button>
          {adminState.folders.map((folder) => (
            <button
              key={folder}
              type="button"
              onClick={() => setFolderFilter(folder)}
              className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                folderFilter === folder ? 'bg-[#303030] text-white' : 'bg-[#F1F1F1] text-[#616161] hover:text-[#303030]'
              }`}
            >
              <Folder className="w-3 h-3" />
              {folder}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#EBEBEB]">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filenames or alt text..."
              className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              className="h-8 px-2.5 text-xs border border-[#D4D4D4] rounded-lg"
            >
              <option value="ALL">All types</option>
              <option value="image">Images</option>
              <option value="document">Documents</option>
            </select>
            <div className="inline-flex bg-[#F1F1F1] p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
                }`}
              >
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                  viewMode === 'grid' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161]'
                }`}
              >
                Grid
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* File Table or Grid */}
      {viewMode === 'table' ? (
        <div className="shopify-card overflow-hidden">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EBEBEB] bg-[#F9F9F9] text-[11px] font-semibold text-[#616161]">
                <th className="py-2.5 px-4">File name</th>
                <th className="py-2.5 px-3">Folder</th>
                <th className="py-2.5 px-3">Alt text</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Dimensions</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F0F0]">
              {filteredFiles.map((f) => (
                <tr
                  key={f.id}
                  onClick={() => {
                    setSelectedId(f.id);
                    setActiveTool('details');
                  }}
                  className="hover:bg-[#FAFAFA] cursor-pointer"
                >
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={f.url}
                        alt={f.altText}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-[#EBEBEB] shrink-0"
                        style={{ backgroundColor: f.bgColor }}
                      />
                      <div>
                        <div className="font-semibold text-[#303030]">{f.name}</div>
                        <div className="text-[11px] text-[#8A8A8A]">{f.mime}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-[#F1F1F1] text-[11px] font-medium text-[#303030]">
                      {f.folder}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[#616161] max-w-[260px] truncate">{f.altText}</td>
                  <td className="py-2.5 px-3 tabular-nums text-[#616161]">{f.sizeLabel}</td>
                  <td className="py-2.5 px-3 tabular-nums text-[#616161]">
                    {f.widthPx} × {f.heightPx}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(f.id);
                        setActiveTool('details');
                      }}
                      className="px-2.5 py-1 rounded bg-[#F1F1F1] hover:bg-[#E3E3E3] text-[11px] font-semibold text-[#303030] cursor-pointer"
                    >
                      Inspect &amp; Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {filteredFiles.map((f) => (
            <div
              key={f.id}
              onClick={() => {
                setSelectedId(f.id);
                setActiveTool('details');
              }}
              className="shopify-card overflow-hidden cursor-pointer hover:border-[#303030] transition-colors"
            >
              <div className="aspect-[4/3] relative overflow-hidden" style={{ backgroundColor: f.bgColor }}>
                <img
                  src={f.url}
                  alt={f.altText}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  style={{
                    transform: `rotate(${f.rotation}deg) scaleX(${f.flipH ? -1 : 1})`,
                    objectPosition: `${f.focalPoint.x}% ${f.focalPoint.y}%`,
                  }}
                />
              </div>
              <div className="p-2.5">
                <div className="text-xs font-semibold text-[#303030] truncate">{f.name}</div>
                <div className="text-[11px] text-[#616161]">
                  {f.widthPx} × {f.heightPx} · {f.sizeLabel}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MEDIA INSPECTOR MODAL */}
      {selectedFile && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setSelectedId(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl bg-white rounded-2xl border border-[#D4D4D4] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Top Bar */}
            <div className="px-5 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#008060]" />
                <span className="text-sm font-bold text-[#303030]">{selectedFile.name}</span>
                <span className="px-2 py-0.5 rounded-full bg-[#EBEBEB] text-[11px] font-medium text-[#616161]">
                  {selectedFile.widthPx} × {selectedFile.heightPx}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRemoveFile(selectedFile.id)}
                  className="px-2.5 py-1 rounded-lg bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
                <button type="button" onClick={() => setSelectedId(null)} className="p-1.5 hover:bg-[#E3E3E3] rounded-lg cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tool Strip */}
            <div className="px-5 py-2 border-b border-[#EBEBEB] flex flex-wrap items-center gap-1.5 bg-white">
              {[
                { id: 'details' as const, label: 'Alt Text & Details', icon: <ImageIcon className="w-3.5 h-3.5" /> },
                { id: 'focal' as const, label: 'Focal Point', icon: <Crosshair className="w-3.5 h-3.5" /> },
                { id: 'crop' as const, label: 'Crop / Transform', icon: <Crop className="w-3.5 h-3.5" /> },
                { id: 'resize' as const, label: 'Resize', icon: <Maximize2 className="w-3.5 h-3.5" /> },
                { id: 'draw' as const, label: 'Draw', icon: <Pencil className="w-3.5 h-3.5" /> },
                { id: 'bg' as const, label: 'Color Background', icon: <Palette className="w-3.5 h-3.5" /> },
                { id: 'generate' as const, label: 'Generate Variant', icon: <Wand2 className="w-3.5 h-3.5" /> },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTool(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    activeTool === t.id ? 'bg-[#303030] text-white' : 'bg-[#F1F1F1] text-[#303030] hover:bg-[#E3E3E3]'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
              {/* Preview Canvas */}
              <div className="lg:col-span-7 p-6 bg-[#F1F1F1] flex items-center justify-center">
                <div
                  onClick={handleFocalClick}
                  className={`relative rounded-xl overflow-hidden border border-[#D4D4D4] shadow-sm transition-all ${
                    activeTool === 'focal' ? 'cursor-crosshair' : ''
                  }`}
                  style={{
                    backgroundColor: selectedFile.bgColor,
                    aspectRatio:
                      selectedFile.cropPreset === '1:1'
                        ? '1 / 1'
                        : selectedFile.cropPreset === '4:3'
                        ? '4 / 3'
                        : selectedFile.cropPreset === '16:9'
                        ? '16 / 9'
                        : 'auto',
                    maxWidth: '100%',
                    maxHeight: '420px',
                  }}
                >
                  <img
                    src={selectedFile.url}
                    alt={selectedFile.altText}
                    referrerPolicy="no-referrer"
                    className="max-h-[400px] w-full h-full object-cover select-none"
                    style={{
                      transform: `rotate(${selectedFile.rotation}deg) scaleX(${selectedFile.flipH ? -1 : 1})`,
                      objectPosition: `${selectedFile.focalPoint.x}% ${selectedFile.focalPoint.y}%`,
                    }}
                  />
                  {activeTool === 'focal' && (
                    <div
                      className="absolute w-6 h-6 -ml-3 -mt-3 rounded-full border-2 border-white bg-[#008060]/80 shadow-md flex items-center justify-center pointer-events-none"
                      style={{ left: `${selectedFile.focalPoint.x}%`, top: `${selectedFile.focalPoint.y}%` }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    </div>
                  )}
                  {activeTool === 'draw' && (
                    <canvas
                      ref={drawCanvasRef}
                      width={520}
                      height={360}
                      onPointerDown={startDraw}
                      onPointerMove={moveDraw}
                      onPointerUp={() => {
                        drawingRef.current = false;
                      }}
                      className="absolute inset-0 w-full h-full cursor-crosshair"
                    />
                  )}
                </div>
              </div>

              {/* Right Controls Panel */}
              <div className="lg:col-span-5 p-5 border-l border-[#EBEBEB] space-y-4 text-xs">
                {activeTool === 'details' && (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="font-bold text-[#303030]">Alt text (Accessibility &amp; SEO)</label>
                        <button
                          type="button"
                          onClick={handleSuggestAlt}
                          className="text-[11px] font-bold text-[#008060] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" />
                          Apply AI suggestion
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={selectedFile.altText}
                        onChange={(e) => updateFile(selectedFile.id, { altText: e.target.value })}
                        className="w-full p-2.5 border border-[#D4D4D4] rounded-lg text-xs"
                      />
                    </div>

                    <div className="p-3.5 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB] space-y-2">
                      <div className="font-bold text-[#303030]">Metadata</div>
                      <div className="flex justify-between">
                        <span className="text-[#616161]">Folder</span>
                        <span className="font-semibold text-[#303030]">{selectedFile.folder}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#616161]">Format</span>
                        <span className="font-semibold text-[#303030]">{selectedFile.mime}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#616161]">Size</span>
                        <span className="font-semibold text-[#303030]">{selectedFile.sizeLabel}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#616161]">Focal Point</span>
                        <span className="font-semibold text-[#303030]">
                          {selectedFile.focalPoint.x}% × {selectedFile.focalPoint.y}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#616161]">Uploaded</span>
                        <span className="font-semibold text-[#303030]">{selectedFile.uploadedAt}</span>
                      </div>
                    </div>
                  </>
                )}

                {activeTool === 'focal' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Focal Point Selector</div>
                    <p className="text-[#616161]">
                      Click anywhere on the studio preview image to anchor responsive theme crops around the subject.
                    </p>
                    <div className="p-3 rounded-lg bg-[#F7F7F7] border border-[#EBEBEB] font-mono text-xs">
                      Current Anchor: X {selectedFile.focalPoint.x}% · Y {selectedFile.focalPoint.y}%
                    </div>
                    <button
                      type="button"
                      onClick={() => updateFile(selectedFile.id, { focalPoint: { x: 50, y: 50 } })}
                      className="shopify-btn-secondary"
                    >
                      Center (50% / 50%)
                    </button>
                  </div>
                )}

                {activeTool === 'crop' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Aspect Ratio &amp; Transform</div>
                    <div className="grid grid-cols-2 gap-2">
                      {(['original', '1:1', '4:3', '16:9'] as const).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateFile(selectedFile.id, { cropPreset: preset })}
                          className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                            selectedFile.cropPreset === preset
                              ? 'bg-[#303030] text-white border-[#303030]'
                              : 'bg-white text-[#303030] border-[#D4D4D4]'
                          }`}
                        >
                          {preset === 'original' ? 'Original ratio' : preset}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => updateFile(selectedFile.id, { rotation: (selectedFile.rotation + 90) % 360 })}
                        className="shopify-btn-secondary flex-1 justify-center"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        Rotate 90°
                      </button>
                      <button
                        type="button"
                        onClick={() => updateFile(selectedFile.id, { flipH: !selectedFile.flipH })}
                        className="shopify-btn-secondary flex-1 justify-center"
                      >
                        <FlipHorizontal className="w-3.5 h-3.5" />
                        Flip horizontal
                      </button>
                    </div>
                  </div>
                )}

                {activeTool === 'resize' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Resize Image Dimensions</div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-[#616161] mb-1">Width (px)</label>
                        <input
                          type="number"
                          value={selectedFile.widthPx}
                          onChange={(e) => {
                            const w = Math.max(100, Number(e.target.value) || 100);
                            updateFile(selectedFile.id, { widthPx: w, dimensions: `${w} × ${selectedFile.heightPx}` });
                          }}
                          className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg tabular-nums"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-[#616161] mb-1">Height (px)</label>
                        <input
                          type="number"
                          value={selectedFile.heightPx}
                          onChange={(e) => {
                            const h = Math.max(100, Number(e.target.value) || 100);
                            updateFile(selectedFile.id, { heightPx: h, dimensions: `${selectedFile.widthPx} × ${h}` });
                          }}
                          className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTool === 'draw' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Draw &amp; Annotate Overlay</div>
                    <p className="text-[#616161]">Sketch directly on the image preview to highlight stitching details or retouching notes.</p>
                    <div className="flex items-center gap-2">
                      {['#008060', '#E11D48', '#1A1A1A', '#F59E0B', '#FFFFFF'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setDrawColor(c)}
                          className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                            drawColor === c ? 'border-[#303030] scale-110' : 'border-[#D4D4D4]'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const canvas = drawCanvasRef.current;
                        if (canvas) canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
                      }}
                      className="shopify-btn-secondary"
                    >
                      Clear sketch
                    </button>
                  </div>
                )}

                {activeTool === 'bg' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Studio Background Color</div>
                    <div className="flex flex-wrap gap-2">
                      {['#FFFFFF', '#F5F3EE', '#E3F1EA', '#1A1A1A', '#EFEBE4'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateFile(selectedFile.id, { bgColor: hex })}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-mono cursor-pointer flex items-center gap-1.5 ${
                            selectedFile.bgColor === hex ? 'border-[#303030] font-bold' : 'border-[#D4D4D4]'
                          }`}
                        >
                          <span className="w-3.5 h-3.5 rounded-full border border-[#D4D4D4]" style={{ backgroundColor: hex }} />
                          {hex}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeTool === 'generate' && (
                  <div className="space-y-3">
                    <div className="font-bold text-[#303030]">Generate Studio Variant</div>
                    <textarea
                      rows={3}
                      value={genPrompt}
                      onChange={(e) => setGenPrompt(e.target.value)}
                      className="w-full p-2.5 border border-[#D4D4D4] rounded-lg text-xs"
                    />
                    <button type="button" onClick={handleGenerateVariant} className="shopify-btn-primary">
                      <Wand2 className="w-3.5 h-3.5" />
                      Generate Variant into Library
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Folder Modal */}
      {newFolderOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setNewFolderOpen(false)}>
          <form
            onSubmit={handleCreateFolder}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">New media folder</h3>
              <button type="button" onClick={() => setNewFolderOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 text-xs">
              <label className="block font-semibold text-[#303030] mb-1">Folder name</label>
              <input
                required
                value={folderNameInput}
                onChange={(e) => setFolderNameInput(e.target.value)}
                placeholder="e.g. EU Lookbook Winter"
                className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
              />
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setNewFolderOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                Create folder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

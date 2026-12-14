import React, { useState, useEffect, useCallback } from 'react';
import TechPackPOEngine from './components/TechPackPOEngine';
import VoicePOIngestion, { ExtractedPOSpec } from './components/VoicePOIngestion';
import { ProductAssistantChat } from './components/ai-product-assistant';
import { SystemBackupVaultModal } from './components/modals/SystemBackupVaultModal';
import { MultiSiteDriveStudio } from './components/seller-os/MultiSiteDriveStudio';
import { HandsAndHeadPlatform } from './components/HandsAndHeadPlatform';
import { MediaVaultCommandCenter } from './components/media-vault/MediaVaultCommandCenter';
import SuppliersManagementDashboard from './components/SuppliersManagementDashboard';
import { nexusSyncClient } from './services/api/nexusSyncClient';
import { Product } from './services/nexusApi';
import { SubdomainMode } from './types/mediaVault';
import { detectSubdomainMode, isDedicatedVaultSubdomain } from './utils/subdomainRouter';
import {
  ensureFirestoreSeeded, subscribeToCustomers, subscribeToProducts, subscribeToOrders,
  saveProduct, saveOrder, saveCustomer, ProductRecord, OrderRecord, CustomerRecord, isMockOrder,
  mergeOrderTimelines,
} from './lib/persistence';

export interface AppProps {
  className?: string;
  initialRoute?: string;
}

type OsVersion = 'classic' | 'cockpit';
type ClassicOverlay = 'NONE' | 'DRIVE_STUDIO' | 'SUPPLIERS';

class CockpitRenderBoundary extends React.Component<
  { children: React.ReactNode; onSwitchClassic: () => void },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode; onSwitchClassic: () => void }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-[#0B0F17] text-zinc-100 p-6 font-mono flex items-center justify-center">
          <div className="max-w-lg w-full border border-rose-500/60 bg-[#111827] rounded-xl p-6 space-y-4 shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Cockpit OS Recovery Mode
            </div>
            <div className="text-sm text-zinc-200">
              {this.state.error.message || 'Unexpected Cockpit render error.'}
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ error: null })}
                className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold uppercase cursor-pointer"
              >
                Retry Cockpit
              </button>
              <button
                type="button"
                onClick={this.props.onSwitchClassic}
                className="px-4 py-2 rounded-lg bg-zinc-800 border border-zinc-600 text-zinc-100 text-xs font-bold uppercase cursor-pointer"
              >
                Switch to Classic OS
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function getInitialOsVersion(): OsVersion {
  if (typeof window === 'undefined') return 'cockpit';
  try {
    return window.localStorage.getItem('nx_os_version') === 'classic' ? 'classic' : 'cockpit';
  } catch {
    return 'cockpit';
  }
}

function getInitialOverlay(initialRoute?: string): ClassicOverlay {
  const upper = (initialRoute || '').toUpperCase();
  if (upper === 'DRIVE_STUDIO' || upper === 'SELLER_OS') return 'DRIVE_STUDIO';
  if (upper === 'SUPPLIERS') return 'SUPPLIERS';
  if (typeof window !== 'undefined') {
    const pathname = (window.location.pathname || '').toLowerCase();
    if (pathname.includes('/admin/suppliers') || pathname.includes('/suppliers')) return 'SUPPLIERS';
  }
  return 'NONE';
}

export const App: React.FC<AppProps> = ({ className = '', initialRoute = 'DEFAULT' }) => {
  const [osVersion, setOsVersion] = useState<OsVersion>(() => getInitialOsVersion());
  const [subdomainMode, setSubdomainMode] = useState<SubdomainMode>(() => detectSubdomainMode());
  const [classicOverlay, setClassicOverlay] = useState<ClassicOverlay>(() => getInitialOverlay(initialRoute));
  const [isTechPackOpen, setIsTechPackOpen] = useState(false);
  const [isVoiceIngestOpen, setIsVoiceIngestOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantProduct, setAssistantProduct] = useState<Product | null>(null);
  const [isBackupVaultOpen, setIsBackupVaultOpen] = useState(false);
  const [backupVaultInitialTab, setBackupVaultInitialTab] = useState<'vault' | 'endpoints' | 'roas'>('vault');
  const [lastExtractedSpec, setLastExtractedSpec] = useState<ExtractedPOSpec | null>(null);
  const [toastNotification, setToastNotification] = useState<string | null>(null);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const cached = window.localStorage.getItem('orders') || window.localStorage.getItem('nx_orders');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) return parsed.filter((o: any) => !isMockOrder(o));
      }
    } catch {}
    return [];
  });

  const switchToClassic = useCallback(() => {
    setOsVersion('classic');
    const w = window as any;
    if (typeof w.setOsVersion === 'function') w.setOsVersion('classic');
    else {
      try { window.localStorage.setItem('nx_os_version', 'classic'); } catch {}
      document.documentElement.classList.remove('cockpit-active');
      document.body.classList.remove('cockpit-active', 'has-react-overlay');
    }
  }, []);

  const reconcileOrders = useCallback((current: OrderRecord[], incoming: OrderRecord[]): OrderRecord[] => {
    const cleanIncoming = (incoming || []).filter((o) => !isMockOrder(o));
    if (cleanIncoming.length === 0 && current.length > 0) return current;
    const map = new Map<string, OrderRecord>();
    for (const o of current) {
      if (!isMockOrder(o)) {
        const k = String(o.id || o.orderNumber || '');
        if (k) map.set(k, o);
      }
    }
    for (const inc of cleanIncoming) {
      const k = String(inc.id || inc.orderNumber || '');
      if (!k) continue;
      if (!map.has(k)) {
        map.set(k, inc);
      } else {
        const prev = map.get(k)!;
        const prevRev = Number(prev._rev || 0);
        const incRev = Number(inc._rev || 0);
        const mergedTimeline = mergeOrderTimelines(prev.timeline, inc.timeline);
        if (prevRev > 0 && incRev > 0 && incRev < prevRev) {
          map.set(k, { ...prev, timeline: mergedTimeline });
        } else {
          map.set(k, {
            ...prev,
            ...inc,
            _rev: Math.max(prevRev, incRev, 1),
            timeline: mergedTimeline,
          });
        }
      }
    }
    return Array.from(map.values()).sort(
      (a: any, b: any) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }, []);

  const syncOrdersToGlobals = useCallback((list: OrderRecord[]) => {
    if (typeof window === 'undefined') return;
    const clean = list.filter((o) => !isMockOrder(o));
    (window as any).orders = clean;
    if ((window as any).DATA) (window as any).DATA.orders = clean;
    if ((window as any).OrdersService) (window as any).OrdersService._memCache = clean;
    try {
      window.localStorage.setItem('orders', JSON.stringify(clean));
      window.localStorage.setItem('nx_orders', JSON.stringify(clean));
    } catch {}
  }, []);

  const isVaultSubdomain = isDedicatedVaultSubdomain(subdomainMode);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const rootEl = document.getElementById('react-app-root');
    const hasOverlay =
      isVaultSubdomain || osVersion === 'cockpit' || classicOverlay !== 'NONE' ||
      isTechPackOpen || isVoiceIngestOpen || isAssistantOpen || isBackupVaultOpen;
    document.documentElement.classList.toggle('cockpit-active', isVaultSubdomain || osVersion === 'cockpit');
    document.body.classList.toggle('cockpit-active', isVaultSubdomain || osVersion === 'cockpit');
    document.body.classList.toggle('has-react-overlay', hasOverlay && osVersion === 'classic' && !isVaultSubdomain);
    if (rootEl) rootEl.style.display = hasOverlay ? 'block' : 'none';
    const w = window as any;
    if (typeof w.syncOsVersionButtons === 'function') {
      w.syncOsVersionButtons(osVersion);
    }
  }, [isVaultSubdomain, osVersion, classicOverlay, isTechPackOpen, isVoiceIngestOpen, isAssistantOpen, isBackupVaultOpen]);

  useEffect(() => {
    let active = true;
    fetch('/api/orders?limit=100').then((r) => (r.ok ? r.json() : null)).then((data) => {
      if (active && Array.isArray(data?.items)) {
        setOrders((prev) => { const next = reconcileOrders(prev, data.items); syncOrdersToGlobals(next); return next; });
      }
    }).catch(() => {});

    const unsubCust = subscribeToCustomers((list) => {
      if (!active) return;
      setCustomers(list);
      if (Array.isArray(list) && list.length > 0) {
        const w = window as any;
        if (!Array.isArray(w.__NEXOS_CUSTOMERS__) || w.__NEXOS_CUSTOMERS__.length <= list.length) {
          w.__NEXOS_CUSTOMERS__ = list;
        }
        if (w.CustomersService && (!Array.isArray(w.CustomersService._memCache) || w.CustomersService._memCache.length < list.length)) {
          w.CustomersService._memCache = list;
        }
        window.dispatchEvent(new CustomEvent('nexus:customers-synced', { detail: list }));
      }
    }, () => {});
    const unsubProd = subscribeToProducts((list) => active && setProducts(list), () => {});
    const unsubOrd = subscribeToOrders((list) => {
      if (!active) return;
      setOrders((prev) => { const next = reconcileOrders(prev, list); syncOrdersToGlobals(next); return next; });
    }, () => {});

    const onSaveOrd = async (e: any) => {
      if (e.detail?.order && !isMockOrder(e.detail.order)) {
        setOrders((prev) => reconcileOrders(prev, [e.detail.order]));
        await saveOrder(e.detail.order).catch(() => {});
      }
    };
    const onSaveProd = async (e: any) => { if (e.detail?.product) await saveProduct(e.detail.product).catch(() => {}); };
    const onSaveCust = async (e: any) => { if (e.detail?.customer) await saveCustomer(e.detail.customer).catch(() => {}); };

    window.addEventListener('nexus:save-order', onSaveOrd);
    window.addEventListener('nexus:save-product', onSaveProd);
    window.addEventListener('nexus:save-customer', onSaveCust);
    nexusSyncClient.startHealthMonitor(30000);
    return () => {
      active = false; unsubCust(); unsubProd(); unsubOrd();
      nexusSyncClient.stopHealthMonitor();
      window.removeEventListener('nexus:save-order', onSaveOrd);
      window.removeEventListener('nexus:save-product', onSaveProd);
      window.removeEventListener('nexus:save-customer', onSaveCust);
    };
  }, [reconcileOrders, syncOrdersToGlobals]);

  useEffect(() => {
    const onOsChange = (e: any) => {
      const next = e.detail?.version === 'cockpit' ? 'cockpit' : 'classic';
      setOsVersion(next);
      if (next === 'cockpit') setClassicOverlay('NONE');
    };
    const handleNavigate = (dest: string) => {
      const upper = (dest || '').toUpperCase();
      if (upper === 'DEFAULT' || upper === 'HOME') return setClassicOverlay('NONE');
      if (upper === 'DRIVE_STUDIO' || upper === 'SELLER_OS' || upper === 'DRIVESTUDIO') return setClassicOverlay('DRIVE_STUDIO');
      if (upper === 'SUPPLIERS') return setClassicOverlay('SUPPLIERS');
      if (upper === 'TECHPACK' || upper === 'TECHPACKPO') return setIsTechPackOpen(true);
      if (upper === 'VOICEINGEST' || upper === 'VOICE_INGEST') return setIsVoiceIngestOpen(true);
    };
    const onNavEvent = (e: any) => handleNavigate(String(e.detail?.route || e.detail?.destination || e.detail || ''));
    const onOpenDriveStudio = () => setClassicOverlay('DRIVE_STUDIO');
    const onOpenTechPack = () => setIsTechPackOpen(true);
    const onOpenVoice = () => setIsVoiceIngestOpen(true);
    const onOpenAssistant = (e: any) => { if (e.detail?.product) setAssistantProduct(e.detail.product); setIsAssistantOpen(true); };
    const onOpenBackupVault = (e: any) => {
      const tab = e.detail?.tab;
      setBackupVaultInitialTab(tab === 'endpoints' || tab === 'roas' ? tab : 'vault');
      setIsBackupVaultOpen(true);
    };

    (window as any).openDriveProductStudio = onOpenDriveStudio;
    (window as any).openTechPackPOEngine = onOpenTechPack;
    (window as any).openTechPack = onOpenTechPack;
    (window as any).openVoicePOIngestion = onOpenVoice;
    (window as any).openSuppliersManagement = () => setClassicOverlay('SUPPLIERS');
    (window as any).openSystemBackupVault = (tab?: 'vault' | 'endpoints' | 'roas') => {
      setBackupVaultInitialTab(tab || 'vault'); setIsBackupVaultOpen(true);
    };
    (window as any).openAIAssistant = (prod?: Product) => { if (prod) setAssistantProduct(prod); setIsAssistantOpen(true); };
    (window as any).NexusApp = {
      navigate: handleNavigate, openDriveStudio: onOpenDriveStudio, openTechPack: onOpenTechPack, openVoiceIngest: onOpenVoice,
      openBackupVault: (tab?: 'vault' | 'endpoints' | 'roas') => { setBackupVaultInitialTab(tab || 'vault'); setIsBackupVaultOpen(true); },
      saveProduct, saveOrder, saveCustomer,
    };

    window.addEventListener('nexus:os-version-change', onOsChange);
    window.addEventListener('nexus:navigate', onNavEvent);
    window.addEventListener('nexus:open-drive-studio', onOpenDriveStudio);
    window.addEventListener('nexus:open-techpack', onOpenTechPack);
    window.addEventListener('nexus:open-voice', onOpenVoice);
    window.addEventListener('nexus:open-assistant', onOpenAssistant);
    window.addEventListener('nexus:open-backup-vault', onOpenBackupVault);
    return () => {
      window.removeEventListener('nexus:os-version-change', onOsChange);
      window.removeEventListener('nexus:navigate', onNavEvent);
      window.removeEventListener('nexus:open-drive-studio', onOpenDriveStudio);
      window.removeEventListener('nexus:open-techpack', onOpenTechPack);
      window.removeEventListener('nexus:open-voice', onOpenVoice);
      window.removeEventListener('nexus:open-assistant', onOpenAssistant);
      window.removeEventListener('nexus:open-backup-vault', onOpenBackupVault);
    };
  }, []);

  const handleVoiceSpecExtracted = useCallback((spec: ExtractedPOSpec) => {
    setLastExtractedSpec(spec); setIsVoiceIngestOpen(false); setIsTechPackOpen(true);
    setToastNotification(`Voice PO Extracted: ${spec.category || 'Apparel'} (${spec.totalQuantity || 0} pcs)`);
    setTimeout(() => setToastNotification(null), 5000);
  }, []);

  return (
    <div className={className}>
      {isVaultSubdomain ? (
        <MediaVaultCommandCenter
          mode="subdomain"
          initialSubdomain={subdomainMode}
          onSwitchSubdomain={(next) => setSubdomainMode(next)}
          onReturnToAdmin={() => setSubdomainMode('admin')}
        />
      ) : osVersion === 'cockpit' ? (
        <CockpitRenderBoundary onSwitchClassic={switchToClassic}>
          <HandsAndHeadPlatform
            onSwitchToClassic={switchToClassic}
            onSwitchSubdomain={(next) => setSubdomainMode(next)}
          />
        </CockpitRenderBoundary>
      ) : null}

      {osVersion === 'classic' && classicOverlay === 'DRIVE_STUDIO' && (
        <MultiSiteDriveStudio mode="overlay" onClose={() => setClassicOverlay('NONE')} />
      )}

      {osVersion === 'classic' && classicOverlay === 'SUPPLIERS' && (
        <div className="fixed inset-0 z-[9980] bg-slate-950 overflow-y-auto p-3 sm:p-5">
          <SuppliersManagementDashboard mode="modal" onClose={() => setClassicOverlay('NONE')} />
        </div>
      )}

      {toastNotification && (
        <div className="fixed top-4 right-4 z-[10050] bg-[#0a0a0a] border border-[#10b981] px-4 py-2 font-mono text-xs text-[#10b981] flex items-center gap-3">
          <span>{toastNotification}</span>
          <button type="button" onClick={() => setToastNotification(null)} className="cursor-pointer">✕</button>
        </div>
      )}

      {isTechPackOpen && (
        <TechPackPOEngine
          isOpen={isTechPackOpen} onClose={() => setIsTechPackOpen(false)} mode="modal"
          initialPOSpec={lastExtractedSpec || undefined}
          onSuccess={(po) => setToastNotification(`PO ${po?.poNumber || 'Order'} saved to factory ledger.`)}
        />
      )}

      {isVoiceIngestOpen && (
        <div className="fixed inset-0 z-[10000] bg-black/80 flex items-center justify-center p-4" onClick={() => setIsVoiceIngestOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-4xl bg-[#0a0a0a] border border-[#e11d48] p-5 max-h-[85vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#242424] pb-3 mb-4">
              <span className="font-mono text-xs font-bold uppercase text-white">VOICE PO INGESTION · GEMINI FLASH</span>
              <button type="button" onClick={() => setIsVoiceIngestOpen(false)} className="font-mono text-xs text-zinc-400 hover:text-white cursor-pointer">CLOSE ✕</button>
            </div>
            <VoicePOIngestion onSpecExtracted={handleVoiceSpecExtracted} onCancel={() => setIsVoiceIngestOpen(false)} autoPopulateOnReady />
          </div>
        </div>
      )}

      {isAssistantOpen && (
        <div className="fixed inset-0 z-[10002] bg-black/80 flex items-center justify-center p-4" onClick={() => setIsAssistantOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-4xl">
            <ProductAssistantChat
              activeProduct={assistantProduct} onClearActiveProduct={() => setAssistantProduct(null)}
              mode="modal" onClose={() => setIsAssistantOpen(false)} className="h-[740px] w-full"
            />
          </div>
        </div>
      )}

      <SystemBackupVaultModal isOpen={isBackupVaultOpen} onClose={() => setIsBackupVaultOpen(false)} initialTab={backupVaultInitialTab} />
    </div>
  );
};

export default App;

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  CameraOff,
  Check,
  CreditCard,
  Minus,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  type BranchBarcodeRow,
  type CommerceOrderRow,
  type CommerceOverviewResponse,
  type CourierProviderId,
  type CourierQuote,
  type PaymentProviderId,
  type PosOutboxSale,
  type PosShiftRow,
  bookCourierShipment,
  closePosShift,
  createAcidCheckoutSession,
  createAutonomousCheckout,
  enqueuePosOutboxSale,
  fetchBranchBarcodes,
  fetchCommerceOverview,
  fetchCommerceSession,
  fetchCourierQuotes,
  flushPosOutboxSales,
  isFirebaseUserSignedIn,
  listPosOutboxSales,
  openPosShift,
  registerBranchBarcode,
  scanBarcodePos,
  syncCatalogToSql,
} from '../../engine/commerceApiClient';
import { createVaultOrder, useRealDataVault } from '../../engine/realDataVault';
import { signInWithGoogle } from '../../lib/firebase';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { ScaleCustomer, ScaleProduct } from '../../types/scaleEnterprise';

interface PosCartItem {
  sku: string;
  title: string;
  unitPriceBdt: number;
  qty: number;
}

interface ReceiptSnapshot {
  orderNumber: string;
  createdAt: string;
  branchCode: string;
  customerName: string;
  customerPhone: string;
  paymentMethod: string;
  subtotalBdt: number;
  discountBdt: number;
  totalBdt: number;
  items: PosCartItem[];
  mode: 'synced' | 'offline_outbox';
}

function makeIdempotencyKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const RetailPosTerminalPanel: React.FC = () => {
  const { state, dispatch, activeTenant } = useBuilderStore();
  const vault = useRealDataVault();
  const bn = state.locale === 'bn';

  const [subTab, setSubTab] = useState<'register' | 'couriers'>('register');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [signedIn, setSignedIn] = useState<boolean>(isFirebaseUserSignedIn());
  const [sqlTenantId, setSqlTenantId] = useState<string>('hh-flagship');

  // Register & Catalog
  const [barcodeInput, setBarcodeInput] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [discountBdt, setDiscountBdt] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentProviderId>('cash');
  const barcodeRef = useRef<HTMLInputElement | null>(null);

  // Customer lookup
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<ScaleCustomer | null>(null);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');

  // Shifts, Outbox & Cloud Overview
  const [overview, setOverview] = useState<CommerceOverviewResponse | null>(null);
  const [branchBarcodes, setBranchBarcodes] = useState<BranchBarcodeRow[]>([]);
  const [camScannerOpen, setCamScannerOpen] = useState(false);
  const [camScannerErr, setCamScannerErr] = useState<string | null>(null);
  const [unmappedBarcode, setUnmappedBarcode] = useState<string | null>(null);
  const [bindSkuTarget, setBindSkuTarget] = useState<string>('');
  const [posAutoCourier, setPosAutoCourier] = useState(false);
  const [posCourierProvider, setPosCourierProvider] = useState<CourierProviderId>('steadfast');
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camScanTimerRef = useRef<number | null>(null);

  const [outboxItems, setOutboxItems] = useState<PosOutboxSale[]>([]);
  const [shiftOpeningCash, setShiftOpeningCash] = useState<number>(5000);
  const [shiftClosingCash, setShiftClosingCash] = useState<number>(0);
  const [shiftBusy, setShiftBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptSnapshot | null>(null);
  const [serialStatus, setSerialStatus] = useState<string | null>(null);

  // Courier Dispatch & Rate Quotes
  const [dispatchOrderNum, setDispatchOrderNum] = useState('');
  const [dispatchOrderId, setDispatchOrderId] = useState('');
  const [dispatchRecipient, setDispatchRecipient] = useState('');
  const [dispatchPhone, setDispatchPhone] = useState('');
  const [dispatchAddress, setDispatchAddress] = useState('Road 11, Banani, Dhaka');
  const [dispatchCity, setDispatchCity] = useState('Dhaka');
  const [dispatchCountry, setDispatchCountry] = useState('BD');
  const [dispatchWeightKg, setDispatchWeightKg] = useState(1.2);
  const [dispatchCodBdt, setDispatchCodBdt] = useState(0);
  const [quotes, setQuotes] = useState<CourierQuote[]>([]);
  const [quotingBusy, setQuotingBusy] = useState(false);
  const [bookingProvider, setBookingProvider] = useState<CourierProviderId | null>(null);

  const loadOutbox = async () => {
    const items = await listPosOutboxSales();
    setOutboxItems(items);
  };

  const refreshCloudState = async () => {
    const hasAuth = isFirebaseUserSignedIn();
    setSignedIn(hasAuth);
    if (!hasAuth || !isOnline) return;
    try {
      const sess = await fetchCommerceSession();
      const preferred =
        sess.tenants.find((t) => t.id === activeTenant.id || t.slug === activeTenant.handle)?.id ||
        sess.tenants[0]?.id ||
        'hh-flagship';
      setSqlTenantId(preferred);
      const [ov, bc] = await Promise.all([
        fetchCommerceOverview(preferred),
        fetchBranchBarcodes(preferred).catch(() => ({ ok: true, barcodes: [] })),
      ]);
      setOverview(ov);
      setBranchBarcodes(bc.barcodes || []);
    } catch {
      // keep register usable offline
    }
  };

  useEffect(() => {
    void loadOutbox();
    void refreshCloudState();
    const onOnline = () => {
      setIsOnline(true);
      void refreshCloudState();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [activeTenant.id, state.account.uid]);

  const activeShift: PosShiftRow | null = overview?.openShifts?.[0] || null;

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    vault.products.forEach((p) => {
      if (!p.archived && p.category) set.add(p.category);
    });
    return Array.from(set).slice(0, 7);
  }, [vault.products]);

  const filteredProducts = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return vault.products
      .filter((p) => !p.archived)
      .filter((p) => {
        if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          p.title.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 48);
  }, [vault.products, catalogSearch, selectedCategory]);

  const matchedCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return [];
    return vault.customers
      .filter((c) => !c.archived)
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.city || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [vault.customers, customerSearch]);

  const addProductToCart = (product: ScaleProduct) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.sku === product.sku);
      if (existing) {
        return prev.map((i) => (i.sku === product.sku ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          sku: product.sku,
          title: product.title,
          unitPriceBdt: product.priceBdt,
          qty: 1,
        },
      ];
    });
  };

  const processScannedCode = (rawCode: string) => {
    const code = rawCode.trim().toLowerCase();
    if (!code) return;
    const mapped = branchBarcodes.find((b) => b.barcode.toLowerCase() === code);
    const match =
      (mapped && vault.products.find((p) => !p.archived && p.sku.toLowerCase() === mapped.sku.toLowerCase())) ||
      vault.products.find(
        (p) => !p.archived && (p.sku.toLowerCase() === code || p.id.toLowerCase() === code)
      );
    if (match) {
      addProductToCart(match);
      setUnmappedBarcode(null);
      if (state.soundAlertEnabled) playOrderDopamineRing('order');
      setBarcodeInput('');
      if (isOnline && signedIn) {
        void scanBarcodePos(sqlTenantId, {
          codeOrSku: rawCode.trim(),
          branchCode,
          delta: 0,
          reason: 'pos_scan_lookup',
        }).catch(() => {});
      }
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? `স্ক্যানড: ${match.sku}` : `Scanned: ${match.sku}`,
      });
    } else {
      setUnmappedBarcode(rawCode.trim());
      setBindSkuTarget(vault.products[0]?.sku || '');
      setCatalogSearch(rawCode.trim());
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `বারকোড/SKU "${rawCode.trim()}" ম্যাপিং পাওয়া যায়নি`
          : `Unmapped barcode "${rawCode.trim()}" — bind to SKU below`,
      });
    }
  };

  const stopCameraScanner = () => {
    if (camScanTimerRef.current !== null) {
      window.clearInterval(camScanTimerRef.current);
      camScanTimerRef.current = null;
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    setCamScannerOpen(false);
  };

  useEffect(() => {
    return () => {
      if (camScanTimerRef.current !== null) window.clearInterval(camScanTimerRef.current);
      if (camStreamRef.current) camStreamRef.current.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCameraScanner = async () => {
    if (camScannerOpen) {
      stopCameraScanner();
      return;
    }
    setCamScannerErr(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamScannerErr(bn ? 'ক্যামেরা API উপলব্ধ নয়' : 'Browser camera unavailable.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      camStreamRef.current = stream;
      setCamScannerOpen(true);
      window.setTimeout(() => {
        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          void camVideoRef.current.play().catch(() => {});
        }
      }, 60);

      const BarcodeDet = (window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }).BarcodeDetector;

      if (BarcodeDet) {
        const detector = new BarcodeDet({
          formats: ['ean_13', 'ean_8', 'code_128', 'code_39', 'qr_code', 'upc_a'],
        });
        camScanTimerRef.current = window.setInterval(() => {
          const vid = camVideoRef.current;
          if (!vid || vid.readyState < 2) return;
          void detector
            .detect(vid)
            .then((codes) => {
              const hit = codes?.[0]?.rawValue;
              if (hit) {
                processScannedCode(hit);
                stopCameraScanner();
              }
            })
            .catch(() => {});
        }, 450);
      } else {
        setCamScannerErr(
          bn
            ? 'ক্যামেরা লাইভ হয়েছে (BarcodeDetector সাপোর্ট না থাকলে HID/টাইপ ব্যবহার করুন)।'
            : 'Camera live. Use HID scanner or type barcode if native BarcodeDetector is unsupported.'
        );
      }
    } catch (err) {
      setCamScannerErr(err instanceof Error ? err.message : 'Camera permission denied');
    }
  };

  const handleBindNewBarcode = async () => {
    if (!unmappedBarcode || !bindSkuTarget) return;
    const prod = vault.products.find((p) => p.sku === bindSkuTarget);
    if (!prod) return;
    if (isOnline && signedIn) {
      try {
        const res = await registerBranchBarcode(sqlTenantId, {
          barcode: unmappedBarcode,
          productId: prod.id,
          sku: prod.sku,
          branchCode,
          labelFormat: 'EAN-13',
        });
        setBranchBarcodes((prev) => [res.barcode, ...prev.filter((b) => b.barcode !== unmappedBarcode)]);
      } catch {
        // still add product to cart locally
      }
    }
    addProductToCart(prod);
    setUnmappedBarcode(null);
    setBarcodeInput('');
  };

  const handleBarcodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    processScannedCode(barcodeInput);
  };

  const subtotalBdt = cart.reduce((sum, item) => sum + item.unitPriceBdt * item.qty, 0);
  const safeDiscountBdt = Math.max(0, Math.min(subtotalBdt, Number(discountBdt) || 0));
  const totalBdt = Math.max(0, subtotalBdt - safeDiscountBdt);
  const branchCode = state.activeBranch === 'ALL' ? 'BD_D2C' : state.activeBranch;

  const handleCompleteSale = async () => {
    if (cart.length === 0 || checkoutBusy) return;
    setCheckoutBusy(true);
    const idempotencyKey = makeIdempotencyKey('pos');
    const customerName =
      selectedCustomer?.name || walkInName.trim() || (bn ? 'ওয়াক-ইন ক্রেতা' : 'Walk-in Patron');
    const customerPhone = selectedCustomer?.phone || walkInPhone.trim() || '';
    const customerAddress =
      selectedCustomer?.addressLine1 || selectedCustomer?.city || 'Dhaka Counter POS';

    const leadItem = cart[0];
    const totalUnits = cart.reduce((s, c) => s + c.qty, 0);
    const localOrder = createVaultOrder({
      customerId: selectedCustomer?.id || undefined,
      customerName,
      customerPhone: customerPhone || undefined,
      sku: leadItem.sku,
      productTitle:
        cart.length > 1 ? `${leadItem.title} (+${cart.length - 1} items)` : leadItem.title,
      qty: totalUnits,
      unitPriceBdt: Math.round(totalBdt / Math.max(1, totalUnits)),
      branchId: branchCode,
      channel: 'POS Counter',
      destination: customerAddress,
      paymentMethod: paymentMethod.toUpperCase(),
      status: 'Paid',
    });

    const checkoutPayload: PosOutboxSale = {
      idempotencyKey,
      channel: 'pos',
      branchCode,
      currency: 'BDT',
      customerId: selectedCustomer?.id || null,
      customerName,
      customerPhone,
      customerAddress,
      paymentMethod,
      markPaidImmediately: true,
      posShiftId: activeShift?.id,
      discountMinor: safeDiscountBdt,
      shippingMinor: 0,
      lineItems: cart.map((c) => ({
        sku: c.sku,
        title: c.title,
        qty: c.qty,
        unitPriceMinor: c.unitPriceBdt,
      })),
      createdAt: new Date().toISOString(),
      totalMinor: totalBdt,
    };

    let syncedToSql = false;
    let finalOrderNumber = localOrder.orderNumber;

    if (isOnline && signedIn) {
      try {
        await syncCatalogToSql(
          sqlTenantId,
          cart.map((c) => {
            const p = vault.products.find((vp) => vp.sku === c.sku);
            return {
              sku: c.sku,
              title: c.title,
              category: p?.category,
              brandMark: p?.brandMark,
              priceBdt: c.unitPriceBdt,
              fobUsd: p?.fobUsd,
              stock: Math.max(c.qty + 10, p?.stock || 25),
              branchId: branchCode,
            };
          })
        );
        if (posAutoCourier) {
          const autoRes = await createAutonomousCheckout(sqlTenantId, {
            ...checkoutPayload,
            autoDispatchCourier: true,
            courierProvider: posCourierProvider,
            destinationCountry: posCourierProvider === 'dhl' || posCourierProvider === 'fedex' ? 'DE' : 'BD',
            city: 'Dhaka',
            weightKg: 1.0,
          });
          finalOrderNumber = autoRes.order.orderNumber;
        } else {
          const res = await createAcidCheckoutSession(sqlTenantId, checkoutPayload);
          finalOrderNumber = res.order.orderNumber;
        }
        syncedToSql = true;
        void refreshCloudState();
      } catch {
        syncedToSql = false;
      }
    }

    if (!syncedToSql) {
      await enqueuePosOutboxSale(checkoutPayload);
      await loadOutbox();
    }

    if (state.soundAlertEnabled) playOrderDopamineRing('order');

    setReceipt({
      orderNumber: finalOrderNumber,
      createdAt: new Date().toISOString(),
      branchCode,
      customerName,
      customerPhone,
      paymentMethod: paymentMethod.toUpperCase(),
      subtotalBdt,
      discountBdt: safeDiscountBdt,
      totalBdt,
      items: [...cart],
      mode: syncedToSql ? 'synced' : 'offline_outbox',
    });

    setCart([]);
    setDiscountBdt(0);
    setSelectedCustomer(null);
    setWalkInName('');
    setWalkInPhone('');
    setCheckoutBusy(false);

    dispatch({
      type: 'SET_TOAST',
      payload: syncedToSql
        ? bn
          ? `POS বিক্রয় সম্পন্ন ও লেজারে সিঙ্ক হয়েছে (${finalOrderNumber})`
          : `POS sale settled to Cloud Ledger (${finalOrderNumber})`
        : bn
          ? `অফলাইন আউটবক্সে সংরক্ষিত হয়েছে (${localOrder.orderNumber})`
          : `Queued in offline POS Outbox (${localOrder.orderNumber})`,
    });
  };

  const handleFlushOutbox = async () => {
    if (!isOnline || !signedIn || outboxItems.length === 0 || syncBusy) return;
    setSyncBusy(true);
    try {
      const res = await flushPosOutboxSales(sqlTenantId);
      await loadOutbox();
      await refreshCloudState();
      dispatch({
        type: 'SET_TOAST',
        payload: bn
          ? `${res.syncedKeys.length}টি অফলাইন বিল ক্লাউড লেজারে সিঙ্ক হয়েছে`
          : `Synced ${res.syncedKeys.length} queued POS sales to ledger`,
      });
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Outbox sync failed',
      });
    } finally {
      setSyncBusy(false);
    }
  };

  const handleOpenShift = async () => {
    if (!signedIn) return;
    setShiftBusy(true);
    try {
      await openPosShift(sqlTenantId, {
        branchCode,
        registerName: `${activeTenant.name} · Counter 01`,
        openingCashMinor: shiftOpeningCash,
      });
      await refreshCloudState();
    } finally {
      setShiftBusy(false);
    }
  };

  const handleCloseShift = async () => {
    if (!activeShift || !signedIn) return;
    setShiftBusy(true);
    try {
      await closePosShift(sqlTenantId, activeShift.id, shiftClosingCash);
      await refreshCloudState();
    } finally {
      setShiftBusy(false);
    }
  };

  const handleEscPosSerialPrint = async () => {
    if (!receipt) return;
    const navSerial = (navigator as unknown as {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          writable: WritableStream<Uint8Array>;
          close: () => Promise<void>;
        }>;
      };
    }).serial;

    if (!navSerial) {
      window.print();
      return;
    }

    try {
      const port = await navSerial.requestPort();
      await port.open({ baudRate: 9600 });
      const writer = port.writable.getWriter();
      const lines = [
        '\x1B\x40',
        `${activeTenant.name.toUpperCase()}\n`,
        `Order: ${receipt.orderNumber}\n`,
        `Date: ${receipt.createdAt.slice(0, 16)}\n`,
        `Customer: ${receipt.customerName}\n`,
        '--------------------------------\n',
        ...receipt.items.map(
          (i) => `${i.title.slice(0, 20)} x${i.qty}  BDT ${i.unitPriceBdt * i.qty}\n`
        ),
        '--------------------------------\n',
        `TOTAL: BDT ${receipt.totalBdt.toLocaleString()}\n`,
        `PAID VIA: ${receipt.paymentMethod}\n\n\n\x1D\x56\x00`,
      ].join('');
      await writer.write(new TextEncoder().encode(lines));
      writer.releaseLock();
      await port.close();
      setSerialStatus(bn ? 'ESC/POS প্রিন্ট সম্পন্ন' : 'ESC/POS thermal print sent');
    } catch {
      window.print();
    }
  };

  const handleQuoteCouriers = async () => {
    if (!signedIn) {
      dispatch({
        type: 'SET_TOAST',
        payload: bn ? 'লাইভ কুরিয়ার রেটের জন্য Google সাইন-ইন করুন' : 'Sign in with Google for courier quotes',
      });
      return;
    }
    setQuotingBusy(true);
    try {
      const res = await fetchCourierQuotes(
        sqlTenantId,
        dispatchCountry,
        dispatchCity,
        dispatchWeightKg
      );
      setQuotes(res.quotes);
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Courier quote failed',
      });
    } finally {
      setQuotingBusy(false);
    }
  };

  const handleBookCourier = async (provider: CourierProviderId) => {
    if (!signedIn || bookingProvider) return;
    setBookingProvider(provider);
    try {
      const res = await bookCourierShipment(sqlTenantId, {
        provider,
        orderId: dispatchOrderId || receipt?.orderNumber || `pos-${Date.now()}`,
        orderNumber: dispatchOrderNum || receipt?.orderNumber || `POS-${Date.now().toString(36).toUpperCase()}`,
        recipientName: dispatchRecipient || 'Walk-in Recipient',
        recipientPhone: dispatchPhone || '01700000000',
        recipientAddress: dispatchAddress,
        city: dispatchCity,
        destinationCountry: dispatchCountry,
        codAmountMinor: dispatchCodBdt,
        weightKg: dispatchWeightKg,
      });
      await refreshCloudState();
      dispatch({
        type: 'SET_TOAST',
        payload: `${provider.toUpperCase()} booked · Tracking ${res.shipment.trackingCode}`,
      });
    } catch (err) {
      dispatch({
        type: 'SET_TOAST',
        payload: err instanceof Error ? err.message : 'Booking failed',
      });
    } finally {
      setBookingProvider(null);
    }
  };

  const recentDispatchOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    totalBdt: number;
  }> = useMemo(() => {
    const sqlList: CommerceOrderRow[] = overview?.orders || [];
    if (sqlList.length > 0) {
      return sqlList.slice(0, 12).map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customerName,
        customerPhone: o.customerPhone || '',
        customerAddress: o.customerAddress || 'Dhaka, Bangladesh',
        totalBdt: o.totalMinor,
      }));
    }
    return vault.orders.slice(0, 12).map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.customerName,
      customerPhone: o.customerPhone || '',
      customerAddress: o.customerAddress || o.destination || 'Dhaka, Bangladesh',
      totalBdt: o.totalBdt,
    }));
  }, [overview?.orders, vault.orders]);

  return (
    <div className="space-y-4">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #hh-thermal-receipt-print, #hh-thermal-receipt-print * { visibility: visible !important; }
          #hh-thermal-receipt-print {
            position: fixed; left: 0; top: 0; width: 80mm; padding: 8px;
            background: #ffffff !important; color: #000000 !important;
          }
        }
      `}</style>

      {/* Top Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#e11d48]" />
            <span>{bn ? 'রিটেইল POS ও কুরিয়ার ডিসপ্যাচ' : 'Retail POS & Courier Dispatch'}</span>
          </h1>
          <div className="text-xs font-mono text-zinc-400 mt-0.5 tabular-nums flex flex-wrap items-center gap-3">
            <span>{activeTenant.name}</span>
            <span>·</span>
            <span>{branchCode}</span>
            <span>·</span>
            <span className={isOnline ? 'text-[#10b981]' : 'text-[#facc15]'}>
              {isOnline ? (
                <span className="inline-flex items-center gap-1">
                  <Wifi className="w-3 h-3" /> {bn ? 'অনলাইন' : 'Online'}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <WifiOff className="w-3 h-3" /> {bn ? 'অফলাইন মোড' : 'Offline Outbox Mode'}
                </span>
              )}
            </span>
            {outboxItems.length > 0 && (
              <span className="text-[#facc15]">
                · {outboxItems.length} {bn ? 'অফলাইন বিল অপেক্ষমাণ' : 'queued in Outbox'}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!signedIn && (
            <button
              type="button"
              onClick={() => signInWithGoogle().then(() => refreshCloudState()).catch(() => {})}
              className="h-9 px-3 rounded-md bg-[#facc15] text-[#050507] text-xs font-bold cursor-pointer"
            >
              {bn ? 'Google সাইন-ইন (সিঙ্ক)' : 'Sign in to Sync Ledger'}
            </button>
          )}

          {outboxItems.length > 0 && isOnline && signedIn && (
            <button
              type="button"
              disabled={syncBusy}
              onClick={handleFlushOutbox}
              className="h-9 px-3 rounded-md bg-[#10b981] text-[#050507] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
              <span>
                {bn ? `আউটবক্স সিঙ্ক (${outboxItems.length})` : `Sync Outbox (${outboxItems.length})`}
              </span>
            </button>
          )}

          <div className="inline-flex p-0.5 rounded-md bg-[#09090e] border border-white/[0.09]">
            <button
              type="button"
              onClick={() => setSubTab('register')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                subTab === 'register' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {bn ? 'POS রেজিস্টার' : 'POS Register'}
            </button>
            <button
              type="button"
              onClick={() => setSubTab('couriers')}
              className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
                subTab === 'couriers' ? 'bg-[#e11d48] text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{bn ? 'কুরিয়ার ও কাস্টমস' : 'Couriers & Customs'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Shift Bar */}
      {signedIn && (
        <div className="p-3 rounded-lg bg-[#08080e] border border-white/[0.09] flex flex-wrap items-center justify-between gap-3">
          {activeShift ? (
            <>
              <div className="text-xs font-mono text-zinc-300 tabular-nums">
                <span className="text-[#10b981] font-bold">{bn ? 'শিফট চালু' : 'SHIFT OPEN'}</span> ·{' '}
                {activeShift.registerName} · {bn ? 'ওপেনিং ক্যাশ' : 'Opening'} ৳
                {activeShift.openingCashMinor.toLocaleString()} · {bn ? 'নগদ বিক্রয়' : 'Cash Sales'} ৳
                {activeShift.cashSalesMinor.toLocaleString()} · {bn ? 'MFS/কার্ড' : 'Card/MFS'} ৳
                {activeShift.cardMfsSalesMinor.toLocaleString()}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={shiftClosingCash}
                  onChange={(e) => setShiftClosingCash(Number(e.target.value))}
                  placeholder={bn ? 'ক্লোজিং ক্যাশ ৳' : 'Closing cash ৳'}
                  className="w-32 h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs font-mono text-white outline-none tabular-nums"
                />
                <button
                  type="button"
                  disabled={shiftBusy}
                  onClick={handleCloseShift}
                  className="h-8 px-3 rounded bg-[#0d0d16] hover:bg-[#161624] border border-white/15 text-xs font-semibold text-zinc-200 cursor-pointer"
                >
                  {bn ? 'শিফট ক্লোজ করুন' : 'Close Shift'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs text-zinc-400">
                {bn
                  ? 'নতুন রিটেইল কাউন্টার শিফট খুলে ক্যাশ রিকনসিলিয়েশন চালু করুন।'
                  : 'Open a counter shift to reconcile drawer cash against MFS & card settlements.'}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={shiftOpeningCash}
                  onChange={(e) => setShiftOpeningCash(Number(e.target.value))}
                  className="w-28 h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs font-mono text-white outline-none tabular-nums"
                />
                <button
                  type="button"
                  disabled={shiftBusy}
                  onClick={handleOpenShift}
                  className="h-8 px-3 rounded bg-[#10b981] text-[#050507] text-xs font-bold cursor-pointer"
                >
                  {bn ? 'শিফট ওপেন করুন' : 'Open Shift'}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'register' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left 7 Cols: Barcode Wedge + Catalog Grid */}
          <div className="lg:col-span-7 space-y-3">
            <form
              onSubmit={handleBarcodeSubmit}
              className="p-3 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Barcode className="w-4 h-4 text-[#facc15] shrink-0" />
                <input
                  ref={barcodeRef}
                  type="text"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder={
                    bn
                      ? 'বারকোড স্ক্যান করুন অথবা SKU লিখে Enter চাপুন (যেমন RAWX-420-BLK)...'
                      : 'Scan HID barcode or type exact SKU + Enter...'
                  }
                  className="flex-1 min-w-[180px] h-9 px-3 rounded bg-[#06060b] border border-white/[0.1] text-xs font-mono text-white outline-none"
                />
                <button
                  type="button"
                  onClick={() => void startCameraScanner()}
                  className={`h-9 px-3 rounded border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    camScannerOpen
                      ? 'bg-[#e11d48]/20 border-[#e11d48]/50 text-rose-200'
                      : 'bg-[#0d0d16] border-white/15 text-zinc-200'
                  }`}
                >
                  {camScannerOpen ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5 text-[#10b981]" />}
                  <span>{camScannerOpen ? (bn ? 'ক্যামেরা বন্ধ' : 'Stop Cam') : (bn ? 'ক্যামেরা স্ক্যান' : 'Cam Scan')}</span>
                </button>
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer"
                >
                  {bn ? 'স্ক্যান যুক্ত' : 'Add SKU'}
                </button>
              </div>

              {camScannerOpen && (
                <div className="p-2 rounded bg-[#06060b] border border-emerald-500/30 space-y-1.5">
                  <video ref={camVideoRef} muted playsInline className="w-full max-h-44 rounded object-cover bg-black" />
                  {camScannerErr && <div className="text-[11px] text-amber-300 font-mono">{camScannerErr}</div>}
                </div>
              )}

              {unmappedBarcode && (
                <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono text-amber-200">
                    {bn ? `নতুন বারকোড "${unmappedBarcode}"` : `New barcode "${unmappedBarcode}"`}
                  </span>
                  <select
                    value={bindSkuTarget}
                    onChange={(e) => setBindSkuTarget(e.target.value)}
                    className="h-8 px-2 rounded bg-[#06060b] border border-white/15 text-white text-xs"
                  >
                    {vault.products.slice(0, 30).map((p) => (
                      <option key={p.id} value={p.sku}>
                        {p.sku} · {p.title.slice(0, 28)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleBindNewBarcode()}
                    className="h-8 px-3 rounded bg-[#10b981] text-[#050507] font-bold text-[11px] cursor-pointer"
                  >
                    {bn ? 'বাইন্ড ও যুক্ত করুন' : 'Bind & Add to Cart'}
                  </button>
                </div>
              )}
            </form>

            {/* Search + Category Filter */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 px-3 h-9 rounded bg-[#08080e] border border-white/[0.09] flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-zinc-500" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder={bn ? 'পণ্য বা SKU খুঁজুন...' : 'Filter products or SKUs...'}
                  className="bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none w-full"
                />
              </div>

              <div className="flex flex-wrap gap-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-medium cursor-pointer border ${
                      selectedCategory === cat
                        ? 'bg-zinc-100 text-[#06060b] border-zinc-100 font-bold'
                        : 'bg-[#08080e] text-zinc-400 border-white/[0.09] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Product Touch Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[540px] overflow-y-auto pr-1">
              {filteredProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProductToCart(p)}
                  className="text-left p-3 rounded-lg bg-[#08080e] hover:bg-[#0f0f19] border border-white/[0.09] hover:border-[#e11d48]/60 transition-colors cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono text-zinc-400 truncate">{p.sku}</div>
                    <div className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                      {p.title}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-white/[0.06]">
                    <span className="text-xs font-mono font-bold text-[#facc15] tabular-nums">
                      ৳{p.priceBdt.toLocaleString()}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-400 tabular-nums">
                      {p.stock} {bn ? 'টি' : 'pcs'}
                    </span>
                  </div>
                </button>
              ))}
              {filteredProducts.length === 0 && (
                <div className="col-span-full p-8 text-center text-xs text-zinc-500 border border-white/[0.08] rounded-lg">
                  {bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No catalog products matched your filter.'}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Cart, Customer, Split Payment & Thermal Receipt */}
          <div className="lg:col-span-5 space-y-3">
            <div className="p-4 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-3">
              {/* Customer Lookup */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-zinc-400 flex items-center justify-between">
                  <span>{bn ? 'গ্রাহক নির্বাচন (ঐচ্ছিক)' : 'CUSTOMER LOOKUP'}</span>
                  {selectedCustomer && (
                    <button
                      type="button"
                      onClick={() => setSelectedCustomer(null)}
                      className="text-[#e11d48] cursor-pointer"
                    >
                      {bn ? 'মুছুন' : 'Clear'}
                    </button>
                  )}
                </div>

                {selectedCustomer ? (
                  <div className="p-2.5 rounded bg-[#06060b] border border-[#10b981]/40 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">
                        <span
                          title={selectedCustomer.id}
                          className="font-mono text-zinc-500 mr-1.5"
                        >
                          #{String(selectedCustomer.numericIndex || 1).padStart(2, '0')}
                        </span>
                        {selectedCustomer.name}
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400 truncate">
                        {selectedCustomer.phone || '—'} · {selectedCustomer.city || 'Dhaka'}
                      </div>
                    </div>
                    <span className="text-[11px] font-mono text-[#10b981] tabular-nums shrink-0">
                      ৳{selectedCustomer.lifetimeSpendBdt.toLocaleString()}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder={
                        bn ? 'নাম বা ফোন দিয়ে খুঁজুন...' : 'Search saved customer by name or phone...'
                      }
                      className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs text-white outline-none"
                    />
                    {matchedCustomers.length > 0 && (
                      <div className="rounded bg-[#06060b] border border-white/[0.12] divide-y divide-white/[0.06] max-h-36 overflow-y-auto">
                        {matchedCustomers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCustomer(c);
                              setCustomerSearch('');
                            }}
                            className="w-full px-2.5 py-1.5 text-left text-xs hover:bg-white/5 flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <span className="truncate text-zinc-200">
                              <span title={c.id} className="font-mono text-zinc-500 mr-1">
                                #{String(c.numericIndex || 1).padStart(2, '0')}
                              </span>
                              {c.name}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                              {c.phone || c.city}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={walkInName}
                        onChange={(e) => setWalkInName(e.target.value)}
                        placeholder={bn ? 'ওয়াক-ইন নাম' : 'Walk-in name'}
                        className="h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs text-white outline-none"
                      />
                      <input
                        type="text"
                        value={walkInPhone}
                        onChange={(e) => setWalkInPhone(e.target.value)}
                        placeholder={bn ? 'মোবাইল নম্বর' : 'Mobile number'}
                        className="h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs font-mono text-white outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Cart Items */}
              <div className="border-t border-white/[0.08] pt-3 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                  <span>{bn ? `কার্ট (${cart.length} আইটেম)` : `REGISTER CART (${cart.length})`}</span>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-zinc-500 hover:text-[#e11d48] cursor-pointer"
                    >
                      {bn ? 'খালি করুন' : 'Empty'}
                    </button>
                  )}
                </div>

                {cart.length === 0 ? (
                  <div className="p-6 text-center text-xs text-zinc-500 border border-dashed border-white/[0.09] rounded">
                    {bn
                      ? 'বারকোড স্ক্যান করুন অথবা বাম দিক থেকে পণ্য যোগ করুন'
                      : 'Scan barcode or tap any SKU card on the left'}
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {cart.map((item) => (
                      <div
                        key={item.sku}
                        className="p-2 rounded bg-[#06060b] border border-white/[0.08] flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-white truncate">{item.title}</div>
                          <div className="text-[10px] font-mono text-zinc-400">
                            {item.sku} · ৳{item.unitPriceBdt.toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev
                                  .map((c) =>
                                    c.sku === item.sku ? { ...c, qty: Math.max(0, c.qty - 1) } : c
                                  )
                                  .filter((c) => c.qty > 0)
                              )
                            }
                            className="w-6 h-6 rounded bg-[#0d0d16] border border-white/10 flex items-center justify-center cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-6 text-center font-mono tabular-nums">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((c) =>
                                  c.sku === item.sku ? { ...c, qty: c.qty + 1 } : c
                                )
                              )
                            }
                            className="w-6 h-6 rounded bg-[#0d0d16] border border-white/10 flex items-center justify-center cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) => prev.filter((c) => c.sku !== item.sku))
                            }
                            className="p-1 text-zinc-500 hover:text-[#e11d48] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Payment Method & Totals */}
              <div className="border-t border-white/[0.08] pt-3 space-y-3">
                <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                  {(
                    [
                      ['cash', bn ? 'নগদ (Cash)' : 'CASH'],
                      ['bkash', 'bKash'],
                      ['nagad', 'Nagad'],
                      ['sslcommerz', 'SSLCommerz'],
                      ['stripe', 'Stripe'],
                      ['card', bn ? 'POS কার্ড' : 'POS CARD'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPaymentMethod(id)}
                      className={`h-8 rounded border cursor-pointer font-semibold ${
                        paymentMethod === id
                          ? 'bg-zinc-100 text-[#06060b] border-zinc-100'
                          : 'bg-[#06060b] text-zinc-300 border-white/[0.09] hover:border-white/25'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5 text-xs font-mono bg-[#06060b] border border-white/[0.08] rounded p-3">
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                    <span className="tabular-nums">৳{subtotalBdt.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-400">
                    <span>{bn ? 'ডিসকাউন্ট (৳)' : 'Discount (৳)'}</span>
                    <input
                      type="number"
                      min={0}
                      max={subtotalBdt}
                      value={discountBdt}
                      onChange={(e) => setDiscountBdt(Number(e.target.value))}
                      className="w-24 h-6 px-2 rounded bg-[#0d0d16] border border-white/10 text-right text-white tabular-nums outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between text-sm font-bold text-white pt-1.5 border-t border-white/[0.08]">
                    <span>{bn ? 'সর্বমোট বিল' : 'NET PAYABLE'}</span>
                    <span className="text-[#facc15] tabular-nums">৳{totalBdt.toLocaleString()}</span>
                  </div>
                </div>

                <div className="p-2.5 rounded bg-[#06060b] border border-white/[0.08] space-y-1.5 text-[11px]">
                  <label className="flex items-center justify-between gap-2 cursor-pointer text-zinc-200">
                    <span>{bn ? 'বিক্রয়ের সাথে স্বয়ংক্রিয় কুরিয়ার বুকিং' : 'Auto-Dispatch Courier on Sale'}</span>
                    <input
                      type="checkbox"
                      checked={posAutoCourier}
                      onChange={(e) => setPosAutoCourier(e.target.checked)}
                    />
                  </label>
                  {posAutoCourier && (
                    <select
                      value={posCourierProvider}
                      onChange={(e) => setPosCourierProvider(e.target.value as CourierProviderId)}
                      className="w-full h-7 px-2 rounded bg-[#0d0d16] border border-white/10 font-mono text-zinc-200 outline-none"
                    >
                      <option value="steadfast">Steadfast Courier</option>
                      <option value="pathao">Pathao Parcel</option>
                      <option value="redx">RedX Logistics</option>
                      <option value="dhl">DHL Express</option>
                      <option value="fedex">FedEx Express</option>
                    </select>
                  )}
                </div>

                <button
                  type="button"
                  disabled={cart.length === 0 || checkoutBusy}
                  onClick={handleCompleteSale}
                  className="w-full h-10 rounded-md bg-[#e11d48] hover:bg-[#be123c] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>
                    {checkoutBusy
                      ? bn
                        ? 'প্রসেস হচ্ছে...'
                        : 'Processing...'
                      : bn
                        ? `বিল সম্পন্ন করুন · ৳${totalBdt.toLocaleString()}`
                        : `Complete POS Sale · ৳${totalBdt.toLocaleString()}`}
                  </span>
                </button>
              </div>
            </div>

            {/* Bilingual 80mm ESC/POS Receipt Card */}
            {receipt && (
              <div className="p-4 rounded-lg bg-[#08080e] border border-[#10b981]/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#10b981]">
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {receipt.mode === 'synced'
                        ? bn
                          ? 'ক্লাউড লেজারে সংরক্ষিত রশিদ'
                          : 'Ledger-Settled Thermal Receipt'
                        : bn
                          ? 'অফলাইন আউটবক্স রশিদ'
                          : 'Offline Outbox Receipt'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setReceipt(null)}
                    className="text-zinc-500 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  id="hh-thermal-receipt-print"
                  className="p-3 rounded bg-white text-black font-mono text-[11px] space-y-1.5"
                >
                  <div className="text-center font-bold border-b border-dashed border-black/30 pb-1.5">
                    <div>{activeTenant.name}</div>
                    <div className="text-[10px] font-normal">
                      {bn ? 'রশিদ / CASH MEMO' : 'RETAIL POS RECEIPT'} · {receipt.orderNumber}
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>{receipt.createdAt.slice(0, 16).replace('T', ' ')}</span>
                    <span>{receipt.branchCode}</span>
                  </div>
                  <div className="text-[10px]">
                    {bn ? 'ক্রেতা:' : 'Customer:'} {receipt.customerName}{' '}
                    {receipt.customerPhone ? `(${receipt.customerPhone})` : ''}
                  </div>
                  <div className="border-t border-b border-dashed border-black/30 py-1 space-y-0.5">
                    {receipt.items.map((it) => (
                      <div key={it.sku} className="flex justify-between gap-2">
                        <span className="truncate">
                          {it.title} x{it.qty}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          ৳{(it.unitPriceBdt * it.qty).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                  {receipt.discountBdt > 0 && (
                    <div className="flex justify-between text-[10px]">
                      <span>{bn ? 'ছাড়' : 'Discount'}</span>
                      <span>-৳{receipt.discountBdt.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-xs">
                    <span>{bn ? 'মোট পরিশোধিত' : 'TOTAL PAID'}</span>
                    <span>৳{receipt.totalBdt.toLocaleString()}</span>
                  </div>
                  <div className="text-center text-[10px] pt-1">
                    {bn ? 'মাধ্যম:' : 'Method:'} {receipt.paymentMethod} ·{' '}
                    {bn ? 'ধন্যবাদ!' : 'Thank you'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="h-8 px-3 rounded bg-[#facc15] text-[#050507] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{bn ? '৮০মিমি প্রিন্ট' : 'Print 80mm'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleEscPosSerialPrint}
                    className="h-8 px-3 rounded bg-[#0d0d16] border border-white/15 text-zinc-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5 text-[#10b981]" />
                    <span>{bn ? 'ESC/POS সিরিয়াল' : 'ESC/POS Serial'}</span>
                  </button>
                </div>
                {serialStatus && (
                  <div className="text-[11px] font-mono text-[#10b981]">{serialStatus}</div>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Couriers & Global Customs Tab (Steadfast / Pathao / RedX / DHL / FedEx) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 p-4 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-3">
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#facc15]" />
              <span>
                {bn
                  ? 'কুরিয়ার রেট ও কনসাইনমেন্ট বুকিং'
                  : 'Courier Rate Quote & Dispatch Booking'}
              </span>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-mono text-zinc-400">
                {bn ? 'সাম্প্রতিক অর্ডার থেকে তথ্য নিন' : 'LOAD FROM RECENT ORDER'}
              </label>
              <select
                value={dispatchOrderId}
                onChange={(e) => {
                  const found = recentDispatchOrders.find((o) => o.id === e.target.value);
                  if (found) {
                    setDispatchOrderId(found.id);
                    setDispatchOrderNum(found.orderNumber);
                    setDispatchRecipient(found.customerName);
                    setDispatchPhone(found.customerPhone || '01711000000');
                    setDispatchAddress(found.customerAddress);
                    setDispatchCodBdt(found.totalBdt);
                  }
                }}
                className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs text-white outline-none"
              >
                <option value="">{bn ? 'অর্ডার নির্বাচন করুন...' : 'Select an order...'}</option>
                {recentDispatchOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.orderNumber} · {o.customerName} · ৳{o.totalBdt.toLocaleString()}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                type="text"
                value={dispatchRecipient}
                onChange={(e) => setDispatchRecipient(e.target.value)}
                placeholder={bn ? 'প্রাপকের নাম' : 'Recipient name'}
                className="h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
              />
              <input
                type="text"
                value={dispatchPhone}
                onChange={(e) => setDispatchPhone(e.target.value)}
                placeholder={bn ? 'প্রাপকের মোবাইল' : 'Recipient phone'}
                className="h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
              />
              <input
                type="text"
                value={dispatchCity}
                onChange={(e) => setDispatchCity(e.target.value)}
                placeholder={bn ? 'শহর (যেমন Dhaka / Berlin)' : 'City (Dhaka / Berlin)'}
                className="h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
              />
              <select
                value={dispatchCountry}
                onChange={(e) => setDispatchCountry(e.target.value)}
                className="h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] font-mono text-white outline-none"
              >
                <option value="BD">BD (Bangladesh Domestic)</option>
                <option value="GB">GB (United Kingdom)</option>
                <option value="DE">DE (Germany / EU)</option>
                <option value="JP">JP (Japan)</option>
                <option value="US">US (United States)</option>
              </select>
            </div>

            <input
              type="text"
              value={dispatchAddress}
              onChange={(e) => setDispatchAddress(e.target.value)}
              placeholder={bn ? 'পূর্ণ ডেলিভারি ঠিকানা' : 'Full delivery street address'}
              className="w-full h-9 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-xs text-white outline-none"
            />

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div>
                <div className="text-[10px] text-zinc-400 mb-1">WEIGHT (KG)</div>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={dispatchWeightKg}
                  onChange={(e) => setDispatchWeightKg(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>
              <div>
                <div className="text-[10px] text-zinc-400 mb-1">COD AMOUNT (৳ BDT)</div>
                <input
                  type="number"
                  min={0}
                  value={dispatchCodBdt}
                  onChange={(e) => setDispatchCodBdt(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded bg-[#06060b] border border-white/[0.1] text-white outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={quotingBusy}
              onClick={handleQuoteCouriers}
              className="w-full h-9 rounded-md bg-[#facc15] text-[#050507] text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {quotingBusy
                ? bn
                  ? 'রেট আনা হচ্ছে...'
                  : 'Fetching Live Quotes...'
                : bn
                  ? 'Steadfast · Pathao · RedX · DHL · FedEx রেট দেখুন'
                  : 'Quote Steadfast, Pathao, RedX, DHL & FedEx'}
            </button>

            {quotes.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                {quotes.map((q) => (
                  <div
                    key={q.provider}
                    className="p-2.5 rounded bg-[#06060b] border border-white/[0.09] flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        <span>{q.label}</span>
                        <span className="text-[10px] font-mono text-zinc-400">
                          {q.mode.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-zinc-400">
                        ETA {q.estimatedDays} · {q.scope}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-[#facc15] tabular-nums">
                        {q.currency === 'BDT'
                          ? `৳${q.chargeMinor.toLocaleString()}`
                          : `$${(q.chargeMinor / 100).toFixed(2)}`}
                      </span>
                      <button
                        type="button"
                        disabled={bookingProvider === q.provider}
                        onClick={() => handleBookCourier(q.provider)}
                        className="h-7 px-2.5 rounded bg-[#e11d48] hover:bg-[#be123c] text-white text-[11px] font-bold cursor-pointer"
                      >
                        {bookingProvider === q.provider
                          ? '...'
                          : bn
                            ? 'বুক করুন'
                            : 'Book'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-4 rounded-lg bg-[#08080e] border border-white/[0.09] space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-[#10b981]" />
                <span>
                  {bn
                    ? `বুক করা কনসাইনমেন্ট (${overview?.couriers.length || 0})`
                    : `Booked Consignments (${overview?.couriers.length || 0})`}
                </span>
              </div>
              <button
                type="button"
                onClick={refreshCloudState}
                className="h-7 px-2.5 rounded bg-[#06060b] border border-white/15 text-[11px] font-mono text-zinc-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{bn ? 'রিফ্রেশ' : 'Refresh'}</span>
              </button>
            </div>

            {!overview || overview.couriers.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 border border-white/[0.08] rounded">
                {bn
                  ? 'এখনো কোনো কুরিয়ার কনসাইনমেন্ট বুক করা হয়নি।'
                  : 'No courier consignments booked yet. Quote a rate and book to issue a tracking code.'}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border border-white/[0.08] rounded bg-[#06060b]">
                {overview.couriers.map((c) => (
                  <div
                    key={c.id}
                    className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white flex items-center gap-2">
                        <span className="uppercase font-mono text-[#facc15]">{c.provider}</span>
                        <span>{c.trackingCode}</span>
                        <span className="text-[10px] font-mono text-[#10b981]">
                          <Check className="w-3 h-3 inline mr-0.5" />
                          {c.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {c.recipientName} · {c.recipientPhone} · {c.destinationCountry}
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-zinc-200 font-bold">
                        {c.currency === 'BDT'
                          ? `৳${c.chargeMinor.toLocaleString()}`
                          : `$${(c.chargeMinor / 100).toFixed(2)}`}
                      </div>
                      <div className="text-[10px] text-zinc-500">{c.consignmentId}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

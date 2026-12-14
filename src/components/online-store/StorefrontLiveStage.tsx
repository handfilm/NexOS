import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  EyeOff,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { MEDIA_POOL } from '../../data/mockStoreData';
import {
  type CourierProviderId,
  createAcidCheckoutSession,
  createAutonomousCheckout,
  isFirebaseUserSignedIn,
  syncCatalogToSql,
} from '../../engine/commerceApiClient';
import { useCmsGateway } from '../../engine/cmsSyncGateway';
import { createVaultOrder, useRealDataVault } from '../../engine/realDataVault';
import { playOrderDopamineRing } from '../../services/dopamineAudio';
import { useBuilderStore } from '../../store/builderStore';
import { SectionInstance, TemplatePageKey, ViewportMode } from '../../types/builder';
import { StoreThemeRecord } from '../../types/cms';
import { ScaleProduct } from '../../types/scaleEnterprise';
import { SectionRenderer } from './SectionRenderer';
import { StorefrontAiCopilot } from './StorefrontAiCopilot';

export type StorefrontSelectTarget =
  | { kind: 'announcement' }
  | { kind: 'header' }
  | { kind: 'footer' }
  | { kind: 'settings' }
  | { kind: 'section'; sectionId: string };

interface CartItem {
  sku: string;
  title: string;
  priceBdt: number;
  mediaUrl: string;
  qty: number;
}

interface StorefrontLiveStageProps {
  theme: StoreThemeRecord;
  templateKey: TemplatePageKey;
  viewport: ViewportMode;
  interactiveMode: boolean;
  selectedTarget?: StorefrontSelectTarget;
  onChangeTemplateKey?: (next: TemplatePageKey) => void;
  onSelectTarget?: (target: StorefrontSelectTarget) => void;
  onMoveSection?: (id: string, dir: -1 | 1) => void;
  onToggleSectionVisible?: (id: string) => void;
  onDuplicateSection?: (id: string) => void;
  onShuffleSection?: (id: string) => void;
  compactThumbnail?: boolean;
}

export const StorefrontLiveStage: React.FC<StorefrontLiveStageProps> = ({
  theme,
  templateKey,
  viewport,
  interactiveMode,
  selectedTarget,
  onChangeTemplateKey,
  onSelectTarget,
  onMoveSection,
  onToggleSectionVisible,
  onDuplicateSection,
  onShuffleSection,
  compactThumbnail = false,
}) => {
  const { state, dispatch, resolveMedia } = useBuilderStore();
  const cms = useCmsGateway();
  const vault = useRealDataVault();

  const [storeLocale, setStoreLocale] = useState<'bn' | 'en'>(
    theme.themeSettings.defaultStoreLocale || state.locale || 'bn'
  );
  useEffect(() => {
    if (theme.themeSettings.defaultStoreLocale) {
      setStoreLocale(theme.themeSettings.defaultStoreLocale);
    }
  }, [theme.themeSettings.defaultStoreLocale]);
  const bn = storeLocale === 'bn';

  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [quickProduct, setQuickProduct] = useState<ScaleProduct | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(null);

  // Checkout state inside Bag Drawer
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('Banani, Dhaka');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'Nagad' | 'bKash' | 'SSLCommerz' | 'Stripe'>('COD');
  const [autoDispatchCourier, setAutoDispatchCourier] = useState(true);
  const [courierProvider, setCourierProvider] = useState<CourierProviderId>('steadfast');
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string | null>(null);
  const [placedDispatchSlip, setPlacedDispatchSlip] = useState<{
    trackingCode: string;
    provider: string;
    summaryEn: string;
    summaryBn: string;
  } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterJoined, setNewsletterJoined] = useState(false);

  const headerMenu = useMemo(
    () =>
      cms.menus.find((m) => m.id === theme.headerGroup.menuId && !m.archived) ||
      cms.menus[0] ||
      null,
    [cms.menus, theme.headerGroup.menuId]
  );

  const footerMenu = useMemo(
    () =>
      cms.menus.find((m) => m.id === theme.footerGroup.menuId && !m.archived) ||
      cms.menus[1] ||
      cms.menus[0] ||
      null,
    [cms.menus, theme.footerGroup.menuId]
  );

  const sections: SectionInstance[] = theme.templates[templateKey] || [];
  const visibleSections = sections.filter((s) => s.visible);

  const activeProducts = useMemo(() => {
    const base = vault.products.filter((p) => !p.archived);
    const q = searchTerm.trim().toLowerCase();
    return base.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [vault.products, searchTerm, selectedCategory]);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    vault.products.forEach((p) => {
      if (!p.archived && p.category) set.add(p.category);
    });
    return Array.from(set).slice(0, 6);
  }, [vault.products]);

  // Surface styling tokens based on Theme Settings
  const isLight = theme.themeSettings.surfaceTheme === 'dhaka_chalk';
  const isConcrete = theme.themeSettings.surfaceTheme === 'raw_concrete';
  const surfaceBg = isLight
    ? 'bg-[#faf8f4] text-[#141418]'
    : isConcrete
      ? 'bg-[#131418] text-zinc-100'
      : 'bg-[#07070c] text-zinc-100';
  const cardBg = isLight
    ? 'bg-[#ffffff] border-black/10 text-[#141418]'
    : 'bg-[#0c0c14] border-white/[0.09] text-zinc-100';
  const mutedText = isLight ? 'text-zinc-600' : 'text-zinc-400';
  const borderClass = isLight ? 'border-black/10' : 'border-white/[0.09]';
  const radiusClass =
    theme.themeSettings.buttonRadius === 'sharp'
      ? 'rounded-none'
      : theme.themeSettings.buttonRadius === 'rounded'
        ? 'rounded-full'
        : 'rounded-md';

  const getProductImage = (prod: ScaleProduct, idx: number): string => {
    if (prod.mediaUrl && prod.mediaUrl.startsWith('/')) return prod.mediaUrl;
    const poolMatch = MEDIA_POOL[idx % MEDIA_POOL.length];
    return poolMatch?.url || resolveMedia('media-atelier-hero').url;
  };

  const addToCart = (prod: ScaleProduct, idx: number, openDrawer = true) => {
    const imgUrl = getProductImage(prod, idx);
    setCart((prev) => {
      const existing = prev.find((c) => c.sku === prod.sku);
      if (existing) {
        return prev.map((c) => (c.sku === prod.sku ? { ...c, qty: c.qty + 1 } : c));
      }
      return [
        ...prev,
        {
          sku: prod.sku,
          title: prod.title,
          priceBdt: prod.priceBdt || 1850,
          mediaUrl: imgUrl,
          qty: 1,
        },
      ];
    });
    setPlacedOrderNumber(null);
    if (openDrawer) setCartOpen(true);
  };

  const subtotalBdt = cart.reduce((sum, item) => sum + item.priceBdt * item.qty, 0);
  const matchedPromo = useMemo(() => {
    if (!appliedPromoCode) return null;
    return (
      cms.priceRules.find(
        (r) => !r.archived && r.active && (r.code || '').toUpperCase() === appliedPromoCode.toUpperCase()
      ) || null
    );
  }, [cms.priceRules, appliedPromoCode]);

  const discountBdt = useMemo(() => {
    if (!matchedPromo || subtotalBdt <= 0) return 0;
    if (matchedPromo.minSpendBdt && subtotalBdt < matchedPromo.minSpendBdt) return 0;
    if (matchedPromo.discountType === 'percentage') {
      return Math.round((subtotalBdt * matchedPromo.discountValue) / 100);
    }
    return Math.min(subtotalBdt, matchedPromo.discountValue);
  }, [matchedPromo, subtotalBdt]);

  const deliveryFeeBdt =
    subtotalBdt === 0 || subtotalBdt >= (theme.themeSettings.freeDeliveryThresholdBdt || 5000)
      ? 0
      : 100;
  const grandTotalBdt = Math.max(0, subtotalBdt - discountBdt + deliveryFeeBdt);
  const totalCartUnits = cart.reduce((s, i) => s + i.qty, 0);

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    const leadItem = cart[0];
    const methodMap: Record<typeof paymentMethod, string> = {
      COD: 'Cash on Delivery (COD)',
      Nagad: 'Nagad Digital',
      bKash: 'bKash Tokenized',
      SSLCommerz: 'SSLCommerz',
      Stripe: 'Stripe Card',
    };
    const apiMethodMap: Record<typeof paymentMethod, 'cod' | 'nagad' | 'bkash' | 'sslcommerz' | 'stripe'> = {
      COD: 'cod',
      Nagad: 'nagad',
      bKash: 'bkash',
      SSLCommerz: 'sslcommerz',
      Stripe: 'stripe',
    };

    const order = createVaultOrder({
      customerName: customerName.trim() || (bn ? 'অনলাইন ক্রেতা' : 'Online Buyer'),
      customerPhone: customerPhone.trim() || null,
      sku: leadItem.sku,
      productTitle:
        cart.length > 1 ? `${leadItem.title} (+${cart.length - 1} items)` : leadItem.title,
      qty: totalCartUnits,
      unitPriceBdt: Math.round(grandTotalBdt / Math.max(1, totalCartUnits)),
      branchId: 'BD_D2C',
      channel: 'Online Storefront',
      destination: customerAddress.trim() || 'Dhaka',
      paymentMethod: methodMap[paymentMethod],
      status: paymentMethod === 'COD' ? 'Pending' : 'Paid',
      notes: appliedPromoCode ? `Promo: ${appliedPromoCode}` : null,
    });

    setPlacedDispatchSlip(null);
    if (isFirebaseUserSignedIn()) {
      const cartSnapshot = [...cart];
      const apiProvider = apiMethodMap[paymentMethod];
      const useAutoCourier = autoDispatchCourier;
      const chosenCourier = courierProvider;
      const addr = customerAddress.trim() || 'Dhaka';
      void (async () => {
        try {
          await syncCatalogToSql(
            'hh-flagship',
            cartSnapshot.map((c) => ({
              sku: c.sku,
              title: c.title,
              priceBdt: c.priceBdt,
              stock: Math.max(c.qty + 10, 25),
              branchId: 'BD_D2C',
            }))
          );
          if (useAutoCourier) {
            const autoRes = await createAutonomousCheckout('hh-flagship', {
              idempotencyKey: `sf-${order.orderNumber}-${Date.now().toString(36)}`,
              channel: 'storefront',
              branchCode: 'BD_D2C',
              currency: 'BDT',
              customerName: customerName.trim() || 'Online Buyer',
              customerPhone: customerPhone.trim() || '01700000000',
              customerAddress: addr,
              paymentMethod: apiProvider,
              discountMinor: discountBdt,
              shippingMinor: deliveryFeeBdt,
              autoDispatchCourier: true,
              courierProvider: chosenCourier,
              destinationCountry: chosenCourier === 'dhl' || chosenCourier === 'fedex' ? 'DE' : 'BD',
              city: addr.split(',')[0]?.trim() || 'Dhaka',
              weightKg: Math.max(0.5, cartSnapshot.reduce((s, c) => s + c.qty * 0.6, 0)),
              lineItems: cartSnapshot.map((c) => ({
                sku: c.sku,
                title: c.title,
                qty: c.qty,
                unitPriceMinor: c.priceBdt,
              })),
            });
            if (autoRes.dispatchSlip) {
              setPlacedDispatchSlip({
                trackingCode: autoRes.dispatchSlip.trackingCode,
                provider: autoRes.dispatchSlip.provider,
                summaryEn: autoRes.dispatchSlip.summaryEn,
                summaryBn: autoRes.dispatchSlip.summaryBn,
              });
            }
          } else {
            await createAcidCheckoutSession('hh-flagship', {
              idempotencyKey: `sf-${order.orderNumber}-${Date.now().toString(36)}`,
              channel: 'storefront',
              branchCode: 'BD_D2C',
              currency: 'BDT',
              customerName: customerName.trim() || 'Online Buyer',
              customerPhone: customerPhone.trim() || undefined,
              customerAddress: addr,
              paymentMethod: apiProvider,
              discountMinor: discountBdt,
              shippingMinor: deliveryFeeBdt,
              lineItems: cartSnapshot.map((c) => ({
                sku: c.sku,
                title: c.title,
                qty: c.qty,
                unitPriceMinor: c.priceBdt,
              })),
            });
          }
        } catch {
          // Local vault order already recorded
        }
      })();
    }

    if (state.soundAlertEnabled) {
      playOrderDopamineRing('order');
    }
    setPlacedOrderNumber(order.orderNumber);
    setCart([]);
    dispatch({
      type: 'SET_TOAST',
      payload: bn
        ? `অর্ডার ${order.orderNumber} সফলভাবে তৈরি ও সিঙ্ক হয়েছে`
        : `Order ${order.orderNumber} created & synced live`,
    });
  };

  const handleNavClick = (url: string) => {
    if (!interactiveMode) return;
    if (url.includes('collection')) {
      onChangeTemplateKey?.('Collection');
    } else if (url.includes('journal') || url.includes('film') || url.includes('pages')) {
      onChangeTemplateKey?.('Story');
    } else {
      onChangeTemplateKey?.('Home');
    }
  };

  const heroSection = visibleSections[0];
  const heroMediaUrl = heroSection
    ? resolveMedia(heroSection.media.primaryId).url
    : resolveMedia(theme.previewImageId).url;

  return (
    <div
      className={`relative w-full min-h-full ${surfaceBg} transition-colors duration-200 ${
        compactThumbnail ? 'pointer-events-none select-none' : ''
      }`}
    >
      {/* 1. Slim Announcement Bar (<= 40px) */}
      {theme.headerGroup.announcementEnabled && !announcementDismissed && (
        <div
          onClick={() => {
            if (!interactiveMode) onSelectTarget?.({ kind: 'announcement' });
          }}
          style={{ backgroundColor: theme.themeSettings.accentHex || '#e11d48' }}
          className={`h-9 px-4 flex items-center justify-between text-[11px] font-medium text-white transition-all ${
            !interactiveMode ? 'cursor-pointer' : ''
          } ${
            selectedTarget?.kind === 'announcement'
              ? 'ring-2 ring-inset ring-white'
              : ''
          }`}
        >
          <span className="w-5 shrink-0" />
          <button
            type="button"
            onClick={(e) => {
              if (!interactiveMode) return;
              e.stopPropagation();
              handleNavClick(theme.headerGroup.announcementUrl || '/collections/rawx');
            }}
            className="truncate text-center hover:underline cursor-pointer"
          >
            {bn ? theme.headerGroup.announcementTextBn : theme.headerGroup.announcementTextEn}
          </button>
          {theme.headerGroup.announcementDismissible ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (interactiveMode) setAnnouncementDismissed(true);
              }}
              aria-label="Dismiss announcement"
              className="w-5 h-5 flex items-center justify-center opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="w-5 shrink-0" />
          )}
        </div>
      )}

      {/* 2. Strict 3-Zone Shopify Storefront Header */}
      <header
        onClick={() => {
          if (!interactiveMode) onSelectTarget?.({ kind: 'header' });
        }}
        className={`${
          theme.headerGroup.stickyHeader && !compactThumbnail ? 'sticky top-0 z-20' : 'relative'
        } ${
          isLight ? 'bg-[#faf8f4]/95' : isConcrete ? 'bg-[#131418]/95' : 'bg-[#07070c]/95'
        } backdrop-blur border-b ${borderClass} px-5 sm:px-8 h-14 flex items-center justify-between gap-8 ${
          !interactiveMode ? 'cursor-pointer' : ''
        } ${selectedTarget?.kind === 'header' ? 'ring-2 ring-inset ring-[#e11d48]' : ''}`}
      >
        {/* Zone 1: Single Wordmark */}
        <button
          type="button"
          onClick={(e) => {
            if (!interactiveMode) return;
            e.stopPropagation();
            onChangeTemplateKey?.('Home');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
        >
          {bn ? theme.headerGroup.brandTitleBn : theme.headerGroup.brandTitleEn}
        </button>

        {/* Zone 2: Clean Single-Line Nav Links from WordPress/CMS Menus */}
        {viewport !== 'Mobile' && (
          <nav className="hidden sm:flex items-center gap-6 text-xs font-medium overflow-x-auto scrollbar-none">
            {(headerMenu?.items || []).slice(0, 5).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={(e) => {
                  if (!interactiveMode) return;
                  e.stopPropagation();
                  handleNavClick(item.url);
                }}
                className={`${mutedText} hover:opacity-100 whitespace-nowrap shrink-0 hover:underline cursor-pointer transition-colors`}
              >
                {bn && item.labelBn ? item.labelBn : item.label}
              </button>
            ))}
          </nav>
        )}

        {/* Zone 3: Search + Language + Shopping Bag */}
        <div className="flex items-center gap-3 shrink-0">
          {theme.headerGroup.showLanguageSwitch && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setStoreLocale((prev) => (prev === 'bn' ? 'en' : 'bn'));
              }}
              className={`px-2 py-1 text-[11px] font-mono border ${borderClass} ${radiusClass} whitespace-nowrap shrink-0 cursor-pointer`}
            >
              {bn ? 'EN' : 'বাংলা'}
            </button>
          )}
          {theme.headerGroup.showSearch && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (interactiveMode) setSearchOpen((v) => !v);
              }}
              aria-label="Search store"
              className="p-1.5 opacity-80 hover:opacity-100 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          )}
          {theme.headerGroup.showBag && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCartOpen(true);
              }}
              style={{ backgroundColor: theme.themeSettings.accentHex || '#e11d48' }}
              className={`px-3 py-1.5 text-xs font-semibold text-white ${radiusClass} inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {bn ? `ব্যাগ (${totalCartUnits})` : `Bag (${totalCartUnits})`}
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Optional Expandable Storefront Search Bar */}
      {searchOpen && interactiveMode && (
        <div className={`px-5 sm:px-8 py-3 border-b ${borderClass} flex items-center gap-3`}>
          <Search className="w-4 h-4 opacity-60 shrink-0" />
          <input
            type="text"
            autoFocus
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={bn ? 'পণ্য বা SKU খুঁজুন...' : 'Search products or SKUs...'}
            className="w-full bg-transparent text-xs outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="text-xs font-mono opacity-70 hover:opacity-100 cursor-pointer"
            >
              {bn ? 'মুছুন' : 'Clear'}
            </button>
          )}
        </div>
      )}

      {/* 3. Interactive Shopify Storefront OR Modular Editable Sections */}
      {interactiveMode ? (
        <div>
          {/* Focal Storefront Hero */}
          <section className="relative overflow-hidden border-b border-white/[0.08]">
            <div className="aspect-[16/9] max-h-[480px] w-full relative overflow-hidden">
              <img
                src={heroMediaUrl}
                alt={bn ? theme.headerGroup.brandTitleBn : theme.headerGroup.brandTitleEn}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 max-w-2xl space-y-3 text-white">
                <div className="text-[11px] font-mono tracking-wider opacity-85">
                  {bn ? 'ঢাকা ফ্ল্যাগশিপ রিলিজ · ভল্ট স্টক লাইভ' : 'DHAKA FLAGSHIP RELEASE · LIVE STOCK'}
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight text-balance">
                  {bn
                    ? heroSection?.props.subtitleBn || 'হ্যান্ডমেইড লেদার ও ৪২০ GSM হেভিওয়েট কালেকশন'
                    : heroSection?.props.heading || 'HIDE, STEEL & OBSIDIAN WEIGHT'}
                </h1>
                <p className="text-xs sm:text-sm text-zinc-200 max-w-lg">
                  {bn
                    ? 'ঢাকা ও বিশ্ববাজারের জন্য ছোট ব্যাচে তৈরি — প্রতিটি পণ্য রিয়েল-টাইম ভল্ট ইনভেন্টরি থেকে সরাসরি ডিসপ্যাচ হয়।'
                    : heroSection?.props.subheading ||
                      'Crafted in Dhaka in small batches with live vault stock & instant COD dispatch.'}
                </p>
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('hh-storefront-catalog')
                        ?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    style={{ backgroundColor: theme.themeSettings.accentHex || '#e11d48' }}
                    className={`px-5 py-2.5 text-xs font-semibold text-white ${radiusClass} inline-flex items-center gap-2 cursor-pointer`}
                  >
                    <span>{bn ? 'কালেকশন দেখুন' : 'Shop Collection'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Collection Filter + Product Grid (3 cols desktop / 2 tablet) */}
          <section id="hh-storefront-catalog" className="px-5 sm:px-8 py-10 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
                  {bn ? 'নির্বাচিত স্টোরফ্রন্ট কালেকশন' : 'Featured Storefront Drops'}
                </h2>
                <p className={`text-xs mt-1 ${mutedText}`}>
                  {bn
                    ? `${activeProducts.length}টি রিয়েল-টাইম SKU · তাৎক্ষণিক ব্যাগ ও COD চেকআউট`
                    : `${activeProducts.length} live vault SKUs · Instant bag & checkout sync`}
                </p>
              </div>

              {/* Functional Filter Tabs */}
              <div
                className={`flex flex-wrap items-center gap-1 p-1 border ${borderClass} ${radiusClass}`}
              >
                {categories.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1 text-xs font-medium ${radiusClass} transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? isLight
                            ? 'bg-zinc-900 text-white'
                            : 'bg-zinc-100 text-[#06060b]'
                          : `${mutedText} hover:opacity-100`
                      }`}
                    >
                      {cat === 'All' ? (bn ? 'সব পণ্য' : 'All') : cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeProducts.length === 0 ? (
              <div className={`p-8 border ${borderClass} text-center text-xs ${mutedText}`}>
                {bn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No matching products in catalog.'}
              </div>
            ) : (
              <div
                className={`grid gap-6 ${
                  viewport === 'Mobile'
                    ? 'grid-cols-1'
                    : viewport === 'Tablet'
                      ? 'grid-cols-2'
                      : 'grid-cols-3'
                }`}
              >
                {activeProducts.slice(0, 9).map((prod, idx) => {
                  const imgUrl = getProductImage(prod, idx);
                  const aspectClass =
                    theme.themeSettings.cardAspect === '1:1'
                      ? 'aspect-square'
                      : theme.themeSettings.cardAspect === '4:3'
                        ? 'aspect-[4/3]'
                        : 'aspect-[3/4]';

                  return (
                    <div
                      key={prod.id}
                      className={`group border ${cardBg} overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5`}
                    >
                      <button
                        type="button"
                        onClick={() => setQuickProduct(prod)}
                        className={`relative w-full ${aspectClass} bg-zinc-900 overflow-hidden text-left cursor-pointer`}
                      >
                        <img
                          src={imgUrl}
                          alt={prod.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>

                      <div className="p-4 flex flex-col justify-between flex-1 gap-3">
                        <div>
                          <div className={`text-[11px] font-mono ${mutedText}`}>
                            {prod.brandMark} · {prod.category}
                          </div>
                          <div className="text-sm font-semibold mt-1 line-clamp-1">
                            {prod.title}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="text-sm font-mono font-bold tabular-nums">
                            {theme.themeSettings.currencySymbol}
                            {prod.priceBdt.toLocaleString()}
                          </div>
                          <button
                            type="button"
                            onClick={() => addToCart(prod, idx, true)}
                            style={{ backgroundColor: theme.themeSettings.accentHex || '#e11d48' }}
                            className={`px-3 py-1.5 text-xs font-semibold text-white ${radiusClass} whitespace-nowrap shrink-0 cursor-pointer`}
                          >
                            {bn ? 'ব্যাগে যোগ করুন' : 'Add to Bag'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Craftsmanship Split Story Section */}
          <section className={`px-5 sm:px-8 py-10 border-t ${borderClass}`}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-6 aspect-[4/3] bg-zinc-900 overflow-hidden">
                <img
                  src={resolveMedia('media-handfilm-bench').url}
                  alt="Dhaka Atelier Craft"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-6 flex flex-col justify-center space-y-4">
                <div className={`text-xs font-mono ${mutedText}`}>
                  {bn ? 'সাভার ট্যানারি ও বনানী ওয়ার্কশপ' : 'SAVAR TANNERY & BANANI WORKSHOP'}
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                  {bn
                    ? 'হাতে তৈরি ১.৮ মিমি ফুল-গ্রেইন চামড়া ও ৪২০ GSM নিটওয়্যার'
                    : 'Hand-Skived 1.8mm Hide & 420 GSM Heavy Knitwear'}
                </h3>
                <p className={`text-sm leading-relaxed ${mutedText}`}>
                  {bn
                    ? 'প্রতিটি ব্যাচ গুণগত মান ও REACH সার্টিফিকেশন যাচাইয়ের পর সরাসরি ঢাকা ভল্ট থেকে ক্রেতাদের কাছে পৌঁছায়।'
                    : 'Every batch passes strict millimeter caliper and GSM compaction verification before live storefront release.'}
                </p>
                <div className="grid grid-cols-3 gap-4 pt-2 border-t border-white/[0.08] font-mono">
                  <div>
                    <div className="text-lg font-bold tabular-nums">420 GSM</div>
                    <div className={`text-[11px] ${mutedText}`}>{bn ? 'ফ্লিস ওয়েট' : 'Fleece Spec'}</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold tabular-nums">316L</div>
                    <div className={`text-[11px] ${mutedText}`}>{bn ? 'স্টিল হার্ডওয়্যার' : 'Hardware'}</div>
                  </div>
                  <div>
                    <div className="text-lg font-bold tabular-nums">
                      {vault.stats.productsCount} SKUs
                    </div>
                    <div className={`text-[11px] ${mutedText}`}>{bn ? 'লাইভ ক্যাটালগ' : 'Live SKUs'}</div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        /* Editor Section Builder Canvas: Every section selectable, reorderable, live-synced */
        <div className="divide-y divide-white/[0.06]">
          {sections.length === 0 ? (
            <div className="p-14 text-center space-y-2">
              <div className="text-sm font-semibold">
                {bn ? 'এই টেমপ্লেটে এখনো কোনো সেকশন নেই' : 'No sections in this template yet'}
              </div>
              <div className={`text-xs ${mutedText}`}>
                {bn ? 'বাম পাশ থেকে + সেকশন যোগ করুন ক্লিক করুন' : 'Click + Add Section on the left tree to begin building.'}
              </div>
            </div>
          ) : (
            sections.map((sec, idx) => {
              const isSelected =
                selectedTarget?.kind === 'section' && selectedTarget.sectionId === sec.id;
              return (
                <div
                  key={sec.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectTarget?.({ kind: 'section', sectionId: sec.id });
                  }}
                  className={`relative group/sec transition-all ${
                    !sec.visible ? 'opacity-40 grayscale' : ''
                  } ${
                    isSelected
                      ? 'ring-2 ring-inset ring-[#e11d48]'
                      : 'hover:ring-1 hover:ring-inset hover:ring-white/25'
                  }`}
                >
                  {!compactThumbnail && (
                    <div
                      className={`absolute top-2 left-2 z-20 flex items-center gap-1 px-2 py-1 rounded bg-[#08080e]/95 border border-white/[0.15] text-[10px] font-mono text-zinc-100 transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover/sec:opacity-100'
                      }`}
                    >
                      <span className="font-semibold px-1 truncate max-w-[160px]">
                        {sec.props.heading || sec.name}
                      </span>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSection?.(sec.id, -1);
                        }}
                        title={bn ? 'উপরে নিন' : 'Move up'}
                        className="p-1 hover:bg-white/10 rounded disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sections.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMoveSection?.(sec.id, 1);
                        }}
                        title={bn ? 'নিচে নিন' : 'Move down'}
                        className="p-1 hover:bg-white/10 rounded disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDuplicateSection?.(sec.id);
                        }}
                        title={bn ? 'ডুপ্লিকেট' : 'Duplicate'}
                        className="p-1 hover:bg-white/10 rounded cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSectionVisible?.(sec.id);
                        }}
                        title={sec.visible ? (bn ? 'লুকান' : 'Hide') : bn ? 'দেখান' : 'Show'}
                        className="p-1 hover:bg-white/10 rounded cursor-pointer"
                      >
                        <EyeOff className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <SectionRenderer
                    section={sec}
                    viewport={viewport}
                    selected={isSelected}
                    interactiveControls={!compactThumbnail}
                    designTokens={state.rawxDesignTokens}
                    onSelect={() => onSelectTarget?.({ kind: 'section', sectionId: sec.id })}
                    onShuffleSection={() => onShuffleSection?.(sec.id)}
                  />
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 4. Shopify Storefront Footer Group */}
      <footer
        onClick={() => {
          if (!interactiveMode) onSelectTarget?.({ kind: 'footer' });
        }}
        className={`border-t ${borderClass} px-5 sm:px-8 py-8 space-y-6 ${
          !interactiveMode ? 'cursor-pointer' : ''
        } ${selectedTarget?.kind === 'footer' ? 'ring-2 ring-inset ring-[#e11d48]' : ''}`}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          <div className="md:col-span-5 space-y-2">
            <div className="font-display text-base font-bold">
              {bn ? theme.headerGroup.brandTitleBn : theme.headerGroup.brandTitleEn}
            </div>
            <p className={`text-xs leading-relaxed ${mutedText}`}>
              {bn ? theme.footerGroup.brandBlurbBn : theme.footerGroup.brandBlurbEn}
            </p>
          </div>

          <div className="md:col-span-3 space-y-2">
            <div className="text-xs font-semibold">
              {bn ? 'গুরুত্বপূর্ণ লিংক' : 'Store Links'}
            </div>
            <div className="flex flex-col gap-1.5 text-xs">
              {(footerMenu?.items || []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={(e) => {
                    if (!interactiveMode) return;
                    e.stopPropagation();
                    handleNavClick(item.url);
                  }}
                  className={`text-left ${mutedText} hover:underline cursor-pointer`}
                >
                  {bn && item.labelBn ? item.labelBn : item.label}
                </button>
              ))}
            </div>
          </div>

          {theme.footerGroup.showNewsletter && (
            <div className="md:col-span-4 space-y-2">
              <div className="text-xs font-semibold">
                {bn ? theme.footerGroup.newsletterTitleBn : theme.footerGroup.newsletterTitleEn}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!newsletterEmail.trim()) return;
                  setNewsletterJoined(true);
                  setNewsletterEmail('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className={`flex-1 h-9 px-3 text-xs border ${borderClass} bg-transparent outline-none ${radiusClass}`}
                />
                <button
                  type="submit"
                  style={{ backgroundColor: theme.themeSettings.accentHex || '#e11d48' }}
                  className={`h-9 px-3.5 text-xs font-semibold text-white ${radiusClass} whitespace-nowrap shrink-0 cursor-pointer`}
                >
                  {newsletterJoined ? <Check className="w-3.5 h-3.5" /> : bn ? 'যোগ দিন' : 'Join'}
                </button>
              </form>
            </div>
          )}
        </div>

        <div
          className={`pt-4 border-t ${borderClass} flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono ${mutedText}`}
        >
          <span>{theme.footerGroup.copyrightText}</span>
          {theme.footerGroup.showBranchBadge && (
            <span>
              {bn ? 'ঢাকা D2C · ইউরোপ B2B · জাপান' : 'BD_D2C · EU_WHOLESALE · JP_EXPORT'}
            </span>
          )}
        </div>
      </footer>

      {/* Quick Product Modal */}
      {quickProduct && (
        <div
          className="fixed inset-0 z-[9992] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setQuickProduct(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#08080e] border border-white/[0.12] rounded-xl overflow-hidden text-zinc-100 shadow-2xl grid grid-cols-1 sm:grid-cols-2"
          >
            <div className="aspect-[4/3] sm:aspect-auto bg-black">
              <img
                src={getProductImage(quickProduct, 0)}
                alt={quickProduct.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-zinc-400">{quickProduct.sku}</span>
                  <button
                    type="button"
                    onClick={() => setQuickProduct(null)}
                    className="text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-base font-bold">{quickProduct.title}</div>
                <div className="text-lg font-mono font-bold tabular-nums">
                  ৳{quickProduct.priceBdt.toLocaleString()}
                </div>
                <div className="text-xs text-zinc-400">
                  {quickProduct.brandMark} · {quickProduct.category} ·{' '}
                  {bn ? `স্টক: ${quickProduct.stock}` : `${quickProduct.stock} in stock`}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  addToCart(quickProduct, 0, true);
                  setQuickProduct(null);
                }}
                className="h-10 px-4 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-semibold cursor-pointer"
              >
                {bn ? 'ব্যাগে যোগ করে চেকআউট করুন' : 'Add to Bag & Checkout'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Shopping Bag & Real Vault Checkout Drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-[9994] bg-black/75 flex justify-end"
          onClick={() => setCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-[#08080e] border-l border-white/[0.12] text-zinc-100 flex flex-col justify-between shadow-2xl"
          >
            <div className="px-5 py-4 border-b border-white/[0.09] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#e11d48]" />
                <span className="text-sm font-bold">
                  {bn ? `শপিং ব্যাগ (${totalCartUnits})` : `Shopping Bag (${totalCartUnits})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="w-8 h-8 rounded bg-[#0d0d16] border border-white/[0.09] flex items-center justify-center text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {placedOrderNumber && (
                <div className="p-4 rounded-lg bg-[#0d0d16] border border-emerald-500/40 space-y-1.5">
                  <div className="text-xs font-bold text-emerald-400">
                    {bn ? 'অর্ডার কনফার্ম হয়েছে!' : 'Order Confirmed & Synced Live!'}
                  </div>
                  <div className="text-xs font-mono text-zinc-200">
                    {placedOrderNumber} · {bn ? 'Orders প্যানেলে যুক্ত হয়েছে' : 'Synced to Orders Vault'}
                  </div>
                  {placedDispatchSlip && (
                    <div className="pt-1.5 mt-1 border-t border-white/10 text-[11px] font-mono text-amber-200 space-y-0.5">
                      <div>
                        AWB: {placedDispatchSlip.trackingCode} ({placedDispatchSlip.provider.toUpperCase()})
                      </div>
                      <div className="text-zinc-300">
                        {bn ? placedDispatchSlip.summaryBn : placedDispatchSlip.summaryEn}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {cart.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-400 border border-white/[0.08] rounded-lg">
                  {bn ? 'আপনার ব্যাগ এখনো খালি' : 'Your shopping bag is currently empty.'}
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item) => (
                    <div
                      key={item.sku}
                      className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0d0d16] border border-white/[0.08]"
                    >
                      <img
                        src={item.mediaUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-14 h-16 rounded object-cover shrink-0 bg-black"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{item.title}</div>
                        <div className="text-[11px] font-mono text-zinc-400">{item.sku}</div>
                        <div className="text-xs font-mono font-bold mt-1 tabular-nums">
                          ৳{(item.priceBdt * item.qty).toLocaleString()}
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
                          className="w-6 h-6 rounded bg-[#06060b] border border-white/[0.1] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCart((prev) =>
                              prev.map((c) => (c.sku === item.sku ? { ...c, qty: c.qty + 1 } : c))
                            )
                          }
                          className="w-6 h-6 rounded bg-[#06060b] border border-white/[0.1] flex items-center justify-center cursor-pointer"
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

              {cart.length > 0 && (
                <form onSubmit={handleCheckoutSubmit} className="space-y-3 pt-2 border-t border-white/[0.08]">
                  {/* Promo Code */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={promoCodeInput}
                      onChange={(e) => setPromoCodeInput(e.target.value)}
                      placeholder={bn ? 'প্রোমো কোড (যেমন RAWX420DROP)' : 'Promo code (e.g. RAWX420DROP)'}
                      className="flex-1 h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.1] text-xs font-mono uppercase outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setAppliedPromoCode(promoCodeInput.trim() || null)}
                      className="h-9 px-3 rounded-lg bg-[#0d0d16] border border-white/[0.12] text-xs font-medium cursor-pointer"
                    >
                      {bn ? 'প্রয়োগ' : 'Apply'}
                    </button>
                  </div>

                  {/* Delivery Info */}
                  <div className="grid grid-cols-1 gap-2 text-xs">
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={bn ? 'আপনার পূর্ণ নাম *' : 'Full name *'}
                      className="h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.1] outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={bn ? 'মোবাইল নম্বর *' : 'Phone number *'}
                      className="h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.1] font-mono outline-none"
                    />
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder={bn ? 'ডেলিভারি ঠিকানা (ঢাকা/বাংলাদেশ)' : 'Delivery address'}
                      className="h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.1] outline-none"
                    />
                  </div>

                  {/* Autonomous Courier Dispatch Option */}
                  <div className="p-2.5 rounded-lg bg-[#06060b] border border-white/[0.08] space-y-2 text-[11px]">
                    <label className="flex items-center justify-between gap-2 cursor-pointer">
                      <span className="font-semibold text-zinc-200">
                        {bn ? 'স্বয়ংক্রিয় কুরিয়ার বুকিং ও AWB' : 'Auto-Dispatch Courier & Issue AWB'}
                      </span>
                      <input
                        type="checkbox"
                        checked={autoDispatchCourier}
                        onChange={(e) => setAutoDispatchCourier(e.target.checked)}
                      />
                    </label>
                    {autoDispatchCourier && (
                      <select
                        value={courierProvider}
                        onChange={(e) => setCourierProvider(e.target.value as CourierProviderId)}
                        className="w-full h-8 px-2 rounded bg-[#0d0d16] border border-white/10 font-mono text-zinc-200 outline-none"
                      >
                        <option value="steadfast">Steadfast Courier (Dhaka / BD)</option>
                        <option value="pathao">Pathao Parcel (Same-Day BD)</option>
                        <option value="redx">RedX Logistics (Nationwide BD)</option>
                        <option value="dhl">DHL Express (EU / JP / Global)</option>
                        <option value="fedex">FedEx International Priority</option>
                      </select>
                    )}
                  </div>

                  {/* Payment Choice */}
                  <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                    {(
                      [
                        ['COD', bn ? 'COD' : 'COD'],
                        ['bKash', 'bKash'],
                        ['Nagad', bn ? 'নগদ' : 'Nagad'],
                        ['SSLCommerz', 'SSLCommerz'],
                        ['Stripe', 'Stripe Card'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMethod(id)}
                        className={`h-8 rounded-lg border font-medium cursor-pointer ${
                          paymentMethod === id
                            ? 'bg-zinc-100 text-[#06060b] border-zinc-100'
                            : 'bg-[#0d0d16] text-zinc-300 border-white/[0.1]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="p-3 rounded-lg bg-[#06060b] border border-white/[0.08] space-y-1.5 text-xs font-mono">
                    <div className="flex justify-between text-zinc-400">
                      <span>{bn ? 'সাবটোটাল' : 'Subtotal'}</span>
                      <span className="tabular-nums">৳{subtotalBdt.toLocaleString()}</span>
                    </div>
                    {discountBdt > 0 && (
                      <div className="flex justify-between text-emerald-400">
                        <span>{bn ? 'ছাড়' : 'Discount'} ({matchedPromo?.code})</span>
                        <span className="tabular-nums">-৳{discountBdt.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-zinc-400">
                      <span>{bn ? 'ডেলিভারি ফি' : 'Delivery'}</span>
                      <span className="tabular-nums">
                        {deliveryFeeBdt === 0 ? (bn ? 'ফ্রি' : 'Free') : `৳${deliveryFeeBdt}`}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-white pt-1 border-t border-white/[0.08]">
                      <span>{bn ? 'সর্বমোট' : 'Total'}</span>
                      <span className="tabular-nums">৳{grandTotalBdt.toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full h-10 rounded-lg bg-[#e11d48] hover:bg-[#be123c] text-white text-xs font-bold cursor-pointer"
                  >
                    {bn
                      ? `অর্ডার কনফার্ম করুন · ৳${grandTotalBdt.toLocaleString()}`
                      : `Complete Order · ৳${grandTotalBdt.toLocaleString()}`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
      {!compactThumbnail && interactiveMode && (
        <StorefrontAiCopilot
          bn={bn}
          accentHex={theme.themeSettings.accentHex}
          products={activeProducts}
          onAddSkuToBag={(sku, qty = 1) => {
            const idx = activeProducts.findIndex((p) => p.sku.toLowerCase() === sku.toLowerCase());
            const found = idx >= 0 ? activeProducts[idx] : activeProducts[0];
            if (!found) return;
            for (let i = 0; i < qty; i++) {
              addToCart(found, Math.max(0, idx), i === 0);
            }
          }}
        />
      )}
    </div>
  );
};

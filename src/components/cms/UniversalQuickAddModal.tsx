import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { saveCmsRecord, useCmsGateway } from '../../engine/cmsSyncGateway';
import {
  addVaultCustomer,
  addVaultProduct,
  addVaultSupplier,
  createVaultOrder,
  useRealDataVault,
} from '../../engine/realDataVault';
import { useBuilderStore } from '../../store/builderStore';
import { BranchId } from '../../types/builder';
import {
  CmsCollectionRecord,
  CmsPageRecord,
  CmsPostRecord,
  CmsPriceRuleRecord,
  QuickAddEntityKind,
} from '../../types/cms';
import { ScaleCustomerSegment } from '../../types/scaleEnterprise';

export type { QuickAddEntityKind };

interface UniversalQuickAddModalProps {
  open: boolean;
  onClose: () => void;
  defaultEntity?: QuickAddEntityKind;
}

const ENTITY_TABS: { id: QuickAddEntityKind; en: string; bn: string }[] = [
  { id: 'order', en: 'Order', bn: 'অর্ডার' },
  { id: 'product', en: 'Product', bn: 'পণ্য' },
  { id: 'customer', en: 'Customer', bn: 'গ্রাহক' },
  { id: 'supplier', en: 'Supplier', bn: 'সাপ্লায়ার' },
  { id: 'page', en: 'Page', bn: 'পেজ' },
  { id: 'post', en: 'Post', bn: 'পোস্ট' },
  { id: 'collection', en: 'Collection', bn: 'কালেকশন' },
  { id: 'price_rule', en: 'Price Rule', bn: 'মূল্য নীতি' },
];

export const UniversalQuickAddModal: React.FC<UniversalQuickAddModalProps> = ({
  open,
  onClose,
  defaultEntity = 'order',
}) => {
  const { state, dispatch } = useBuilderStore();
  const vault = useRealDataVault();
  const cms = useCmsGateway();
  const bn = state.locale === 'bn';

  const [kind, setKind] = useState<QuickAddEntityKind>(defaultEntity);

  // Order fields
  const firstSku = vault.products[0]?.sku || 'RAWX-TEE-420';
  const [ordCustomerName, setOrdCustomerName] = useState('');
  const [ordCustomerEmail, setOrdCustomerEmail] = useState('');
  const [ordSku, setOrdSku] = useState(firstSku);
  const [ordQty, setOrdQty] = useState(1);
  const [ordUnitPrice, setOrdUnitPrice] = useState(vault.products[0]?.priceBdt || 1850);
  const [ordBranch, setOrdBranch] = useState<Exclude<BranchId, 'ALL'>>('BD_D2C');
  const [ordStatus, setOrdStatus] = useState('Paid');

  // Product fields
  const [prdSku, setPrdSku] = useState('');
  const [prdTitle, setPrdTitle] = useState('');
  const [prdCategory, setPrdCategory] = useState('Tee');
  const [prdPrice, setPrdPrice] = useState(1850);
  const [prdStock, setPrdStock] = useState(60);
  const [prdBrand, setPrdBrand] = useState<'HANDS & HEAD' | 'RAWx'>('RAWx');
  const [prdBranch, setPrdBranch] = useState<Exclude<BranchId, 'ALL'>>('BD_D2C');

  // Customer fields
  const [cusName, setCusName] = useState('');
  const [cusEmail, setCusEmail] = useState('');
  const [cusPhone, setCusPhone] = useState('');
  const [cusAddressLine1, setCusAddressLine1] = useState('');
  const [cusSegment, setCusSegment] = useState<ScaleCustomerSegment>('VIP');
  const [cusCity, setCusCity] = useState('Dhaka');
  const [cusCountry, setCusCountry] = useState('Bangladesh');

  // Supplier fields
  const [supName, setSupName] = useState('');
  const [supDivision, setSupDivision] = useState('Apparel & Knitwear');
  const [supDistrict, setSupDistrict] = useState('Dhaka');
  const [supCountry, setSupCountry] = useState('Bangladesh');
  const [supMoq, setSupMoq] = useState('150');
  const [supLeadDays, setSupLeadDays] = useState('14');

  // Page fields
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageStatus, setPageStatus] = useState<'published' | 'draft'>('published');
  const [pageBody, setPageBody] = useState('');

  // Post fields
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postCategory, setPostCategory] = useState('Atelier Dispatch');
  const [postStatus, setPostStatus] = useState<'published' | 'draft'>('published');
  const [postExcerpt, setPostExcerpt] = useState('');

  // Collection fields
  const [colTitle, setColTitle] = useState('');
  const [colMode, setColMode] = useState<'manual' | 'automated'>('automated');
  const [colTag, setColTag] = useState('RAWx');
  const [colBranch, setColBranch] = useState<BranchId>('ALL');

  // Price Rule fields
  const [ruleCode, setRuleCode] = useState('');
  const [ruleTitle, setRuleTitle] = useState('');
  const [ruleKind, setRuleKind] = useState<CmsPriceRuleRecord['ruleKind']>('promo_code');
  const [discountType, setDiscountType] = useState<CmsPriceRuleRecord['discountType']>('percentage');
  const [ruleValue, setRuleValue] = useState(15);
  const [ruleBranch, setRuleBranch] = useState<BranchId>('ALL');
  const [ruleMinMoq, setRuleMinMoq] = useState(1);

  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setKind(defaultEntity);
    }
  }, [open, defaultEntity]);

  useEffect(() => {
    const matched = vault.products.find((p) => p.sku === ordSku);
    if (matched) {
      setOrdUnitPrice(matched.priceBdt);
    }
  }, [ordSku, vault.products]);

  if (!open) return null;

  const slugify = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `entry-${Date.now().toString(36)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const ts = new Date().toISOString();

    try {
      if (kind === 'order') {
        const order = createVaultOrder({
          customerName: ordCustomerName.trim() || 'Direct Client',
          customerEmail: ordCustomerEmail.trim() || null,
          sku: ordSku.trim() || firstSku,
          qty: Math.max(1, Number(ordQty) || 1),
          unitPriceBdt: Math.max(0, Number(ordUnitPrice) || 0),
          branchId: ordBranch,
          status: ordStatus,
          channel: 'Universal CMS',
        });
        dispatch({
          type: 'SET_TOAST',
          payload: bn
            ? `অর্ডার ${order.orderNumber} সব মডিউলে সিঙ্ক হয়েছে`
            : `Order ${order.orderNumber} synced across store`,
        });
        setOrdCustomerName('');
        setOrdCustomerEmail('');
      } else if (kind === 'product') {
        if (!prdSku.trim() || !prdTitle.trim()) return;
        const created = addVaultProduct({
          sku: prdSku.trim().toUpperCase(),
          title: prdTitle.trim(),
          collection: prdBrand === 'RAWx' ? 'RAWx Drop' : 'Atelier Core',
          category: prdCategory,
          brandMark: prdBrand,
          branchId: prdBranch,
          specLabel: null,
          gsmOrMm: null,
          hardwareGrade: null,
          moq: null,
          leadTimeDays: null,
          priceBdt: Math.max(0, Number(prdPrice) || 0),
          fobUsd: null,
          stock: Math.max(0, Number(prdStock) || 0),
          supplierId: null,
          mediaUrl: null,
        });
        dispatch({
          type: 'SET_TOAST',
          payload: bn ? `${created.sku} যুক্ত ও সিঙ্ক হয়েছে` : `${created.sku} added & synced`,
        });
        setPrdSku('');
        setPrdTitle('');
      } else if (kind === 'customer') {
        if (!cusName.trim()) return;
        const created = addVaultCustomer({
          name: cusName.trim(),
          email: cusEmail.trim(),
          phone: cusPhone.trim(),
          addressLine1: cusAddressLine1.trim(),
          segment: cusSegment,
          city: cusCity.trim(),
          country: cusCountry.trim(),
        });
        const subtleCid = `#${String(created.numericIndex ?? 1).padStart(2, '0')}`;
        dispatch({
          type: 'SET_TOAST',
          payload: bn
            ? `${created.name} (${subtleCid}) যুক্ত ও সিঙ্ক হয়েছে`
            : `${created.name} (${subtleCid}) added & synced`,
        });
        setCusName('');
        setCusEmail('');
        setCusPhone('');
        setCusAddressLine1('');
      } else if (kind === 'supplier') {
        if (!supName.trim()) return;
        const created = addVaultSupplier({
          name: supName.trim(),
          division: supDivision.trim(),
          district: supDistrict.trim(),
          country: supCountry.trim(),
          moq: supMoq ? Number(supMoq) : null,
          leadTimeDays: supLeadDays ? Number(supLeadDays) : null,
        });
        dispatch({
          type: 'SET_TOAST',
          payload: bn
            ? `${created.name} (#${String(created.numericIndex).padStart(2, '0')}) সিঙ্ক হয়েছে`
            : `Supplier #${String(created.numericIndex).padStart(2, '0')} synced`,
        });
        setSupName('');
      } else if (kind === 'page') {
        if (!pageTitle.trim()) return;
        const slug = pageSlug.trim() || `/pages/${slugify(pageTitle)}`;
        const record: CmsPageRecord = {
          id: `pg-${Date.now().toString(36)}`,
          title: pageTitle.trim(),
          slug: slug.startsWith('/') ? slug : `/${slug}`,
          body: pageBody.trim() || pageTitle.trim(),
          template: 'Home',
          status: pageStatus,
          seoTitle: `${pageTitle.trim()} — HANDS & HEAD`,
          seoDescription: pageBody.trim() || pageTitle.trim(),
          createdAt: ts,
          updatedAt: ts,
        };
        await saveCmsRecord('cms_pages', record, 'create');
        dispatch({
          type: 'SET_TOAST',
          payload: bn ? `পেজ "${record.title}" সিঙ্ক হয়েছে` : `Page "${record.title}" synced`,
        });
        setPageTitle('');
        setPageSlug('');
        setPageBody('');
      } else if (kind === 'post') {
        if (!postTitle.trim()) return;
        const slug = postSlug.trim() || `/journal/${slugify(postTitle)}`;
        const record: CmsPostRecord = {
          id: `post-${Date.now().toString(36)}`,
          title: postTitle.trim(),
          slug: slug.startsWith('/') ? slug : `/${slug}`,
          excerpt: postExcerpt.trim() || postTitle.trim(),
          body: postExcerpt.trim() || postTitle.trim(),
          category: postCategory.trim() || 'Journal',
          tags: [postCategory.trim() || 'Journal'],
          status: postStatus,
          seoTitle: `${postTitle.trim()} — HANDS & HEAD`,
          seoDescription: postExcerpt.trim() || postTitle.trim(),
          createdAt: ts,
          updatedAt: ts,
        };
        await saveCmsRecord('cms_posts', record, 'create');
        dispatch({
          type: 'SET_TOAST',
          payload: bn ? `পোস্ট "${record.title}" সিঙ্ক হয়েছে` : `Post "${record.title}" synced`,
        });
        setPostTitle('');
        setPostSlug('');
        setPostExcerpt('');
      } else if (kind === 'collection') {
        if (!colTitle.trim()) return;
        const record: CmsCollectionRecord = {
          id: `col-${Date.now().toString(36)}`,
          title: colTitle.trim(),
          handle: slugify(colTitle),
          mode: colMode,
          ruleTag: colTag.trim() || undefined,
          productIds: [],
          branchId: colBranch,
          status: 'active',
          createdAt: ts,
          updatedAt: ts,
        };
        await saveCmsRecord('collections', record, 'create');
        dispatch({
          type: 'SET_TOAST',
          payload: bn ? `কালেকশন "${record.title}" সিঙ্ক হয়েছে` : `Collection "${record.title}" synced`,
        });
        setColTitle('');
      } else if (kind === 'price_rule') {
        if (!ruleCode.trim() || !ruleTitle.trim()) return;
        const record: CmsPriceRuleRecord = {
          id: `rule-${Date.now().toString(36)}`,
          code: ruleCode.trim().toUpperCase(),
          title: ruleTitle.trim(),
          ruleKind,
          discountType,
          discountValue: Math.max(0, Number(ruleValue) || 0),
          minMoq: Math.max(1, Number(ruleMinMoq) || 1),
          branchScope: ruleBranch,
          active: true,
          redemptions: 0,
          createdAt: ts,
          updatedAt: ts,
        };
        await saveCmsRecord('price_rules', record, 'create');
        dispatch({
          type: 'SET_TOAST',
          payload: bn ? `রুল ${record.code} সিঙ্ক হয়েছে` : `Price rule ${record.code} synced`,
        });
        setRuleCode('');
        setRuleTitle('');
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9990] bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#08080e] border border-white/[0.12] rounded-xl shadow-2xl overflow-hidden text-zinc-100"
      >
        <div className="px-4 py-3 border-b border-white/[0.08] bg-[#06060b] flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-zinc-100">
              {bn ? 'ইউনিভার্সাল কুইক-অ্যাড (+ নতুন এন্ট্রি)' : 'Universal Quick-Add'}
            </div>
            <div className="text-[11px] font-mono text-zinc-500">
              {cms.syncState === 'synced'
                ? 'Cloud Firestore + Revisions Armed'
                : 'Local Vault + Auto Revision Snapshot'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Add"
            className="w-8 h-8 rounded-lg bg-[#0d0d16] border border-white/[0.09] text-zinc-400 hover:text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#06060b] flex flex-wrap gap-1.5">
          {ENTITY_TABS.map((tab) => {
            const active = kind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKind(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-zinc-100 text-[#06060b]'
                    : 'bg-[#0d0d16] text-zinc-400 hover:text-zinc-100 border border-white/[0.08]'
                }`}
              >
                {bn ? tab.bn : tab.en}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3 text-xs">
          {kind === 'order' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'গ্রাহকের নাম' : 'Customer Name'}
                </label>
                <input
                  type="text"
                  required
                  value={ordCustomerName}
                  onChange={(e) => setOrdCustomerName(e.target.value)}
                  placeholder="Ayesha Siddiqa / Atelier Buyer"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'গ্রাহক ইমেইল (ঐচ্ছিক)' : 'Customer Email (optional)'}
                </label>
                <input
                  type="email"
                  value={ordCustomerEmail}
                  onChange={(e) => setOrdCustomerEmail(e.target.value)}
                  placeholder="client@domain.com"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">SKU</label>
                <select
                  value={ordSku}
                  onChange={(e) => setOrdSku(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                >
                  {vault.products.slice(0, 60).map((p) => (
                    <option key={p.id} value={p.sku}>
                      {p.sku} · ৳{p.priceBdt} ({p.stock})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                    {bn ? 'পরিমাণ' : 'Qty'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={ordQty}
                    onChange={(e) => setOrdQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                    {bn ? 'দাম (BDT)' : 'Unit BDT'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ordUnitPrice}
                    onChange={(e) => setOrdUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'শাখা' : 'Branch'}
                </label>
                <select
                  value={ordBranch}
                  onChange={(e) => setOrdBranch(e.target.value as Exclude<BranchId, 'ALL'>)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="BD_D2C">BD_D2C (Dhaka)</option>
                  <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                  <option value="JP_EXPORT">JAPAN_EXPORT</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'অবস্থা' : 'Status'}
                </label>
                <select
                  value={ordStatus}
                  onChange={(e) => setOrdStatus(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Production">Production</option>
                  <option value="Shipped">Shipped</option>
                </select>
              </div>
            </div>
          )}

          {kind === 'product' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">SKU *</label>
                <input
                  type="text"
                  required
                  value={prdSku}
                  onChange={(e) => setPrdSku(e.target.value)}
                  placeholder="RAWX-HD-440"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'পণ্যের নাম *' : 'Product Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={prdTitle}
                  onChange={(e) => setPrdTitle(e.target.value)}
                  placeholder="440 GSM Charcoal Hoodie"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'ক্যাটাগরি' : 'Category'}
                </label>
                <input
                  type="text"
                  value={prdCategory}
                  onChange={(e) => setPrdCategory(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                    {bn ? 'দাম (BDT)' : 'Price BDT'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={prdPrice}
                    onChange={(e) => setPrdPrice(Number(e.target.value) || 0)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                    {bn ? 'স্টক' : 'Stock'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={prdStock}
                    onChange={(e) => setPrdStock(Number(e.target.value) || 0)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Brand</label>
                <select
                  value={prdBrand}
                  onChange={(e) => setPrdBrand(e.target.value as 'HANDS & HEAD' | 'RAWx')}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="RAWx">RAWx</option>
                  <option value="HANDS & HEAD">HANDS &amp; HEAD</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Branch</label>
                <select
                  value={prdBranch}
                  onChange={(e) => setPrdBranch(e.target.value as Exclude<BranchId, 'ALL'>)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="BD_D2C">BD_D2C</option>
                  <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                  <option value="JP_EXPORT">JAPAN_EXPORT</option>
                </select>
              </div>
            </div>
          )}

          {kind === 'customer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'নাম *' : 'Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={cusName}
                  onChange={(e) => setCusName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Email</label>
                <input
                  type="email"
                  value={cusEmail}
                  onChange={(e) => setCusEmail(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Phone</label>
                <input
                  type="text"
                  value={cusPhone}
                  onChange={(e) => setCusPhone(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Segment</label>
                <select
                  value={cusSegment}
                  onChange={(e) => setCusSegment(e.target.value as ScaleCustomerSegment)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="VIP">VIP</option>
                  <option value="B2B Export">B2B Export</option>
                  <option value="Retail">Retail</option>
                  <option value="Repeat 5+ Orders">Repeat 5+ Orders</option>
                  <option value="RAWx Street">RAWx Street</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'ঠিকানা' : 'Address'}
                </label>
                <input
                  type="text"
                  value={cusAddressLine1}
                  onChange={(e) => setCusAddressLine1(e.target.value)}
                  placeholder={bn ? 'বাসা, রোড, এলাকা' : 'House, Road, Area'}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">City</label>
                <input
                  type="text"
                  value={cusCity}
                  onChange={(e) => setCusCity(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Country</label>
                <input
                  type="text"
                  value={cusCountry}
                  onChange={(e) => setCusCountry(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
            </div>
          )}

          {kind === 'supplier' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  {bn ? 'সাপ্লায়ারের নাম *' : 'Supplier Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Division</label>
                <input
                  type="text"
                  value={supDivision}
                  onChange={(e) => setSupDivision(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">District</label>
                <input
                  type="text"
                  value={supDistrict}
                  onChange={(e) => setSupDistrict(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Country</label>
                <input
                  type="text"
                  value={supCountry}
                  onChange={(e) => setSupCountry(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">MOQ</label>
                <input
                  type="number"
                  value={supMoq}
                  onChange={(e) => setSupMoq(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  Lead Time (Days)
                </label>
                <input
                  type="number"
                  value={supLeadDays}
                  onChange={(e) => setSupLeadDays(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                />
              </div>
            </div>
          )}

          {kind === 'page' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Title *</label>
                  <input
                    type="text"
                    required
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="Sourcing Standards"
                    className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Slug</label>
                  <input
                    type="text"
                    value={pageSlug}
                    onChange={(e) => setPageSlug(e.target.value)}
                    placeholder="/pages/sourcing-standards"
                    className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Status</label>
                <select
                  value={pageStatus}
                  onChange={(e) => setPageStatus(e.target.value as 'published' | 'draft')}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Content</label>
                <textarea
                  rows={3}
                  value={pageBody}
                  onChange={(e) => setPageBody(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
            </div>
          )}

          {kind === 'post' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                    Post Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="AW26 Tanning Audit"
                    className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Slug</label>
                  <input
                    type="text"
                    value={postSlug}
                    onChange={(e) => setPostSlug(e.target.value)}
                    placeholder="/journal/aw26-tanning-audit"
                    className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Category</label>
                  <input
                    type="text"
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Status</label>
                  <select
                    value={postStatus}
                    onChange={(e) => setPostStatus(e.target.value as 'published' | 'draft')}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Excerpt</label>
                <textarea
                  rows={2}
                  value={postExcerpt}
                  onChange={(e) => setPostExcerpt(e.target.value)}
                  className="w-full p-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
            </div>
          )}

          {kind === 'collection' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  Collection Title *
                </label>
                <input
                  type="text"
                  required
                  value={colTitle}
                  onChange={(e) => setColTitle(e.target.value)}
                  placeholder="Dhaka Archive Capsule"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Mode</label>
                <select
                  value={colMode}
                  onChange={(e) => setColMode(e.target.value as 'manual' | 'automated')}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="automated">Automated (Rule/Tag)</option>
                  <option value="manual">Manual SKU Pick</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">
                  Rule Tag / Category Match
                </label>
                <input
                  type="text"
                  value={colTag}
                  onChange={(e) => setColTag(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Branch</label>
                <select
                  value={colBranch}
                  onChange={(e) => setColBranch(e.target.value as BranchId)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="ALL">ALL</option>
                  <option value="BD_D2C">BD_D2C</option>
                  <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                  <option value="JP_EXPORT">JAPAN_EXPORT</option>
                </select>
              </div>
            </div>
          )}

          {kind === 'price_rule' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Code *</label>
                <input
                  type="text"
                  required
                  value={ruleCode}
                  onChange={(e) => setRuleCode(e.target.value)}
                  placeholder="B2B15"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono uppercase outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Title *</label>
                <input
                  type="text"
                  required
                  value={ruleTitle}
                  onChange={(e) => setRuleTitle(e.target.value)}
                  placeholder="B2B 15% Tiered Wholesale"
                  className="w-full h-9 px-3 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Rule Scope</label>
                <select
                  value={ruleKind}
                  onChange={(e) => setRuleKind(e.target.value as CmsPriceRuleRecord['ruleKind'])}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="promo_code">Promo Code</option>
                  <option value="b2b_tier">B2B Tier</option>
                  <option value="moq_discount">MOQ Tier Discount</option>
                  <option value="market_markup">Market Adjustment</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Type</label>
                  <select
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as CmsPriceRuleRecord['discountType'])
                    }
                    className="w-full h-9 px-2 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                  >
                    <option value="percentage">%</option>
                    <option value="fixed_bdt">BDT</option>
                    <option value="fixed_usd">USD</option>
                  </select>
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Value</label>
                  <input
                    type="number"
                    min={0}
                    value={ruleValue}
                    onChange={(e) => setRuleValue(Number(e.target.value) || 0)}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] text-zinc-500 mb-1">Min MOQ</label>
                  <input
                    type="number"
                    min={1}
                    value={ruleMinMoq}
                    onChange={(e) => setRuleMinMoq(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 font-mono outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-mono text-[10px] text-zinc-500 mb-1">Branch</label>
                <select
                  value={ruleBranch}
                  onChange={(e) => setRuleBranch(e.target.value as BranchId)}
                  className="w-full h-9 px-2.5 rounded-lg bg-[#06060b] border border-white/[0.10] text-zinc-100 outline-none"
                >
                  <option value="ALL">ALL</option>
                  <option value="BD_D2C">BD_D2C</option>
                  <option value="EU_WHOLESALE">GLOBAL_B2B</option>
                  <option value="JP_EXPORT">JAPAN_EXPORT</option>
                </select>
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.08] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded-lg bg-[#0d0d16] border border-white/[0.09] text-xs font-medium text-zinc-300 hover:text-white cursor-pointer"
            >
              {bn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="h-9 px-4 rounded-lg bg-zinc-100 hover:bg-white text-[#06060b] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{busy ? (bn ? 'সিঙ্ক হচ্ছে...' : 'Saving...') : bn ? 'যুক্ত ও সিঙ্ক করুন' : 'Create & Sync'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Play,
  Sparkles,
  Plus,
  Building2,
  MapPin,
  Users,
  CheckCircle2,
  X,
  MessageCircle,
  ExternalLink,
  Code2,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { CustomersSubTab } from '../shopifyCockpitConfig';
import { AdminPersistedState, B2BCompanyRecord } from '../adminStateStore';
import { CustomerRecord } from '../../../lib/persistence';
import { CockpitCustomersView } from './CockpitCustomersView';

export interface ShopifyCustomersWorkspaceProps {
  subTab: CustomersSubTab;
  onChangeSubTab: (t: CustomersSubTab) => void;
  customers: CustomerRecord[];
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onOpenLegacyB2B: () => void;
}

interface NormalizedCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  orders: number;
  amountSpent: number;
  tier: string;
  emailSubscribed: boolean;
  lastOrderAt: string;
  tags: string[];
}

const SHOPIFYQL_PRESETS = [
  {
    label: 'VIP Patrons (৳10k+)',
    query:
      'FROM customers SHOW customer_name, city, country, orders, amount_spent WHERE amount_spent >= 10000 ORDER BY amount_spent DESC LIMIT 50',
  },
  {
    label: 'Repeat Buyers (2+ orders)',
    query:
      'FROM customers SHOW customer_name, city, orders, amount_spent WHERE orders >= 2 ORDER BY orders DESC LIMIT 50',
  },
  {
    label: 'Dhaka Local Cohort',
    query:
      "FROM customers SHOW customer_name, phone, orders, amount_spent WHERE city = 'Dhaka' ORDER BY amount_spent DESC LIMIT 50",
  },
  {
    label: 'EU & Global Export',
    query:
      "FROM customers SHOW customer_name, country, orders, amount_spent WHERE country != 'Bangladesh' ORDER BY amount_spent DESC LIMIT 50",
  },
];

const FALLBACK_CUSTOMERS: NormalizedCustomer[] = [
  {
    id: 'cust-101',
    name: 'Arefin Rahman',
    email: 'arefin@dhakaatelier.bd',
    phone: '+880 1711-249100',
    city: 'Dhaka',
    country: 'Bangladesh',
    orders: 7,
    amountSpent: 34200,
    tier: 'VIP',
    emailSubscribed: true,
    lastOrderAt: '2 days ago',
    tags: ['VIP', 'Leather Goods', 'Banani'],
  },
  {
    id: 'cust-102',
    name: 'Hendrik Bakker',
    email: 'h.bakker@amsterdamleather.nl',
    phone: '+31 20 808 4412',
    city: 'Amsterdam',
    country: 'Netherlands',
    orders: 14,
    amountSpent: 184500,
    tier: 'Wholesale / B2B',
    emailSubscribed: true,
    lastOrderAt: 'Yesterday',
    tags: ['B2B', 'EU Export', 'EUDR'],
  },
  {
    id: 'cust-103',
    name: 'Nadia Islam',
    email: 'nadia.islam@gmail.com',
    phone: '+880 1819-403922',
    city: 'Dhaka',
    country: 'Bangladesh',
    orders: 3,
    amountSpent: 11400,
    tier: 'Repeat',
    emailSubscribed: true,
    lastOrderAt: '4 days ago',
    tags: ['RAWx', 'Dhaka Express'],
  },
  {
    id: 'cust-104',
    name: 'Lukas Weber',
    email: 'lukas@kulturhaus-berlin.de',
    phone: '+49 30 901820',
    city: 'Berlin',
    country: 'Germany',
    orders: 5,
    amountSpent: 92800,
    tier: 'Wholesale / B2B',
    emailSubscribed: true,
    lastOrderAt: '5 days ago',
    tags: ['EU Export', 'RAWx 280 GSM'],
  },
  {
    id: 'cust-105',
    name: 'Sadia Chowdhury',
    email: 'sadia.ch@icloud.com',
    phone: '+880 1912-774510',
    city: 'Chattogram',
    country: 'Bangladesh',
    orders: 2,
    amountSpent: 6600,
    tier: 'Repeat',
    emailSubscribed: false,
    lastOrderAt: '1 week ago',
    tags: ['Passport Folio'],
  },
  {
    id: 'cust-106',
    name: 'Kenji Takahashi',
    email: 'k.takahashi@aoyamacraft.jp',
    phone: '+81 3-5555-0192',
    city: 'Tokyo',
    country: 'Japan',
    orders: 4,
    amountSpent: 64500,
    tier: 'VIP',
    emailSubscribed: true,
    lastOrderAt: '9 days ago',
    tags: ['Arutemika', 'Japan Capsule'],
  },
];

function evaluateShopifyQL(ql: string, rows: NormalizedCustomer[]): {
  filtered: NormalizedCustomer[];
  summary: string;
  error?: string;
} {
  const clean = ql.trim();
  if (!clean) return { filtered: rows, summary: 'Showing all customers' };

  if (!/FROM\s+customers/i.test(clean)) {
    return {
      filtered: rows,
      summary: 'Query parsed with fallback',
      error: 'ShopifyQL queries on this screen should start with FROM customers.',
    };
  }

  let list = [...rows];
  const whereMatch = clean.match(/WHERE\s+(.+?)(?:\s+ORDER\s+BY|\s+LIMIT|$)/i);
  if (whereMatch) {
    const clauses = whereMatch[1].split(/\s+AND\s+/i);
    for (const clause of clauses) {
      const m = clause.trim().match(/^(\w+)\s*(=|!=|>=|<=|>|<)\s*['"]?([^'"]+)['"]?$/i);
      if (!m) continue;
      const [, fieldRaw, op, valRaw] = m;
      const field = fieldRaw.toLowerCase();
      const valNum = Number(valRaw);
      list = list.filter((c) => {
        const target =
          field === 'amount_spent' || field === 'total_spent'
            ? c.amountSpent
            : field === 'orders' || field === 'orders_count'
            ? c.orders
            : field === 'city'
            ? c.city
            : field === 'country'
            ? c.country
            : field === 'tier'
            ? c.tier
            : field === 'customer_name' || field === 'name'
            ? c.name
            : '';

        if (typeof target === 'number' && !Number.isNaN(valNum)) {
          if (op === '>=') return target >= valNum;
          if (op === '<=') return target <= valNum;
          if (op === '>') return target > valNum;
          if (op === '<') return target < valNum;
          if (op === '=') return target === valNum;
          if (op === '!=') return target !== valNum;
        }
        const a = String(target).toLowerCase();
        const b = valRaw.trim().toLowerCase();
        if (op === '=') return a.includes(b);
        if (op === '!=') return !a.includes(b);
        return true;
      });
    }
  }

  const orderMatch = clean.match(/ORDER\s+BY\s+(\w+)(?:\s+(ASC|DESC))?/i);
  if (orderMatch) {
    const sortField = orderMatch[1].toLowerCase();
    const dir = (orderMatch[2] || 'DESC').toUpperCase() === 'ASC' ? 1 : -1;
    list.sort((a, b) => {
      if (sortField === 'orders' || sortField === 'orders_count') return (a.orders - b.orders) * dir;
      if (sortField === 'customer_name' || sortField === 'name') return a.name.localeCompare(b.name) * dir;
      return (a.amountSpent - b.amountSpent) * dir;
    });
  }

  const limitMatch = clean.match(/LIMIT\s+(\d+)/i);
  if (limitMatch) {
    const lim = Math.max(1, Number(limitMatch[1]) || 50);
    list = list.slice(0, lim);
  }

  return {
    filtered: list,
    summary: `Executed ShopifyQL · ${list.length} matching customer${list.length === 1 ? '' : 's'}`,
  };
}

export const ShopifyCustomersWorkspace: React.FC<ShopifyCustomersWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  customers,
  adminState,
  onUpdateAdminState,
  onOpenLegacyB2B,
}) => {
  const [viewMode, setViewMode] = useState<'shopifyql' | 'full_directory'>('shopifyql');
  const [apiCustomers, setApiCustomers] = useState<any[]>([]);
  const [totalDirectoryCount, setTotalDirectoryCount] = useState(15286);
  const [search, setSearch] = useState('');

  // ShopifyQL state
  const [qlQuery, setQlQuery] = useState(SHOPIFYQL_PRESETS[0].query);
  const [activeQl, setActiveQl] = useState('');
  const [qlStatus, setQlStatus] = useState<string>('Ready · Press Run query to filter segment');
  const [qlError, setQlError] = useState<string | null>(null);

  // "Describe your segment" builder
  const [segmentDescription, setSegmentDescription] = useState('');
  const [savedSegments, setSavedSegments] = useState<{ id: string; name: string; query: string }[]>([
    { id: 'seg-1', name: 'VIP (৳10k+)', query: SHOPIFYQL_PRESETS[0].query },
    { id: 'seg-2', name: 'Dhaka Repeat', query: SHOPIFYQL_PRESETS[2].query },
    { id: 'seg-3', name: 'EU Wholesale', query: SHOPIFYQL_PRESETS[3].query },
  ]);

  // Selection & drawer
  const [selectedCustomer, setSelectedCustomer] = useState<NormalizedCustomer | null>(null);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', email: '', phone: '', city: 'Dhaka', country: 'Bangladesh' });

  // Companies state
  const [companySearch, setCompanySearch] = useState('');
  const [addCompanyOpen, setAddCompanyOpen] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState<B2BCompanyRecord | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    country: 'Netherlands',
    city: 'Amsterdam',
    locationName: 'Main Showroom',
    taxId: '',
    contactName: '',
    contactEmail: '',
    contactRole: 'Head of Buying',
    paymentTerms: 'Net 30' as B2BCompanyRecord['paymentTerms'],
    catalogAssigned: 'EU Export B2B Tier-1',
  });

  useEffect(() => {
    let alive = true;
    fetch('/api/customers?page=1&limit=60')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return;
        const rows = Array.isArray(d.customers) ? d.customers : Array.isArray(d.data) ? d.data : [];
        if (rows.length > 0) setApiCustomers(rows);
        if (typeof d.total === 'number' && d.total > 0) setTotalDirectoryCount(d.total);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const normalizedCustomers = useMemo<NormalizedCustomer[]>(() => {
    const mergedSource = [...apiCustomers, ...customers];
    const mapped: NormalizedCustomer[] = mergedSource.slice(0, 80).map((c: any, idx) => ({
      id: String(c.id || `c-${idx}`),
      name: String(c.name || c.customerName || `Patron #${idx + 1}`),
      email: String(c.email || `${String(c.name || 'buyer').toLowerCase().replace(/\s+/g, '.')}@example.com`),
      phone: String(c.phone || c.mobile || '+880 1700-000000'),
      city: String(c.city || c.district || 'Dhaka'),
      country: String(c.country || 'Bangladesh'),
      orders: Number(c.ordersCount || c.orders || 1),
      amountSpent: Number(c.totalSpent || c.ltv || c.spent || 2800),
      tier: String(c.tier || (Number(c.totalSpent || 0) >= 10000 ? 'VIP' : 'Standard')),
      emailSubscribed: c.emailSubscribed !== false,
      lastOrderAt: String(c.lastOrderAt || 'Recent'),
      tags: Array.isArray(c.tags) ? c.tags : [String(c.tier || 'Patron')],
    }));
    const combined = [...FALLBACK_CUSTOMERS];
    for (const item of mapped) {
      if (!combined.some((x) => x.name.toLowerCase() === item.name.toLowerCase())) {
        combined.push(item);
      }
    }
    return combined;
  }, [apiCustomers, customers]);

  const queryResult = useMemo(() => {
    if (!activeQl) {
      return { filtered: normalizedCustomers, summary: `Showing ${normalizedCustomers.length} indexed profiles` };
    }
    return evaluateShopifyQL(activeQl, normalizedCustomers);
  }, [activeQl, normalizedCustomers]);

  const visibleCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return queryResult.filtered;
    return queryResult.filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [queryResult.filtered, search]);

  const handleRunShopifyQL = (customQl?: string) => {
    const target = customQl ?? qlQuery;
    const res = evaluateShopifyQL(target, normalizedCustomers);
    setActiveQl(target);
    setQlStatus(res.summary);
    setQlError(res.error || null);
  };

  const handleDescribeSegment = (e: React.FormEvent) => {
    e.preventDefault();
    const d = segmentDescription.trim().toLowerCase();
    if (!d) return;
    const conditions: string[] = [];
    if (d.includes('dhaka')) conditions.push("city = 'Dhaka'");
    if (d.includes('berlin')) conditions.push("city = 'Berlin'");
    if (d.includes('amsterdam')) conditions.push("city = 'Amsterdam'");
    if (d.includes('europe') || d.includes('eu') || d.includes('export') || d.includes('global')) {
      conditions.push("country != 'Bangladesh'");
    }
    if (d.includes('vip')) conditions.push('amount_spent >= 10000');
    if (d.includes('wholesale') || d.includes('b2b')) conditions.push("tier = 'Wholesale'");
    const numOrders = d.match(/(\d+)\s*\+?\s*orders?/);
    if (numOrders) conditions.push(`orders >= ${numOrders[1]}`);
    const numSpend = d.match(/(?:over|above|>=?)\s*৳?\$?(\d+)/);
    if (numSpend) conditions.push(`amount_spent >= ${numSpend[1]}`);
    if (conditions.length === 0) conditions.push('orders >= 2');

    const built = `FROM customers SHOW customer_name, city, country, orders, amount_spent WHERE ${conditions.join(
      ' AND '
    )} ORDER BY amount_spent DESC LIMIT 50`;
    setQlQuery(built);
    handleRunShopifyQL(built);
  };

  const handleSaveCurrentSegment = () => {
    const name = segmentDescription.trim() || `Segment #${savedSegments.length + 1}`;
    setSavedSegments((prev) => [{ id: `seg-${Date.now()}`, name: name.slice(0, 26), query: qlQuery }, ...prev]);
    setQlStatus(`Saved segment "${name.slice(0, 26)}"`);
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomer.name.trim()) return;
    const created: NormalizedCustomer = {
      id: `cust-${Date.now()}`,
      name: newCustomer.name.trim(),
      email: newCustomer.email.trim() || 'buyer@handsandhead.com',
      phone: newCustomer.phone.trim() || '+880 1700-000000',
      city: newCustomer.city.trim() || 'Dhaka',
      country: newCustomer.country.trim() || 'Bangladesh',
      orders: 0,
      amountSpent: 0,
      tier: 'New',
      emailSubscribed: true,
      lastOrderAt: 'Just added',
      tags: ['Manual Add'],
    };
    setApiCustomers((prev) => [created, ...prev]);
    try {
      await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(created),
      });
    } catch {}
    setAddCustomerOpen(false);
    setNewCustomer({ name: '', email: '', phone: '', city: 'Dhaka', country: 'Bangladesh' });
  };

  const handleCreateCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyForm.name.trim()) return;
    const nextComp: B2BCompanyRecord = {
      id: `comp-${Date.now()}`,
      name: companyForm.name.trim(),
      status: 'Approved',
      orderingAllowed: true,
      paymentTerms: companyForm.paymentTerms,
      country: companyForm.country.trim() || 'Netherlands',
      locations: [
        {
          id: `loc-${Date.now()}`,
          name: companyForm.locationName.trim() || 'HQ Location',
          city: companyForm.city.trim() || 'Amsterdam',
          taxId: companyForm.taxId.trim() || undefined,
        },
      ],
      contacts: [
        {
          id: `con-${Date.now()}`,
          name: companyForm.contactName.trim() || 'Primary Buyer',
          email: companyForm.contactEmail.trim() || 'buying@company.com',
          role: companyForm.contactRole.trim() || 'Buyer',
        },
      ],
      ordersCount: 0,
      totalSalesUsd: 0,
      catalogAssigned: companyForm.catalogAssigned,
    };
    onUpdateAdminState((prev) => ({
      ...prev,
      companies: [nextComp, ...prev.companies],
    }));
    setAddCompanyOpen(false);
    setCompanyForm({
      name: '',
      country: 'Netherlands',
      city: 'Amsterdam',
      locationName: 'Main Showroom',
      taxId: '',
      contactName: '',
      contactEmail: '',
      contactRole: 'Head of Buying',
      paymentTerms: 'Net 30',
      catalogAssigned: 'EU Export B2B Tier-1',
    });
  };

  const filteredCompanies = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    if (!q) return adminState.companies;
    return adminState.companies.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.contacts.some((ct) => ct.name.toLowerCase().includes(q))
    );
  }, [adminState.companies, companySearch]);

  return (
    <div className="space-y-4">
      {/* Header & Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">
            {subTab === 'companies' ? 'Companies' : 'Customers'}
          </h1>
          <p className="text-xs text-[#616161]">
            {totalDirectoryCount.toLocaleString()} total customer profiles synced · ShopifyQL segmentation &amp; B2B company accounts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => onChangeSubTab('customers')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                subTab === 'customers' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
              }`}
            >
              Customers
            </button>
            <button
              type="button"
              onClick={() => onChangeSubTab('companies')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                subTab === 'companies' ? 'bg-white text-[#303030] shadow-xs' : 'text-[#616161] hover:text-[#303030]'
              }`}
            >
              Companies ({adminState.companies.length})
            </button>
          </div>

          {subTab === 'customers' ? (
            <>
              <button
                type="button"
                onClick={() => (window as any).openWhatsAppCampaignStudio?.()}
                className="shopify-btn-secondary whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#008060]" />
                WhatsApp Studio
              </button>
              <button
                type="button"
                onClick={() => setAddCustomerOpen(true)}
                className="shopify-btn-primary whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add customer
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={onOpenLegacyB2B} className="shopify-btn-secondary whitespace-nowrap">
                <ExternalLink className="w-3.5 h-3.5" />
                B2B Deal Engine
              </button>
              <button
                type="button"
                onClick={() => setAddCompanyOpen(true)}
                className="shopify-btn-primary whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add company
              </button>
            </>
          )}
        </div>
      </div>

      {/* CUSTOMERS VIEW */}
      {subTab === 'customers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setViewMode('shopifyql')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'shopifyql'
                    ? 'bg-[#303030] text-white'
                    : 'bg-white border border-[#D4D4D4] text-[#303030]'
                }`}
              >
                ShopifyQL &amp; Segments
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full_directory')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  viewMode === 'full_directory'
                    ? 'bg-[#303030] text-white'
                    : 'bg-white border border-[#D4D4D4] text-[#303030]'
                }`}
              >
                Full Directory ({totalDirectoryCount.toLocaleString()})
              </button>
            </div>
            <span className="text-xs text-[#616161] font-medium">
              {Math.round((visibleCustomers.length / Math.max(normalizedCustomers.length, 1)) * 100)}% of queried sample matched
            </span>
          </div>

          {viewMode === 'full_directory' ? (
            <div className="shopify-card p-3 bg-[#111316] text-zinc-100 rounded-xl overflow-hidden">
              <CockpitCustomersView customers={customers} subTab="FULL_CRM" />
            </div>
          ) : (
            <>
              {/* Segment Builder + ShopifyQL Card */}
              <div className="shopify-card p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-[#008060]" />
                    <span className="text-xs font-bold text-[#303030]">Customer Segments &amp; ShopifyQL Editor</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {savedSegments.map((seg) => (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => {
                          setQlQuery(seg.query);
                          handleRunShopifyQL(seg.query);
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#F1F1F1] hover:bg-[#E3E3E3] text-[11px] font-medium text-[#303030] cursor-pointer"
                      >
                        {seg.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Describe your segment */}
                <form onSubmit={handleDescribeSegment} className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[240px]">
                    <Sparkles className="w-3.5 h-3.5 text-[#008060] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={segmentDescription}
                      onChange={(e) => setSegmentDescription(e.target.value)}
                      placeholder='Describe your segment (e.g. "VIP buyers in Europe with 3+ orders")...'
                      className="w-full h-9 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                  <button type="submit" className="shopify-btn-outline whitespace-nowrap">
                    <Filter className="w-3.5 h-3.5" />
                    Generate ShopifyQL
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCurrentSegment}
                    className="shopify-btn-secondary whitespace-nowrap"
                  >
                    Save segment
                  </button>
                </form>

                {/* Query Box */}
                <div className="border border-[#D4D4D4] rounded-lg overflow-hidden bg-[#FAFAFA]">
                  <textarea
                    rows={2}
                    value={qlQuery}
                    onChange={(e) => setQlQuery(e.target.value)}
                    className="w-full p-2.5 font-mono text-xs bg-white text-[#1A1A1A] border-b border-[#EBEBEB] focus:outline-none resize-none"
                  />
                  <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 bg-[#F7F7F7]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-medium text-[#616161]">{qlStatus}</span>
                      {qlError && <span className="text-[11px] text-[#C81E1E] font-medium">{qlError}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      {activeQl && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveQl('');
                            setQlStatus('Showing all indexed profiles');
                          }}
                          className="text-xs font-medium text-[#616161] hover:text-[#303030] cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRunShopifyQL()}
                        className="shopify-btn-primary py-1 text-xs"
                      >
                        <Play className="w-3 h-3" />
                        Run query
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Customers Table Card */}
              <div className="shopify-card overflow-hidden">
                <div className="px-4 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search customers by name, email, phone, or city..."
                      className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
                    />
                  </div>
                  <div className="text-xs text-[#616161] tabular-nums">
                    {visibleCustomers.length} shown · {totalDirectoryCount.toLocaleString()} synced in database
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#EBEBEB] bg-[#F9F9F9] text-[11px] font-semibold text-[#616161]">
                        <th className="py-2.5 px-4">Customer name</th>
                        <th className="py-2.5 px-3">Email subscription</th>
                        <th className="py-2.5 px-3">Location</th>
                        <th className="py-2.5 px-3 text-right">Orders</th>
                        <th className="py-2.5 px-3 text-right">Amount spent</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0F0] text-xs">
                      {visibleCustomers.map((c) => (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedCustomer(c)}
                          className="hover:bg-[#FAFAFA] cursor-pointer"
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-[#303030]">{c.name}</div>
                            <div className="text-[11px] text-[#616161]">{c.email}</div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                c.emailSubscribed
                                  ? 'bg-[#D1F7C4] text-[#0C5132]'
                                  : 'bg-[#EBEBEB] text-[#616161]'
                              }`}
                            >
                              {c.emailSubscribed ? 'Subscribed' : 'Not subscribed'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[#303030]">
                            {c.city}, {c.country}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-medium">
                            {c.orders} {c.orders === 1 ? 'order' : 'orders'}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#303030]">
                            ৳{c.amountSpent.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedCustomer(c);
                              }}
                              className="px-2.5 py-1 rounded-md bg-[#F1F1F1] hover:bg-[#E3E3E3] text-[11px] font-semibold text-[#303030] cursor-pointer"
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                      {visibleCustomers.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-xs text-[#616161]">
                            No customers match the current ShopifyQL filter. Click Reset to view all.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* COMPANIES VIEW (B2B) */}
      {subTab === 'companies' && (
        <div className="space-y-4">
          {/* B2B Banner */}
          <div className="shopify-card p-4 bg-gradient-to-r from-[#FFFFFF] to-[#F7FAF8] border-[#C9E8D9] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#E3F1EA] text-[#008060] flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#303030]">B2B Wholesale Companies &amp; Export Catalogs</h2>
                <p className="text-xs text-[#616161] mt-0.5 max-w-2xl">
                  Manage verified corporate buyers, VAT/EORI tax IDs, Net payment terms, multiple shipping depots, and per-location ordering permissions.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onOpenLegacyB2B} className="shopify-btn-outline">
                Open B2B Deal Pipeline
              </button>
              <button type="button" onClick={() => setAddCompanyOpen(true)} className="shopify-btn-primary">
                <Plus className="w-3.5 h-3.5" />
                Add company
              </button>
            </div>
          </div>

          <div className="shopify-card overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EBEBEB] flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-3.5 h-3.5 text-[#8A8A8A] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                  placeholder="Search B2B companies, countries, or buyers..."
                  className="w-full h-8 pl-8 pr-3 text-xs border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div className="text-xs text-[#616161] tabular-nums">
                {adminState.companies.filter((c) => c.status === 'Approved').length} approved · $
                {adminState.companies.reduce((s, c) => s + c.totalSalesUsd, 0).toLocaleString()} total wholesale
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#EBEBEB] bg-[#F9F9F9] text-[11px] font-semibold text-[#616161]">
                    <th className="py-2.5 px-4">Company</th>
                    <th className="py-2.5 px-3">Ordering status</th>
                    <th className="py-2.5 px-3">Locations</th>
                    <th className="py-2.5 px-3">Main contact</th>
                    <th className="py-2.5 px-3">Terms &amp; Catalog</th>
                    <th className="py-2.5 px-3 text-right">Orders</th>
                    <th className="py-2.5 px-4 text-right">Total sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0] text-xs">
                  {filteredCompanies.map((comp) => (
                    <tr
                      key={comp.id}
                      onClick={() => setSelectedCompany(comp)}
                      className="hover:bg-[#FAFAFA] cursor-pointer"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#303030]">{comp.name}</div>
                        <div className="text-[11px] text-[#616161]">{comp.country}</div>
                      </td>
                      <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <select
                            value={comp.status}
                            onChange={(e) => {
                              const nextStatus = e.target.value as B2BCompanyRecord['status'];
                              onUpdateAdminState((prev) => ({
                                ...prev,
                                companies: prev.companies.map((c) =>
                                  c.id === comp.id
                                    ? {
                                        ...c,
                                        status: nextStatus,
                                        orderingAllowed: nextStatus === 'Approved',
                                      }
                                    : c
                                ),
                              }));
                            }}
                            className={`h-7 px-2 rounded-full text-[11px] font-semibold border cursor-pointer ${
                              comp.status === 'Approved'
                                ? 'bg-[#D1F7C4] text-[#0C5132] border-[#A7E894]'
                                : comp.status === 'Pending approval'
                                ? 'bg-[#FFF3CD] text-[#7A4F01] border-[#F0D483]'
                                : 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]'
                            }`}
                          >
                            <option value="Approved">Approved</option>
                            <option value="Pending approval">Pending approval</option>
                            <option value="Ordering paused">Ordering paused</option>
                          </select>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="inline-flex items-center gap-1 text-[#303030] font-medium">
                          <MapPin className="w-3.5 h-3.5 text-[#616161]" />
                          {comp.locations.length} {comp.locations.length === 1 ? 'location' : 'locations'}
                        </div>
                        <div className="text-[11px] text-[#616161]">{comp.locations[0]?.city}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-[#303030]">{comp.contacts[0]?.name}</div>
                        <div className="text-[11px] text-[#616161]">{comp.contacts[0]?.email}</div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex px-2 py-0.5 rounded bg-[#F1F1F1] text-[11px] font-semibold text-[#303030] mr-1.5">
                          {comp.paymentTerms}
                        </span>
                        <span className="text-[11px] text-[#616161]">{comp.catalogAssigned}</span>
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums font-medium">{comp.ordersCount}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-[#303030]">
                        ${comp.totalSalesUsd.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer */}
      {selectedCustomer && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={() => setSelectedCustomer(null)}>
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E3E3E3] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#EBEBEB] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#303030]">{selectedCustomer.name}</h3>
                <p className="text-xs text-[#616161]">
                  {selectedCustomer.city}, {selectedCustomer.country} · {selectedCustomer.tier}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="p-1.5 hover:bg-[#F1F1F1] rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-[#F7F7F7] border border-[#EBEBEB]">
                  <div className="text-[11px] text-[#616161]">Amount spent</div>
                  <div className="text-lg font-bold text-[#303030] tabular-nums">
                    ৳{selectedCustomer.amountSpent.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F7F7] border border-[#EBEBEB]">
                  <div className="text-[11px] text-[#616161]">Total orders</div>
                  <div className="text-lg font-bold text-[#303030] tabular-nums">{selectedCustomer.orders}</div>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-[#E3E3E3] space-y-2 text-xs">
                <div className="font-bold text-[#303030]">Contact Information</div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">Email</span>
                  <span className="font-medium text-[#303030]">{selectedCustomer.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">Phone</span>
                  <span className="font-medium text-[#303030]">{selectedCustomer.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#616161]">Last order</span>
                  <span className="font-medium text-[#303030]">{selectedCustomer.lastOrderAt}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg border border-[#E3E3E3] space-y-2">
                <div className="text-xs font-bold text-[#303030]">Segment Tags</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedCustomer.tags.map((t) => (
                    <span key={t} className="px-2.5 py-0.5 rounded-full bg-[#F1F1F1] text-xs font-medium text-[#303030]">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-[#EBEBEB] flex items-center gap-2">
              <button
                type="button"
                onClick={() => (window as any).openWhatsAppCampaignStudio?.()}
                className="flex-1 shopify-btn-primary justify-center"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send WhatsApp Offer
              </button>
              <button type="button" onClick={() => setSelectedCustomer(null)} className="shopify-btn-secondary">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Company Detail Drawer */}
      {selectedCompany && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={() => setSelectedCompany(null)}>
          <div
            className="w-full max-w-lg bg-white h-full shadow-2xl border-l border-[#E3E3E3] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#EBEBEB] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#303030]">{selectedCompany.name}</h3>
                <p className="text-xs text-[#616161]">
                  {selectedCompany.country} · {selectedCompany.paymentTerms} · {selectedCompany.catalogAssigned}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedCompany(null)} className="p-1.5 hover:bg-[#F1F1F1] rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-lg bg-[#F7F7F7] border border-[#E3E3E3]">
                <div>
                  <div className="text-xs font-bold text-[#303030]">B2B Ordering Access</div>
                  <div className="text-[11px] text-[#616161]">Allow contacts to submit wholesale POs</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const nextAllowed = !selectedCompany.orderingAllowed;
                    const updated: B2BCompanyRecord = {
                      ...selectedCompany,
                      orderingAllowed: nextAllowed,
                      status: nextAllowed ? 'Approved' : 'Ordering paused',
                    };
                    setSelectedCompany(updated);
                    onUpdateAdminState((prev) => ({
                      ...prev,
                      companies: prev.companies.map((c) => (c.id === updated.id ? updated : c)),
                    }));
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    selectedCompany.orderingAllowed ? 'bg-[#008060] text-white' : 'bg-[#E3E3E3] text-[#303030]'
                  }`}
                >
                  {selectedCompany.orderingAllowed ? 'Approved & Active' : 'Paused'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#303030] flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#616161]" />
                  Company Locations ({selectedCompany.locations.length})
                </div>
                {selectedCompany.locations.map((loc) => (
                  <div key={loc.id} className="p-3 rounded-lg border border-[#E3E3E3] text-xs flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#303030]">{loc.name}</div>
                      <div className="text-[#616161]">{loc.city}</div>
                    </div>
                    {loc.taxId && <span className="font-mono text-[11px] bg-[#F1F1F1] px-2 py-0.5 rounded">{loc.taxId}</span>}
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-[#303030] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#616161]" />
                  Authorized Contacts ({selectedCompany.contacts.length})
                </div>
                {selectedCompany.contacts.map((ct) => (
                  <div key={ct.id} className="p-3 rounded-lg border border-[#E3E3E3] text-xs flex justify-between items-center">
                    <div>
                      <div className="font-semibold text-[#303030]">{ct.name}</div>
                      <div className="text-[#616161]">{ct.email}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#E3F1EA] text-[#008060] text-[11px] font-semibold">
                      {ct.role}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-4 border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={onOpenLegacyB2B} className="shopify-btn-outline">
                <ShieldCheck className="w-3.5 h-3.5" />
                Open Deal Room
              </button>
              <button type="button" onClick={() => setSelectedCompany(null)} className="shopify-btn-primary">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addCustomerOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setAddCustomerOpen(false)}>
          <form
            onSubmit={handleCreateCustomer}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">Add customer</h3>
              <button type="button" onClick={() => setAddCustomerOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#303030] mb-1">Full name *</label>
                <input
                  required
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Email</label>
                  <input
                    type="email"
                    value={newCustomer.email}
                    onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Phone</label>
                  <input
                    value={newCustomer.phone}
                    onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">City</label>
                  <input
                    value={newCustomer.city}
                    onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Country</label>
                  <input
                    value={newCustomer.country}
                    onChange={(e) => setNewCustomer({ ...newCustomer, country: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setAddCustomerOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Save customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Company Modal */}
      {addCompanyOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setAddCompanyOpen(false)}>
          <form
            onSubmit={handleCreateCompany}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-xl border border-[#D4D4D4] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#EBEBEB] flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#303030]">Add B2B company</h3>
              <button type="button" onClick={() => setAddCompanyOpen(false)} className="p-1 hover:bg-[#F1F1F1] rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Company name *</label>
                  <input
                    required
                    value={companyForm.name}
                    onChange={(e) => setCompanyForm({ ...companyForm, name: e.target.value })}
                    placeholder="e.g. Nordic Tannery Supply"
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Country</label>
                  <input
                    value={companyForm.country}
                    onChange={(e) => setCompanyForm({ ...companyForm, country: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Location name</label>
                  <input
                    value={companyForm.locationName}
                    onChange={(e) => setCompanyForm({ ...companyForm, locationName: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">City</label>
                  <input
                    value={companyForm.city}
                    onChange={(e) => setCompanyForm({ ...companyForm, city: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">VAT / Tax ID</label>
                  <input
                    value={companyForm.taxId}
                    onChange={(e) => setCompanyForm({ ...companyForm, taxId: e.target.value })}
                    placeholder="NL85..."
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Main contact name</label>
                  <input
                    value={companyForm.contactName}
                    onChange={(e) => setCompanyForm({ ...companyForm, contactName: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Contact email</label>
                  <input
                    type="email"
                    value={companyForm.contactEmail}
                    onChange={(e) => setCompanyForm({ ...companyForm, contactEmail: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Payment terms</label>
                  <select
                    value={companyForm.paymentTerms}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, paymentTerms: e.target.value as B2BCompanyRecord['paymentTerms'] })
                    }
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  >
                    <option value="Net 30">Net 30</option>
                    <option value="Net 45">Net 45</option>
                    <option value="50% Advance">50% Advance</option>
                    <option value="Due on fulfillment">Due on fulfillment</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#303030] mb-1">Assigned catalog</label>
                  <input
                    value={companyForm.catalogAssigned}
                    onChange={(e) => setCompanyForm({ ...companyForm, catalogAssigned: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>
            </div>
            <div className="px-5 py-3 bg-[#F9F9F9] border-t border-[#EBEBEB] flex justify-end gap-2">
              <button type="button" onClick={() => setAddCompanyOpen(false)} className="shopify-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="shopify-btn-primary">
                Save company
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

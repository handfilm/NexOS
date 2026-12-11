import React, { useState } from 'react';
import {
  User,
  Settings,
  CreditCard,
  Truck,
  Cpu,
  CheckCircle2,
  ExternalLink,
  Plus,
  Package,
  ShieldCheck,
} from 'lucide-react';
import { SettingsSubTab, openLegacyModuleFromCockpit } from '../shopifyCockpitConfig';
import { AdminPersistedState, AdminSettingsState } from '../adminStateStore';
import { StorageSeedPanel } from '../../../cockpit-os/components/StorageSeedPanel';

export interface ShopifySettingsWorkspaceProps {
  subTab: SettingsSubTab;
  onChangeSubTab: (t: SettingsSubTab) => void;
  adminState: AdminPersistedState;
  onUpdateAdminState: (updater: (prev: AdminPersistedState) => AdminPersistedState) => void;
  onSwitchToClassic: () => void;
  onOpenTechPack: () => void;
  onOpenVoice: () => void;
  onOpenAssistant: () => void;
  onOpenVault: (tab?: 'vault' | 'endpoints' | 'roas') => void;
}

export const ShopifySettingsWorkspace: React.FC<ShopifySettingsWorkspaceProps> = ({
  subTab,
  onChangeSubTab,
  adminState,
  onUpdateAdminState,
  onSwitchToClassic,
  onOpenTechPack,
  onOpenVoice,
  onOpenAssistant,
  onOpenVault,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);
  const [newPackageName, setNewPackageName] = useState('');
  const [newPackageDims, setNewPackageDims] = useState('30 × 22 × 10 cm');

  const updateSettings = <K extends keyof AdminSettingsState>(
    section: K,
    patch: Partial<AdminSettingsState[K]>
  ) => {
    onUpdateAdminState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        [section]: { ...prev.settings[section], ...patch },
      },
    }));
  };

  const triggerSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const { profile, general, plan, shipping } = adminState.settings;

  const navItems: { id: SettingsSubTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Rakib Himon', icon: <User className="w-4 h-4" /> },
    { id: 'general', label: 'General', icon: <Settings className="w-4 h-4" /> },
    { id: 'plan', label: 'Plan', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'shipping', label: 'Shipping and delivery', icon: <Truck className="w-4 h-4" /> },
    { id: 'engines', label: 'System Engines', icon: <Cpu className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-[#303030] tracking-tight">Settings</h1>
          <p className="text-xs text-[#616161]">
            Store profile, defaults, billing plan, shipping rates &amp; connected Nexus engines
          </p>
        </div>
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D1F7C4] text-[#0C5132] text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Settings saved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Settings Sub-rail */}
        <aside className="lg:col-span-3 shopify-card p-2 space-y-1">
          <div className="px-3 py-2 flex items-center gap-2.5 border-b border-[#EBEBEB] mb-1">
            <div className="w-8 h-8 rounded-full bg-[#008060] text-white font-bold text-xs flex items-center justify-center shrink-0">
              RH
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#303030] truncate">{profile.name}</div>
              <div className="text-[11px] text-[#616161] truncate">{general.storeName}</div>
            </div>
          </div>

          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeSubTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer text-left ${
                subTab === item.id
                  ? 'bg-[#F1F1F1] text-[#303030]'
                  : 'text-[#616161] hover:bg-[#F9F9F9] hover:text-[#303030]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </aside>

        {/* Right Panel */}
        <div className="lg:col-span-9 space-y-4">
          {subTab === 'profile' && (
            <div className="shopify-card p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#EBEBEB] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-[#008060] text-white font-bold text-base flex items-center justify-center">
                    RH
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#303030]">{profile.name}</h2>
                    <p className="text-xs text-[#616161]">{profile.role}</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D1F7C4] text-[#0C5132] text-[11px] font-semibold">
                  Verified Owner
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Full name</label>
                  <input
                    value={profile.name}
                    onChange={(e) => updateSettings('profile', { name: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Operator email</label>
                  <input
                    value={profile.email}
                    onChange={(e) => updateSettings('profile', { email: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Phone / WhatsApp</label>
                  <input
                    value={profile.phone}
                    onChange={(e) => updateSettings('profile', { phone: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Role</label>
                  <input
                    value={profile.role}
                    onChange={(e) => updateSettings('profile', { role: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between p-3 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] cursor-pointer">
                <div>
                  <div className="font-bold text-[#303030] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#008060]" /> Two-step authentication
                  </div>
                  <div className="text-[#616161]">Hardware security key + Firebase operator PIN verification active</div>
                </div>
                <input
                  type="checkbox"
                  checked={profile.twoFactorEnabled}
                  onChange={(e) => updateSettings('profile', { twoFactorEnabled: e.target.checked })}
                  className="accent-[#008060]"
                />
              </label>

              <div className="flex justify-end">
                <button type="button" onClick={triggerSaved} className="shopify-btn-primary">
                  Save profile
                </button>
              </div>
            </div>
          )}

          {subTab === 'general' && (
            <div className="shopify-card p-5 space-y-4 text-xs">
              <div className="text-sm font-bold text-[#303030] border-b border-[#EBEBEB] pb-3">
                Store details &amp; regional defaults
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Store name</label>
                  <input
                    value={general.storeName}
                    onChange={(e) => updateSettings('general', { storeName: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Legal business name</label>
                  <input
                    value={general.legalName}
                    onChange={(e) => updateSettings('general', { legalName: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Store contact email</label>
                  <input
                    value={general.contactEmail}
                    onChange={(e) => updateSettings('general', { contactEmail: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Support phone</label>
                  <input
                    value={general.supportPhone}
                    onChange={(e) => updateSettings('general', { supportPhone: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#616161] mb-1">Billing &amp; atelier address</label>
                  <input
                    value={`${general.address}, ${general.city}, ${general.country}`}
                    onChange={(e) => updateSettings('general', { address: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Store currency</label>
                  <select
                    value={general.currency}
                    onChange={(e) => updateSettings('general', { currency: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg"
                  >
                    <option value="BDT (৳)">Bangladeshi Taka (BDT ৳)</option>
                    <option value="USD ($)">US Dollar (USD $)</option>
                    <option value="EUR (€)">Euro (EUR €)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#616161] mb-1">Order ID prefix</label>
                  <input
                    value={general.orderPrefix}
                    onChange={(e) => updateSettings('general', { orderPrefix: e.target.value })}
                    className="w-full h-9 px-3 border border-[#D4D4D4] rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="button" onClick={triggerSaved} className="shopify-btn-primary">
                  Save general settings
                </button>
              </div>
            </div>
          )}

          {subTab === 'plan' && (
            <div className="shopify-card p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBEB] pb-3">
                <div>
                  <div className="text-sm font-bold text-[#303030]">{plan.name}</div>
                  <div className="text-[#616161]">
                    ${plan.priceMonthlyUsd}/month billed {plan.billingCycle.toLowerCase()} · Next invoice {plan.nextBillingDate}
                  </div>
                </div>
                <div className="inline-flex bg-[#E3E3E3] p-0.5 rounded-lg">
                  {(['Monthly', 'Annual'] as const).map((cycle) => (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() =>
                        updateSettings('plan', {
                          billingCycle: cycle,
                          priceMonthlyUsd: cycle === 'Annual' ? 299 : 399,
                        })
                      }
                      className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer ${
                        plan.billingCycle === cycle ? 'bg-white text-[#303030]' : 'text-[#616161]'
                      }`}
                    >
                      {cycle}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F9F9F9] border border-[#EBEBEB] space-y-2">
                <div className="flex justify-between font-semibold text-[#303030]">
                  <span>Staff &amp; Factory Operator Seats</span>
                  <span className="tabular-nums">
                    {plan.staffSeatsUsed} of {plan.staffSeatsLimit} seats active
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E3E3E3] overflow-hidden">
                  <div
                    className="h-full bg-[#008060]"
                    style={{ width: `${Math.round((plan.staffSeatsUsed / plan.staffSeatsLimit) * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {subTab === 'shipping' && (
            <div className="space-y-4 text-xs">
              <div className="shopify-card p-5 space-y-3">
                <div className="text-sm font-bold text-[#303030]">Shipping profiles &amp; export zones</div>
                {shipping.profiles.map((prof) => (
                  <div key={prof.id} className="border border-[#EBEBEB] rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F9F9F9] border-b border-[#EBEBEB] flex justify-between">
                      <span className="font-bold text-[#303030]">{prof.name}</span>
                      <span className="text-[#616161]">Origin: {prof.origin}</span>
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-[#F0F0F0]">
                        {prof.zones.map((z) => (
                          <tr key={z.id}>
                            <td className="py-2.5 px-4 font-semibold text-[#303030]">{z.name}</td>
                            <td className="py-2.5 px-3 text-[#616161]">{z.countries}</td>
                            <td className="py-2.5 px-3 font-medium text-[#303030]">{z.rateLabel}</td>
                            <td className="py-2.5 px-4 text-right text-[#616161]">{z.eta}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="shopify-card p-4 space-y-3">
                  <div className="font-bold text-[#303030] flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-[#008060]" /> Saved Packages
                  </div>
                  <div className="space-y-2">
                    {shipping.packages.map((pkg) => (
                      <div key={pkg.id} className="p-2.5 rounded-lg bg-[#F9F9F9] border border-[#EBEBEB] flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-[#303030]">{pkg.name}</div>
                          <div className="text-[11px] text-[#616161]">
                            {pkg.dimensions} · max {pkg.weightLimit}
                          </div>
                        </div>
                        {pkg.isDefault && (
                          <span className="px-2 py-0.5 rounded-full bg-[#D1F7C4] text-[#0C5132] text-[10px] font-bold">
                            Default
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={newPackageName}
                      onChange={(e) => setNewPackageName(e.target.value)}
                      placeholder="New carton name..."
                      className="flex-1 h-8 px-2.5 border border-[#D4D4D4] rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPackageName.trim()) return;
                        updateSettings('shipping', {
                          packages: [
                            ...shipping.packages,
                            {
                              id: `pkg-${Date.now()}`,
                              name: newPackageName.trim(),
                              dimensions: newPackageDims,
                              weightLimit: '5.0 kg',
                              isDefault: false,
                            },
                          ],
                        });
                        setNewPackageName('');
                      }}
                      className="shopify-btn-secondary py-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>

                <div className="shopify-card p-4 space-y-3">
                  <div className="font-bold text-[#303030]">Local Delivery &amp; Atelier Pickup</div>
                  <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#F9F9F9] cursor-pointer">
                    <span className="font-medium text-[#303030]">Dhaka Metro Local Courier</span>
                    <input
                      type="checkbox"
                      checked={shipping.localDeliveryDhaka}
                      onChange={(e) => updateSettings('shipping', { localDeliveryDhaka: e.target.checked })}
                      className="accent-[#008060]"
                    />
                  </label>
                  <div>
                    <label className="block text-[11px] text-[#616161] mb-1">Local Dhaka base fee (৳)</label>
                    <input
                      type="number"
                      value={shipping.localDeliveryFeeBdt}
                      onChange={(e) => updateSettings('shipping', { localDeliveryFeeBdt: Number(e.target.value) || 0 })}
                      className="w-full h-8 px-2.5 border border-[#D4D4D4] rounded-lg tabular-nums"
                    />
                  </div>
                  <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#F9F9F9] cursor-pointer">
                    <span className="font-medium text-[#303030]">Enable Banani Atelier Pickup</span>
                    <input
                      type="checkbox"
                      checked={shipping.atelierPickupEnabled}
                      onChange={(e) => updateSettings('shipping', { atelierPickupEnabled: e.target.checked })}
                      className="accent-[#008060]"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {subTab === 'engines' && (
            <div className="space-y-4">
              <StorageSeedPanel />
              <div className="shopify-card p-5 space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-[#303030]">Connected Nexus &amp; Classic OS Engines</h2>
                  <p className="text-xs text-[#616161]">
                    Every specialized engine, workflow, and Classic OS module remains 100% wired and launchable in 1 click.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    { title: 'Classic Nexus OS', desc: 'Full legacy operational workspace', action: onSwitchToClassic },
                    { title: 'Tech-Pack AI PO Engine', desc: 'Bill of materials & costing generator', action: onOpenTechPack },
                    { title: 'Voice PO Ingestion', desc: 'Multilingual microphone order capture', action: onOpenVoice },
                    { title: 'Gemini Product Assistant', desc: 'SKU copy, margin & buyer QA', action: onOpenAssistant },
                    { title: 'Cloud R2 Backup Vault', desc: 'D1/IDB snapshot & mirror restore', action: () => onOpenVault('vault') },
                    { title: '10-Clip Ad ROAS', desc: 'Campaign spend vs live D1 sales', action: () => onOpenVault('roas') },
                    {
                      title: 'Logistics & Settlement Hub',
                      desc: 'Courier slips & COD reconciliation',
                      action: () => openLegacyModuleFromCockpit('LogisticsSettlementHub', onSwitchToClassic),
                    },
                    {
                      title: 'B2B Deal Engine',
                      desc: '10-stage wholesale pipeline & quotes',
                      action: () => openLegacyModuleFromCockpit('B2BDealEngine', onSwitchToClassic),
                    },
                    {
                      title: 'WhatsApp Campaign Studio',
                      desc: 'Bulk lookbook & buyer broadcast',
                      action: () => (window as any).openWhatsAppCampaignStudio?.(),
                    },
                  ].map((eng) => (
                    <button
                      key={eng.title}
                      type="button"
                      onClick={eng.action}
                      className="p-3.5 rounded-xl border border-[#E3E3E3] bg-[#FAFAFA] hover:bg-white hover:border-[#303030] text-left flex items-start justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div>
                        <div className="font-bold text-[#303030]">{eng.title}</div>
                        <div className="text-[11px] text-[#616161] mt-0.5">{eng.desc}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#008060] shrink-0 mt-0.5" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

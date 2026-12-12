import { useEffect, useState } from 'react';
import { MEDIA_POOL } from '../data/mockStoreData';
import { BranchId } from '../types/builder';
import {
  BulkImportEntity,
  RfqRecord,
  ScaleCustomer,
  ScaleCustomerSegment,
  ScaleDatasetStats,
  ScaleOrder,
  ScaleOrderChannel,
  ScaleOrderLineItem,
  ScaleOrderStatus,
  ScaleProduct,
  ScaleProductCollection,
  ScaleQueryIntentResult,
  ScaleSupplier,
  SupplierCompliance,
  SupplierDistrict,
  SupplierDivision,
} from '../types/scaleEnterprise';

const IDB_NAME = 'hh_scale_enterprise_v1';
const IDB_VERSION = 1;
const IDB_STORE = 'datasets';
const DATASET_SEED_VERSION = 'v2026_15k_3k_60_36';

// Mulberry32 deterministic PRNG for instant reproducible 15K / 3K / 60 / 36 hydration
function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ============================================================================
// 1. 36 REAL PRODUCT SKUs (30+): RAWx Hide & Steel, Veg-Tan Bags, Heavy Apparel
// ============================================================================
function mediaUrlById(id: string): string {
  return MEDIA_POOL.find((m) => m.id === id)?.url || MEDIA_POOL[0].url;
}

function buildInitial36Products(): ScaleProduct[] {
  const hideSteel15: Omit<ScaleProduct, 'id' | 'collection' | 'status'>[] = [
    {
      sku: 'RX-HS-01',
      title: 'RAWx Hide & Steel · 316L Harness Belt 3.5mm',
      category: 'Hardware & Belts',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '3.5mm Single-Bend Bridle · Machined 316L Pin',
      gsmOrMm: '3.5 mm',
      hardwareGrade: '316L Stainless Steel',
      moq: 40,
      leadTimeDays: 18,
      priceBdt: 3450,
      fobUsd: 13.8,
      stock: 94,
      supplierId: 'SUP-0004',
      mediaUrl: mediaUrlById('media-hh-belt'),
    },
    {
      sku: 'RX-HS-02',
      title: 'RAWx Hide & Steel · CNC Steel Carabiner Key Tether',
      category: 'Hardware & Belts',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: 'Aniline Saddle Strap · 316L Quick-Gate Hook',
      gsmOrMm: '3.0 mm',
      hardwareGrade: '316L Stainless Steel',
      moq: 100,
      leadTimeDays: 14,
      priceBdt: 1650,
      fobUsd: 6.5,
      stock: 215,
      supplierId: 'SUP-0011',
      mediaUrl: mediaUrlById('media-rawx-hardware'),
    },
    {
      sku: 'RX-HS-03',
      title: 'RAWx Hide & Steel · Double-Rivet Utility Chest Rig',
      category: 'Travel & Carry',
      brandMark: 'RAWx',
      branchId: 'JP_EXPORT',
      specLabel: 'Waxed Buffalo Hide · Solid Brass D-Rings',
      gsmOrMm: '2.0 mm',
      hardwareGrade: 'Solid Brass + 316L',
      moq: 30,
      leadTimeDays: 22,
      priceBdt: 7800,
      fobUsd: 31.2,
      stock: 46,
      supplierId: 'SUP-0008',
      mediaUrl: mediaUrlById('media-handfilm-portrait'),
    },
    {
      sku: 'RX-HS-04',
      title: 'RAWx Hide & Steel · Armored Saddle Bi-Fold Wallet',
      category: 'Full-Grain Leather',
      brandMark: 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: '1.4mm Veg-Tan Cowhide · Steel Corner Plate',
      gsmOrMm: '1.4 mm',
      hardwareGrade: '316L Micro-Rivet',
      moq: 50,
      leadTimeDays: 15,
      priceBdt: 2950,
      fobUsd: 11.8,
      stock: 138,
      supplierId: 'SUP-0002',
      mediaUrl: mediaUrlById('media-hh-wallet'),
    },
    {
      sku: 'RX-HS-05',
      title: 'RAWx Hide & Steel · Steel-Reinforced Leather Cuff',
      category: 'Hardware & Belts',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: '2.6mm Latigo Hide · Brushed Bar Plate',
      gsmOrMm: '2.6 mm',
      hardwareGrade: '316L Steel',
      moq: 80,
      leadTimeDays: 12,
      priceBdt: 1450,
      fobUsd: 5.8,
      stock: 19,
      supplierId: 'SUP-0019',
      mediaUrl: mediaUrlById('media-rawx-hardware'),
    },
    {
      sku: 'RX-HS-06',
      title: 'RAWx Hide & Steel · Executive Bridle Garrison Belt',
      category: 'Hardware & Belts',
      brandMark: 'HANDS & HEAD',
      branchId: 'EU_WHOLESALE',
      specLabel: '3.8mm Full-Grain Buffalo · Cast Brass Buckle',
      gsmOrMm: '3.8 mm',
      hardwareGrade: 'Solid Cast Brass',
      moq: 50,
      leadTimeDays: 18,
      priceBdt: 3900,
      fobUsd: 15.6,
      stock: 72,
      supplierId: 'SUP-0004',
      mediaUrl: mediaUrlById('media-hh-belt'),
    },
    {
      sku: 'RX-HS-07',
      title: 'RAWx Hide & Steel · Industrial Holster Cross-Strap',
      category: 'Travel & Carry',
      brandMark: 'HANDFILM',
      branchId: 'JP_EXPORT',
      specLabel: '1.8mm Aniline Calf · Magnetic Fidlock V-Buckle',
      gsmOrMm: '1.8 mm',
      hardwareGrade: '316L + Anodized Alloy',
      moq: 35,
      leadTimeDays: 20,
      priceBdt: 5600,
      fobUsd: 22.4,
      stock: 41,
      supplierId: 'SUP-0015',
      mediaUrl: mediaUrlById('media-handfilm-bench'),
    },
    {
      sku: 'RX-HS-08',
      title: 'RAWx Hide & Steel · 420 GSM Leather-Trimmed Field Jacket',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '420 GSM Heavy Canvas · Full-Grain Collar & Snaps',
      gsmOrMm: '420 GSM / 1.4mm',
      hardwareGrade: 'Gunmetal Cobra Snaps',
      moq: 40,
      leadTimeDays: 24,
      priceBdt: 9200,
      fobUsd: 36.8,
      stock: 16,
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-atelier-hero'),
    },
    {
      sku: 'RX-HS-09',
      title: 'RAWx Hide & Steel · Milled Brass Watch Strap 22mm',
      category: 'Hardware & Belts',
      brandMark: 'HANDS & HEAD',
      branchId: 'JP_EXPORT',
      specLabel: '1.6mm Barenia Calf · 316L Tang Buckle',
      gsmOrMm: '1.6 mm',
      hardwareGrade: '316L Stainless Steel',
      moq: 100,
      leadTimeDays: 14,
      priceBdt: 2100,
      fobUsd: 8.4,
      stock: 164,
      supplierId: 'SUP-0022',
      mediaUrl: mediaUrlById('media-rawx-hardware'),
    },
    {
      sku: 'RX-HS-10',
      title: 'RAWx Hide & Steel · Steel-Clasp Executive Card Armor',
      category: 'Full-Grain Leather',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: 'Milled Aluminum Core · Wrapped Veg-Tan Shell',
      gsmOrMm: '1.2 mm',
      hardwareGrade: 'CNC Steel + Alloy',
      moq: 80,
      leadTimeDays: 15,
      priceBdt: 2450,
      fobUsd: 9.8,
      stock: 112,
      supplierId: 'SUP-0007',
      mediaUrl: mediaUrlById('media-hh-wallet'),
    },
    {
      sku: 'RX-HS-11',
      title: 'RAWx Hide & Steel · Twin-Prong Bridle Ranger Belt',
      category: 'Hardware & Belts',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '4.0mm Harness Bend · Dual 316L Roller Buckle',
      gsmOrMm: '4.0 mm',
      hardwareGrade: '316L Roller Cast',
      moq: 50,
      leadTimeDays: 19,
      priceBdt: 4100,
      fobUsd: 16.4,
      stock: 58,
      supplierId: 'SUP-0004',
      mediaUrl: mediaUrlById('media-hh-belt'),
    },
    {
      sku: 'RX-HS-12',
      title: 'RAWx Hide & Steel · HANDFILM Gaffer Camera Harness',
      category: 'Travel & Carry',
      brandMark: 'HANDFILM',
      branchId: 'JP_EXPORT',
      specLabel: 'Dual-Camera Rig · Load-Tested 316L D-Rings',
      gsmOrMm: '2.4 mm',
      hardwareGrade: '316L Aerospace Steel',
      moq: 25,
      leadTimeDays: 21,
      priceBdt: 8400,
      fobUsd: 33.6,
      stock: 29,
      supplierId: 'SUP-0009',
      mediaUrl: mediaUrlById('media-handfilm-bench'),
    },
    {
      sku: 'RX-HS-13',
      title: 'RAWx Hide & Steel · Steel-Tipped Minimalist Money Clip',
      category: 'Full-Grain Leather',
      brandMark: 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: 'Aniline Cowhide · Spring-Tempered Steel Bar',
      gsmOrMm: '1.3 mm',
      hardwareGrade: 'Tempered 316L',
      moq: 100,
      leadTimeDays: 12,
      priceBdt: 1750,
      fobUsd: 7.0,
      stock: 230,
      supplierId: 'SUP-0014',
      mediaUrl: mediaUrlById('media-hh-folio'),
    },
    {
      sku: 'RX-HS-14',
      title: 'RAWx Hide & Steel · Steel-Buckle Utility Apron (Artisan)',
      category: 'Travel & Carry',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '1.7mm Split Nubuck + 420 GSM Twill Strap',
      gsmOrMm: '1.7 mm',
      hardwareGrade: 'Solid Brass Rivets',
      moq: 30,
      leadTimeDays: 18,
      priceBdt: 6400,
      fobUsd: 25.6,
      stock: 37,
      supplierId: 'SUP-0017',
      mediaUrl: mediaUrlById('media-handfilm-bench'),
    },
    {
      sku: 'RX-HS-15',
      title: 'RAWx Hide & Steel · Brutalist 316L Chain Wallet',
      category: 'Full-Grain Leather',
      brandMark: 'RAWx',
      branchId: 'JP_EXPORT',
      specLabel: '2.0mm Oil-Tanned Buffalo · Detachable Link Chain',
      gsmOrMm: '2.0 mm',
      hardwareGrade: '316L Welded Links',
      moq: 40,
      leadTimeDays: 17,
      priceBdt: 4650,
      fobUsd: 18.6,
      stock: 15,
      supplierId: 'SUP-0011',
      mediaUrl: mediaUrlById('media-hh-wallet'),
    },
  ];

  const vegTanBags9: Omit<ScaleProduct, 'id' | 'collection' | 'status'>[] = [
    {
      sku: 'HH-BAG-01',
      title: 'Obsidian Buffalo Weekender Duffel 48L',
      category: 'Travel & Carry',
      brandMark: 'HANDS & HEAD',
      branchId: 'EU_WHOLESALE',
      specLabel: '1.8mm Full-Grain Buffalo · YKK Excella Brass',
      gsmOrMm: '1.8 mm',
      hardwareGrade: 'Solid Brass Excella',
      moq: 20,
      leadTimeDays: 24,
      priceBdt: 14500,
      fobUsd: 54.0,
      stock: 18,
      supplierId: 'SUP-0001',
      mediaUrl: mediaUrlById('media-rawx-duffel'),
    },
    {
      sku: 'HH-BAG-02',
      title: 'Dhaka Atelier Courier Satchel 16"',
      category: 'Travel & Carry',
      brandMark: 'HANDS & HEAD',
      branchId: 'EU_WHOLESALE',
      specLabel: '2.0mm Veg-Tan Cowhide · Padded Laptop Vault',
      gsmOrMm: '2.0 mm',
      hardwareGrade: 'Solid Antique Brass',
      moq: 25,
      leadTimeDays: 22,
      priceBdt: 11800,
      fobUsd: 44.5,
      stock: 34,
      supplierId: 'SUP-0001',
      mediaUrl: mediaUrlById('media-rawx-duffel'),
    },
    {
      sku: 'HH-BAG-03',
      title: 'HANDFILM Modular Crossbody Sling',
      category: 'Travel & Carry',
      brandMark: 'HANDFILM',
      branchId: 'BD_D2C',
      specLabel: '1.6mm Matte Drum-Dyed Hide · Quick-Release',
      gsmOrMm: '1.6 mm',
      hardwareGrade: '316L Quick-Lock',
      moq: 30,
      leadTimeDays: 19,
      priceBdt: 6900,
      fobUsd: 26.5,
      stock: 52,
      supplierId: 'SUP-0006',
      mediaUrl: mediaUrlById('media-handfilm-portrait'),
    },
    {
      sku: 'HH-BAG-04',
      title: 'Executive Passport & Boarding Folio',
      category: 'Full-Grain Leather',
      brandMark: 'HANDFILM',
      branchId: 'JP_EXPORT',
      specLabel: '1.2mm Aniline Calfskin · Burnished Beeswax Edge',
      gsmOrMm: '1.2 mm',
      hardwareGrade: 'Hidden Magnetic Snap',
      moq: 50,
      leadTimeDays: 16,
      priceBdt: 3800,
      fobUsd: 15.0,
      stock: 11,
      supplierId: 'SUP-0005',
      mediaUrl: mediaUrlById('media-hh-folio'),
    },
    {
      sku: 'HH-BAG-05',
      title: 'Architectural Vertical Tote — Saddle Tan',
      category: 'Full-Grain Leather',
      brandMark: 'HANDS & HEAD',
      branchId: 'JP_EXPORT',
      specLabel: '2.2mm Unlined Single-Piece Bend · Saddle Stitch',
      gsmOrMm: '2.2 mm',
      hardwareGrade: 'Solid Brass Rivets',
      moq: 25,
      leadTimeDays: 21,
      priceBdt: 9600,
      fobUsd: 38.0,
      stock: 44,
      supplierId: 'SUP-0001',
      mediaUrl: mediaUrlById('media-atelier-hero'),
    },
    {
      sku: 'HH-BAG-06',
      title: 'Roll-Top Monochrome Backpack 24L',
      category: 'Travel & Carry',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '1.7mm Water-Repellent Grain · Brass Carabiner',
      gsmOrMm: '1.7 mm',
      hardwareGrade: '316L Matte Steel',
      moq: 20,
      leadTimeDays: 25,
      priceBdt: 13200,
      fobUsd: 51.0,
      stock: 27,
      supplierId: 'SUP-0006',
      mediaUrl: mediaUrlById('media-rawx-duffel'),
    },
    {
      sku: 'HH-BAG-07',
      title: 'Doctor Frame Briefcase — Espresso',
      category: 'Travel & Carry',
      brandMark: 'HANDS & HEAD',
      branchId: 'EU_WHOLESALE',
      specLabel: '2.1mm LWG Gold Veg-Tan · Lockable Steel Clasp',
      gsmOrMm: '2.1 mm',
      hardwareGrade: 'Brushed 316L Lock',
      moq: 15,
      leadTimeDays: 28,
      priceBdt: 16400,
      fobUsd: 62.5,
      stock: 14,
      supplierId: 'SUP-0005',
      mediaUrl: mediaUrlById('media-handfilm-bench'),
    },
    {
      sku: 'HH-BAG-08',
      title: 'Compact Lens & Cable Tech Dopp Kit',
      category: 'Full-Grain Leather',
      brandMark: 'HANDFILM',
      branchId: 'BD_D2C',
      specLabel: '1.5mm Pebbled Buffalo · Waterproof Ripstop Liner',
      gsmOrMm: '1.5 mm',
      hardwareGrade: 'YKK Brass No. 8',
      moq: 40,
      leadTimeDays: 16,
      priceBdt: 4300,
      fobUsd: 17.2,
      stock: 68,
      supplierId: 'SUP-0010',
      mediaUrl: mediaUrlById('media-hh-folio'),
    },
    {
      sku: 'HH-BAG-09',
      title: 'Saddle-Stitched Aniline Bi-Fold Heritage',
      category: 'Full-Grain Leather',
      brandMark: 'HANDS & HEAD',
      branchId: 'BD_D2C',
      specLabel: '1.4mm Full-Grain Cowhide · 6-Slot RFID Guard',
      gsmOrMm: '1.4 mm',
      hardwareGrade: 'RFID Shield Core',
      moq: 50,
      leadTimeDays: 14,
      priceBdt: 2800,
      fobUsd: 11.2,
      stock: 84,
      supplierId: 'SUP-0002',
      mediaUrl: mediaUrlById('media-hh-wallet'),
    },
  ];

  const apparel12: Omit<ScaleProduct, 'id' | 'collection' | 'status'>[] = [
    {
      sku: 'RX-APP-220-01',
      title: 'RAWx 220 GSM Architectural Compression Tank',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: '220 GSM Combed Ring-Spun Rib · Raw Neck',
      gsmOrMm: '220 GSM',
      hardwareGrade: 'Woven Satin Tab',
      moq: 150,
      leadTimeDays: 12,
      priceBdt: 1350,
      fobUsd: 5.4,
      stock: 280,
      supplierId: 'SUP-0012',
      mediaUrl: mediaUrlById('media-rawx-tee'),
    },
    {
      sku: 'RX-APP-240-02',
      title: 'RAWx 240 GSM Raw-Hem Studio Long Sleeve',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'JP_EXPORT',
      specLabel: '240 GSM Double-Mercerized Cotton · Overlocked',
      gsmOrMm: '240 GSM',
      hardwareGrade: 'Bar-Tack Stitch',
      moq: 120,
      leadTimeDays: 14,
      priceBdt: 2100,
      fobUsd: 8.2,
      stock: 165,
      supplierId: 'SUP-0012',
      mediaUrl: mediaUrlById('media-rawx-tee'),
    },
    {
      sku: 'RX-APP-260-03',
      title: 'RAWx 260 GSM Garment-Dyed Utility Polo',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '260 GSM Heavy Piqué · 316L Snap Placket',
      gsmOrMm: '260 GSM',
      hardwareGrade: '316L Micro-Snaps',
      moq: 100,
      leadTimeDays: 16,
      priceBdt: 2400,
      fobUsd: 9.6,
      stock: 112,
      supplierId: 'SUP-0018',
      mediaUrl: mediaUrlById('media-rawx-tee'),
    },
    {
      sku: 'RX-APP-280-04',
      title: 'RAWx 280 GSM Architectural Boxy Tee — Obsidian',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'JP_EXPORT',
      specLabel: '280 GSM Compact Jersey · Dropped Shoulder 3cm Rib',
      gsmOrMm: '280 GSM',
      hardwareGrade: 'Woven Satin Tab',
      moq: 100,
      leadTimeDays: 14,
      priceBdt: 1850,
      fobUsd: 7.4,
      stock: 310,
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-rawx-tee'),
    },
    {
      sku: 'RX-APP-280-05',
      title: 'RAWx 280 GSM Monolith Boxy Tee — Bone Chalk',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: '280 GSM Combed Jersey · Enzyme Softener Wash',
      gsmOrMm: '280 GSM',
      hardwareGrade: 'Tyvek Spec Tag',
      moq: 100,
      leadTimeDays: 14,
      priceBdt: 1850,
      fobUsd: 7.4,
      stock: 224,
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-rawx-tee'),
    },
    {
      sku: 'RX-APP-300-06',
      title: 'RAWx 300 GSM Waffle Thermal Architect Henley',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '300 GSM Honeycomb Thermal · Horn + Steel Buttons',
      gsmOrMm: '300 GSM',
      hardwareGrade: 'Matte Gunmetal',
      moq: 80,
      leadTimeDays: 16,
      priceBdt: 2650,
      fobUsd: 10.6,
      stock: 96,
      supplierId: 'SUP-0020',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
    {
      sku: 'RX-APP-320-07',
      title: 'RAWx 320 GSM Wide-Leg Technical Cargo Pant',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'JP_EXPORT',
      specLabel: '320 GSM Japanese Twill · YKK Metal Zips',
      gsmOrMm: '320 GSM',
      hardwareGrade: 'YKK Excella + 316L',
      moq: 60,
      leadTimeDays: 20,
      priceBdt: 3850,
      fobUsd: 15.2,
      stock: 74,
      supplierId: 'SUP-0021',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
    {
      sku: 'RX-APP-360-08',
      title: 'RAWx 360 GSM Drop-Shoulder Studio Crewneck',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '360 GSM Diagonal Loopback · Double-Needle Seam',
      gsmOrMm: '360 GSM',
      hardwareGrade: 'Reflective Thread',
      moq: 60,
      leadTimeDays: 17,
      priceBdt: 3250,
      fobUsd: 12.9,
      stock: 89,
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
    {
      sku: 'RX-APP-420-09',
      title: 'RAWx 420 GSM Concrete Heavy Hoodie — Obsidian',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: '420 GSM Loopback French Terry · Enzyme Washed',
      gsmOrMm: '420 GSM',
      hardwareGrade: 'Matte Gunmetal',
      moq: 50,
      leadTimeDays: 18,
      priceBdt: 4200,
      fobUsd: 16.5,
      stock: 142,
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
    {
      sku: 'RX-APP-420-10',
      title: 'RAWx 420 GSM Two-Way Heavy Zip Monolith Hoodie',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'EU_WHOLESALE',
      specLabel: '420 GSM Fleece · No. 8 Dual-Direction Brass Zip',
      gsmOrMm: '420 GSM',
      hardwareGrade: 'Solid Brass Two-Way',
      moq: 50,
      leadTimeDays: 19,
      priceBdt: 4650,
      fobUsd: 18.4,
      stock: 61,
      supplierId: 'SUP-0018',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
    {
      sku: 'RX-APP-450-11',
      title: 'RAWx 450 GSM Brushed Workwear Atelier Overshirt',
      category: 'Heavyweight Apparel',
      brandMark: 'HANDFILM',
      branchId: 'JP_EXPORT',
      specLabel: '450 GSM Bull Denim · Leather Elbow Patch Ready',
      gsmOrMm: '450 GSM',
      hardwareGrade: '316L Tack Buttons',
      moq: 40,
      leadTimeDays: 22,
      priceBdt: 5200,
      fobUsd: 20.8,
      stock: 17,
      supplierId: 'SUP-0021',
      mediaUrl: mediaUrlById('media-atelier-hero'),
    },
    {
      sku: 'RX-APP-340-12',
      title: 'RAWx 340 GSM Heavyweight Sweatpant — Tapered Cut',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: '340 GSM Compact Fleece · Steel-Tipped Drawcord',
      gsmOrMm: '340 GSM',
      hardwareGrade: '316L Aglet Tips',
      moq: 60,
      leadTimeDays: 15,
      priceBdt: 3100,
      fobUsd: 12.4,
      stock: 118,
      supplierId: 'SUP-0012',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    },
  ];

  const mergeList: ScaleProduct[] = [
    ...hideSteel15.map((p, idx) => ({
      ...p,
      id: `prd-hs-${idx + 1}`,
      collection: 'RAWx — Hide & Steel' as ScaleProductCollection,
      status: (p.stock <= 20 ? 'Low Stock' : 'Active') as 'Active' | 'Low Stock',
    })),
    ...vegTanBags9.map((p, idx) => ({
      ...p,
      id: `prd-bag-${idx + 1}`,
      collection: 'Vegetable-Tanned Bags' as ScaleProductCollection,
      status: (p.stock <= 20 ? 'Low Stock' : 'Active') as 'Active' | 'Low Stock',
    })),
    ...apparel12.map((p, idx) => ({
      ...p,
      id: `prd-app-${idx + 1}`,
      collection: 'Heavyweight Apparel' as ScaleProductCollection,
      status: (p.stock <= 20 ? 'Low Stock' : 'Active') as 'Active' | 'Low Stock',
    })),
  ];

  return mergeList;
}

// ============================================================================
// 2. 3,000 VERIFIED SUPPLIERS (BayXBengal RMG/Leather + Dongguan + Tokyo)
// ============================================================================
const SUPPLIER_PREFIXES_BD = [
  'Bengal', 'Padma', 'Jamuna', 'Meghna', 'Savar', 'Gazipur', 'Dhaka', 'Delta', 'Bay', 'Sonargaon',
  'Karnaphuli', 'Apex', 'Bexim', 'Envoy', 'Fakir', 'Ha-Meem', 'Pacific', 'Viyellatex', 'Snowtex',
  'Zaber', 'Concord', 'Nassa', 'Mondol', 'Ahsan', 'Square', 'Matin', 'Ananta', 'DBL', 'Bitopi',
  'Shanta', 'Epyllion', 'KDS', 'Urmi', 'Asrotex', 'Masco', 'Plummy', 'LWG Craft', 'Hazaribagh',
  'Titas', 'Surma', 'Teesta', 'Buriganga', 'Rupali', 'Atlas', 'Knitex', 'Heritage', 'Sovereign',
];
const SUPPLIER_SUFFIXES_BD: Record<SupplierDivision, string[]> = {
  Knitwear: ['Knitwear Ltd.', 'Compact Jersey Mills', 'Apparels Composite', 'Fleece & Knit PLC'],
  'Woven & Denim': ['Denim & Twill Ind.', 'Woven Garments Ltd.', 'Selvedge Mills', 'Workwear Apparel'],
  'Full-Grain Leather': ['Tanneries & Saddlery', 'Leathercraft Atelier', 'Hide & Bag Exports', 'Craft Leather Ltd.'],
  '316L & Brass Hardware': ['Metal Foundry BD', 'Precision Hardware Co.', 'Buckle & Trim Works'],
  'Lingerie & Seamless': ['Intimates Knitwear', 'Seamless Studio Ltd.', 'Fine Contour Apparel'],
};
const BD_DISTRICTS: SupplierDistrict[] = [
  'Dhaka', 'Gazipur', 'Savar', 'Narayanganj', 'Ashulia', 'Chattogram', 'Bagerhat/Satkhira',
];
const DIVISIONS: SupplierDivision[] = [
  'Knitwear', 'Woven & Denim', 'Full-Grain Leather', '316L & Brass Hardware', 'Lingerie & Seamless',
];
const MOQ_TIERS = [100, 150, 200, 250, 300, 450, 500, 800, 1000, 1500] as const;

function buildInitial3000Suppliers(): ScaleSupplier[] {
  const rng = createPrng(991042);
  const suppliers: ScaleSupplier[] = new Array(3000);

  // Anchor first 24 named flagship partners so SKU/Order references match crisp real names
  const anchorNames: {
    name: string;
    division: SupplierDivision;
    district: SupplierDistrict;
    country: 'Bangladesh' | 'China' | 'Japan';
    comp: SupplierCompliance[];
    moq: number;
    sample72h: boolean;
  }[] = [
    { name: 'BayXBengal Hazaribagh Heritage Tannery', division: 'Full-Grain Leather', district: 'Dhaka', country: 'Bangladesh', comp: ['ISO 9001', 'LWG Gold', 'BSCI'], moq: 100, sample72h: true },
    { name: 'Savar Leather & Saddlery Guild', division: 'Full-Grain Leather', district: 'Savar', country: 'Bangladesh', comp: ['ISO 9001', 'LWG Gold', 'SEDEX'], moq: 100, sample72h: true },
    { name: 'Gazipur 420 GSM Heavy Fleece Mills', division: 'Knitwear', district: 'Gazipur', country: 'Bangladesh', comp: ['ISO 9001', 'BSCI', 'SEDEX'], moq: 250, sample72h: true },
    { name: 'Dongguan 316L Marine Foundry Co.', division: '316L & Brass Hardware', district: 'Dongguan', country: 'China', comp: ['ISO 9001', 'SEDEX'], moq: 200, sample72h: true },
    { name: 'Himeji Aniline Calf Tannery KK', division: 'Full-Grain Leather', district: 'Tokyo/Himeji', country: 'Japan', comp: ['ISO 9001', 'LWG Gold'], moq: 100, sample72h: true },
    { name: 'Narayanganj Bag & Folio Works', division: 'Full-Grain Leather', district: 'Narayanganj', country: 'Bangladesh', comp: ['ISO 9001', 'LWG Gold', 'BSCI'], moq: 150, sample72h: true },
    { name: 'Ashulia Knit & Seamless Studio', division: 'Lingerie & Seamless', district: 'Ashulia', country: 'Bangladesh', comp: ['ISO 9001', 'BSCI', 'SEDEX'], moq: 300, sample72h: true },
    { name: 'Chattogram Export Canvas & Denim', division: 'Woven & Denim', district: 'Chattogram', country: 'Bangladesh', comp: ['ISO 9001', 'BSCI'], moq: 300, sample72h: true },
    { name: 'Tokyo Precision Harness Atelier', division: 'Full-Grain Leather', district: 'Tokyo/Himeji', country: 'Japan', comp: ['ISO 9001', 'LWG Gold'], moq: 100, sample72h: true },
    { name: 'Dhaka Banani Sample & Cut Room', division: 'Full-Grain Leather', district: 'Dhaka', country: 'Bangladesh', comp: ['ISO 9001', 'LWG Gold', 'SEDEX'], moq: 100, sample72h: true },
    { name: 'Dongguan Solid Brass Buckles Ltd.', division: '316L & Brass Hardware', district: 'Dongguan', country: 'China', comp: ['ISO 9001', 'BSCI'], moq: 200, sample72h: true },
    { name: 'Gazipur Compact Jersey Composite', division: 'Knitwear', district: 'Gazipur', country: 'Bangladesh', comp: ['ISO 9001', 'BSCI', 'LWG Gold'], moq: 200, sample72h: true },
  ];

  for (let i = 0; i < 3000; i += 1) {
    const numStr = String(i + 1).padStart(4, '0');
    const id = `SUP-${numStr}`;

    if (i < anchorNames.length) {
      const a = anchorNames[i];
      suppliers[i] = {
        id,
        name: a.name,
        division: a.division,
        district: a.district,
        country: a.country,
        compliance: a.comp,
        moq: a.moq,
        sample72h: a.sample72h,
        leadTimeDays: 14 + (i % 7),
        rating: Number((4.7 + (i % 3) * 0.1).toFixed(1)),
        capacityMonthly: 18000 + i * 2500,
        contactEmail: `rfq.${id.toLowerCase()}@bayxbengal.org`,
        bayxUrl: `https://bayxbengal.handsandhead.com/suppliers/${id.toLowerCase()}`,
        verified: true,
      };
      continue;
    }

    const rRegion = rng();
    let country: 'Bangladesh' | 'China' | 'Japan' = 'Bangladesh';
    let district: SupplierDistrict;
    let division: SupplierDivision;

    if (rRegion < 0.82) {
      country = 'Bangladesh';
      district = BD_DISTRICTS[Math.floor(rng() * BD_DISTRICTS.length)];
      if (district === 'Bagerhat/Satkhira' || district === 'Savar') {
        division = rng() < 0.68 ? 'Full-Grain Leather' : DIVISIONS[Math.floor(rng() * DIVISIONS.length)];
      } else if (district === 'Narayanganj' || district === 'Gazipur') {
        division = rng() < 0.55 ? 'Knitwear' : DIVISIONS[Math.floor(rng() * 3)];
      } else {
        division = DIVISIONS[Math.floor(rng() * DIVISIONS.length)];
      }
    } else if (rRegion < 0.92) {
      country = 'China';
      district = 'Dongguan';
      division = '316L & Brass Hardware';
    } else {
      country = 'Japan';
      district = 'Tokyo/Himeji';
      division = rng() < 0.7 ? 'Full-Grain Leather' : 'Woven & Denim';
    }

    const pref =
      country === 'China'
        ? ['Dongguan YKK Alloy', 'Pearl River Cast', 'Shenzhen CNC Trim', 'Canton Stainless'][i % 4]
        : country === 'Japan'
          ? ['Kojima Indigo', 'Himeji Bridle', 'Tochigi Natural', 'Okayama Loom'][i % 4]
          : SUPPLIER_PREFIXES_BD[i % SUPPLIER_PREFIXES_BD.length];
    const sufList = SUPPLIER_SUFFIXES_BD[division];
    const suf = sufList[Math.floor(i / 7) % sufList.length];
    const unitTag = i >= 100 ? ` · Unit ${((i % 28) + 1).toString().padStart(2, '0')}` : '';
    const name = `${pref} ${suf}${unitTag}`;

    const compliance: SupplierCompliance[] = ['ISO 9001'];
    if (rng() > 0.25) compliance.push('BSCI');
    if (rng() > 0.38) compliance.push('SEDEX');
    if (division === 'Full-Grain Leather' || rng() > 0.62) compliance.push('LWG Gold');

    const moq = MOQ_TIERS[Math.floor(rng() * MOQ_TIERS.length)];
    const sample72h = rng() > 0.32;

    suppliers[i] = {
      id,
      name,
      division,
      district,
      country,
      compliance,
      moq,
      sample72h,
      leadTimeDays: 12 + Math.floor(rng() * 18),
      rating: Number((4.2 + rng() * 0.8).toFixed(1)),
      capacityMonthly: (10 + Math.floor(rng() * 90)) * 500,
      contactEmail: `sourcing.${id.toLowerCase()}@bayxbengal.org`,
      bayxUrl: `https://bayxbengal.handsandhead.com/suppliers/${id.toLowerCase()}`,
      verified: true,
    };
  }

  return suppliers;
}

// ============================================================================
// 3. 15,000 CUSTOMERS (CUST-00001 to CUST-15000)
// ============================================================================
const BD_FIRST_NAMES = [
  'Aarav', 'Nadia', 'Tariq', 'Farhana', 'Rafiq', 'Tasnim', 'Zayed', 'Maliha', 'Mahmud', 'Sabina',
  'Imran', 'Samira', 'Tanvir', 'Nusrat', 'Faisal', 'Raisa', 'Sajid', 'Anika', 'Karim', 'Meher',
  'Adnan', 'Lamia', 'Shafiq', 'Tania', 'Omar', 'Zara', 'Nabil', 'Sadia', 'Hassan', 'Elina',
];
const BD_LAST_NAMES = [
  'Rahman', 'Karim', 'Mahmud', 'Chowdhury', 'Islam', 'Ahmed', 'Hossain', 'Sultana', 'Khan', 'Akter',
  'Siddiqui', 'Miah', 'Patwary', 'Talukder', 'Bhuiyan', 'Kabir', 'Haq', 'Barua', 'Uddin', 'Zaman',
];
const INTL_FIRST_NAMES = [
  'Hendrik', 'Kenji', 'Lukas', 'Camille', 'Sanne', 'Erik', 'Matteo', 'Yuki', 'Pieter', 'Clara',
  'Oliver', 'Amelie', 'Hiroshi', 'Freja', 'Jonas', 'Sofia', 'Noah', 'Chloe', 'Aoi', 'Felix',
];
const INTL_LAST_NAMES = [
  'Van Dijk', 'Takahashi', 'Weber', 'Laurent', 'De Vries', 'Lindqvist', 'Moretti', 'Sato', 'Peeters', 'Keller',
  'Bennett', 'Dubois', 'Tanaka', 'Bergstrom', 'Vogel', 'Conti', 'Mercer', 'Moreau', 'Nakamura', 'Fischer',
];
const INTL_COMPANIES = [
  'Atelier Noord BV', 'Shibuya Monochrome KK', 'Korperwerk Berlin GmbH', 'Galerie Marais SARL', 'Nordic Form AB',
  'Officina Milano Srl', 'Namba Select Store', 'Antwerp Craft Co.', 'Limmat Goods AG', 'Mercer Street Dry Goods',
  'Shoreditch Archive Ltd', 'Kansai Leather House', 'Kreuzberg Atelier GmbH', 'Kanal Concepts BV',
];
const BD_CITIES = ['Dhaka', 'Chattogram', 'Sylhet', 'Khulna'] as const;
const INTL_HUBS: { city: string; country: string; branch: Exclude<BranchId, 'ALL'>; seg: ScaleCustomerSegment; dial: string }[] = [
  { city: 'Amsterdam', country: 'Netherlands', branch: 'EU_WHOLESALE', seg: 'EU Distributor', dial: '+31' },
  { city: 'Tokyo', country: 'Japan', branch: 'JP_EXPORT', seg: 'JP Concept Store', dial: '+81' },
  { city: 'Berlin', country: 'Germany', branch: 'EU_WHOLESALE', seg: 'B2B Key Account', dial: '+49' },
  { city: 'Paris', country: 'France', branch: 'EU_WHOLESALE', seg: 'EU Distributor', dial: '+33' },
  { city: 'Stockholm', country: 'Sweden', branch: 'EU_WHOLESALE', seg: 'B2B Key Account', dial: '+46' },
  { city: 'Milan', country: 'Italy', branch: 'EU_WHOLESALE', seg: 'EU Distributor', dial: '+39' },
  { city: 'Osaka', country: 'Japan', branch: 'JP_EXPORT', seg: 'JP Concept Store', dial: '+81' },
  { city: 'Antwerp', country: 'Belgium', branch: 'EU_WHOLESALE', seg: 'EU Distributor', dial: '+32' },
  { city: 'Zurich', country: 'Switzerland', branch: 'EU_WHOLESALE', seg: 'B2B Key Account', dial: '+41' },
  { city: 'New York', country: 'United States', branch: 'EU_WHOLESALE', seg: 'B2B Key Account', dial: '+1' },
  { city: 'London', country: 'United Kingdom', branch: 'EU_WHOLESALE', seg: 'B2B Key Account', dial: '+44' },
];
const LAST_ACTIVE_LABELS = [
  '12m ago', '38m ago', '1h ago', '3h ago', '5h ago', 'Today', 'Yesterday', '2d ago', '4d ago', '7d ago', '14d ago', '30d ago',
];

function buildInitial15000Customers(): ScaleCustomer[] {
  const rng = createPrng(202615000);
  const customers: ScaleCustomer[] = new Array(15000);

  for (let i = 0; i < 15000; i += 1) {
    const idNum = String(i + 1).padStart(5, '0');
    const id = `CUST-${idNum}`;

    // Preserve familiar top flagship accounts first
    if (i === 0) {
      customers[i] = {
        id,
        name: 'Hendrik Van Dijk',
        company: 'Atelier Noord BV',
        email: 'h.vandijk@ateliernoord.nl',
        phone: '+31 20 808 4418',
        segment: 'EU Distributor',
        branchId: 'EU_WHOLESALE',
        city: 'Amsterdam',
        country: 'Netherlands',
        tags: ['B2B-EXPORT', 'REPEAT-5X', 'LC-APPROVED', 'EUDR'],
        ordersCount: 14,
        lifetimeSpendBdt: 4820000,
        lastOrderAt: '1h ago',
        createdAt: '2025-03-14',
      };
      continue;
    }
    if (i === 1) {
      customers[i] = {
        id,
        name: 'Kenji Takahashi',
        company: 'Shibuya Monochrome KK',
        email: 'k.takahashi@shibuyamono.jp',
        phone: '+81 3 6427 2204',
        segment: 'JP Concept Store',
        branchId: 'JP_EXPORT',
        city: 'Tokyo',
        country: 'Japan',
        tags: ['JP-CONCEPT', 'REPEAT-5X', 'RAWX-DROP'],
        ordersCount: 9,
        lifetimeSpendBdt: 3190000,
        lastOrderAt: '3h ago',
        createdAt: '2025-05-02',
      };
      continue;
    }
    if (i === 2) {
      customers[i] = {
        id,
        name: 'Lukas Weber',
        company: 'Korperwerk Berlin GmbH',
        email: 'l.weber@korperwerk.de',
        phone: '+49 30 9018 4412',
        segment: 'B2B Key Account',
        branchId: 'EU_WHOLESALE',
        city: 'Berlin',
        country: 'Germany',
        tags: ['B2B-EXPORT', 'REPEAT-5X', 'LEATHER-PATRON'],
        ordersCount: 11,
        lifetimeSpendBdt: 3940000,
        lastOrderAt: 'Yesterday',
        createdAt: '2025-04-19',
      };
      continue;
    }
    if (i === 3) {
      customers[i] = {
        id,
        name: 'Aarav Rahman',
        email: 'aarav.rahman@dhaka.com.bd',
        phone: '+8801711-009482',
        segment: 'VIP D2C',
        branchId: 'BD_D2C',
        city: 'Dhaka',
        country: 'Bangladesh',
        tags: ['VIP-D2C', 'REPEAT-5X', 'RAWX-DROP'],
        ordersCount: 7,
        lifetimeSpendBdt: 64200,
        lastOrderAt: '12m ago',
        createdAt: '2025-07-11',
      };
      continue;
    }
    if (i === 4) {
      customers[i] = {
        id,
        name: 'Nadia Karim',
        email: 'nadia.karim@gulshanmail.bd',
        phone: '+8801819-441029',
        segment: 'VIP D2C',
        branchId: 'BD_D2C',
        city: 'Dhaka',
        country: 'Bangladesh',
        tags: ['VIP-D2C', 'REPEAT-5X', 'LEATHER-PATRON'],
        ordersCount: 5,
        lifetimeSpendBdt: 41800,
        lastOrderAt: '5h ago',
        createdAt: '2025-08-23',
      };
      continue;
    }

    const isBdD2c = rng() < 0.72; // ~72% BD VIP D2C (~10,800), ~28% International B2B/EU/JP (~4,200)
    if (isBdD2c) {
      const f = BD_FIRST_NAMES[(i * 7 + Math.floor(rng() * 5)) % BD_FIRST_NAMES.length];
      const l = BD_LAST_NAMES[(i * 11 + Math.floor(rng() * 7)) % BD_LAST_NAMES.length];
      const name = `${f} ${l}`;
      const city = BD_CITIES[Math.floor(rng() * BD_CITIES.length)];
      const ordersCount = rng() < 0.28 ? 5 + Math.floor(rng() * 9) : 1 + Math.floor(rng() * 4);
      const ltv = ordersCount * (2400 + Math.floor(rng() * 6800));
      const tags = ['VIP-D2C'];
      if (ordersCount >= 5) tags.push('REPEAT-5X');
      tags.push(i % 2 === 0 ? 'RAWX-DROP' : 'LEATHER-PATRON');

      customers[i] = {
        id,
        name,
        email: `${f.toLowerCase()}.${l.toLowerCase()}.${i + 1}@handsandhead.bd`,
        phone: `+8801${7 + (i % 3)}${String(1000000 + ((i * 7919) % 8999999)).slice(0, 8)}`,
        segment: 'VIP D2C',
        branchId: 'BD_D2C',
        city,
        country: 'Bangladesh',
        tags,
        ordersCount,
        lifetimeSpendBdt: ltv,
        lastOrderAt: LAST_ACTIVE_LABELS[i % LAST_ACTIVE_LABELS.length],
        createdAt: `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      };
    } else {
      const hub = INTL_HUBS[i % INTL_HUBS.length];
      const f = INTL_FIRST_NAMES[(i * 5) % INTL_FIRST_NAMES.length];
      const l = INTL_LAST_NAMES[(i * 9) % INTL_LAST_NAMES.length];
      const name = `${f} ${l}`;
      const compBase = INTL_COMPANIES[(i + Math.floor(i / 11)) % INTL_COMPANIES.length];
      const company = `${compBase} #${Math.floor(i / 25) + 1}`;
      const ordersCount = rng() < 0.44 ? 5 + Math.floor(rng() * 14) : 1 + Math.floor(rng() * 4);
      const ltv = ordersCount * (185000 + Math.floor(rng() * 340000));
      const tags = ['B2B-EXPORT'];
      if (ordersCount >= 5) tags.push('REPEAT-5X');
      if (hub.country === 'Japan') tags.push('JP-CONCEPT');
      else tags.push('LC-APPROVED');

      customers[i] = {
        id,
        name,
        company,
        email: `${f.toLowerCase()}.${l.toLowerCase().replace(/\s+/g, '')}${i + 1}@export-trade.io`,
        phone: `${hub.dial} ${20 + (i % 70)} ${1000 + (i % 8900)} ${100 + (i % 890)}`,
        segment: hub.seg,
        branchId: hub.branch,
        city: hub.city,
        country: hub.country,
        tags,
        ordersCount,
        lifetimeSpendBdt: ltv,
        lastOrderAt: LAST_ACTIVE_LABELS[i % LAST_ACTIVE_LABELS.length],
        createdAt: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`,
      };
    }
  }

  return customers;
}

// ============================================================================
// 4. 60 LINKED ORDERS (ORD-1001 to ORD-1060)
// ============================================================================
const ORDER_STATUSES: ScaleOrderStatus[] = [
  'Paid',
  'LC Opened',
  'In Production',
  'QA Passed ±1.2mm',
  'Shipped',
  'Delivered',
];

function buildInitial60Orders(
  customers: ScaleCustomer[],
  suppliers: ScaleSupplier[],
  products: ScaleProduct[]
): ScaleOrder[] {
  const rng = createPrng(10602026);
  const orders: ScaleOrder[] = [];

  for (let i = 0; i < 60; i += 1) {
    const orderNum = `ORD-${1001 + i}`;
    const custIndex = i < 5 ? i : (i * 241) % customers.length;
    const customer = customers[custIndex];
    const prodA = products[(i * 3) % products.length];
    const prodB = products[(i * 7 + 5) % products.length];
    const sup =
      suppliers.find((s) => s.id === prodA.supplierId) ||
      suppliers[(i * 37) % 100];

    const isB2B = customer.segment !== 'VIP D2C';
    const qtyA = isB2B ? 40 + ((i * 15) % 180) : 1 + (i % 3);
    const qtyB = isB2B ? 30 + ((i * 10) % 120) : i % 2 === 0 ? 1 : 0;

    const lineItems: ScaleOrderLineItem[] = [
      {
        sku: prodA.sku,
        title: prodA.title,
        qty: qtyA,
        unitPriceBdt: isB2B ? Math.round(prodA.fobUsd * 120) : prodA.priceBdt,
        gsmOrMm: prodA.gsmOrMm,
      },
    ];
    if (qtyB > 0) {
      lineItems.push({
        sku: prodB.sku,
        title: prodB.title,
        qty: qtyB,
        unitPriceBdt: isB2B ? Math.round(prodB.fobUsd * 120) : prodB.priceBdt,
        gsmOrMm: prodB.gsmOrMm,
      });
    }

    const totalUnits = lineItems.reduce((sum, li) => sum + li.qty, 0);
    const totalBdt = lineItems.reduce((sum, li) => sum + li.qty * li.unitPriceBdt, 0);
    const skuSummary = lineItems.map((li) => `${li.sku} (${li.qty})`).join(', ');

    const channel: ScaleOrderChannel =
      customer.branchId === 'EU_WHOLESALE'
        ? 'EU Wholesale'
        : customer.branchId === 'JP_EXPORT'
          ? 'Japan Export'
          : i % 3 === 0
            ? 'RAWx Drop'
            : 'Dhaka D2C';

    const status = ORDER_STATUSES[(i + Math.floor(rng() * 2)) % ORDER_STATUSES.length];
    const paymentMethod: ScaleOrder['paymentMethod'] =
      customer.branchId === 'BD_D2C'
        ? i % 2 === 0
          ? 'Nagad'
          : 'COD'
        : status === 'LC Opened' || i % 3 === 0
          ? 'LC At Sight'
          : i % 2 === 0
            ? 'Wire TT'
            : 'PayPal';

    const incoterm: ScaleOrder['incoterm'] =
      customer.branchId === 'BD_D2C'
        ? 'DOMESTIC'
        : customer.branchId === 'EU_WHOLESALE'
          ? i % 2 === 0
            ? 'DDP'
            : 'FOB'
          : 'EXW';

    const totalDisplay =
      customer.branchId === 'EU_WHOLESALE'
        ? `€${Math.round(totalBdt / 128).toLocaleString()}`
        : customer.branchId === 'JP_EXPORT'
          ? `¥${Math.round(totalBdt * 1.26).toLocaleString()}`
          : `৳${totalBdt.toLocaleString()}`;

    const dayNum = String(1 + (i % 11)).padStart(2, '0');
    const hourNum = String(9 + (i % 12)).padStart(2, '0');

    orders.push({
      id: orderNum,
      orderNumber: orderNum,
      customerId: customer.id,
      customerName: customer.name,
      company: customer.company,
      customerEmail: customer.email,
      supplierId: sup.id,
      supplierName: sup.name,
      branchId: customer.branchId,
      channel,
      status,
      paymentMethod,
      incoterm,
      lineItems,
      skuSummary,
      totalUnits,
      totalBdt,
      totalDisplay,
      destination: `${customer.city}, ${customer.country}`,
      createdAt: i < 4 ? `${(i + 1) * 14}m ago` : i < 12 ? `${i - 2}h ago` : `Dec ${dayNum}`,
      isoDate: `2026-12-${dayNum}T${hourNum}:00:00Z`,
    });
  }

  return orders.reverse(); // Newest ORD-1060 first
}

// ============================================================================
// 5. INDEXEDDB PERSISTENCE + IN-MEMORY FAST PREFIX/TOKEN INDEX ENGINE
// ============================================================================
function openScaleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openScaleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openScaleDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

interface ScaleEngineMemory {
  initialized: boolean;
  hydratedFromIdb: boolean;
  customers: ScaleCustomer[];
  suppliers: ScaleSupplier[];
  orders: ScaleOrder[];
  products: ScaleProduct[];
  rfqs: RfqRecord[];
  customerSearchLines: string[];
  supplierSearchLines: string[];
  customerPrefix2: Map<string, number[]>;
  supplierPrefix2: Map<string, number[]>;
  indexBuildMs: number;
}

const mem: ScaleEngineMemory = {
  initialized: false,
  hydratedFromIdb: false,
  customers: [],
  suppliers: [],
  orders: [],
  products: [],
  rfqs: [],
  customerSearchLines: [],
  supplierSearchLines: [],
  customerPrefix2: new Map(),
  supplierPrefix2: new Map(),
  indexBuildMs: 0,
};

const listeners = new Set<() => void>();
let snapshotVersion = 0;

function notifyListeners() {
  snapshotVersion += 1;
  listeners.forEach((fn) => fn());
}

function addTokenPrefixes(map: Map<string, number[]>, text: string, idx: number) {
  const tokens = text.split(/[\s,.\-_/|]+/);
  const seen = new Set<string>();
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.length < 2) continue;
    const p2 = tok.slice(0, 2);
    if (!seen.has(p2)) {
      seen.add(p2);
      let arr = map.get(p2);
      if (!arr) {
        arr = [];
        map.set(p2, arr);
      }
      arr.push(idx);
    }
  }
}

function rebuildSearchIndexes() {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const cLines = new Array<string>(mem.customers.length);
  const cPref = new Map<string, number[]>();

  for (let i = 0; i < mem.customers.length; i += 1) {
    const c = mem.customers[i];
    const line = `${c.id} ${c.name} ${c.company || ''} ${c.email} ${c.phone} ${c.city} ${c.country} ${c.segment} ${c.tags.join(' ')}`.toLowerCase();
    cLines[i] = line;
    addTokenPrefixes(cPref, line, i);
  }

  const sLines = new Array<string>(mem.suppliers.length);
  const sPref = new Map<string, number[]>();

  for (let i = 0; i < mem.suppliers.length; i += 1) {
    const s = mem.suppliers[i];
    const line = `${s.id} ${s.name} ${s.division} ${s.district} ${s.country} ${s.compliance.join(' ')}`.toLowerCase();
    sLines[i] = line;
    addTokenPrefixes(sPref, line, i);
  }

  mem.customerSearchLines = cLines;
  mem.customerPrefix2 = cPref;
  mem.supplierSearchLines = sLines;
  mem.supplierPrefix2 = sPref;

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  mem.indexBuildMs = Math.max(1, Math.round(t1 - t0));
}

function ensureBootSynchronously() {
  if (mem.initialized) return;
  const products = buildInitial36Products();
  const suppliers = buildInitial3000Suppliers();
  const customers = buildInitial15000Customers();
  const orders = buildInitial60Orders(customers, suppliers, products);
  const rfqs: RfqRecord[] = [
    {
      id: 'RFQ-8801',
      supplierId: 'SUP-0001',
      supplierName: suppliers[0].name,
      sku: 'HH-BAG-01',
      quantity: 120,
      targetFobUsd: 51.5,
      sample72hRequested: true,
      notes: '1.8mm LWG Gold Buffalo · YKK Excella Solid Brass',
      status: 'Quoted',
      createdAt: '2h ago',
    },
    {
      id: 'RFQ-8802',
      supplierId: 'SUP-0003',
      supplierName: suppliers[2].name,
      sku: 'RX-APP-420-09',
      quantity: 500,
      targetFobUsd: 15.8,
      sample72hRequested: true,
      notes: '420 GSM Loopback Terry · <1.2% enzyme shrinkage target',
      status: 'Sample Dispatch',
      createdAt: 'Yesterday',
    },
  ];

  mem.products = products;
  mem.suppliers = suppliers;
  mem.customers = customers;
  mem.orders = orders;
  mem.rfqs = rfqs;
  mem.initialized = true;
  rebuildSearchIndexes();

  // Asynchronous IndexedDB hydration / persistence without blocking UI boot
  void hydrateOrPersistInitialIdb();
}

async function hydrateOrPersistInitialIdb() {
  const version = await idbGet<string>('seed_version');
  if (version === DATASET_SEED_VERSION) {
    const [idbCust, idbSup, idbOrd, idbProd, idbRfq] = await Promise.all([
      idbGet<ScaleCustomer[]>('customers'),
      idbGet<ScaleSupplier[]>('suppliers'),
      idbGet<ScaleOrder[]>('orders'),
      idbGet<ScaleProduct[]>('products'),
      idbGet<RfqRecord[]>('rfqs'),
    ]);
    if (
      Array.isArray(idbCust) &&
      idbCust.length >= 15000 &&
      Array.isArray(idbSup) &&
      idbSup.length >= 3000 &&
      Array.isArray(idbOrd) &&
      idbOrd.length >= 50 &&
      Array.isArray(idbProd) &&
      idbProd.length >= 30
    ) {
      mem.customers = idbCust;
      mem.suppliers = idbSup;
      mem.orders = idbOrd;
      mem.products = idbProd;
      mem.rfqs = Array.isArray(idbRfq) ? idbRfq : mem.rfqs;
      mem.hydratedFromIdb = true;
      rebuildSearchIndexes();
      notifyListeners();
      return;
    }
  }

  // First boot or version upgrade: persist the exact 15K / 3K / 60 / 36 seed cleanly to IndexedDB
  await Promise.all([
    idbPut('seed_version', DATASET_SEED_VERSION),
    idbPut('customers', mem.customers),
    idbPut('suppliers', mem.suppliers),
    idbPut('orders', mem.orders),
    idbPut('products', mem.products),
    idbPut('rfqs', mem.rfqs),
  ]);
  mem.hydratedFromIdb = true;
  notifyListeners();
}

// ============================================================================
// 6. FAST INDEXED QUERIES (<25ms)
// ============================================================================
export interface CustomerQueryParams {
  query: string;
  segment: 'All' | ScaleCustomerSegment | 'Repeat 5+ Orders';
  branch: BranchId;
  sortBy: 'id_asc' | 'ltv_desc' | 'orders_desc';
  page: number;
  pageSize: number;
}

export interface CustomerQueryResult {
  pageItems: ScaleCustomer[];
  totalMatched: number;
  queryMs: number;
  totalLtvBdt: number;
  repeatCount: number;
  repeatRatePct: number;
}

export function queryScaleCustomers(params: CustomerQueryParams): CustomerQueryResult {
  ensureBootSynchronously();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const q = params.query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  let candidateIndices: number[] | null = null;

  if (tokens.length > 0 && tokens[0].length >= 2) {
    const pref = tokens[0].slice(0, 2);
    candidateIndices = mem.customerPrefix2.get(pref) || [];
  }

  const matched: ScaleCustomer[] = [];
  let totalLtvBdt = 0;
  let repeatCount = 0;

  const inspectIndex = (i: number) => {
    const c = mem.customers[i];
    if (params.branch !== 'ALL' && c.branchId !== params.branch) return;
    if (params.segment === 'Repeat 5+ Orders') {
      if (c.ordersCount < 5) return;
    } else if (params.segment !== 'All' && c.segment !== params.segment) {
      return;
    }
    if (tokens.length > 0) {
      const line = mem.customerSearchLines[i];
      for (let t = 0; t < tokens.length; t += 1) {
        if (!line.includes(tokens[t])) return;
      }
    }
    matched.push(c);
    totalLtvBdt += c.lifetimeSpendBdt;
    if (c.ordersCount >= 5) repeatCount += 1;
  };

  if (candidateIndices !== null) {
    for (let k = 0; k < candidateIndices.length; k += 1) {
      inspectIndex(candidateIndices[k]);
    }
  } else {
    for (let i = 0; i < mem.customers.length; i += 1) {
      inspectIndex(i);
    }
  }

  if (params.sortBy === 'ltv_desc') {
    matched.sort((a, b) => b.lifetimeSpendBdt - a.lifetimeSpendBdt);
  } else if (params.sortBy === 'orders_desc') {
    matched.sort((a, b) => b.ordersCount - a.ordersCount);
  }

  const start = Math.max(0, (params.page - 1) * params.pageSize);
  const pageItems = matched.slice(start, start + params.pageSize);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    pageItems,
    totalMatched: matched.length,
    queryMs: Math.max(0.4, Number((t1 - t0).toFixed(1))),
    totalLtvBdt,
    repeatCount,
    repeatRatePct: matched.length > 0 ? Number(((repeatCount / matched.length) * 100).toFixed(1)) : 0,
  };
}

export interface SupplierQueryParams {
  query: string;
  division: 'All' | SupplierDivision;
  district: 'All' | SupplierDistrict;
  compliance: 'All' | SupplierCompliance;
  maxMoq: number | null;
  only72hSample: boolean;
  page: number;
  pageSize: number;
}

export interface SupplierQueryResult {
  pageItems: ScaleSupplier[];
  totalMatched: number;
  queryMs: number;
  sample72hCount: number;
  lwgGoldCount: number;
}

export function queryScaleSuppliers(params: SupplierQueryParams): SupplierQueryResult {
  ensureBootSynchronously();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const q = params.query.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  let candidateIndices: number[] | null = null;

  if (tokens.length > 0 && tokens[0].length >= 2) {
    candidateIndices = mem.supplierPrefix2.get(tokens[0].slice(0, 2)) || [];
  }

  const matched: ScaleSupplier[] = [];
  let sample72hCount = 0;
  let lwgGoldCount = 0;

  const inspectIndex = (i: number) => {
    const s = mem.suppliers[i];
    if (params.division !== 'All' && s.division !== params.division) return;
    if (params.district !== 'All' && s.district !== params.district) return;
    if (params.compliance !== 'All' && !s.compliance.includes(params.compliance)) return;
    if (params.maxMoq !== null && s.moq > params.maxMoq) return;
    if (params.only72hSample && !s.sample72h) return;
    if (tokens.length > 0) {
      const line = mem.supplierSearchLines[i];
      for (let t = 0; t < tokens.length; t += 1) {
        if (!line.includes(tokens[t])) return;
      }
    }
    matched.push(s);
    if (s.sample72h) sample72hCount += 1;
    if (s.compliance.includes('LWG Gold')) lwgGoldCount += 1;
  };

  if (candidateIndices !== null) {
    for (let k = 0; k < candidateIndices.length; k += 1) {
      inspectIndex(candidateIndices[k]);
    }
  } else {
    for (let i = 0; i < mem.suppliers.length; i += 1) {
      inspectIndex(i);
    }
  }

  const start = Math.max(0, (params.page - 1) * params.pageSize);
  const pageItems = matched.slice(start, start + params.pageSize);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    pageItems,
    totalMatched: matched.length,
    queryMs: Math.max(0.3, Number((t1 - t0).toFixed(1))),
    sample72hCount,
    lwgGoldCount,
  };
}

// ============================================================================
// 7. NATURAL-LANGUAGE LOCAL BRAIN QUERY OVER 15K / 60 / 3K / 36
// ============================================================================
export function queryScaleBrain(prompt: string): ScaleQueryIntentResult {
  ensureBootSynchronously();
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const q = prompt.toLowerCase();

  // Check if the query targets Customers, Suppliers, Orders, or Products
  if (/supplier|factory|mill|tannery|gazipur|savar|narayanganj|ashulia|chattogram|dongguan|lwg|bsci|sedex|moq/.test(q)) {
    const districts: SupplierDistrict[] = [
      'Dhaka', 'Gazipur', 'Savar', 'Narayanganj', 'Ashulia', 'Chattogram', 'Bagerhat/Satkhira', 'Dongguan', 'Tokyo/Himeji',
    ];
    const matchedDistrict = districts.find((d) => q.includes(d.toLowerCase().split('/')[0])) || 'All';
    const matchedCompliance: 'All' | SupplierCompliance = q.includes('lwg')
      ? 'LWG Gold'
      : q.includes('bsci')
        ? 'BSCI'
        : q.includes('sedex')
          ? 'SEDEX'
          : q.includes('iso')
            ? 'ISO 9001'
            : 'All';
    const moqMatch = q.match(/(?:under|below|<=|<|max)\s*(\d+)\s*(?:moq)?/);
    const maxMoq = moqMatch ? parseInt(moqMatch[1], 10) : null;
    const only72h = /72h|sample/.test(q);

    const res = queryScaleSuppliers({
      query: '',
      division: 'All',
      district: matchedDistrict,
      compliance: matchedCompliance,
      maxMoq,
      only72hSample: only72h,
      page: 1,
      pageSize: 8,
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'suppliers',
      titleEn: `Matched ${res.totalMatched.toLocaleString()} Verified Suppliers`,
      titleBn: `${res.totalMatched.toLocaleString()}টি যাচাইকৃত সাপ্লায়ার পাওয়া গেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: res.totalMatched,
      summaryTokens: [
        matchedDistrict !== 'All' ? matchedDistrict : 'ALL DISTRICTS',
        matchedCompliance !== 'All' ? matchedCompliance : 'VERIFIED',
        maxMoq ? `MOQ <= ${maxMoq}` : 'ALL MOQ',
      ],
      targetNav: 'Suppliers',
      previewRows: res.pageItems.map((s) => ({
        id: s.id,
        primary: `${s.id} · ${s.name}`,
        secondary: `${s.district}, ${s.country} · ${s.division} · ${s.compliance.join(', ')}`,
        metric: `MOQ ${s.moq}`,
        badge: s.sample72h ? '72H SAMPLE' : `${s.leadTimeDays}D LEAD`,
      })),
    };
  }

  if (/customer|buyer|client|vip|b2b|japan|tokyo|osaka|europe|amsterdam|berlin|paris|london|dhaka|repeat/.test(q)) {
    const cityCountries = ['japan', 'tokyo', 'osaka', 'amsterdam', 'berlin', 'paris', 'london', 'dhaka', 'chattogram', 'sylhet', 'stockholm', 'milan', 'new york'];
    const placeToken = cityCountries.find((p) => q.includes(p)) || '';
    const wantsRepeat = /repeat|5\+/.test(q);
    const seg: CustomerQueryParams['segment'] = wantsRepeat
      ? 'Repeat 5+ Orders'
      : /japan|tokyo|osaka/.test(q)
        ? 'JP Concept Store'
        : /eu|europe|amsterdam|berlin|paris/.test(q)
          ? 'B2B Key Account'
          : /vip|dhaka/.test(q)
            ? 'VIP D2C'
            : 'All';

    const res = queryScaleCustomers({
      query: placeToken,
      segment: seg === 'B2B Key Account' && !q.includes('key') ? 'All' : seg,
      branch: 'ALL',
      sortBy: /top|ltv|highest/.test(q) ? 'ltv_desc' : 'orders_desc',
      page: 1,
      pageSize: 8,
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'customers',
      titleEn: `Matched ${res.totalMatched.toLocaleString()} Customers (of ${mem.customers.length.toLocaleString()})`,
      titleBn: `${mem.customers.length.toLocaleString()} গ্রাহকের মধ্যে ${res.totalMatched.toLocaleString()}টি মিল`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: res.totalMatched,
      summaryTokens: [
        placeToken ? placeToken.toUpperCase() : 'GLOBAL',
        `REPEAT ${res.repeatRatePct}%`,
        `LTV ৳${Math.round(res.totalLtvBdt / 1000000)}M`,
      ],
      targetNav: 'Customers',
      previewRows: res.pageItems.map((c) => ({
        id: c.id,
        primary: `${c.id} · ${c.company || c.name}`,
        secondary: `${c.city}, ${c.country} · ${c.segment} · ${c.ordersCount} orders`,
        metric: `৳${c.lifetimeSpendBdt.toLocaleString()}`,
        badge: c.tags[0] || c.segment,
      })),
    };
  }

  if (/order|ord-|lc opened|qa passed|in production|shipped|delivered|paid|po|invoice/.test(q)) {
    const statusTarget: ScaleOrderStatus | 'All' = q.includes('lc')
      ? 'LC Opened'
      : q.includes('qa')
        ? 'QA Passed ±1.2mm'
        : q.includes('production')
          ? 'In Production'
          : q.includes('shipped')
            ? 'Shipped'
            : q.includes('delivered')
              ? 'Delivered'
              : q.includes('paid')
                ? 'Paid'
                : 'All';

    const matchedOrders = mem.orders.filter(
      (o) =>
        (statusTarget === 'All' || o.status === statusTarget) &&
        (!q.includes('ord-') || o.orderNumber.toLowerCase().includes(q.trim()))
    );

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'orders',
      titleEn: `Matched ${matchedOrders.length} Orders (${statusTarget})`,
      titleBn: `${matchedOrders.length}টি অর্ডার পাওয়া গেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: matchedOrders.length,
      summaryTokens: [
        statusTarget.toUpperCase(),
        `${matchedOrders.reduce((s, o) => s + o.totalUnits, 0).toLocaleString()} UNITS`,
        `৳${matchedOrders.reduce((s, o) => s + o.totalBdt, 0).toLocaleString()}`,
      ],
      targetNav: 'Orders',
      previewRows: matchedOrders.slice(0, 8).map((o) => ({
        id: o.id,
        primary: `${o.orderNumber} · ${o.company || o.customerName}`,
        secondary: `${o.customerId} → ${o.supplierId} · ${o.skuSummary}`,
        metric: o.totalDisplay,
        badge: o.status,
      })),
    };
  }

  if (/sku|product|gsm|hoodie|tee|hide & steel|leather|bag|duffel|belt|stock/.test(q)) {
    const terms = q.split(/\s+/).filter((w) => w.length > 2 && !['show', 'find', 'list', 'all', 'products', 'skus'].includes(w));
    const matchedProds = mem.products.filter((p) => {
      if (terms.length === 0) return true;
      const line = `${p.sku} ${p.title} ${p.collection} ${p.gsmOrMm} ${p.hardwareGrade}`.toLowerCase();
      return terms.some((t) => line.includes(t));
    });

    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      matched: true,
      entityType: 'products',
      titleEn: `Matched ${matchedProds.length} Catalog SKUs`,
      titleBn: `${matchedProds.length}টি পণ্য SKU পাওয়া গেছে`,
      latencyMs: Math.max(1, Math.round(t1 - t0)),
      totalMatched: matchedProds.length,
      summaryTokens: ['RAWx HIDE & STEEL', 'VEG-TAN BAGS', '220–450 GSM'],
      targetNav: 'Products',
      previewRows: matchedProds.slice(0, 8).map((p) => ({
        id: p.id,
        primary: `${p.sku} · ${p.title}`,
        secondary: `${p.collection} · ${p.gsmOrMm} · ${p.hardwareGrade}`,
        metric: `৳${p.priceBdt.toLocaleString()}`,
        badge: `${p.stock} IN STOCK`,
      })),
    };
  }

  return {
    matched: false,
    entityType: 'customers',
    titleEn: '',
    titleBn: '',
    latencyMs: 0,
    totalMatched: 0,
    summaryTokens: [],
    targetNav: 'Customers',
    previewRows: [],
  };
}

// ============================================================================
// 8. STATS & MUTATIONS (ALL PERSISTED BACK TO INDEXEDDB)
// ============================================================================
export function computeScaleStats(): ScaleDatasetStats {
  ensureBootSynchronously();
  let totalGmvBdt = 0;
  let openProductionOrders = 0;
  for (let i = 0; i < mem.orders.length; i += 1) {
    const o = mem.orders[i];
    totalGmvBdt += o.totalBdt;
    if (o.status !== 'Delivered') openProductionOrders += 1;
  }

  let totalCustomerLtvBdt = 0;
  let repeatCustomersCount = 0;
  for (let i = 0; i < mem.customers.length; i += 1) {
    const c = mem.customers[i];
    totalCustomerLtvBdt += c.lifetimeSpendBdt;
    if (c.ordersCount >= 5) repeatCustomersCount += 1;
  }

  const ordersCount = mem.orders.length;
  return {
    customersCount: mem.customers.length,
    suppliersCount: mem.suppliers.length,
    ordersCount,
    productsCount: mem.products.length,
    rfqsCount: mem.rfqs.length,
    totalGmvBdt,
    avgOrderValueBdt: ordersCount > 0 ? Math.round(totalGmvBdt / ordersCount) : 0,
    openProductionOrders,
    totalCustomerLtvBdt,
    repeatCustomersCount,
    repeatRatePct:
      mem.customers.length > 0
        ? Number(((repeatCustomersCount / mem.customers.length) * 100).toFixed(1))
        : 0,
    hydratedFromIdb: mem.hydratedFromIdb,
    indexBuildMs: mem.indexBuildMs,
  };
}

export function getScaleSnapshot() {
  ensureBootSynchronously();
  return {
    version: snapshotVersion,
    customers: mem.customers,
    suppliers: mem.suppliers,
    orders: mem.orders,
    products: mem.products,
    rfqs: mem.rfqs,
    stats: computeScaleStats(),
  };
}

export function addScaleCustomer(input: {
  name: string;
  company?: string;
  email: string;
  phone: string;
  segment: ScaleCustomerSegment;
  city: string;
  country: string;
}): ScaleCustomer {
  ensureBootSynchronously();
  const nextNum = mem.customers.length + 1;
  const id = `CUST-${String(nextNum).padStart(5, '0')}`;
  const branchId: Exclude<BranchId, 'ALL'> =
    input.country.toLowerCase().includes('japan')
      ? 'JP_EXPORT'
      : input.country.toLowerCase().includes('bangladesh')
        ? 'BD_D2C'
        : 'EU_WHOLESALE';

  const customer: ScaleCustomer = {
    id,
    name: input.name.trim(),
    company: input.company?.trim() || undefined,
    email: input.email.trim(),
    phone: input.phone.trim() || '+8801700-000000',
    segment: input.segment,
    branchId,
    city: input.city.trim() || 'Dhaka',
    country: input.country.trim() || 'Bangladesh',
    tags: [input.segment === 'VIP D2C' ? 'VIP-D2C' : 'B2B-EXPORT', 'NEW-ACCOUNT'],
    ordersCount: 0,
    lifetimeSpendBdt: 0,
    lastOrderAt: 'Just now',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  mem.customers = [customer, ...mem.customers];
  rebuildSearchIndexes();
  void idbPut('customers', mem.customers);
  notifyListeners();
  return customer;
}

export function updateScaleOrdersStatus(orderIds: string[], nextStatus: ScaleOrderStatus) {
  ensureBootSynchronously();
  const idSet = new Set(orderIds);
  mem.orders = mem.orders.map((o) => (idSet.has(o.id) ? { ...o, status: nextStatus } : o));
  void idbPut('orders', mem.orders);
  notifyListeners();
}

export function adjustScaleProductStock(productId: string, delta: number) {
  ensureBootSynchronously();
  mem.products = mem.products.map((p) => {
    if (p.id !== productId) return p;
    const stock = Math.max(0, p.stock + delta);
    return { ...p, stock, status: stock <= 20 ? 'Low Stock' : 'Active' };
  });
  void idbPut('products', mem.products);
  notifyListeners();
}

export function addScaleProduct(input: Omit<ScaleProduct, 'id' | 'status'>): ScaleProduct {
  ensureBootSynchronously();
  const item: ScaleProduct = {
    ...input,
    id: `prd-custom-${Date.now().toString(36)}`,
    status: input.stock <= 20 ? 'Low Stock' : 'Active',
  };
  mem.products = [item, ...mem.products];
  void idbPut('products', mem.products);
  notifyListeners();
  return item;
}

export function createSupplierRfq(input: {
  supplierId: string;
  supplierName: string;
  sku: string;
  quantity: number;
  targetFobUsd: number;
  sample72hRequested: boolean;
  notes: string;
}): RfqRecord {
  ensureBootSynchronously();
  const rec: RfqRecord = {
    id: `RFQ-${8800 + mem.rfqs.length + 1}`,
    ...input,
    status: input.sample72hRequested ? 'Sample Dispatch' : 'Sent',
    createdAt: 'Just now',
  };
  mem.rfqs = [rec, ...mem.rfqs];
  void idbPut('rfqs', mem.rfqs);
  notifyListeners();
  return rec;
}

export function getCustomerOrders(customerId: string): ScaleOrder[] {
  ensureBootSynchronously();
  return mem.orders.filter((o) => o.customerId === customerId);
}

// ============================================================================
// 9. BULK CSV / TSV / JSON PARSER, AUTO-HEADER MAPPER, UPSERT & EXPORT
// ============================================================================
export interface ParsedTabularDataset {
  headers: string[];
  rows: Record<string, string>[];
  format: 'csv' | 'tsv' | 'json';
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function parseDelimitedOrJson(rawText: string, fileName = ''): ParsedTabularDataset {
  const trimmed = rawText.trim();
  if (!trimmed) return { headers: [], rows: [], format: 'csv' };

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.records)
          ? parsed.records
          : Array.isArray(parsed.customers)
            ? parsed.customers
            : Array.isArray(parsed.suppliers)
              ? parsed.suppliers
              : Array.isArray(parsed.orders)
                ? parsed.orders
                : [];
      if (Array.isArray(list) && list.length > 0) {
        const headerSet = new Set<string>();
        list.slice(0, 50).forEach((obj) => {
          if (obj && typeof obj === 'object') {
            Object.keys(obj).forEach((k) => headerSet.add(k));
          }
        });
        const headers = Array.from(headerSet);
        const rows = list.map((obj) => {
          const r: Record<string, string> = {};
          headers.forEach((h) => {
            const val = obj?.[h];
            r[h] = Array.isArray(val) ? val.join(', ') : val !== undefined && val !== null ? String(val) : '';
          });
          return r;
        });
        return { headers, rows, format: 'json' };
      }
    } catch {
      // Fallback to CSV parser
    }
  }

  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [], format: 'csv' };
  const first = lines[0];
  const delimiter = (first.match(/\t/g)?.length || 0) > (first.match(/,/g)?.length || 0) ? '\t' : ',';
  const headers = parseDelimitedLine(first, delimiter);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i += 1) {
    const vals = parseDelimitedLine(lines[i], delimiter);
    const row: Record<string, string> = {};
    for (let h = 0; h < headers.length; h += 1) {
      row[headers[h]] = vals[h] || '';
    }
    rows.push(row);
  }

  return { headers, rows, format: delimiter === '\t' ? 'tsv' : 'csv' };
}

export const TARGET_FIELDS_BY_ENTITY: Record<BulkImportEntity, { key: string; label: string }[]> = {
  customers: [
    { key: 'id', label: 'Customer ID (CUST-XXXXX)' },
    { key: 'name', label: 'Full Name' },
    { key: 'company', label: 'Company' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'city', label: 'City' },
    { key: 'country', label: 'Country' },
    { key: 'segment', label: 'Segment' },
    { key: 'ordersCount', label: 'Orders Count' },
    { key: 'lifetimeSpendBdt', label: 'Total LTV (BDT)' },
  ],
  suppliers: [
    { key: 'id', label: 'Supplier ID (SUP-XXXX)' },
    { key: 'name', label: 'Factory Name' },
    { key: 'division', label: 'Division' },
    { key: 'district', label: 'District' },
    { key: 'country', label: 'Country' },
    { key: 'compliance', label: 'Compliance Tags' },
    { key: 'moq', label: 'MOQ' },
    { key: 'leadTimeDays', label: 'Lead Time (Days)' },
  ],
  orders: [
    { key: 'orderNumber', label: 'Order # (ORD-XXXX)' },
    { key: 'customerId', label: 'Customer ID' },
    { key: 'customerName', label: 'Customer Name' },
    { key: 'supplierId', label: 'Supplier ID' },
    { key: 'skuSummary', label: 'SKU Summary' },
    { key: 'status', label: 'Status' },
    { key: 'totalBdt', label: 'Total (BDT)' },
    { key: 'destination', label: 'Destination' },
  ],
  products: [
    { key: 'sku', label: 'SKU Code' },
    { key: 'title', label: 'Product Title' },
    { key: 'collection', label: 'Collection' },
    { key: 'gsmOrMm', label: 'GSM / Caliper' },
    { key: 'hardwareGrade', label: 'Hardware' },
    { key: 'priceBdt', label: 'D2C Price (BDT)' },
    { key: 'fobUsd', label: 'FOB USD' },
    { key: 'stock', label: 'Stock' },
  ],
};

export function autoMapHeaders(
  headers: string[],
  entity: BulkImportEntity
): Record<string, string> {
  const mapping: Record<string, string> = {};
  const aliases: Record<string, string[]> = {
    id: ['id', 'customer_id', 'customerid', 'supplier_id', 'supplierid', 'code'],
    name: ['name', 'full_name', 'fullname', 'buyer', 'factory', 'factory_name', 'supplier_name', 'first_name'],
    company: ['company', 'organization', 'business', 'store'],
    email: ['email', 'mail', 'e-mail', 'contact_email'],
    phone: ['phone', 'mobile', 'tel', 'telephone'],
    city: ['city', 'town'],
    country: ['country', 'nation'],
    segment: ['segment', 'tier', 'group'],
    ordersCount: ['orders', 'orders_count', 'orderscount', 'total_orders'],
    lifetimeSpendBdt: ['ltv', 'total_spent', 'spend', 'lifetimespendbdt', 'lifetime_spend'],
    division: ['division', 'category', 'sector'],
    district: ['district', 'zone', 'hub'],
    compliance: ['compliance', 'certifications', 'certs', 'audit'],
    moq: ['moq', 'min_qty', 'min_order'],
    leadTimeDays: ['lead_time', 'leadtimedays', 'days'],
    orderNumber: ['order', 'order_number', 'ordernumber', 'po', 'po_number'],
    customerId: ['customer_id', 'customerid'],
    customerName: ['customer', 'customer_name', 'customername', 'buyer'],
    supplierId: ['supplier_id', 'supplierid', 'factory_id'],
    skuSummary: ['sku', 'skus', 'sku_summary', 'skusummary', 'items'],
    status: ['status', 'state', 'fulfillment'],
    totalBdt: ['total', 'total_bdt', 'totalbdt', 'amount', 'gmv'],
    destination: ['destination', 'dest', 'address', 'country'],
    sku: ['sku', 'code', 'style'],
    title: ['title', 'name', 'product', 'style_name'],
    collection: ['collection', 'line', 'series'],
    gsmOrMm: ['gsm', 'caliper', 'gsmormm', 'weight'],
    hardwareGrade: ['hardware', 'hardwaregrade', 'buckle'],
    priceBdt: ['price', 'pricebdt', 'price_bdt', 'bdt'],
    fobUsd: ['fob', 'fobusd', 'fob_usd', 'usd'],
    stock: ['stock', 'inventory', 'qty', 'on_hand'],
  };

  for (const field of TARGET_FIELDS_BY_ENTITY[entity]) {
    const candidates = aliases[field.key] || [field.key.toLowerCase()];
    const matched = headers.find((h) => {
      const norm = h.toLowerCase().replace(/[^a-z0-9_]/g, '');
      return candidates.some((c) => norm === c.replace(/[^a-z0-9_]/g, '') || norm.includes(c.replace(/[^a-z0-9_]/g, '')));
    });
    if (matched) mapping[field.key] = matched;
  }

  return mapping;
}

export function bulkUpsertRecords(params: {
  entity: BulkImportEntity;
  rows: Record<string, string>[];
  mapping: Record<string, string>;
  mode: 'merge' | 'replace';
}): { added: number; updated: number; total: number } {
  ensureBootSynchronously();
  const { entity, rows, mapping, mode } = params;
  const pick = (row: Record<string, string>, key: string) =>
    mapping[key] ? (row[mapping[key]] || '').trim() : '';

  let added = 0;
  let updated = 0;

  if (entity === 'customers') {
    const baseList = mode === 'replace' ? [] : [...mem.customers];
    const indexById = new Map<string, number>();
    baseList.forEach((c, idx) => indexById.set(c.id, idx));

    rows.forEach((row, rIdx) => {
      const name = pick(row, 'name') || pick(row, 'company') || `Imported Buyer ${rIdx + 1}`;
      const rawId = pick(row, 'id') || `CUST-${String(baseList.length + 1).padStart(5, '0')}`;
      const country = pick(row, 'country') || 'Bangladesh';
      const segRaw = pick(row, 'segment');
      const segment: ScaleCustomerSegment =
        segRaw === 'B2B Key Account' || segRaw === 'EU Distributor' || segRaw === 'JP Concept Store'
          ? segRaw
          : country === 'Japan'
            ? 'JP Concept Store'
            : country === 'Bangladesh'
              ? 'VIP D2C'
              : 'EU Distributor';

      const rec: ScaleCustomer = {
        id: rawId,
        name,
        company: pick(row, 'company') || undefined,
        email: pick(row, 'email') || `${rawId.toLowerCase()}@imported.handsandhead.com`,
        phone: pick(row, 'phone') || '+8801700-000000',
        segment,
        branchId:
          country === 'Japan' ? 'JP_EXPORT' : country === 'Bangladesh' ? 'BD_D2C' : 'EU_WHOLESALE',
        city: pick(row, 'city') || 'Dhaka',
        country,
        tags: ['CSV-SYNCED', segment === 'VIP D2C' ? 'VIP-D2C' : 'B2B-EXPORT'],
        ordersCount: Math.max(0, parseInt(pick(row, 'ordersCount') || '1', 10) || 1),
        lifetimeSpendBdt: Math.max(0, parseInt(pick(row, 'lifetimeSpendBdt') || '12000', 10) || 12000),
        lastOrderAt: 'Imported just now',
        createdAt: new Date().toISOString().slice(0, 10),
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = { ...baseList[existingIdx], ...rec };
        updated += 1;
      } else {
        baseList.unshift(rec);
        indexById.set(rec.id, 0);
        added += 1;
      }
    });

    mem.customers = baseList;
    rebuildSearchIndexes();
    void idbPut('customers', mem.customers);
    notifyListeners();
    return { added, updated, total: mem.customers.length };
  }

  if (entity === 'suppliers') {
    const baseList = mode === 'replace' ? [] : [...mem.suppliers];
    const indexById = new Map<string, number>();
    baseList.forEach((s, idx) => indexById.set(s.id, idx));

    rows.forEach((row, rIdx) => {
      const rawId = pick(row, 'id') || `SUP-${String(baseList.length + 1).padStart(4, '0')}`;
      const compStr = pick(row, 'compliance');
      const compliance: SupplierCompliance[] = [];
      if (/iso/i.test(compStr) || !compStr) compliance.push('ISO 9001');
      if (/bsci/i.test(compStr)) compliance.push('BSCI');
      if (/sedex/i.test(compStr)) compliance.push('SEDEX');
      if (/lwg/i.test(compStr)) compliance.push('LWG Gold');

      const rec: ScaleSupplier = {
        id: rawId,
        name: pick(row, 'name') || `BayXBengal Imported Mill #${rIdx + 1}`,
        division: (pick(row, 'division') as SupplierDivision) || 'Full-Grain Leather',
        district: (pick(row, 'district') as SupplierDistrict) || 'Dhaka',
        country: (pick(row, 'country') as 'Bangladesh' | 'China' | 'Japan') || 'Bangladesh',
        compliance,
        moq: Math.max(10, parseInt(pick(row, 'moq') || '200', 10) || 200),
        sample72h: true,
        leadTimeDays: Math.max(7, parseInt(pick(row, 'leadTimeDays') || '16', 10) || 16),
        rating: 4.8,
        capacityMonthly: 25000,
        contactEmail: `rfq.${rawId.toLowerCase()}@bayxbengal.org`,
        bayxUrl: `https://bayxbengal.handsandhead.com/suppliers/${rawId.toLowerCase()}`,
        verified: true,
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = { ...baseList[existingIdx], ...rec };
        updated += 1;
      } else {
        baseList.unshift(rec);
        indexById.set(rec.id, 0);
        added += 1;
      }
    });

    mem.suppliers = baseList;
    rebuildSearchIndexes();
    void idbPut('suppliers', mem.suppliers);
    notifyListeners();
    return { added, updated, total: mem.suppliers.length };
  }

  if (entity === 'orders') {
    const baseList = mode === 'replace' ? [] : [...mem.orders];
    const indexById = new Map<string, number>();
    baseList.forEach((o, idx) => indexById.set(o.id, idx));

    rows.forEach((row, rIdx) => {
      const ordNum = pick(row, 'orderNumber') || `ORD-${1061 + rIdx}`;
      const totalBdt = Math.max(500, parseInt(pick(row, 'totalBdt') || '24000', 10) || 24000);
      const rec: ScaleOrder = {
        id: ordNum,
        orderNumber: ordNum,
        customerId: pick(row, 'customerId') || 'CUST-00001',
        customerName: pick(row, 'customerName') || 'Imported Buyer',
        customerEmail: 'imported@handsandhead.com',
        supplierId: pick(row, 'supplierId') || 'SUP-0001',
        supplierName: 'BayXBengal Partner Factory',
        branchId: 'BD_D2C',
        channel: 'Dhaka D2C',
        status: (pick(row, 'status') as ScaleOrderStatus) || 'Paid',
        paymentMethod: 'Nagad',
        incoterm: 'DOMESTIC',
        lineItems: [
          {
            sku: pick(row, 'skuSummary') || 'RX-HS-01',
            title: 'Imported Line Item',
            qty: 1,
            unitPriceBdt: totalBdt,
            gsmOrMm: 'Verified Spec',
          },
        ],
        skuSummary: pick(row, 'skuSummary') || 'RX-HS-01 (1)',
        totalUnits: 1,
        totalBdt,
        totalDisplay: `৳${totalBdt.toLocaleString()}`,
        destination: pick(row, 'destination') || 'Dhaka, Bangladesh',
        createdAt: 'Imported just now',
        isoDate: new Date().toISOString(),
      };

      const existingIdx = indexById.get(rec.id);
      if (existingIdx !== undefined) {
        baseList[existingIdx] = { ...baseList[existingIdx], ...rec };
        updated += 1;
      } else {
        baseList.unshift(rec);
        indexById.set(rec.id, 0);
        added += 1;
      }
    });

    mem.orders = baseList;
    void idbPut('orders', mem.orders);
    notifyListeners();
    return { added, updated, total: mem.orders.length };
  }

  // products
  const baseList = mode === 'replace' ? [] : [...mem.products];
  const indexBySku = new Map<string, number>();
  baseList.forEach((p, idx) => indexBySku.set(p.sku, idx));

  rows.forEach((row, rIdx) => {
    const sku = pick(row, 'sku') || `RX-CSV-${rIdx + 1}`;
    const stock = Math.max(0, parseInt(pick(row, 'stock') || '50', 10) || 50);
    const priceBdt = Math.max(500, parseInt(pick(row, 'priceBdt') || '3200', 10) || 3200);
    const rec: ScaleProduct = {
      id: `prd-csv-${sku.toLowerCase()}`,
      sku,
      title: pick(row, 'title') || `Imported Style ${sku}`,
      collection: (pick(row, 'collection') as ScaleProductCollection) || 'RAWx — Hide & Steel',
      category: 'Heavyweight Apparel',
      brandMark: 'RAWx',
      branchId: 'BD_D2C',
      specLabel: 'CSV Imported Spec',
      gsmOrMm: pick(row, 'gsmOrMm') || '320 GSM',
      hardwareGrade: pick(row, 'hardwareGrade') || '316L Stainless Steel',
      moq: 50,
      leadTimeDays: 14,
      priceBdt,
      fobUsd: Number(pick(row, 'fobUsd') || (priceBdt / 220).toFixed(2)) || 14.5,
      stock,
      status: stock <= 20 ? 'Low Stock' : 'Active',
      supplierId: 'SUP-0003',
      mediaUrl: mediaUrlById('media-rawx-hoodie'),
    };

    const existingIdx = indexBySku.get(rec.sku);
    if (existingIdx !== undefined) {
      baseList[existingIdx] = { ...baseList[existingIdx], ...rec };
      updated += 1;
    } else {
      baseList.unshift(rec);
      indexBySku.set(rec.sku, 0);
      added += 1;
    }
  });

  mem.products = baseList;
  void idbPut('products', mem.products);
  notifyListeners();
  return { added, updated, total: mem.products.length };
}

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportScaleEntity(entity: BulkImportEntity, format: 'csv' | 'json') {
  ensureBootSynchronously();
  const rows: Record<string, unknown>[] =
    entity === 'customers'
      ? (mem.customers as unknown as Record<string, unknown>[])
      : entity === 'suppliers'
        ? (mem.suppliers as unknown as Record<string, unknown>[])
        : entity === 'orders'
          ? (mem.orders as unknown as Record<string, unknown>[])
          : (mem.products as unknown as Record<string, unknown>[]);

  let content = '';
  let mime = 'application/json;charset=utf-8';
  let ext = 'json';

  if (format === 'json') {
    content = JSON.stringify(rows, null, 2);
  } else {
    mime = 'text/csv;charset=utf-8';
    ext = 'csv';
    const keys = rows.length > 0 ? Object.keys(rows[0]).filter((k) => k !== 'lineItems') : [];
    const headerLine = keys.map(escapeCsvCell).join(',');
    const bodyLines = rows.map((r) =>
      keys
        .map((k) => {
          const v = r[k];
          return escapeCsvCell(Array.isArray(v) ? v.join('|') : v);
        })
        .join(',')
    );
    content = [headerLine, ...bodyLines].join('\n');
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `HANDS_HEAD_${entity.toUpperCase()}_${rows.length}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// 10. REACTIVE HOOK
// ============================================================================
export function useScaleEnterprise() {
  ensureBootSynchronously();
  const [, setTick] = useState(snapshotVersion);

  useEffect(() => {
    const fn = () => setTick(snapshotVersion);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }, []);

  return getScaleSnapshot();
}

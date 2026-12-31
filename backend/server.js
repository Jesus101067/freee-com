import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfig = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', 'firebase-applet-config.json'), 'utf8')
);

const SEED_PRODUCTS = [
  {
    id: 'prod-noise-cancelling-headphones',
    title: 'SoundCore Pro ANC Wireless Over-Ear Headphones, 45H Battery, Spatial Audio',
    description:
      'Engineered with hybrid active noise cancellation that blocks up to 98% of ambient noise. Features 40mm custom dynamic drivers, multipoint Bluetooth 5.3, plush memory-foam earcups, and USB-C fast charging (5 mins = 4 hours).',
    category: 'Electronics',
    brand: 'SoundCore',
    priceCents: 14999,
    originalPriceCents: 21999,
    rating: 4.7,
    reviewCount: 1842,
    inStock: true,
    fastDelivery: true,
    badge: 'Best Seller',
    accentColor: '#1e293b',
    iconType: 'headphones',
    specs: ['45-hour battery life', 'Bluetooth 5.3 multipoint', 'Hybrid ANC (-42dB)', 'USB-C fast charge'],
  },
  {
    id: 'prod-4k-ultrawide-monitor',
    title: 'ViewPeak 34" Curved UltraWide QHD Monitor, 144Hz, USB-C 90W Power Delivery',
    description:
      'Immerse yourself in a 1500R curved 3440x1440 VA panel with 99% sRGB coverage, 144Hz refresh rate, and single-cable USB-C 90W laptop charging. Built-in KVM switch lets you control two computers seamlessly.',
    category: 'Electronics',
    brand: 'ViewPeak',
    priceCents: 38900,
    originalPriceCents: 49900,
    rating: 4.6,
    reviewCount: 643,
    inStock: true,
    fastDelivery: true,
    badge: 'Limited Deal',
    accentColor: '#0f172a',
    iconType: 'monitor',
    specs: ['3440x1440 UWQHD', '144Hz / 1ms MPRT', 'USB-C 90W PD', 'Height-adjustable stand'],
  },
  {
    id: 'prod-espresso-machine',
    title: 'BaristaCraft Stainless Steel Espresso Machine with Steam Wand & 15-Bar Pump',
    description:
      'Cafe-quality espresso at home in under 45 seconds. Equipped with a precision PID temperature controller, commercial 58mm portafilter, and micro-foam steam wand for velvety lattes and cappuccinos.',
    category: 'Home & Kitchen',
    brand: 'BaristaCraft',
    priceCents: 24950,
    originalPriceCents: 32900,
    rating: 4.8,
    reviewCount: 912,
    inStock: true,
    fastDelivery: true,
    badge: "AuraMart's Choice",
    accentColor: '#78350f',
    iconType: 'coffee',
    specs: ['15-bar Italian pump', 'PID temp control', '1.8L removable tank', 'Brushed stainless body'],
  },
  {
    id: 'prod-air-fryer-pro',
    title: 'CrispWave 6-Quart Digital Air Fryer with Dual-Zone Smart Sync',
    description:
      'Cook crispy favorites with up to 85% less oil. Features 8 one-touch presets, nonstick dishwasher-safe ceramic basket, and rapid 360-degree hot air circulation up to 450°F.',
    category: 'Home & Kitchen',
    brand: 'CrispWave',
    priceCents: 8999,
    originalPriceCents: 12999,
    rating: 4.5,
    reviewCount: 2310,
    inStock: true,
    fastDelivery: true,
    badge: 'Top Deal',
    accentColor: '#374151',
    iconType: 'kitchen',
    specs: ['6-quart capacity', '85-450°F range', 'Dishwasher-safe basket', '8 smart presets'],
  },
  {
    id: 'prod-mechanical-keyboard',
    title: 'KeyForge Tactile 75% Wireless Mechanical Keyboard, Hot-Swappable, RGB',
    description:
      'Compact gasket-mounted 75% layout with factory-lubed tactile switches, double-shot PBT keycaps, aluminum rotary volume knob, and tri-mode connectivity (2.4GHz, Bluetooth, USB-C).',
    category: 'Electronics',
    brand: 'KeyForge',
    priceCents: 11900,
    originalPriceCents: 14900,
    rating: 4.9,
    reviewCount: 518,
    inStock: true,
    fastDelivery: true,
    badge: 'Best Seller',
    accentColor: '#312e81',
    iconType: 'keyboard',
    specs: ['Gasket mount 75%', 'Hot-swappable PCB', 'PBT double-shot caps', '4000mAh battery'],
  },
  {
    id: 'prod-running-shoes',
    title: 'AeroStride CloudFoam Men & Women Running Shoes, Breathable Knit',
    description:
      'Lightweight engineered mesh upper paired with dual-density nitrogen-infused midsole cushioning for responsive energy return on daily road runs and gym sessions.',
    category: 'Fashion',
    brand: 'AeroStride',
    priceCents: 7495,
    originalPriceCents: 11000,
    rating: 4.4,
    reviewCount: 1405,
    inStock: true,
    fastDelivery: true,
    badge: '25% Off',
    accentColor: '#065f46',
    iconType: 'shoes',
    specs: ['Breathable knit upper', '8mm heel drop', 'High-traction rubber', 'Machine washable'],
  },
  {
    id: 'prod-canvas-backpack',
    title: 'NomadPack 28L Water-Resistant Travel & Laptop Backpack (Fits 16" MacBook)',
    description:
      'Designed for commuters and weekend travelers. Features a padded 16-inch laptop compartment, hidden anti-theft passport pocket, luggage pass-through strap, and YKK weather-sealed zippers.',
    category: 'Fashion',
    brand: 'NomadPack',
    priceCents: 5999,
    originalPriceCents: 7999,
    rating: 4.7,
    reviewCount: 876,
    inStock: true,
    fastDelivery: true,
    badge: "AuraMart's Choice",
    accentColor: '#1e3a8a',
    iconType: 'backpack',
    specs: ['28L capacity', 'Fits 16" laptop', 'Water-resistant 900D', 'Luggage strap'],
  },
  {
    id: 'prod-systems-design-book',
    title: 'Designing Resilient Distributed Systems: Patterns, Trade-offs & Practice (Hardcover)',
    description:
      'A comprehensive, practical guide to building scalable, fault-tolerant architectures covering consensus, replication, event-driven pipelines, caching, and observability.',
    category: 'Books',
    brand: 'TechPress',
    priceCents: 4200,
    originalPriceCents: 5499,
    rating: 4.9,
    reviewCount: 429,
    inStock: true,
    fastDelivery: true,
    badge: 'Top Rated',
    accentColor: '#7c2d12',
    iconType: 'book',
    specs: ['480 pages hardcover', '2026 Revised Edition', 'Real-world case studies', 'Full-color diagrams'],
  },
  {
    id: 'prod-yoga-mat-set',
    title: 'ZenFlow 6mm Eco-TPE Non-Slip Yoga & Pilates Mat with Alignment Lines',
    description:
      'Extra-thick 6mm high-density TPE cushioning protects joints while laser-etched alignment lines help perfect your posture. Includes a breathable carry strap.',
    category: 'Sports',
    brand: 'ZenFlow',
    priceCents: 3299,
    originalPriceCents: 4599,
    rating: 4.6,
    reviewCount: 1120,
    inStock: true,
    fastDelivery: true,
    badge: 'Best Seller',
    accentColor: '#0f766e',
    iconType: 'sports',
    specs: ['72" x 26" x 6mm', 'Dual-sided non-slip', 'Latex & PVC free', 'Carry strap included'],
  },
  {
    id: 'prod-vitamin-c-serum',
    title: 'Lumiere Botanicals Vitamin C 20% + Hyaluronic Acid Brightening Facial Serum',
    description:
      'Dermatologist-tested daily antioxidant serum formulated with L-ascorbic acid, ferulic acid, and plant-derived hyaluronic acid to visibly brighten skin tone and lock in hydration.',
    category: 'Beauty',
    brand: 'Lumiere',
    priceCents: 2450,
    originalPriceCents: 3400,
    rating: 4.6,
    reviewCount: 3190,
    inStock: true,
    fastDelivery: true,
    badge: 'Best Seller',
    accentColor: '#b45309',
    iconType: 'beauty',
    specs: ['30ml / 1 fl oz', 'Fragrance-free', 'Vegan & cruelty-free', 'UV-protected dropper'],
  },
  {
    id: 'prod-smartwatch-fit',
    title: 'PulseTrack AMOLED GPS Smartwatch, 14-Day Battery, Heart Rate & SpO2',
    description:
      'Track 100+ workout modes, sleep stages, blood oxygen, and built-in dual-band GPS on a crisp 1.43-inch always-on AMOLED display with 5ATM water resistance.',
    category: 'Electronics',
    brand: 'PulseTrack',
    priceCents: 12999,
    originalPriceCents: 17999,
    rating: 4.5,
    reviewCount: 754,
    inStock: true,
    fastDelivery: false,
    badge: 'Limited Deal',
    accentColor: '#111827',
    iconType: 'watch',
    specs: ['1.43" AMOLED display', '14-day battery', 'Dual-band GPS', '5ATM waterproof'],
  },
  {
    id: 'prod-cast-iron-dutch-oven',
    title: 'HearthStone 5.5-Quart Enameled Cast Iron Dutch Oven with Self-Basting Lid',
    description:
      'Heirloom-quality heavy cast iron distributes and retains heat evenly for slow-simmered stews, crusty artisan bread, and braises. Oven-safe up to 500°F.',
    category: 'Home & Kitchen',
    brand: 'HearthStone',
    priceCents: 6800,
    originalPriceCents: 9900,
    rating: 4.8,
    reviewCount: 1580,
    inStock: true,
    fastDelivery: true,
    badge: "AuraMart's Choice",
    accentColor: '#991b1b',
    iconType: 'kitchen',
    specs: ['5.5-quart capacity', 'Porcelain enamel finish', 'Oven safe to 500°F', 'All cooktops + induction'],
  },
];

async function seedProductsIfEmpty() {
  try {
    const adminApp = getApps().length
      ? getApps()[0]
      : initializeApp({ projectId: firebaseConfig.projectId });
    const adminDb = getFirestore(adminApp, firebaseConfig.firestoreDatabaseId);
    const snap = await adminDb.collection('products').limit(1).get();
    if (snap.empty) {
      const batch = adminDb.batch();
      for (const p of SEED_PRODUCTS) {
        const { id, ...data } = p;
        batch.set(adminDb.collection('products').doc(id), data);
      }
      await batch.commit();
      console.log(`Seeded ${SEED_PRODUCTS.length} products into Firestore (${firebaseConfig.firestoreDatabaseId}).`);
    }
  } catch (err) {
    console.warn('Skipping server-side Firestore seed (no ADC or offline):', err instanceof Error ? err.message : err);
  }
}

const app = express();
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', store: 'AuraMart' });
});

const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));

app.get('*', (_req, res) => {
  res.sendFile(path.join(distDir, 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

app.listen(port, host, () => {
  console.log(`AuraMart listening at http://localhost:${port}`);
  seedProductsIfEmpty();
});

import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  addDoc,
} from 'firebase/firestore';
import {
  Search,
  ShoppingCart,
  Heart,
  MapPin,
  Star,
  Check,
  Truck,
  ShieldCheck,
  X,
  Plus,
  Minus,
  Trash2,
  Package,
  ChevronRight,
  LogOut,
  AlertCircle,
  SlidersHorizontal,
} from 'lucide-react';
import {
  auth,
  db,
  getStandaloneUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import {
  CartItem,
  Order,
  Product,
  Review,
  WishlistItem,
} from './types';
import { ProductArtwork } from './components/ProductArtwork';

const CATEGORIES = [
  'All',
  'Electronics',
  'Home & Kitchen',
  'Fashion',
  'Books',
  'Sports',
  'Beauty',
];

function formatPrice(cents: number): { whole: string; frac: string; full: string } {
  const dollars = (cents / 100).toFixed(2);
  const [whole, frac] = dollars.split('.');
  return {
    whole: Number(whole).toLocaleString(),
    frac,
    full: `$${Number(whole).toLocaleString()}.${frac}`,
  };
}

function RatingStars({
  rating,
  size = 'sm',
}: {
  rating: number;
  size?: 'sm' | 'md';
}) {
  const full = Math.round(rating * 2) / 2;
  const cls = size === 'md' ? 'w-5 h-5' : 'w-4 h-4';
  return (
    <div className="inline-flex items-center gap-0.5 text-[#ffa41c]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cls}
          fill={i <= Math.floor(full) ? '#ffa41c' : i - 0.5 === full ? '#ffa41c' : 'none'}
          stroke="#de7921"
          strokeWidth={1.5}
        />
      ))}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  // Storefront filters
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('All');
  const [onlyDeals, setOnlyDeals] = useState(false);
  const [onlyFastDelivery, setOnlyFastDelivery] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price-asc' | 'price-desc' | 'rating'>('featured');
  const [deliverLocation, setDeliverLocation] = useState('Delhi 110001');

  // Modals & Drawers
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productReviews, setProductReviews] = useState<Review[]>([]);
  const [detailQty, setDetailQty] = useState(1);

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);

  // Review form
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  // Checkout form
  const [shippingName, setShippingName] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [paymentLabel, setPaymentLabel] = useState('Card ending in 4242');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Feedback & Auth error banner
  const [toast, setToast] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    showBrowserLink?: boolean;
  } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3200);
  };

  // Auth listener & scoped private Firestore listeners
  useEffect(() => {
    let unsubCart: (() => void) | null = null;
    let unsubWish: (() => void) | null = null;
    let unsubOrders: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);

      unsubCart?.();
      unsubWish?.();
      unsubOrders?.();
      unsubCart = null;
      unsubWish = null;
      unsubOrders = null;

      if (!u) {
        setCartItems([]);
        setWishlistItems([]);
        setOrders([]);
        return;
      }

      if (!shippingName && u.displayName) {
        setShippingName(u.displayName);
      }

      unsubCart = onSnapshot(
        query(collection(db, 'cartItems'), where('ownerId', '==', u.uid)),
        (snap) => {
          setCartItems(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CartItem, 'id'>) }))
          );
        },
        (err) => {
          setErrorBanner({ message: 'Unable to load your cart right now.' });
          handleFirestoreError(err, OperationType.LIST, 'cartItems');
        }
      );

      unsubWish = onSnapshot(
        query(collection(db, 'wishlistItems'), where('ownerId', '==', u.uid)),
        (snap) => {
          setWishlistItems(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WishlistItem, 'id'>) }))
          );
        },
        (err) => {
          setErrorBanner({ message: 'Unable to load your saved items.' });
          handleFirestoreError(err, OperationType.LIST, 'wishlistItems');
        }
      );

      unsubOrders = onSnapshot(
        query(collection(db, 'orders'), where('ownerId', '==', u.uid)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Order, 'id'>),
          }));
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setOrders(list);
        },
        (err) => {
          setErrorBanner({ message: 'Unable to load your order history.' });
          handleFirestoreError(err, OperationType.LIST, 'orders');
        }
      );
    });

    return () => {
      unsubAuth();
      unsubCart?.();
      unsubWish?.();
      unsubOrders?.();
    };
  }, []);

  // Public product catalog listener
  useEffect(() => {
    setLoadingProducts(true);
    const unsub = onSnapshot(
      collection(db, 'products'),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Product, 'id'>),
        }));
        setProducts(list);
        setLoadingProducts(false);
      },
      (err) => {
        setLoadingProducts(false);
        setErrorBanner({ message: 'Unable to load product catalog.' });
        handleFirestoreError(err, OperationType.LIST, 'products');
      }
    );
    return () => unsub();
  }, []);

  // Product reviews listener when modal is open
  useEffect(() => {
    if (!selectedProduct) {
      setProductReviews([]);
      return;
    }
    const unsub = onSnapshot(
      query(collection(db, 'reviews'), where('productId', '==', selectedProduct.id)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Review, 'id'>),
        }));
        list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setProductReviews(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'reviews');
      }
    );
    return () => unsub();
  }, [selectedProduct?.id]);

  const ensureSignedIn = async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    if (window.self !== window.top) {
      setErrorBanner({
        message: 'Sign-in popups cannot open inside an embedded preview.',
        showBrowserLink: true,
      });
      return null;
    }
    try {
      await signInWithGoogle();
      setErrorBanner(null);
      return auth.currentUser;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const showLink =
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain';
      setErrorBanner({
        message:
          code === 'auth/popup-closed-by-user'
            ? 'Sign-in was cancelled. Please sign in to save items.'
            : 'Google Sign-In could not complete in this window.',
        showBrowserLink: showLink,
      });
      return null;
    }
  };

  const handleSignInClick = async () => {
    await ensureSignedIn();
  };

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const filteredProducts = useMemo(() => {
    const activeCat = selectedCategory !== 'All' ? selectedCategory : searchCategory;
    const q = searchQuery.trim().toLowerCase();

    let list = products.filter((p) => {
      if (activeCat !== 'All' && p.category !== activeCat) return false;
      if (onlyDeals && !(p.originalPriceCents && p.originalPriceCents > p.priceCents)) return false;
      if (onlyFastDelivery && !p.fastDelivery) return false;
      if (q) {
        const hay = `${p.title} ${p.brand} ${p.category} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.priceCents - b.priceCents);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.priceCents - a.priceCents);
    } else if (sortBy === 'rating') {
      list = [...list].sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    }

    return list;
  }, [products, selectedCategory, searchCategory, searchQuery, onlyDeals, onlyFastDelivery, sortBy]);

  const totalCartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  const cartSubtotalCents = useMemo(
    () =>
      cartItems.reduce((sum, item) => {
        const p = productMap.get(item.productId);
        return sum + (p ? p.priceCents * item.quantity : 0);
      }, 0),
    [cartItems, productMap]
  );

  const isWishlisted = (productId: string) =>
    wishlistItems.some((w) => w.productId === productId);

  const handleAddToCart = async (product: Product, qty = 1, openCheckoutAfter = false) => {
    const u = await ensureSignedIn();
    if (!u) return;

    const existing = cartItems.find((c) => c.productId === product.id);
    const docId = existing ? existing.id : `${u.uid}_${product.id}`;
    const nextQty = Math.min(99, (existing?.quantity ?? 0) + qty);

    try {
      await setDoc(doc(db, 'cartItems', docId), {
        ownerId: u.uid,
        productId: product.id,
        quantity: nextQty,
        updatedAt: new Date().toISOString(),
      });
      if (openCheckoutAfter) {
        setSelectedProduct(null);
        setCheckoutOpen(true);
      } else {
        showToast(`Added "${product.brand}" to your cart`);
      }
    } catch (err) {
      setErrorBanner({ message: 'Could not update your cart.' });
      handleFirestoreError(err, OperationType.WRITE, `cartItems/${docId}`);
    }
  };

  const handleUpdateCartQty = async (item: CartItem, nextQty: number) => {
    if (!auth.currentUser) return;
    if (nextQty <= 0) {
      await handleRemoveCartItem(item);
      return;
    }
    const clamped = Math.min(99, nextQty);
    try {
      await updateDoc(doc(db, 'cartItems', item.id), {
        quantity: clamped,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cartItems/${item.id}`);
    }
  };

  const handleRemoveCartItem = async (item: CartItem) => {
    try {
      await deleteDoc(doc(db, 'cartItems', item.id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `cartItems/${item.id}`);
    }
  };

  const handleToggleWishlist = async (product: Product) => {
    const u = await ensureSignedIn();
    if (!u) return;
    const existing = wishlistItems.find((w) => w.productId === product.id);
    const docId = existing ? existing.id : `${u.uid}_${product.id}`;
    try {
      if (existing) {
        await deleteDoc(doc(db, 'wishlistItems', docId));
        showToast('Removed from your Wishlist');
      } else {
        await setDoc(doc(db, 'wishlistItems', docId), {
          ownerId: u.uid,
          productId: product.id,
          createdAt: new Date().toISOString(),
        });
        showToast('Saved to your Wishlist');
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `wishlistItems/${docId}`);
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    const u = await ensureSignedIn();
    if (!u) return;

    if (!reviewTitle.trim() || !reviewComment.trim()) return;
    setSubmittingReview(true);
    try {
      await addDoc(collection(db, 'reviews'), {
        productId: selectedProduct.id,
        ownerId: u.uid,
        authorName: (u.displayName || 'Verified Shopper').slice(0, 100),
        rating: reviewRating,
        title: reviewTitle.trim().slice(0, 120),
        comment: reviewComment.trim().slice(0, 1000),
        createdAt: new Date().toISOString(),
      });
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      showToast('Thank you! Your review has been posted.');
    } catch (err) {
      setErrorBanner({ message: 'Could not post review.' });
      handleFirestoreError(err, OperationType.CREATE, 'reviews');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = await ensureSignedIn();
    if (!u || cartItems.length === 0) return;
    if (!shippingName.trim() || !shippingAddress.trim() || !shippingCity.trim()) return;

    setPlacingOrder(true);
    try {
      const orderItems = cartItems
        .map((c) => {
          const p = productMap.get(c.productId);
          if (!p) return null;
          return {
            productId: p.id,
            title: p.title,
            priceCents: p.priceCents,
            quantity: c.quantity,
            iconType: p.iconType,
            accentColor: p.accentColor,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const batch = writeBatch(db);
      const orderRef = doc(collection(db, 'orders'));
      batch.set(orderRef, {
        ownerId: u.uid,
        items: orderItems,
        totalCents: cartSubtotalCents,
        shippingName: shippingName.trim().slice(0, 100),
        shippingAddress: shippingAddress.trim().slice(0, 300),
        shippingCity: shippingCity.trim().slice(0, 100),
        paymentLabel,
        status: 'Confirmed',
        createdAt: new Date().toISOString(),
      });
      for (const c of cartItems) {
        batch.delete(doc(db, 'cartItems', c.id));
      }
      await batch.commit();
      setCheckoutOpen(false);
      setCartOpen(false);
      setOrdersOpen(true);
      showToast('Order placed! View your confirmation in Orders.');
    } catch (err) {
      setErrorBanner({ message: 'Could not place your order. Please try again.' });
      handleFirestoreError(err, OperationType.WRITE, 'orders');
    } finally {
      setPlacingOrder(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#eaeded]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40">
        <div className="bg-[#131921] text-white px-3 md:px-5 py-2 flex items-center gap-3 md:gap-4">
          {/* Logo */}
          <button
            onClick={() => {
              setSelectedCategory('All');
              setSearchCategory('All');
              setSearchQuery('');
              setOnlyDeals(false);
              setOnlyFastDelivery(false);
            }}
            className="flex items-baseline gap-0.5 px-2 py-1 rounded border border-transparent hover:border-white cursor-pointer shrink-0"
          >
            <span className="text-xl font-extrabold tracking-tight text-white">
              Free<span className="text-[#febd69]">e</span>
            </span>
            <span className="text-[11px] text-slate-300 font-medium">.com</span>
          </button>

          {/* Deliver To */}
          <button
            onClick={() => {
              const next = prompt('Enter delivery city & postal code:', deliverLocation);
              if (next && next.trim()) setDeliverLocation(next.trim().slice(0, 40));
            }}
            className="hidden lg:flex items-center gap-1.5 px-2 py-1 rounded border border-transparent hover:border-white text-left cursor-pointer shrink-0"
          >
            <MapPin className="w-4 h-4 text-slate-200 mt-1" />
            <div className="leading-tight">
              <div className="text-[11px] text-slate-300">Deliver to</div>
              <div className="text-xs font-bold text-white">{deliverLocation}</div>
            </div>
          </button>

          {/* Search Bar */}
          <div className="flex-1 flex h-10 rounded-md overflow-hidden bg-white focus-within:ring-2 focus-within:ring-[#f90]">
            <select
              aria-label="Search category"
              value={searchCategory}
              onChange={(e) => {
                setSearchCategory(e.target.value);
                setSelectedCategory('All');
              }}
              className="hidden sm:block bg-[#e6e6e6] text-[#555] text-xs font-medium px-2.5 border-r border-slate-300 focus:outline-none cursor-pointer"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Freee.com for electronics, espresso, books, fashion..."
              className="flex-1 px-3 text-sm text-[#0f1111] placeholder:text-slate-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              aria-label="Search"
              className="bg-[#febd69] hover:bg-[#f3a847] text-[#131921] px-3.5 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Search className="w-5 h-5" strokeWidth={2.2} />
            </button>
          </div>

          {/* Account */}
          <div className="flex items-center gap-1 md:gap-2 shrink-0">
            {authReady && user ? (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setWishlistOpen(true)}
                  className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-white text-xs cursor-pointer"
                  title="Your Wishlist"
                >
                  <Heart className="w-4 h-4 text-[#febd69]" />
                  <span className="font-semibold">Saved ({wishlistItems.length})</span>
                </button>
                <div className="px-2 py-1 rounded border border-transparent hover:border-white leading-tight">
                  <div className="text-[11px] text-slate-300 truncate max-w-[100px]">
                    Hello, {user.displayName?.split(' ')[0] || 'Shopper'}
                  </div>
                  <button
                    onClick={() => signOutUser()}
                    className="text-xs font-bold text-white hover:text-[#febd69] inline-flex items-center gap-1 cursor-pointer"
                  >
                    Sign Out <LogOut className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={handleSignInClick}
                className="px-2.5 py-1 rounded border border-transparent hover:border-white text-left leading-tight cursor-pointer"
              >
                <div className="text-[11px] text-slate-300">Hello, sign in</div>
                <div className="text-xs font-bold text-white">Account &amp; Lists</div>
              </button>
            )}

            {/* Orders */}
            <button
              onClick={async () => {
                if (!auth.currentUser) {
                  const u = await ensureSignedIn();
                  if (!u) return;
                }
                setOrdersOpen(true);
              }}
              className="hidden sm:block px-2 py-1 rounded border border-transparent hover:border-white text-left leading-tight cursor-pointer"
            >
              <div className="text-[11px] text-slate-300">Returns</div>
              <div className="text-xs font-bold text-white">&amp; Orders</div>
            </button>

            {/* Cart */}
            <button
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-transparent hover:border-white cursor-pointer relative"
            >
              <div className="relative">
                <ShoppingCart className="w-7 h-7 text-white" strokeWidth={1.8} />
                <span className="absolute -top-1.5 -right-1.5 bg-[#f08804] text-[#131921] text-[11px] font-extrabold rounded-full min-w-[19px] h-[19px] flex items-center justify-center px-1">
                  {totalCartCount}
                </span>
              </div>
              <span className="hidden md:inline text-sm font-bold mt-2">Cart</span>
            </button>
          </div>
        </div>

        {/* Sub-navbar */}
        <nav className="bg-[#232f3e] text-white px-3 md:px-5 py-1.5 flex items-center gap-1.5 overflow-x-auto text-xs md:text-sm">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat && !onlyDeals;
            return (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setSearchCategory('All');
                  setOnlyDeals(false);
                }}
                className={`px-2.5 py-1 rounded whitespace-nowrap cursor-pointer border transition-colors ${
                  active
                    ? 'border-white font-semibold bg-white/10'
                    : 'border-transparent hover:border-white/70'
                }`}
              >
                {cat}
              </button>
            );
          })}
          <button
            onClick={() => {
              setOnlyDeals((v) => !v);
              setSelectedCategory('All');
            }}
            className={`px-2.5 py-1 rounded whitespace-nowrap cursor-pointer border transition-colors ${
              onlyDeals
                ? 'border-[#febd69] text-[#febd69] font-semibold bg-white/10'
                : 'border-transparent text-[#febd69] hover:border-[#febd69]/70'
            }`}
          >
            Today&apos;s Deals
          </button>
          <button
            onClick={() => setWishlistOpen(true)}
            className="sm:hidden px-2.5 py-1 rounded whitespace-nowrap cursor-pointer border border-transparent hover:border-white/70"
          >
            Saved ({wishlistItems.length})
          </button>
        </nav>
      </header>

      {/* Error / Auth Notice Banner */}
      {errorBanner && (
        <div className="bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-sm text-amber-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{errorBanner.message}</span>
            {errorBanner.showBrowserLink && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline text-[#007185] hover:text-[#c7511f]"
              >
                Open in Browser to Sign In
              </a>
            )}
          </div>
          <button
            onClick={() => setErrorBanner(null)}
            className="text-amber-800 hover:text-amber-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hero Banner */}
      <section className="relative bg-gradient-to-r from-[#131921] via-[#232f3e] to-[#37475a] text-white">
        <div className="max-w-7xl mx-auto px-4 md:px-6 py-7 md:py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-[#cc0c39] text-white px-2.5 py-0.5 rounded-sm mb-2.5">
              Seasonal Event · Up to 35% Off
            </span>
            <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight leading-tight">
              Everything you need, delivered fast.
            </h1>
            <p className="mt-2 text-sm md:text-base text-slate-200">
              Shop curated tech, espresso gear, apparel, books, and daily essentials with free shipping on orders over $35.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                onClick={() => {
                  setOnlyDeals(true);
                  setSelectedCategory('All');
                }}
                className="bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-sm px-5 py-2 rounded-full shadow-sm cursor-pointer transition-colors"
              >
                Shop Today&apos;s Deals
              </button>
              <button
                onClick={() => {
                  setOnlyDeals(false);
                  setOnlyFastDelivery(true);
                }}
                className="bg-white/10 hover:bg-white/20 text-white border border-white/25 font-medium text-sm px-4 py-2 rounded-full cursor-pointer transition-colors"
              >
                Fast Delivery Items
              </button>
            </div>
          </div>

          <div className="hidden md:grid grid-cols-2 gap-3 text-xs shrink-0">
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-lg p-3.5 w-44">
              <Truck className="w-5 h-5 text-[#febd69] mb-1.5" />
              <div className="font-bold">2-Day Fast Shipping</div>
              <div className="text-slate-300 mt-0.5">Free on eligible items over $35</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-lg p-3.5 w-44">
              <ShieldCheck className="w-5 h-5 text-[#febd69] mb-1.5" />
              <div className="font-bold">Buyer Protection</div>
              <div className="text-slate-300 mt-0.5">30-day easy returns &amp; warranty</div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 md:px-6 py-5">
        {/* Filter & Sort Toolbar */}
        <div className="bg-white rounded-md shadow-xs border border-slate-200 px-4 py-2.5 mb-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-slate-600">
              <strong className="text-[#0f1111]">{filteredProducts.length}</strong> results
              {selectedCategory !== 'All' && (
                <>
                  {' '}
                  in <strong className="text-[#c7511f]">{selectedCategory}</strong>
                </>
              )}
              {onlyDeals && (
                <>
                  {' '}
                  · <strong className="text-[#cc0c39]">Deals</strong>
                </>
              )}
            </span>

            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none bg-slate-100 px-2.5 py-1 rounded-full">
              <input
                type="checkbox"
                checked={onlyFastDelivery}
                onChange={(e) => setOnlyFastDelivery(e.target.checked)}
                className="accent-[#007185]"
              />
              <span className="text-[#007185] font-bold">Fast</span> Delivery
            </label>
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-500" />
            <label htmlFor="sort-select" className="text-xs text-slate-600">
              Sort by:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="text-xs font-medium bg-[#f0f2f2] border border-slate-300 rounded-md px-2.5 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#007185]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Avg. Customer Review</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {loadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="bg-white rounded-md p-4 border border-slate-200 animate-pulse">
                <div className="h-44 bg-slate-200 rounded mb-3" />
                <div className="h-4 bg-slate-200 rounded w-3/4 mb-2" />
                <div className="h-4 bg-slate-200 rounded w-1/2 mb-4" />
                <div className="h-8 bg-slate-200 rounded-full w-full" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="bg-white rounded-md border border-slate-200 p-10 text-center">
            <p className="text-lg font-semibold text-slate-800">No matching products found</p>
            <p className="text-sm text-slate-500 mt-1">
              Try clearing your search or switching back to all categories.
            </p>
            <button
              onClick={() => {
                setSelectedCategory('All');
                setSearchCategory('All');
                setSearchQuery('');
                setOnlyDeals(false);
                setOnlyFastDelivery(false);
              }}
              className="mt-4 bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-medium text-sm px-5 py-2 rounded-full cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredProducts.map((product) => {
              const price = formatPrice(product.priceCents);
              const orig = product.originalPriceCents
                ? formatPrice(product.originalPriceCents)
                : null;
              const discountPct =
                product.originalPriceCents && product.originalPriceCents > product.priceCents
                  ? Math.round(
                      ((product.originalPriceCents - product.priceCents) /
                        product.originalPriceCents) *
                        100
                    )
                  : null;
              const saved = isWishlisted(product.id);

              return (
                <article
                  key={product.id}
                  className="group bg-white rounded-md border border-slate-200 hover:shadow-md transition-shadow flex flex-col overflow-hidden"
                >
                  {/* Card Visual */}
                  <div
                    onClick={() => {
                      setSelectedProduct(product);
                      setDetailQty(1);
                    }}
                    className="relative h-48 p-3 bg-[#f7f7f7] cursor-pointer"
                  >
                    <ProductArtwork
                      iconType={product.iconType}
                      accentColor={product.accentColor}
                      brand={product.brand}
                    />
                    {product.badge && (
                      <span
                        className={`absolute top-2.5 left-2.5 text-[11px] font-bold px-2 py-0.5 rounded-xs text-white ${
                          product.badge.includes('Deal') || product.badge.includes('Off')
                            ? 'bg-[#cc0c39]'
                            : product.badge.includes('Choice')
                            ? 'bg-[#232f3e]'
                            : 'bg-[#e47911]'
                        }`}
                      >
                        {product.badge}
                      </span>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleWishlist(product);
                      }}
                      aria-label={saved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                      className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-white/90 hover:bg-white shadow-xs border border-slate-200 cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          saved ? 'text-[#cc0c39] fill-[#cc0c39]' : 'text-slate-500'
                        }`}
                      />
                    </button>
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 flex-1 flex flex-col">
                    <button
                      onClick={() => {
                        setSelectedProduct(product);
                        setDetailQty(1);
                      }}
                      className="text-left text-sm font-medium text-[#0f1111] hover:text-[#c7511f] line-clamp-2 cursor-pointer leading-snug"
                    >
                      {product.title}
                    </button>

                    <div className="mt-1.5 flex items-center gap-1.5">
                      <RatingStars rating={product.rating} />
                      <span className="text-xs text-[#007185]">
                        {product.reviewCount.toLocaleString()}
                      </span>
                    </div>

                    <div className="mt-2 flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-[#0f1111] inline-flex items-start">
                        <span className="text-xs font-medium mt-0.5">$</span>
                        <span className="text-xl font-bold leading-none">{price.whole}</span>
                        <span className="text-xs font-medium mt-0.5">{price.frac}</span>
                      </span>
                      {orig && (
                        <span className="text-xs text-slate-500 line-through">{orig.full}</span>
                      )}
                      {discountPct && (
                        <span className="text-xs font-semibold text-[#cc0c39]">
                          ({discountPct}% off)
                        </span>
                      )}
                    </div>

                    {product.fastDelivery && (
                      <div className="mt-1.5 text-xs text-slate-600 flex items-center gap-1">
                        <span className="text-[#007185] font-extrabold italic">Fast</span>
                        <span>FREE delivery tomorrow</span>
                      </div>
                    )}

                    <div className="mt-auto pt-3">
                      <button
                        onClick={() => handleAddToCart(product, 1)}
                        className="w-full bg-[#ffd814] hover:bg-[#f7ca00] active:bg-[#f0b800] text-[#0f1111] text-xs font-semibold py-2 rounded-full border border-[#fcd200] cursor-pointer transition-colors"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-10">
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="w-full bg-[#37475a] hover:bg-[#485769] text-white text-xs font-medium py-3 cursor-pointer transition-colors"
        >
          Back to top
        </button>
        <div className="bg-[#131921] text-slate-300 text-xs py-6 px-4 text-center">
          <div className="font-bold text-white text-sm mb-1">
            Free<span className="text-[#febd69]">e</span>.com
          </div>
          <p>© {new Date().getFullYear()} Freee.com Online Storefront. All rights reserved.</p>
        </div>
      </footer>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-3 md:p-6 overflow-y-auto">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl relative">
            <button
              onClick={() => setSelectedProduct(null)}
              aria-label="Close product details"
              className="sticky top-3 float-right mr-3 mt-3 z-10 p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="p-5 md:p-7 grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Left Visual */}
              <div className="md:col-span-5 h-64 md:h-80 rounded-lg overflow-hidden border border-slate-200">
                <ProductArtwork
                  iconType={selectedProduct.iconType}
                  accentColor={selectedProduct.accentColor}
                  brand={selectedProduct.brand}
                  size="lg"
                />
              </div>

              {/* Right Info */}
              <div className="md:col-span-7 flex flex-col">
                <div className="text-xs font-semibold text-[#007185] uppercase tracking-wide">
                  {selectedProduct.brand} · {selectedProduct.category}
                </div>
                <h2 className="text-xl md:text-2xl font-bold text-[#0f1111] mt-1 leading-snug">
                  {selectedProduct.title}
                </h2>

                <div className="mt-2 flex items-center gap-2">
                  <RatingStars rating={selectedProduct.rating} size="md" />
                  <span className="text-sm font-medium text-[#007185]">
                    {selectedProduct.rating.toFixed(1)} ({selectedProduct.reviewCount.toLocaleString()} ratings)
                  </span>
                </div>

                <hr className="my-3 border-slate-200" />

                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-[#0f1111]">
                    {formatPrice(selectedProduct.priceCents).full}
                  </span>
                  {selectedProduct.originalPriceCents && (
                    <span className="text-sm text-slate-500 line-through">
                      List: {formatPrice(selectedProduct.originalPriceCents).full}
                    </span>
                  )}
                </div>

                <div className="mt-1.5 text-sm font-semibold text-[#007600]">
                  {selectedProduct.inStock ? 'In Stock · Ready to ship' : 'Currently unavailable'}
                </div>

                <p className="mt-3 text-sm text-slate-700 leading-relaxed">
                  {selectedProduct.description}
                </p>

                {selectedProduct.specs?.length > 0 && (
                  <ul className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-700">
                    {selectedProduct.specs.map((spec) => (
                      <li key={spec} className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-[#007600] shrink-0" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <div className="flex items-center border border-slate-300 rounded-full px-2 py-1 bg-[#f0f2f2]">
                    <button
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="p-1 text-slate-700 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-semibold">{detailQty}</span>
                    <button
                      onClick={() => setDetailQty((q) => Math.min(10, q + 1))}
                      className="p-1 text-slate-700 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => handleAddToCart(selectedProduct, detailQty)}
                    className="flex-1 min-w-[140px] bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-sm py-2.5 px-5 rounded-full cursor-pointer"
                  >
                    Add to Cart
                  </button>
                  <button
                    onClick={() => handleAddToCart(selectedProduct, detailQty, true)}
                    className="flex-1 min-w-[130px] bg-[#ffa41c] hover:bg-[#fa8900] text-[#0f1111] font-semibold text-sm py-2.5 px-5 rounded-full cursor-pointer"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            </div>

            {/* Customer Reviews */}
            <div className="border-t border-slate-200 px-5 md:px-7 py-5 bg-slate-50">
              <h3 className="text-lg font-bold text-[#0f1111] mb-4">Customer Reviews</h3>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSubmitReview}
                  className="md:col-span-5 bg-white p-4 rounded-md border border-slate-200 space-y-3 h-fit"
                >
                  <div className="text-sm font-bold">Write a customer review</div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Overall rating
                    </label>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setReviewRating(r)}
                          className="cursor-pointer p-0.5"
                        >
                          <Star
                            className="w-5 h-5"
                            fill={r <= reviewRating ? '#ffa41c' : 'none'}
                            stroke="#de7921"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Add a headline"
                    className="w-full text-sm border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#007185]"
                  />
                  <textarea
                    required
                    maxLength={1000}
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="What did you like or dislike?"
                    className="w-full text-sm border border-slate-300 rounded px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#007185]"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-xs py-2 rounded-full cursor-pointer disabled:opacity-60"
                  >
                    {submittingReview ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>

                <div className="md:col-span-7 space-y-3">
                  {productReviews.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      No customer reviews yet. Be the first to review this product!
                    </p>
                  ) : (
                    productReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="bg-white p-3.5 rounded-md border border-slate-200"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800">
                            {rev.authorName}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <RatingStars rating={rev.rating} />
                          <span className="text-sm font-bold text-[#0f1111]">{rev.title}</span>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-700">{rev.comment}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Shopping Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <div className="bg-white w-full max-w-md h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" /> Shopping Cart ({totalCartCount})
              </h2>
              <button
                onClick={() => setCartOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {!user ? (
                <div className="text-center py-10">
                  <p className="text-sm text-slate-600 mb-4">
                    Sign in with Google to view and sync your shopping cart.
                  </p>
                  <button
                    onClick={handleSignInClick}
                    className="bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-sm px-6 py-2.5 rounded-full cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : cartItems.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                  <ShoppingCart className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <p className="font-semibold text-slate-700">Your Freee.com Cart is empty</p>
                  <p className="text-xs mt-1">Explore deals and add items to get started.</p>
                </div>
              ) : (
                cartItems.map((item) => {
                  const p = productMap.get(item.productId);
                  if (!p) return null;
                  return (
                    <div
                      key={item.id}
                      className="flex gap-3 p-3 rounded-md border border-slate-200 bg-white"
                    >
                      <ProductArtwork
                        iconType={p.iconType}
                        accentColor={p.accentColor}
                        brand={p.brand}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-[#0f1111] line-clamp-2">
                          {p.title}
                        </div>
                        <div className="text-sm font-bold text-[#0f1111] mt-1">
                          {formatPrice(p.priceCents * item.quantity).full}
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="inline-flex items-center border border-slate-300 rounded-full bg-[#f0f2f2] text-xs">
                            <button
                              onClick={() => handleUpdateCartQty(item, item.quantity - 1)}
                              className="px-2 py-1 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2 font-semibold">{item.quantity}</span>
                            <button
                              onClick={() => handleUpdateCartQty(item, item.quantity + 1)}
                              className="px-2 py-1 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                          <button
                            onClick={() => handleRemoveCartItem(item)}
                            className="text-xs text-[#007185] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {user && cartItems.length > 0 && (
              <div className="p-4 border-t border-slate-200 bg-slate-50 space-y-3">
                <div className="text-xs text-[#007600] flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0" />
                  {cartSubtotalCents >= 3500
                    ? 'Your order qualifies for FREE Shipping!'
                    : `Add ${formatPrice(3500 - cartSubtotalCents).full} more for FREE Shipping`}
                </div>
                <div className="flex justify-between text-base font-bold">
                  <span>Subtotal ({totalCartCount} items):</span>
                  <span>{formatPrice(cartSubtotalCents).full}</span>
                </div>
                <button
                  onClick={() => {
                    setCartOpen(false);
                    setCheckoutOpen(true);
                  }}
                  className="w-full bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-sm py-2.5 rounded-full cursor-pointer shadow-xs"
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-lg w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Checkout ({totalCartCount} items)</h2>
              <button
                onClick={() => setCheckoutOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePlaceOrder} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={shippingName}
                  onChange={(e) => setShippingName(e.target.value)}
                  placeholder="Recipient full name"
                  className="w-full border border-slate-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#007185]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  maxLength={300}
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  placeholder="House / Apt, Street name"
                  className="w-full border border-slate-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#007185]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City &amp; Postal Code
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={shippingCity}
                  onChange={(e) => setShippingCity(e.target.value)}
                  placeholder="e.g. Delhi 110001"
                  className="w-full border border-slate-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#007185]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentLabel}
                  onChange={(e) => setPaymentLabel(e.target.value)}
                  className="w-full border border-slate-300 rounded px-3 py-2 text-sm bg-white"
                >
                  <option value="Card ending in 4242">Card ending in 4242</option>
                  <option value="Freee.com Pay Balance">Freee.com Pay Balance</option>
                  <option value="Pay on Delivery">Pay on Delivery</option>
                </select>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded p-3 flex justify-between items-center text-sm font-bold">
                <span>Order Total:</span>
                <span className="text-lg text-[#b12704]">
                  {formatPrice(cartSubtotalCents).full}
                </span>
              </div>

              <button
                type="submit"
                disabled={placingOrder}
                className="w-full bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-bold text-sm py-2.5 rounded-full cursor-pointer disabled:opacity-60"
              >
                {placingOrder ? 'Placing Order...' : 'Place Your Order'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Orders Modal */}
      {ordersOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Package className="w-5 h-5" /> Your Orders
              </h2>
              <button
                onClick={() => setOrdersOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {orders.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-10">
                  You haven&apos;t placed any orders yet.
                </p>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="border border-slate-200 rounded-md overflow-hidden"
                  >
                    <div className="bg-[#f0f2f2] px-4 py-2.5 flex flex-wrap justify-between gap-2 text-xs text-slate-600">
                      <div>
                        <span className="uppercase font-semibold">Order Placed:</span>{' '}
                        {new Date(order.createdAt).toLocaleDateString()}
                      </div>
                      <div>
                        <span className="uppercase font-semibold">Total:</span>{' '}
                        <strong className="text-[#0f1111]">
                          {formatPrice(order.totalCents).full}
                        </strong>
                      </div>
                      <div className="font-semibold text-[#007600]">{order.status}</div>
                    </div>
                    <div className="p-4 space-y-2.5">
                      {order.items.map((item) => (
                        <div key={item.productId} className="flex items-center gap-3">
                          <ProductArtwork
                            iconType={item.iconType}
                            accentColor={item.accentColor}
                            brand=""
                            size="sm"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-[#0f1111] truncate">
                              {item.title}
                            </div>
                            <div className="text-xs text-slate-500">
                              Qty: {item.quantity} · {formatPrice(item.priceCents).full} each
                            </div>
                          </div>
                        </div>
                      ))}
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-500">
                        Ship to: {order.shippingName}, {order.shippingAddress}, {order.shippingCity}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Wishlist Modal */}
      {wishlistOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-xl w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Heart className="w-5 h-5 text-[#cc0c39]" /> Your Saved Items
              </h2>
              <button
                onClick={() => setWishlistOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              {!user ? (
                <div className="text-center py-8">
                  <p className="text-sm text-slate-600 mb-3">
                    Sign in to view your saved items.
                  </p>
                  <button
                    onClick={handleSignInClick}
                    className="bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-semibold text-sm px-6 py-2 rounded-full cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              ) : wishlistItems.length === 0 ? (
                <p className="text-center text-sm text-slate-500 py-10">
                  Your wishlist is empty. Tap the heart on any product to save it!
                </p>
              ) : (
                wishlistItems.map((w) => {
                  const p = productMap.get(w.productId);
                  if (!p) return null;
                  return (
                    <div
                      key={w.id}
                      className="flex items-center gap-3 p-3 border border-slate-200 rounded-md"
                    >
                      <ProductArtwork
                        iconType={p.iconType}
                        accentColor={p.accentColor}
                        brand={p.brand}
                        size="sm"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{p.title}</div>
                        <div className="text-sm font-bold text-[#0f1111]">
                          {formatPrice(p.priceCents).full}
                        </div>
                      </div>
                      <button
                        onClick={() => handleAddToCart(p, 1)}
                        className="bg-[#ffd814] hover:bg-[#f7ca00] text-xs font-semibold px-3 py-1.5 rounded-full cursor-pointer inline-flex items-center gap-1"
                      >
                        Add <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleToggleWishlist(p)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                        aria-label="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#232f3e] text-white text-sm font-medium px-4 py-2.5 rounded-md shadow-lg border border-white/10 flex items-center gap-2">
          <Check className="w-4 h-4 text-[#febd69]" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

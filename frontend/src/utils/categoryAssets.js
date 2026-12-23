// Local frontend assets for categories (images strictly served from frontend public folder)
export const FRONTEND_CATEGORY_ASSETS = {
  electronics: {
    image: '/images/cat-laptop.jpg',
    icon: 'laptop',
    accentNote: 'Flagship Series',
  },
  clothes: {
    image: '/images/cat-clothes.webp',
    icon: 'grid',
    accentNote: 'Premium Style',
  },
  clothing: {
    image: '/images/cat-clothes.webp',
    icon: 'grid',
    accentNote: 'Premium Style',
  },
  shoes: {
    image: '/images/cat-shoes.webp',
    icon: 'grid',
    accentNote: 'Luxury Footwear',
  },
  footwear: {
    image: '/images/cat-shoes.webp',
    icon: 'grid',
    accentNote: 'Luxury Footwear',
  },
  'air-conditioners': {
    image: '/images/cat-ac.jpg',
    icon: 'snow',
    accentNote: 'Up to 28% Off',
  },
  refrigerators: {
    image: '/images/cat-fridge.jpg',
    icon: 'fridge',
    accentNote: 'No-Cost EMI',
  },
  televisions: {
    image: '/images/cat-tv.jpg',
    icon: 'tv',
    accentNote: 'Flagship Series',
  },
  smartphones: {
    image: '/images/cat-smartphone.jpg',
    icon: 'phone',
    accentNote: 'New Launches',
  },
  coolers: {
    image: '/images/cat-cooler.jpg',
    icon: 'droplet',
    accentNote: 'Summer Edit',
  },
  fans: {
    image: '/images/cat-fan.jpg',
    icon: 'wind',
    accentNote: 'Silent BLDC',
  },
  'washing-machines': {
    image: '/images/cat-washer.jpg',
    icon: 'washer',
    accentNote: 'AI Fabric Care',
  },
};

export const CATEGORY_FALLBACK_POOL = [
  '/images/cat-laptop.jpg',
  '/images/cat-smartphone.jpg',
  '/images/cat-tv.jpg',
  '/images/cat-ac.jpg',
  '/images/cat-fridge.jpg',
  '/images/cat-washer.jpg',
  '/images/cat-cooler.jpg',
  '/images/cat-fan.jpg',
  '/images/cat-clothes.webp',
  '/images/cat-shoes.webp',
  '/images/hero-kitchen.jpg',
  '/images/hero-living.jpg',
];

export const DEFAULT_PRODUCT_IMAGE =
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop&q=80';

export function getCategoryFrontendAsset(categoryNameOrSlug, index = 0) {
  const fallbackImg =
    CATEGORY_FALLBACK_POOL[Math.abs(Number(index) || 0) % CATEGORY_FALLBACK_POOL.length];

  if (!categoryNameOrSlug) {
    return {
      image: fallbackImg,
      icon: 'grid',
      accentNote: 'Curated Edition',
      matchedKeyword: false,
    };
  }
  const slug = String(categoryNameOrSlug).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-');
  if (FRONTEND_CATEGORY_ASSETS[slug]) {
    return { ...FRONTEND_CATEGORY_ASSETS[slug], matchedKeyword: true };
  }
  if (slug.includes('mobile') || slug.includes('phone') || slug.includes('iphone')) {
    return { ...FRONTEND_CATEGORY_ASSETS.smartphones, matchedKeyword: true };
  }
  if (slug.includes('tv') || slug.includes('televis') || slug.includes('oled') || slug.includes('cinema')) {
    return { ...FRONTEND_CATEGORY_ASSETS.televisions, matchedKeyword: true };
  }
  if (slug.includes('air-cond') || slug === 'ac' || slug.includes('-ac')) {
    return { ...FRONTEND_CATEGORY_ASSETS['air-conditioners'], matchedKeyword: true };
  }
  if (slug.includes('fridge') || slug.includes('refrig') || slug.includes('freezer')) {
    return { ...FRONTEND_CATEGORY_ASSETS.refrigerators, matchedKeyword: true };
  }
  if (slug.includes('wash') || slug.includes('laundry')) {
    return { ...FRONTEND_CATEGORY_ASSETS['washing-machines'], matchedKeyword: true };
  }
  if (slug.includes('cool')) {
    return { ...FRONTEND_CATEGORY_ASSETS.coolers, matchedKeyword: true };
  }
  if (slug.includes('fan') || slug.includes('bldc')) {
    return { ...FRONTEND_CATEGORY_ASSETS.fans, matchedKeyword: true };
  }
  if (slug.includes('laptop') || slug.includes('comput') || slug.includes('macbook')) {
    return { image: '/images/cat-laptop.jpg', icon: 'laptop', accentNote: 'Executive Series', matchedKeyword: true };
  }
  if (slug.includes('kitchen') || slug.includes('cook') || slug.includes('oven') || slug.includes('microwave')) {
    return { image: '/images/hero-kitchen.jpg', icon: 'grid', accentNote: 'Culinary Atelier', matchedKeyword: true };
  }
  if (slug.includes('living') || slug.includes('home') || slug.includes('furniture') || slug.includes('decor')) {
    return { image: '/images/hero-living.jpg', icon: 'grid', accentNote: 'Living Collection', matchedKeyword: true };
  }
  if (slug.includes('cloth') || slug.includes('shirt') || slug.includes('pant') || slug.includes('wear') || slug.includes('dress') || slug.includes('fashion') || slug.includes('apparel')) {
    return { ...FRONTEND_CATEGORY_ASSETS.clothes, matchedKeyword: true };
  }
  if (slug.includes('shoe') || slug.includes('foot') || slug.includes('sneaker') || slug.includes('boot')) {
    return { ...FRONTEND_CATEGORY_ASSETS.shoes, matchedKeyword: true };
  }
  if (slug.includes('elect') || slug.includes('tech') || slug.includes('gadget')) {
    return { ...FRONTEND_CATEGORY_ASSETS.electronics, matchedKeyword: true };
  }
  return {
    image: fallbackImg,
    icon: 'grid',
    accentNote: 'Curated Edition',
    matchedKeyword: false,
  };
}

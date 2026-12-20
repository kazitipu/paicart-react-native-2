/* Product page addresses: /product/<name-slug>-<id>
 *
 * Products come from the 1688 API, which looks them up by id only, so the id
 * stays at the end of the address and the name in front is for people and
 * search engines. Old /product/<id> links keep working: productIdFromSlug()
 * reads the id either way, and the product page swaps the address bar to the
 * named form once the product has loaded.
 *
 * Copied from ../paicart-nextjs15/src/lib/productUrl.js — keep the two in step.
 * Here it reads deep links (paicart://product/<slug>-<id>, paicart.com links)
 * and builds the share link. */

const MAX_SLUG = 70;

/* "Korean Schoolbag, Large Capacity!" -> "korean-schoolbag-large-capacity".
   Only a–z and 0–9 survive, so an all-Chinese or all-Bangla title gives ''. */
export function slugify(text) {
  const s = String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (s.length <= MAX_SLUG) return s;
  const cut = s.slice(0, MAX_SLUG);
  const lastDash = cut.lastIndexOf('-');
  return (lastDash > 20 ? cut.slice(0, lastDash) : cut).replace(/-+$/, '');
}

const nameOf = (p) => (p && (p.name || p.title || p.productName || p.subject)) || '';

/* The path segment for a product: "<slug>-<id>", or just "<id>" when the name
   has no Latin letters or digits. */
export function productSlug(productOrId, name) {
  const id = typeof productOrId === 'object' && productOrId ? productOrId.id ?? productOrId.num_iid : productOrId;
  if (id == null || id === '') return '';
  const slug = slugify(name ?? (typeof productOrId === 'object' ? nameOf(productOrId) : ''));
  return slug ? `${slug}-${id}` : String(id);
}

/* "/product/<slug>-<id>" plus an optional query: a string ("a=1") or an object. */
export function productHref(productOrId, { name, query } = {}) {
  const seg = productSlug(productOrId, name);
  if (!seg) return '/';
  let qs = '';
  if (query && typeof query === 'object') {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => v != null && v !== '' && params.set(k, String(v)));
    qs = params.toString();
  } else if (query) {
    qs = String(query).replace(/^\?/, '');
  }
  return `/product/${encodeURIComponent(seg)}${qs ? `?${qs}` : ''}`;
}

/* The product id inside a /product/ path segment: "korean-bag-961098874507"
   -> "961098874507"; a bare id (old links) comes back as it is. */
export function productIdFromSlug(param) {
  let s = Array.isArray(param) ? param[0] : param;
  s = String(s ?? '');
  try {
    s = decodeURIComponent(s);
  } catch {
    // keep it as it is
  }
  const m = s.match(/-(\d{5,})$/);
  return m ? m[1] : s;
}

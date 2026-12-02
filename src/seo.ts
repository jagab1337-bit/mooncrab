import {
  buildLodgingStructuredData,
  buildPickupStructuredData,
  ROUTE_SEO,
  type RouteSeoMetadata,
} from '../shared/seo.ts';

function setMetaTag(attribute: 'name' | 'property', key: string, content: string): void {
  let node = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attribute, key);
    document.head.append(node);
  }
  node.content = content;
}

function setStructuredData(data: Record<string, unknown> | null): void {
  document.getElementById('seo-structured-data')?.remove();
  if (!data) return;
  const script = document.createElement('script');
  script.id = 'seo-structured-data';
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(data);
  document.head.append(script);
}

export function applyRouteSeo(route: keyof typeof ROUTE_SEO): void {
  const seo: RouteSeoMetadata = ROUTE_SEO[route];
  document.title = seo.title;
  setMetaTag('name', 'description', seo.description);
  setMetaTag('name', 'robots', seo.robots ?? 'index, follow');
  setMetaTag('property', 'og:title', seo.title);
  setMetaTag('property', 'og:description', seo.description);
  setMetaTag('property', 'og:type', seo.ogType ?? 'website');
  setMetaTag('property', 'og:url', seo.canonical);
  setMetaTag('property', 'og:image', seo.ogImage);
  setMetaTag('property', 'og:image:width', seo.ogImageWidth);
  setMetaTag('property', 'og:image:height', seo.ogImageHeight);
  setMetaTag('property', 'og:image:alt', seo.ogImageAlt);
  setMetaTag('name', 'twitter:card', 'summary_large_image');
  setMetaTag('name', 'twitter:title', seo.title);
  setMetaTag('name', 'twitter:description', seo.description);
  setMetaTag('name', 'twitter:image', seo.ogImage);
  setMetaTag('name', 'twitter:image:alt', seo.ogImageAlt);

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.append(canonical);
  }
  canonical.href = seo.canonical;

  if (route === '/' || route === '/booking') {
    setStructuredData(buildLodgingStructuredData(route));
  } else if (route === '/pickup') {
    setStructuredData(buildPickupStructuredData());
  } else {
    setStructuredData(null);
  }
}

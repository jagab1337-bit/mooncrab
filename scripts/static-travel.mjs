import fs from 'node:fs/promises';
import path from 'node:path';
import { destinations, directionsUrl } from '../src/destinations.ts';
import { destinationPhotos } from '../src/destination-photos.ts';
import {
  buildLodgingStructuredData,
  buildPickupStructuredData,
  ROUTE_SEO,
  SITE_ORIGIN,
} from '../shared/seo.ts';

const origin = SITE_ORIGIN;
const root = '/explore-siargao';
const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const serializeJsonLd = data => JSON.stringify(data).replace(/</g, '\\u003c');
const template = await fs.readFile('dist/index.html', 'utf8');

function meta(html, attribute, key, value) {
  const tag = `<meta ${attribute}="${key}" content="${escape(value)}" />`;
  const pattern = new RegExp(`<meta ${attribute}="${key}"[^>]*>`);
  return pattern.test(html) ? html.replace(pattern, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

function renderDocument(seo, structuredData = null, scriptId = 'seo-structured-data') {
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(seo.title)}</title>`)
    .replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escape(seo.canonical)}" />`);

  const tags = [
    ['name', 'description', seo.description],
    ['name', 'robots', seo.robots ?? 'index, follow'],
    ['property', 'og:title', seo.title],
    ['property', 'og:description', seo.description],
    ['property', 'og:type', seo.ogType ?? 'website'],
    ['property', 'og:url', seo.canonical],
    ['property', 'og:image', seo.ogImage],
    ['property', 'og:image:width', seo.ogImageWidth],
    ['property', 'og:image:height', seo.ogImageHeight],
    ['property', 'og:image:alt', seo.ogImageAlt],
    ['name', 'twitter:title', seo.title],
    ['name', 'twitter:description', seo.description],
    ['name', 'twitter:image', seo.ogImage],
    ['name', 'twitter:image:alt', seo.ogImageAlt],
  ];

  html = tags.reduce((document, [attribute, key, value]) => meta(document, attribute, key, value), html);
  if (structuredData) {
    html = html.replace(
      '</head>',
      `    <script id="${scriptId}" type="application/ld+json">${serializeJsonLd(structuredData)}</script>\n  </head>`,
    );
  }
  return html;
}

await fs.writeFile('dist/index.html', renderDocument(ROUTE_SEO['/'], buildLodgingStructuredData('/')));
await fs.writeFile('dist/booking.html', renderDocument(ROUTE_SEO['/booking'], buildLodgingStructuredData('/booking')));
await fs.writeFile('dist/pickup.html', renderDocument(ROUTE_SEO['/pickup'], buildPickupStructuredData()));
await fs.writeFile('dist/houserules.html', renderDocument(ROUTE_SEO['/houserules']));
await fs.writeFile('dist/admin.html', renderDocument(ROUTE_SEO['/admin']));

for (const guide of [null, ...destinations]) {
  const route = guide ? `${root}/${guide.slug}` : root;
  const title = guide ? `${guide.title} · Explore Siargao | Moon Crab Siargao` : 'Explore Siargao · Island Travel Guides | Moon Crab Siargao';
  const description = guide
    ? guide.teaser
    : 'Eight considered guides to Siargao, with practical routes from Moon Crab in General Luna, local tips, and island photography.';
  const photos = guide ? destinationPhotos[guide.slug] || [] : [];
  const leadPhoto = photos[0] ?? destinationPhotos[destinations[0].slug]?.[0];
  const credit = photo => `<small>Photo: <a href="${escape(photo.sourceUrl)}">${escape(photo.author)}</a> · <a href="${escape(photo.licenseUrl)}">${escape(photo.license)}</a></small>`;
  const list = items => `<ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul>`;
  const body = guide
    ? `<p class="eyebrow">${escape(guide.category)}</p><h1>${escape(guide.title)}</h1><p>${escape(guide.introduction)}</p><h2>Getting there from Moon Crab</h2><p>Start: Moon Crab Siargao, Pangitlogan Street, General Luna.</p><p>${escape(guide.route.transport)}</p>${list(guide.route.steps)}<p>Travel times vary with traffic, weather, sea conditions, and operator arrangements.</p><a href="${escape(directionsUrl(guide))}">Get Directions from Moon Crab</a><h2>A little closer look</h2><p>${escape(guide.description)}</p><h2>Things to do</h2>${list(guide.activities)}<h2>Local tips</h2>${list(guide.tips)}<h2>A look around</h2>${photos.map(photo => `<figure><a href="${escape(photo.fullSrc)}"><img src="${escape(photo.src)}" alt="${escape(photo.alt)}" width="${photo.width}" height="${photo.height}"></a><figcaption>${credit(photo)}</figcaption></figure>`).join('')}<h2>More island days</h2>${list(guide.related.map(slug => destinations.find(item => item.slug === slug)).filter(Boolean).map(item => item.title))}<p>${guide.related.map(slug => `<a href="${root}/${slug}">${escape(destinations.find(item => item.slug === slug)?.title || slug)}</a>`).join(' · ')}</p>`
    : `<p class="eyebrow">FIELD NOTES FROM OUR ISLAND</p><h1>Explore Siargao</h1><p>${escape(description)}</p>${destinations.map(item => `<article><h2><a href="${root}/${item.slug}">${escape(item.title)}</a></h2><p>${escape(item.teaser)}</p></article>`).join('')}`;
  const structured = guide
    ? { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: guide.title, description, datePublished: '2026-11-18', dateModified: '2026-12-02', mainEntityOfPage: origin + route, image: photos.map(photo => origin + photo.src), author: { '@type': 'Organization', name: 'Moon Crab Siargao', url: origin }, publisher: { '@type': 'Organization', name: 'Moon Crab Siargao', url: origin } }
    : { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Explore Siargao', url: origin + route };

  const html = renderDocument(
    {
      route,
      title,
      description,
      canonical: origin + route,
      ogType: guide ? 'article' : 'website',
      ogImage: leadPhoto ? origin + leadPhoto.src : ROUTE_SEO['/'].ogImage,
      ogImageWidth: leadPhoto ? String(leadPhoto.width) : '1200',
      ogImageHeight: leadPhoto ? String(leadPhoto.height) : '630',
      ogImageAlt: leadPhoto ? leadPhoto.alt : ROUTE_SEO['/'].ogImageAlt,
      robots: 'index, follow',
    },
    structured,
    'explore-structured-data',
  ).replace(
    '<div id="app"></div>',
    `<div id="app"><header class="header"><div class="header-inner"><a href="/"><img class="brand-logo" src="/images/mooncrab-logo.webp?v=20261202" alt="Moon Crab Siargao" width="1200" height="960"></a><a href="/booking">Plan your stay</a></div></header><main id="main" class="section wrap">${body}<p><a href="/booking">Make Moon Crab your island home · View our room</a> · <a href="/pickup">Siargao self-drive pickup rental</a></p><p><a href="${root}">All Siargao guides</a> · <a href="/">Moon Crab Siargao</a></p></main></div>`,
  );

  const destination = path.join('dist', route.slice(1), 'index.html');
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, html);
}

console.log('Generated /, /booking, /pickup, /houserules, /admin, and nine travel documents with unique metadata, canonicals, robots directives, OG images, and JSON-LD.');

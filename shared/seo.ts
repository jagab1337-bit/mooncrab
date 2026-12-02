export const SITE_ORIGIN = 'https://mooncrabsiargao.com';

export interface RouteSeoMetadata {
  route: string;
  title: string;
  description: string;
  canonical: string;
  ogImage: string;
  ogImageWidth: string;
  ogImageHeight: string;
  ogImageAlt: string;
  ogType?: string;
  robots?: string;
}

export interface PickupFaqItem {
  question: string;
  answer: string;
  answerHtml?: string;
}

export const PICKUP_FAQS: PickupFaqItem[] = [
  {
    question: 'How much is the pickup rental per day in Siargao?',
    answer:
      'Our standard self-drive rate for the red 2023 Mitsubishi Strada GLS is ₱3,000 per day. Moon Crab Hostel guests enjoy a discounted guest rate of ₱2,700 per day (guest booking verification applies). For long-term car rentals over 2 weeks (15+ days), rates are negotiable—just message us for a custom quote.',
    answerHtml:
      'Our standard self-drive rate for the red <strong>2023 Mitsubishi Strada GLS</strong> is <strong>₱3,000 per day</strong>. Moon Crab Hostel guests enjoy a discounted rate of <strong>₱2,700 per day</strong> (guest booking verification applies). For long-term car rentals over 2 weeks (15+ days), rates are negotiable—just message us for a custom quote.',
  },
  {
    question: 'Can non-guests rent the Mitsubishi Strada pickup?',
    answer:
      'Yes—our Siargao pickup truck rental is open to all travelers visiting General Luna and Siargao Island at the ₱3,000/day standard rate. If you also stay in our KASAG private room at Moon Crab Siargao, you unlock the discounted ₱2,700/day guest rate.',
    answerHtml:
      'Yes—our Siargao pickup truck rental is open to all travelers visiting General Luna and Siargao Island at the <strong>₱3,000/day</strong> standard rate. Staying in our <a class="under-link" href="/booking">KASAG private room</a> unlocks the discounted <strong>₱2,700/day</strong> Moon Crab guest rate.',
  },
  {
    question: 'Where do I pick up the vehicle, and do you offer Sayak Airport (IAO) transfers?',
    answer:
      'Vehicle handover takes place in General Luna, Siargao (Pangitlogan Street, Purok 5, at Moon Crab Hostel). If you are flying in or out, we can also arrange Siargao airport pickup and drop-off to or from Sayak Airport (IAO) for ₱350 per person each way.',
    answerHtml:
      'Vehicle handover takes place in <strong>General Luna, Siargao</strong> (Pangitlogan Street, Purok 5, at Moon Crab Hostel). Flying in or out? We can also arrange <strong>Sayak Airport (IAO)</strong> transfers for <strong>₱350 per person each way</strong>.',
  },
  {
    question: 'How do long-term rentals (more than 2 weeks) work?',
    answer:
      'Rentals longer than 2 weeks (15+ days, up to 90 days per request) qualify for negotiable custom long-term pricing. Select your pickup and return dates on the live availability calendar above, submit your request, and message us on WhatsApp for a tailored quote.',
    answerHtml:
      'Rentals longer than 2 weeks (15+ days, up to 90 days per request) qualify for <strong>negotiable custom long-term rates</strong>. Select your pickup and return dates on the live calendar above, submit your request, and message us on WhatsApp for a tailored quote.',
  },
  {
    question: 'How do I check live availability and reserve dates?',
    answer:
      'Use the live availability calendar on this page to choose your pickup and return dates, switch on the Moon Crab guest rate if you are staying with us, and send your request. After submitting, confirm your dates with us on WhatsApp—a 50% deposit secures the vehicle once availability and your total are agreed.',
    answerHtml:
      'Use the <strong>live availability calendar</strong> on this page to choose your pickup and return dates, toggle the Moon Crab guest rate if you are staying with us, and send your request. Then confirm with us on WhatsApp—a 50% deposit secures the vehicle once availability and your total are agreed.',
  },
];

export const ROUTE_SEO: Record<'/' | '/booking' | '/pickup' | '/houserules' | '/admin', RouteSeoMetadata> = {
  '/': {
    route: '/',
    title: 'Moon Crab Siargao | Private Room in General Luna & Siargao Pickup Rental',
    description:
      'Moon Crab Siargao is a boutique General Luna hostel with KASAG, an affordable private room in General Luna, Siargao, plus on-site self-drive Mitsubishi Strada pickup rental and ₱350/person Sayak Airport transfers.',
    canonical: `${SITE_ORIGIN}/`,
    ogImage: `${SITE_ORIGIN}/images/mooncrab-logo-share-v3.jpg`,
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Moon Crab Hostel • Siargao — private room in General Luna and Siargao pickup rental',
    ogType: 'website',
    robots: 'index, follow',
  },
  '/booking': {
    route: '/booking',
    title: 'Book KASAG Private Room in General Luna | Moon Crab Siargao',
    description:
      'Check live availability and book KASAG, a cozy private room in General Luna, Siargao at Moon Crab Hostel. En suite hot shower, shared kitchen, ₱350/person Sayak Airport pickup, and ₱2,700/day guest pickup truck rental.',
    canonical: `${SITE_ORIGIN}/booking`,
    ogImage: `${SITE_ORIGIN}/images/mooncrab-siargao-share-v2.jpg`,
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'KASAG private room in General Luna, Siargao at Moon Crab Hostel',
    ogType: 'website',
    robots: 'index, follow',
  },
  '/pickup': {
    route: '/pickup',
    title: 'Siargao Pickup & Car Rental | 2023 Mitsubishi Strada GLS — Moon Crab Siargao',
    description:
      'Rent a red 2023 Mitsubishi Strada GLS self-drive pickup in General Luna, Siargao. ₱3,000/day standard rate, ₱2,700/day for Moon Crab guests, with negotiable rates for 2+ weeks. Check live availability & book online.',
    canonical: `${SITE_ORIGIN}/pickup`,
    ogImage: `${SITE_ORIGIN}/images/pickup-share.jpg`,
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Red 2023 Mitsubishi Strada GLS self-drive pickup truck for rent in General Luna, Siargao',
    ogType: 'website',
    robots: 'index, follow',
  },
  '/houserules': {
    route: '/houserules',
    title: 'House Rules & Care Guide | Moon Crab Siargao',
    description:
      'House rules, 11:00 AM check-out policy, complimentary weekly housekeeping for long-term stays (minimum 2 weeks), and additional care fee guide for guests staying at Moon Crab Hostel Siargao.',
    canonical: `${SITE_ORIGIN}/houserules`,
    ogImage: `${SITE_ORIGIN}/images/mooncrab-logo-share-v3.jpg`,
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Moon Crab Hostel • Siargao house rules and care guide',
    ogType: 'website',
    robots: 'noindex, nofollow',
  },
  '/admin': {
    route: '/admin',
    title: 'Owner Dashboard | Moon Crab Siargao',
    description: 'Private owner workspace for Moon Crab Siargao.',
    canonical: `${SITE_ORIGIN}/admin`,
    ogImage: `${SITE_ORIGIN}/images/mooncrab-logo-share-v3.jpg`,
    ogImageWidth: '1200',
    ogImageHeight: '630',
    ogImageAlt: 'Moon Crab Hostel • Siargao',
    ogType: 'website',
    robots: 'noindex, nofollow',
  },
};

const ADDRESS = {
  '@type': 'PostalAddress',
  streetAddress: 'Pangitlogan Street, Purok 5',
  addressLocality: 'General Luna',
  addressRegion: 'Surigao del Norte',
  postalCode: '8419',
  addressCountry: 'PH',
};

const GEO = {
  '@type': 'GeoCoordinates',
  latitude: 9.7925151,
  longitude: 126.1527111,
};

const SAME_AS = [
  'https://www.instagram.com/mooncrabsiargao/',
  'https://www.facebook.com/share/1CsWCrqdR8/?mibextid=wwXIfr',
  'https://www.airbnb.com/rooms/1817049407925156122',
  'https://www.booking.com/hotel/ph/moon-crab-homestay.en-gb.html',
];

export function buildLodgingStructuredData(route: '/' | '/booking'): Record<string, unknown> {
  const pageUrl = `${SITE_ORIGIN}${route}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': ['Hostel', 'LodgingBusiness'],
        '@id': `${SITE_ORIGIN}/#lodging`,
        name: 'Moon Crab Hostel • Siargao',
        alternateName: ['Moon Crab Siargao', 'Mooncrab Siargao'],
        description:
          'Quiet boutique General Luna hostel offering KASAG, an affordable private room in General Luna, Siargao with en suite hot shower, shared kitchen, on-site self-drive Mitsubishi Strada GLS pickup rental, and ₱350/person Sayak Airport (IAO) transfers.',
        url: pageUrl,
        telephone: '+63 962 528 4264',
        email: 'greetings@mooncrabsiargao.com',
        priceRange: '₱1,300–₱30,000',
        currenciesAccepted: 'PHP',
        checkinTime: '14:00',
        checkoutTime: '11:00',
        image: [
          `${SITE_ORIGIN}/images/mooncrab-siargao-share-v2.jpg`,
          `${SITE_ORIGIN}/images/bedroom.webp`,
          `${SITE_ORIGIN}/images/mooncrab-logo-share-v3.jpg`,
        ],
        logo: `${SITE_ORIGIN}/images/mooncrab-logo.png`,
        address: ADDRESS,
        geo: GEO,
        hasMap: 'https://maps.app.goo.gl/RwCRdtYfqmGDei1e8',
        sameAs: SAME_AS,
        amenityFeature: [
          { '@type': 'LocationFeatureSpecification', name: 'Private en-suite bathroom with hot shower', value: true },
          { '@type': 'LocationFeatureSpecification', name: 'Shared kitchen beside the room', value: true },
          { '@type': 'LocationFeatureSpecification', name: 'Air conditioning & Wi-Fi', value: true },
          { '@type': 'LocationFeatureSpecification', name: 'On-site self-drive 2023 Mitsubishi Strada GLS pickup rental', value: true },
          { '@type': 'LocationFeatureSpecification', name: 'Sayak Airport (IAO) pickup & drop-off transfer (₱350/person)', value: true },
        ],
        containsPlace: {
          '@type': 'HotelRoom',
          '@id': `${SITE_ORIGIN}/booking#kasag`,
          name: 'KASAG Private Room',
          description:
            'Cozy private room in General Luna, Siargao for 2 guests (maximum 3 guests, +₱500/night for a 3rd guest), with en suite hot shower, shared kitchen, 2:00 PM check-in, and 11:00 AM check-out.',
          occupancy: {
            '@type': 'QuantitativeValue',
            minValue: 1,
            maxValue: 3,
          },
          numberOfBathroomsTotal: 1,
          image: `${SITE_ORIGIN}/images/bedroom.webp`,
        },
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: 'Moon Crab Siargao Stays & Island Services',
          itemListElement: [
            {
              '@type': 'Offer',
              name: 'KASAG Private Room — Nightly Rate (min. 2 nights)',
              url: `${SITE_ORIGIN}/booking`,
              price: '1300',
              priceCurrency: 'PHP',
              availability: 'https://schema.org/InStock',
              description: 'Affordable private room in General Luna, Siargao for up to 2 guests (3rd guest +₱500/night).',
            },
            {
              '@type': 'Offer',
              name: 'KASAG Private Room — 7-Night Package',
              url: `${SITE_ORIGIN}/booking`,
              price: '8000',
              priceCurrency: 'PHP',
              availability: 'https://schema.org/InStock',
            },
            {
              '@type': 'Offer',
              name: 'KASAG Private Room — 30-Night Monthly Package',
              url: `${SITE_ORIGIN}/booking`,
              price: '30000',
              priceCurrency: 'PHP',
              availability: 'https://schema.org/InStock',
              description: 'Includes electricity, water, Wi-Fi, and complimentary weekly housekeeping for stays of 2+ weeks.',
            },
            {
              '@type': 'Offer',
              name: '2023 Mitsubishi Strada GLS Self-Drive Pickup Rental (Moon Crab Guest Rate)',
              url: `${SITE_ORIGIN}/pickup`,
              price: '2700',
              priceCurrency: 'PHP',
              availability: 'https://schema.org/InStock',
              description: 'Self-drive Siargao pickup truck rental in General Luna: ₱2,700/day for Moon Crab guests, ₱3,000/day standard, negotiable for 2+ weeks.',
            },
            {
              '@type': 'Offer',
              name: 'Sayak Airport (IAO) Pickup & Drop-off Transfer',
              url: `${SITE_ORIGIN}/booking?interest=airport-transfer#booking-form`,
              price: '350',
              priceCurrency: 'PHP',
              availability: 'https://schema.org/InStock',
              description: 'Siargao airport pickup and drop-off between Sayak Airport (IAO) and General Luna at ₱350 per person each way.',
            },
          ],
        },
        potentialAction: {
          '@type': 'ReserveAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${SITE_ORIGIN}/booking`,
            actionPlatform: [
              'http://schema.org/DesktopWebPlatform',
              'http://schema.org/MobileWebPlatform',
            ],
          },
          result: {
            '@type': 'LodgingReservation',
            name: 'KASAG Private Room Reservation at Moon Crab Siargao',
          },
        },
      },
    ],
  };
}

export function buildPickupStructuredData(): Record<string, unknown> {
  const pickupUrl = `${SITE_ORIGIN}/pickup`;
  const offers = [
    {
      '@type': 'Offer',
      name: 'Standard Daily Rate — Siargao Self-Drive Pickup Rental',
      url: pickupUrl,
      price: '3000',
      priceCurrency: 'PHP',
      availability: 'https://schema.org/InStock',
      description: 'Standard self-drive daily rental rate for the red 2023 Mitsubishi Strada GLS in General Luna, Siargao. Open to all travelers.',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: '3000',
        priceCurrency: 'PHP',
        unitText: 'DAY',
      },
    },
    {
      '@type': 'Offer',
      name: 'Moon Crab Hostel Guest Rate — Siargao Pickup Rental',
      url: pickupUrl,
      price: '2700',
      priceCurrency: 'PHP',
      availability: 'https://schema.org/InStock',
      eligibleCustomerType: 'Moon Crab Hostel guests (guest booking verification applies)',
      description: 'Exclusive discounted daily rate of ₱2,700/day for guests staying at Moon Crab Hostel • Siargao.',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: '2700',
        priceCurrency: 'PHP',
        unitText: 'DAY',
      },
    },
    {
      '@type': 'Offer',
      name: 'Long-Term Car & Pickup Rental (Over 2 Weeks / 15+ Days)',
      url: pickupUrl,
      priceCurrency: 'PHP',
      availability: 'https://schema.org/InStock',
      description: 'Negotiable custom rates for self-drive rentals longer than 2 weeks (15+ days, up to 90 days per request) in Siargao. Select your dates on the calendar and message us for a tailored quote.',
    },
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AutoRental',
        '@id': `${pickupUrl}#autorental`,
        name: 'Moon Crab Hostel • Siargao',
        alternateName: 'Moon Crab Siargao Car & Pickup Rental',
        description:
          'Self-drive Siargao car and pickup truck rental in General Luna featuring our red 2023 Mitsubishi Strada GLS. ₱3,000/day standard rate, ₱2,700/day for Moon Crab guests, and negotiable long-term rates for 2+ weeks.',
        url: pickupUrl,
        telephone: '+63 962 528 4264',
        email: 'greetings@mooncrabsiargao.com',
        priceRange: '₱2,700–₱3,000/day',
        currenciesAccepted: 'PHP',
        image: [
          `${SITE_ORIGIN}/images/pickup-share.jpg`,
          `${SITE_ORIGIN}/images/pickup-ocean.webp`,
          `${SITE_ORIGIN}/images/pickup-tropical.webp`,
        ],
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Pangitlogan Street, Purok 5',
          addressLocality: 'General Luna, Siargao Island',
          addressRegion: 'Surigao del Norte',
          postalCode: '8419',
          addressCountry: 'PH',
        },
        geo: GEO,
        hasMap: 'https://maps.app.goo.gl/RwCRdtYfqmGDei1e8',
        sameAs: SAME_AS,
        areaServed: [
          { '@type': 'Place', name: 'General Luna' },
          { '@type': 'Place', name: 'Siargao Island' },
          { '@type': 'Airport', name: 'Sayak Airport (IAO)', iataCode: 'IAO' },
          { '@type': 'AdministrativeArea', name: 'Surigao del Norte' },
        ],
        makesOffer: offers,
      },
      {
        '@type': 'Car',
        '@id': `${pickupUrl}#strada`,
        name: '2023 Mitsubishi Strada GLS',
        description:
          'Red 2023 Mitsubishi Strada GLS 4x2 pickup truck for self-drive island rental in General Luna, Siargao Island.',
        url: pickupUrl,
        brand: { '@type': 'Brand', name: 'Mitsubishi' },
        model: 'Strada GLS',
        vehicleModelDate: '2023',
        color: 'Red',
        bodyType: '4x2 Pickup Truck',
        driveWheelConfiguration: '4x2',
        numberOfDoors: 4,
        vehicleSeatingCapacity: 5,
        image: [
          `${SITE_ORIGIN}/images/pickup-share.jpg`,
          `${SITE_ORIGIN}/images/pickup-ocean.webp`,
          `${SITE_ORIGIN}/images/pickup-tropical.webp`,
        ],
        offers,
      },
      {
        '@type': 'FAQPage',
        '@id': `${pickupUrl}#faq`,
        mainEntity: PICKUP_FAQS.map(item => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };
}

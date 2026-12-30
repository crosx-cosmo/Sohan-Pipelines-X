import { bookingLink } from '../booking/links';
import { paise } from '../money';
import type { DbService, DbServiceArea } from './types';

function itemList<T>(items: T[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item,
    })),
  };
}

export function serviceList(rows: DbService[], origin: string) {
  return itemList(
    rows.map((service) => {
      const url = origin + bookingLink({ service: service.id });
      const price = paise(service.price);
      return {
        '@type': 'Service',
        name: service.name,
        url,
        provider: { '@id': origin + '/#business' },
        // The service card shows a starting price. Final charges depend on the visit.
        offers:
          price !== null && price > 0
            ? {
                '@type': 'Offer',
                url,
                priceSpecification: {
                  '@type': 'PriceSpecification',
                  minPrice: price / 100,
                  priceCurrency: 'INR',
                },
              }
            : undefined,
      };
    })
  );
}

export function areaList(rows: DbServiceArea[], origin: string) {
  return itemList(
    rows.map((area) => ({
      '@type': 'Place',
      name: area.locality,
      url: origin + bookingLink({ area: area.locality, pincode: area.pincode }),
      address: {
        '@type': 'PostalAddress',
        addressLocality: area.locality,
        postalCode: area.pincode || undefined,
      },
    }))
  );
}

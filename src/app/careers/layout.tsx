import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Karir & Lowongan Kerja Engineering, Manufaktur & Sales B2B | BELSA',
  description:
    'Bergabunglah bersama PT. Rafitama Millenial Wahyudi (BELSA Hydraulic & Pneumatic) — produsen silinder hidrolik & pneumatik bersertifikat ISO 9001:2015 di bawah Nabel Sakha Group.',
  keywords: [
    'karir belsa',
    'lowongan kerja pt rafitama millenial wahyudi',
    'lowongan sales engineer b2b',
    'lowongan teknisi hidrolik tangerang',
    'lowongan nabel sakha group',
    'karir manufaktur silinder hidrolik',
  ],
  alternates: {
    canonical: '/careers',
  },
  openGraph: {
    title: 'Karir & Lowongan Kerja | BELSA Hydraulic & Pneumatic',
    description:
      'Temukan peluang karir di bidang Engineering, CNC Machining, Fabrikasi Hidrolik, dan Sales B2B bersama PT. Rafitama Millenial Wahyudi (BELSA).',
    url: 'https://belsa.id/careers',
    images: ['https://belsa.id/images/facility_workshop_facade.webp'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Karir & Lowongan Kerja | BELSA Hydraulic & Pneumatic',
    description:
      'Temukan peluang karir di bidang Engineering, CNC Machining, Fabrikasi Hidrolik, dan Sales B2B bersama PT. Rafitama Millenial Wahyudi (BELSA).',
    images: ['https://belsa.id/images/facility_workshop_facade.webp'],
  },
};

const jsonLdCareers = {
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Beranda', item: 'https://belsa.id' },
    { '@type': 'ListItem', position: 2, name: 'Karir', item: 'https://belsa.id/careers' },
  ],
};

export default function CareersLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLdCareers) }}
      />
      {children}
    </>
  );
}

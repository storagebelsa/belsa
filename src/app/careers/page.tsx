import CareersClient, { CareerJob } from './CareersClient';

export const revalidate = 60;

const HR_JOBS_API = 'https://hr.nabelsakha.com/api/public/jobs.php?site=belsa';

async function fetchInitialJobs(): Promise<CareerJob[]> {
  try {
    const res = await fetch(HR_JOBS_API, {
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.jobs) ? data.jobs : [];
  } catch {
    return [];
  }
}

export default async function CareersPage() {
  const initialJobs = await fetchInitialJobs();
  const activeJobs = initialJobs.filter((j) => !j.is_closed && j.status !== 'closed');

  const jobPostingSchemas = activeJobs.map((job) => ({
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: [
      job.about,
      ...(Array.isArray(job.responsibilities) ? job.responsibilities : []),
      ...(Array.isArray(job.requirements) ? job.requirements : []),
    ]
      .filter(Boolean)
      .join(' '),
    datePosted: job.created_at ? job.created_at.slice(0, 10) : new Date().toISOString().slice(0, 10),
    validThrough: job.deadline || undefined,
    employmentType: (job.employment_type || 'FULL_TIME').toUpperCase().replace(/\s+/g, '_'),
    hiringOrganization: {
      '@type': 'Organization',
      name: job.company?.name || 'PT. Rafitama Millenial Wahyudi (BELSA)',
      sameAs: 'https://belsa.id',
      logo: 'https://belsa.id/images/logo_clean.webp',
    },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job.placement || 'Tangerang',
        addressCountry: 'ID',
      },
    },
  }));

  return (
    <>
      {jobPostingSchemas.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jobPostingSchemas) }}
        />
      )}
      <CareersClient initialJobs={initialJobs} />
    </>
  );
}

'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export interface JobQuestion {
  id: number;
  question_text: string;
  question_type: 'yes_no' | 'text' | string;
  options?: string[];
  is_knockout?: boolean;
}

export interface CareerJob {
  id: number;
  slug: string;
  title: string;
  title_en?: string;
  category?: string;
  department?: string;
  employment_type?: string;
  placement?: string;
  experience?: string;
  salary_min?: number | null;
  salary_max?: number | null;
  show_salary?: boolean;
  about?: string;
  about_en?: string;
  responsibilities?: string[];
  requirements?: string[];
  requirements_en?: string[];
  status?: string;
  is_closed?: boolean;
  deadline?: string | null;
  created_at?: string;
  company?: {
    id?: number;
    code?: string;
    name?: string;
    short_name?: string;
    hr_email?: string;
    hr_whatsapp?: string;
  };
  questions?: JobQuestion[];
}

const HR_API_BASE = 'https://hr.nabelsakha.com/api';
const MAX_CV_BYTES = 2 * 1024 * 1024;

function formatRupiah(num?: number | null): string {
  if (!num) return '';
  return 'Rp ' + Number(num).toLocaleString('id-ID');
}

export default function CareersClient({ initialJobs }: { initialJobs: CareerJob[] }) {
  const { lang } = useLanguage();
  const isId = lang === 'id';

  const [jobs, setJobs] = useState<CareerJob[]>(initialJobs);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [expandedJobId, setExpandedJobId] = useState<number | null>(
    initialJobs.find((j) => !j.is_closed && j.status !== 'closed')?.id ?? null
  );

  // Application Modal State
  const [applyingJob, setApplyingJob] = useState<CareerJob | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  // Form fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [domicile, setDomicile] = useState('');
  const [education, setEducation] = useState('S1');
  const [major, setMajor] = useState('');
  const [experienceYears, setExperienceYears] = useState('1');
  const [expectedSalary, setExpectedSalary] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>({});

  // Live refresh on mount so newly posted HR jobs appear immediately
  useEffect(() => {
    let active = true;
    const refreshJobs = async () => {
      setIsRefreshing(true);
      try {
        const res = await fetch(`${HR_API_BASE}/public/jobs.php?site=belsa`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data?.jobs)) {
          setJobs(data.jobs);
        }
      } catch {
        // Keep initial SSR jobs silently
      } finally {
        if (active) setIsRefreshing(false);
      }
    };
    refreshJobs();
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const cats = new Set<string>();
    jobs.forEach((j) => {
      if (j.category) cats.add(j.category.toLowerCase());
    });
    return ['all', ...Array.from(cats)];
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (selectedCategory !== 'all' && (job.category || '').toLowerCase() !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        job.title,
        job.title_en,
        job.department,
        job.placement,
        job.category,
        job.employment_type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [jobs, searchQuery, selectedCategory]);

  const activeJobs = useMemo(
    () => filteredJobs.filter((j) => !j.is_closed && j.status !== 'closed'),
    [filteredJobs]
  );
  const closedJobs = useMemo(
    () => filteredJobs.filter((j) => j.is_closed || j.status === 'closed'),
    [filteredJobs]
  );

  const openApplyModal = (job: CareerJob) => {
    setApplyingJob(job);
    setSubmitError('');
    setSubmitSuccess('');
    setCvFile(null);
    setQuestionAnswers({});
  };

  const closeApplyModal = () => {
    setApplyingJob(null);
    setSubmitError('');
    setSubmitSuccess('');
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingJob || submitting) return;

    if (!cvFile) {
      setSubmitError(isId ? 'File CV wajib diunggah (maks. 2 MB).' : 'CV file is required (max 2 MB).');
      return;
    }
    if (cvFile.size > MAX_CV_BYTES) {
      setSubmitError(
        isId ? 'Ukuran file CV melebihi batas maksimal 2 MB.' : 'CV file exceeds the 2 MB maximum limit.'
      );
      return;
    }

    const fd = new FormData();
    fd.append('full_name', fullName.trim());
    fd.append('email', email.trim());
    fd.append('phone', phone.trim());
    fd.append('domicile', domicile.trim());
    fd.append('education', education);
    fd.append('major', major.trim());
    fd.append('experience_years', experienceYears || '0');
    if (expectedSalary.trim()) fd.append('expected_salary', expectedSalary.trim());
    if (portfolioUrl.trim()) fd.append('portfolio_url', portfolioUrl.trim());
    fd.append('cv', cvFile);
    fd.append('job_id', String(applyingJob.id));
    fd.append('source_site', 'belsa');
    fd.append('screening_answers', JSON.stringify(questionAnswers));

    setSubmitting(true);
    setSubmitError('');

    try {
      const res = await fetch(`${HR_API_BASE}/public/apply.php`, {
        method: 'POST',
        body: fd,
      });
      const json = await res.json();
      if (!json?.ok) {
        setSubmitError(json?.error || (isId ? 'Gagal mengirim lamaran.' : 'Failed to submit application.'));
      } else {
        setSubmitSuccess(
          json?.message ||
            (isId
              ? 'Terima kasih, lamaran Anda telah berhasil dikirim ke tim HRD Nabel Sakha Group.'
              : 'Thank you, your application has been successfully submitted to Nabel Sakha Group HR.')
        );
      }
    } catch {
      setSubmitError(
        isId
          ? 'Terjadi gangguan koneksi saat mengirim lamaran. Silakan coba lagi.'
          : 'Network error while submitting application. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderJobCard = (job: CareerJob, isClosed: boolean) => {
    const isExpanded = expandedJobId === job.id;
    const title = isId ? job.title : job.title_en || job.title;
    const about = isId ? job.about : job.about_en || job.about;
    const requirements = isId
      ? job.requirements || []
      : job.requirements_en && job.requirements_en.length > 0
      ? job.requirements_en
      : job.requirements || [];
    const responsibilities = job.responsibilities || [];

    return (
      <div
        key={job.id}
        className="belsa-card"
        style={{
          padding: 0,
          overflow: 'hidden',
          opacity: isClosed ? 0.82 : 1,
          borderColor: isExpanded ? 'var(--belsa-red)' : undefined,
        }}
      >
        <div
          style={{
            padding: '22px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            flexWrap: 'wrap',
            cursor: 'pointer',
            background: isExpanded ? '#FFFDFD' : '#FFFFFF',
          }}
          onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
        >
          <div style={{ flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: isClosed ? '#F1F5F9' : '#FEF2F2',
                  color: isClosed ? '#64748B' : 'var(--belsa-red)',
                  border: isClosed ? '1px solid #E2E8F0' : '1px solid #FECACA',
                }}
              >
                {isClosed
                  ? isId
                    ? 'Posisi Terisi'
                    : 'Closed'
                  : isId
                  ? 'Lowongan Aktif'
                  : 'Open Position'}
              </span>
              {job.department && (
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#475569' }}>
                  {job.department}
                </span>
              )}
            </div>

            <h3 style={{ fontSize: '1.22rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 10px 0' }}>
              {title}
            </h3>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', fontSize: '0.84rem', color: 'var(--belsa-gray)' }}>
              {job.placement && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--belsa-red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {job.placement}
                </span>
              )}
              {job.employment_type && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--belsa-red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="20" height="14" x="2" y="6" rx="2" />
                    <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                  {job.employment_type}
                </span>
              )}
              {job.experience && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--belsa-red)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  {job.experience}
                </span>
              )}
              {job.show_salary && (job.salary_min || job.salary_max) && (
                <span style={{ fontWeight: 700, color: '#0F172A' }}>
                  {formatRupiah(job.salary_min)}
                  {job.salary_max ? ` – ${formatRupiah(job.salary_max)}` : ''}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              className="btn-belsa-outline"
              style={{ padding: '9px 16px', fontSize: '0.84rem' }}
              onClick={(e) => {
                e.stopPropagation();
                setExpandedJobId(isExpanded ? null : job.id);
              }}
            >
              {isExpanded ? (isId ? 'Tutup Detail' : 'Hide Details') : isId ? 'Lihat Detail' : 'View Details'}
            </button>
            {!isClosed && (
              <button
                type="button"
                className="btn-belsa-primary"
                style={{ padding: '10px 18px', fontSize: '0.85rem' }}
                onClick={(e) => {
                  e.stopPropagation();
                  openApplyModal(job);
                }}
              >
                {isId ? 'Lamar Sekarang' : 'Apply Now'} &rarr;
              </button>
            )}
          </div>
        </div>

        {isExpanded && (
          <div style={{ borderTop: '1px solid #E2E8F0', padding: '22px 24px', background: '#FAFAFA' }}>
            {about && (
              <div style={{ marginBottom: '18px' }}>
                <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 6px 0' }}>
                  {isId ? 'Tentang Perusahaan & Posisi' : 'About Company & Role'}
                </h4>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--belsa-gray)', lineHeight: 1.65 }}>
                  {about}
                </p>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
              {responsibilities.length > 0 && (
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 8px 0' }}>
                    {isId ? 'Tanggung Jawab Utama' : 'Key Responsibilities'}
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', color: '#334155', lineHeight: 1.65 }}>
                    {responsibilities.map((item, i) => (
                      <li key={i} style={{ marginBottom: '4px' }}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {requirements.length > 0 && (
                <div>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 8px 0' }}>
                    {isId ? 'Kualifikasi & Persyaratan' : 'Requirements'}
                  </h4>
                  <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '0.88rem', color: '#334155', lineHeight: 1.65 }}>
                    {requirements.map((item, i) => (
                      <li key={i} style={{ marginBottom: '4px' }}>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {!isClosed && (
              <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px dashed #CBD5E1', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-belsa-primary"
                  onClick={() => openApplyModal(job)}
                >
                  {isId ? 'Kirim Lamaran untuk Posisi Ini' : 'Apply for This Position'} &rarr;
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <main style={{ background: '#F8FAFC', minHeight: '80vh', paddingBottom: '80px' }}>
      {/* Hero Banner */}
      <section className="belsa-page-header" style={{ background: '#FFFFFF', borderBottom: '1px solid #E2E8F0', padding: '56px 0 44px' }}>
        <div className="belsa-container" style={{ textAlign: 'center', maxWidth: '820px' }}>
          <span className="belsa-page-eyebrow">
            {isId ? 'Karir di PT. Rafitama Millenial Wahyudi (BELSA)' : 'Careers at PT. Rafitama Millenial Wahyudi (BELSA)'}
          </span>
          <h1 className="heading-hero" style={{ margin: '10px 0 16px', fontSize: 'clamp(1.9rem, 4vw, 2.7rem)' }}>
            {isId ? (
              <>
                Bangun Karir Teknik & Industri Bersama <span style={{ color: 'var(--belsa-red)' }}>BELSA</span>
              </>
            ) : (
              <>
                Build Your Engineering & Industrial Career at <span style={{ color: 'var(--belsa-red)' }}>BELSA</span>
              </>
            )}
          </h1>
          <p className="subhead" style={{ margin: '0 auto', maxWidth: '680px' }}>
            {isId
              ? 'Bagian dari Nabel Sakha Group — kami memproduksi silinder hidrolik & pneumatik berstandar ISO 9001:2015 untuk sektor manufaktur, baja, otomotif, dan energi nasional.'
              : 'Part of Nabel Sakha Group — manufacturing ISO 9001:2015 certified hydraulic & pneumatic cylinders for Indonesia’s leading industrial sectors.'}
          </p>
        </div>
      </section>

      {/* Why Join BELSA */}
      <section style={{ padding: '36px 0 16px' }}>
        <div className="belsa-container" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '18px' }}>
          {[
            {
              title: isId ? 'Standar Mutu ISO 9001:2015' : 'ISO 9001:2015 Standards',
              desc: isId
                ? 'Bekerja dengan prosedur teknik terstruktur, permesinan CNC modern, dan sistem quality control tersertifikasi.'
                : 'Work within structured engineering procedures, modern CNC machining, and certified quality control.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <polyline points="9 12 11 14 15 10" />
                </svg>
              ),
            },
            {
              title: isId ? 'Pengembangan Skill Engineering' : 'Hands-on Engineering Growth',
              desc: isId
                ? 'Terlibat langsung dalam proyek manufaktur B2B skala besar bersama klien pabrik multinasional.'
                : 'Direct exposure to large-scale B2B manufacturing projects for multinational industrial plants.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              ),
            },
            {
              title: isId ? 'Ekosistem Nabel Sakha Group' : 'Nabel Sakha Group Ecosystem',
              desc: isId
                ? 'Jenjang karir lintas unit bisnis di grup industri fluida, pelumas, hidrolik, pneumatik, dan vacuum handling.'
                : 'Cross-company career opportunities across industrial lubricants, hydraulics, pneumatics, and vacuum systems.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              ),
            },
          ].map((item, idx) => (
            <div key={idx} className="belsa-card" style={{ padding: '22px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  background: '#FEF2F2',
                  border: '1px solid #FEE2E2',
                  color: 'var(--belsa-red)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '12px',
                }}
              >
                {item.icon}
              </div>
              <h3 style={{ fontSize: '1.02rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 6px 0' }}>
                {item.title}
              </h3>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--belsa-gray)', lineHeight: 1.6 }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Live Job Board */}
      <section style={{ padding: '24px 0 0' }}>
        <div className="belsa-container">
          {/* Search & Category Filter */}
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '14px',
              padding: '16px 20px',
              marginBottom: '24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '14px',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '420px' }}>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isId ? 'Cari posisi, departemen, atau lokasi...' : 'Search role, department, or location...'}
                style={{
                  width: '100%',
                  padding: '10px 14px 10px 38px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  fontSize: '0.9rem',
                  outline: 'none',
                }}
              />
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#94A3B8"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '999px',
                      border: active ? '1px solid var(--belsa-red)' : '1px solid #CBD5E1',
                      background: active ? 'var(--belsa-red)' : '#FFFFFF',
                      color: active ? '#FFFFFF' : '#475569',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      textTransform: 'capitalize',
                      cursor: 'pointer',
                    }}
                  >
                    {cat === 'all' ? (isId ? 'Semua Posisi' : 'All Roles') : cat}
                  </button>
                );
              })}
              {isRefreshing && (
                <span style={{ fontSize: '0.78rem', color: '#64748B', marginLeft: '4px' }}>
                  {isId ? 'Menyinkronkan...' : 'Syncing...'}
                </span>
              )}
            </div>
          </div>

          {/* Active Jobs */}
          <div style={{ marginBottom: '36px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: 0 }}>
                {isId ? 'Lowongan Tersedia' : 'Open Positions'} ({activeJobs.length})
              </h2>
            </div>

            {activeJobs.length === 0 ? (
              <div
                style={{
                  background: '#FFFFFF',
                  border: '1px dashed #CBD5E1',
                  borderRadius: '16px',
                  padding: '36px 24px',
                  textAlign: 'center',
                }}
              >
                <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--belsa-dark)', margin: '0 0 8px 0' }}>
                  {isId ? 'Belum Ada Lowongan Aktif Saat Ini' : 'No Active Openings at the Moment'}
                </h3>
                <p style={{ margin: '0 auto 18px', maxWidth: '560px', fontSize: '0.9rem', color: 'var(--belsa-gray)', lineHeight: 1.6 }}>
                  {isId
                    ? 'Anda tetap dapat mengirimkan CV untuk database talenta (Talent Pool) PT. Rafitama Millenial Wahyudi ke tim HRD kami.'
                    : 'You can still submit your CV to our Talent Pool for upcoming engineering, manufacturing, and sales openings.'}
                </p>
                <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <a href="mailto:hrd@nabelsakha.com?subject=Lamaran%20Umum%20-%20BELSA" className="btn-belsa-primary">
                    {isId ? 'Kirim CV ke HRD' : 'Send CV to HR'} &rarr;
                  </a>
                  <Link href="/about-us" className="btn-belsa-outline">
                    {isId ? 'Kenali BELSA Lebih Dekat' : 'Learn About BELSA'}
                  </Link>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {activeJobs.map((job) => renderJobCard(job, false))}
              </div>
            )}
          </div>

          {/* Closed / Filled Jobs */}
          {closedJobs.length > 0 && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 800, color: '#64748B', margin: 0 }}>
                  {isId ? 'Posisi yang Telah Terisi' : 'Recently Filled Positions'} ({closedJobs.length})
                </h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {closedJobs.map((job) => renderJobCard(job, true))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Application Modal */}
      {applyingJob && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto',
          }}
          onClick={closeApplyModal}
        >
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: '18px',
              width: '100%',
              maxWidth: '640px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '26px',
              boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--belsa-red)', textTransform: 'uppercase' }}>
                  {applyingJob.company?.name || 'PT. Rafitama Millenial Wahyudi (BELSA)'}
                </div>
                <h3 style={{ margin: '4px 0 0', fontSize: '1.25rem', fontWeight: 800, color: 'var(--belsa-dark)' }}>
                  {isId ? 'Lamar:' : 'Apply:'} {isId ? applyingJob.title : applyingJob.title_en || applyingJob.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={closeApplyModal}
                aria-label="Close"
                style={{
                  border: 'none',
                  background: '#F1F5F9',
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  fontSize: '1.2rem',
                  cursor: 'pointer',
                  color: '#475569',
                }}
              >
                &times;
              </button>
            </div>

            {submitSuccess ? (
              <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '18px', color: '#065F46' }}>
                <strong style={{ display: 'block', marginBottom: '6px' }}>
                  {isId ? 'Lamaran Berhasil Terkirim!' : 'Application Submitted!'}
                </strong>
                <p style={{ margin: '0 0 14px', fontSize: '0.9rem', lineHeight: 1.5 }}>{submitSuccess}</p>
                <button type="button" className="btn-belsa-primary" onClick={closeApplyModal}>
                  {isId ? 'Selesai' : 'Done'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitApplication}>
                {submitError && (
                  <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 14px', borderRadius: '8px', fontSize: '0.86rem', marginBottom: '14px' }}>
                    {submitError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Nama Lengkap *' : 'Full Name *'}
                    </label>
                    <input
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Budi Santoso"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Email Aktif *' : 'Active Email *'}
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="budi@email.com"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'No. WhatsApp *' : 'WhatsApp Number *'}
                    </label>
                    <input
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0812xxxxxxxx"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Domisili Saat Ini *' : 'Current Domicile *'}
                    </label>
                    <input
                      required
                      value={domicile}
                      onChange={(e) => setDomicile(e.target.value)}
                      placeholder="Tangerang / Bekasi"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Pendidikan Terakhir *' : 'Education *'}
                    </label>
                    <select
                      value={education}
                      onChange={(e) => setEducation(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    >
                      <option value="SMA/SMK">SMA/SMK</option>
                      <option value="D3">D3</option>
                      <option value="S1">S1</option>
                      <option value="S2">S2</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Jurusan / Program Studi' : 'Major / Field of Study'}
                    </label>
                    <input
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                      placeholder={isId ? 'Teknik Mesin' : 'Mechanical Engineering'}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Pengalaman Relevan (Tahun) *' : 'Relevant Experience (Years) *'}
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      required
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                      {isId ? 'Ekspektasi Gaji (IDR)' : 'Expected Salary (IDR)'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="100000"
                      value={expectedSalary}
                      onChange={(e) => setExpectedSalary(e.target.value)}
                      placeholder="7500000"
                      style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '12px' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                    {isId ? 'Link Portofolio / Google Drive (Opsional)' : 'Portfolio / Google Drive Link (Optional)'}
                  </label>
                  <input
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.88rem' }}
                  />
                </div>

                {applyingJob.questions && applyingJob.questions.length > 0 && (
                  <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '14px', marginBottom: '14px' }}>
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: 'var(--belsa-dark)', marginBottom: '10px' }}>
                      {isId ? 'Pertanyaan Kualifikasi' : 'Screening Questions'}
                    </div>
                    {applyingJob.questions.map((q) => (
                      <div key={q.id} style={{ marginBottom: '10px' }}>
                        <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                          {q.question_text} {q.is_knockout ? '*' : ''}
                        </label>
                        {q.question_type === 'yes_no' ? (
                          <select
                            required={Boolean(q.is_knockout)}
                            value={questionAnswers[String(q.id)] || ''}
                            onChange={(e) =>
                              setQuestionAnswers((prev) => ({ ...prev, [String(q.id)]: e.target.value }))
                            }
                            style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                          >
                            <option value="">{isId ? '-- Pilih Jawaban --' : '-- Select Answer --'}</option>
                            {(q.options || ['Ya', 'Tidak']).map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            required={Boolean(q.is_knockout)}
                            value={questionAnswers[String(q.id)] || ''}
                            onChange={(e) =>
                              setQuestionAnswers((prev) => ({ ...prev, [String(q.id)]: e.target.value }))
                            }
                            style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '0.86rem' }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginBottom: '18px' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>
                    {isId ? 'Unggah CV (PDF / DOC / DOCX, maks. 2 MB) *' : 'Upload CV (PDF / DOC / DOCX, max 2 MB) *'}
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx"
                    required
                    onChange={(e) => setCvFile(e.target.files?.[0] || null)}
                    style={{ width: '100%', fontSize: '0.85rem' }}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button type="button" className="btn-belsa-outline" onClick={closeApplyModal} disabled={submitting}>
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                  <button type="submit" className="btn-belsa-primary" disabled={submitting}>
                    {submitting
                      ? isId
                        ? 'Mengirim...'
                        : 'Submitting...'
                      : isId
                      ? 'Kirim Lamaran'
                      : 'Submit Application'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

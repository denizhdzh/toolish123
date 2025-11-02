import { useState, useEffect } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { Briefcase, MapPin, Calendar, ArrowSquareOut, ArrowLeft, Buildings } from 'phosphor-react';

// Time ago helper
const getTimeAgo = (date) => {
  const seconds = Math.floor((new Date() - date) / 1000);

  const intervals = {
    year: 31536000,
    month: 2592000,
    week: 604800,
    day: 86400,
    hour: 3600,
    minute: 60
  };

  for (const [unit, secondsInUnit] of Object.entries(intervals)) {
    const interval = Math.floor(seconds / secondsInUnit);
    if (interval >= 1) {
      return `${interval} ${unit}${interval > 1 ? 's' : ''} ago`;
    }
  }

  return 'Just now';
};

export default function RemoteJobDetailPage() {
  const { jobId } = useParams();
  const [job, setJob] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const fetchJob = async () => {
      setIsLoading(true);
      setNotFound(false);

      try {
        const jobDoc = await getDoc(doc(db, 'remoteJobs', jobId));

        if (jobDoc.exists()) {
          setJob({
            id: jobDoc.id,
            ...jobDoc.data()
          });
        } else {
          setNotFound(true);
        }
      } catch (error) {
        console.error('Error fetching job:', error);
        setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    };

    if (jobId) {
      fetchJob();
    }
  }, [jobId]);

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-lime-400"></div>
      </div>
    );
  }

  // Not found state
  if (notFound || !job) {
    return (
      <>
        <Helmet>
          <title>Job Not Found - ToolSlash</title>
        </Helmet>
        <div className="container mx-auto px-4 py-12 max-w-4xl">
          <div className="text-center py-20">
            <Briefcase size={64} className="text-stone-600 mx-auto mb-4" weight="duotone" />
            <h1 className="text-3xl font-bold text-stone-300 mb-2">Job Not Found</h1>
            <p className="text-stone-500 mb-6">This job listing may have been removed or expired.</p>
            <RouterLink
              to="/remote-jobs"
              className="inline-flex items-center gap-2 px-6 py-3 bg-lime-500 hover:bg-lime-600 text-stone-900 font-semibold rounded-lg transition-colors"
            >
              <ArrowLeft size={20} weight="bold" />
              Back to Remote Jobs
            </RouterLink>
          </div>
        </div>
      </>
    );
  }

  const publishedDate = job.publishedAt?.toDate?.() || new Date(job.publishedAt);
  const timeAgo = getTimeAgo(publishedDate);

  // SEO data
  const pageTitle = `${job.title} - Remote Job - ToolSlash`;
  const pageDescription = job.description || `Remote ${job.category} position${job.company ? ` at ${job.company}` : ''}. Apply now for this remote opportunity.`;
  const canonicalUrl = `https://toolslash.com/remote-jobs/job/${jobId}`;

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="article:published_time" content={publishedDate.toISOString()} />
        <link rel="canonical" href={canonicalUrl} />

        {/* JSON-LD Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "JobPosting",
            "title": job.title,
            "description": job.description || job.content,
            "datePosted": publishedDate.toISOString(),
            "hiringOrganization": job.company ? {
              "@type": "Organization",
              "name": job.company
            } : undefined,
            "jobLocationType": "TELECOMMUTE",
            "applicantLocationRequirements": {
              "@type": "Country",
              "name": "Worldwide"
            },
            "employmentType": "FULL_TIME",
            "url": job.link
          })}
        </script>
      </Helmet>

      <div className="container mx-auto px-4 py-12 max-w-4xl">
        {/* Back Button */}
        <RouterLink
          to="/remote-jobs"
          className="inline-flex items-center gap-2 text-stone-400 hover:text-lime-400 transition-colors mb-6"
        >
          <ArrowLeft size={20} weight="bold" />
          Back to Remote Jobs
        </RouterLink>

        {/* Job Header */}
        <article className="bg-stone-800 border border-stone-700 rounded-lg p-8 mb-6">
          {/* Meta Info */}
          <div className="flex items-center gap-3 text-sm text-stone-400 mb-4">
            <span className="px-3 py-1 bg-lime-500/20 text-lime-400 rounded font-medium">
              {job.source}
            </span>
            <span>•</span>
            <time dateTime={publishedDate.toISOString()} className="flex items-center gap-1">
              <Calendar size={16} weight="fill" />
              {timeAgo}
            </time>
            {job.category && (
              <>
                <span>•</span>
                <span className="px-2 py-0.5 bg-stone-700 rounded text-xs">{job.category}</span>
              </>
            )}
          </div>

          {/* Job Title */}
          <h1 className="text-4xl font-bold text-stone-100 mb-4">
            {job.title}
          </h1>

          {/* Company */}
          {job.company && (
            <div className="flex items-center gap-2 text-stone-300 mb-6">
              <Buildings size={20} weight="fill" className="text-lime-400" />
              <span className="text-lg font-semibold">{job.company}</span>
            </div>
          )}

          {/* Remote Badge */}
          <div className="flex items-center gap-2 mb-6">
            <MapPin size={20} weight="fill" className="text-lime-400" />
            <span className="text-lime-400 font-medium">Remote - Worldwide</span>
          </div>

          {/* Apply Button */}
          <a
            href={job.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 px-8 py-4 bg-lime-500 hover:bg-lime-600 text-stone-900 font-bold rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl"
          >
            <Briefcase size={24} weight="fill" />
            Apply for This Position
            <ArrowSquareOut size={24} weight="bold" />
          </a>
        </article>

        {/* Job Description */}
        <div className="bg-stone-800 border border-stone-700 rounded-lg p-8">
          <h2 className="text-2xl font-bold text-stone-100 mb-6 flex items-center gap-2">
            <Briefcase size={28} className="text-lime-400" weight="duotone" />
            Job Description
          </h2>

          {/* Description */}
          {job.description && (
            <div className="prose prose-invert prose-lime max-w-none mb-6">
              <p className="text-stone-300 text-lg leading-relaxed whitespace-pre-wrap">
                {job.description}
              </p>
            </div>
          )}

          {/* Full Content */}
          {job.content && job.content !== job.description && (
            <div className="prose prose-invert prose-lime max-w-none">
              <div
                className="text-stone-300 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: job.content }}
              />
            </div>
          )}

          {/* Apply Button (Bottom) */}
          <div className="mt-8 pt-8 border-t border-stone-700">
            <a
              href={job.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-3 px-8 py-4 bg-lime-500 hover:bg-lime-600 text-stone-900 font-bold rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl"
            >
              <Briefcase size={24} weight="fill" />
              Apply on {job.source}
              <ArrowSquareOut size={24} weight="bold" />
            </a>
          </div>
        </div>

        {/* Job Details Sidebar */}
        <div className="mt-6 bg-stone-800 border border-stone-700 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-stone-100 mb-4">Job Details</h3>
          <dl className="space-y-3">
            <div>
              <dt className="text-sm text-stone-400">Posted</dt>
              <dd className="text-stone-200 font-medium">{publishedDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</dd>
            </div>
            <div>
              <dt className="text-sm text-stone-400">Source</dt>
              <dd className="text-stone-200 font-medium">{job.source}</dd>
            </div>
            {job.company && (
              <div>
                <dt className="text-sm text-stone-400">Company</dt>
                <dd className="text-stone-200 font-medium">{job.company}</dd>
              </div>
            )}
            {job.category && (
              <div>
                <dt className="text-sm text-stone-400">Category</dt>
                <dd className="text-stone-200 font-medium">{job.category}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-stone-400">Location</dt>
              <dd className="text-lime-400 font-medium flex items-center gap-1">
                <MapPin size={16} weight="fill" />
                Remote - Worldwide
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </>
  );
}

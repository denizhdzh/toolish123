import { useState, useEffect } from 'react';
import { Link as RouterLink, useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, query, orderBy, limit, startAfter, getDocs, where } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { Briefcase, CaretLeft, CaretRight, MapPin } from 'phosphor-react';

const ITEMS_PER_PAGE = 20;

const LOCATIONS = [
  { id: 'all', name: 'All Locations', slug: 'all' },
  { id: 'anywhere', name: 'Anywhere (100% Remote)', slug: 'anywhere' },
  { id: 'usa', name: 'United States', slug: 'usa' },
  { id: 'europe', name: 'Europe', slug: 'europe' },
  { id: 'uk', name: 'United Kingdom', slug: 'uk' },
  { id: 'canada', name: 'Canada', slug: 'canada' },
  { id: 'asia', name: 'Asia', slug: 'asia' }
];

// Helper to generate job slug from ID
const generateJobSlug = (jobId) => {
  // Just use the job ID - SEO comes from <title> tag
  return jobId;
};

// Job Card Component
const JobCard = ({ job }) => {
  const publishedDate = job.publishedAt?.toDate?.() || new Date(job.publishedAt);
  const timeAgo = getTimeAgo(publishedDate);
  const jobSlug = generateJobSlug(job.id);

  return (
    <article className="bg-stone-800 border border-stone-700 rounded-lg p-6 hover:border-lime-500 transition-colors">
      <div className="flex items-start justify-between gap-4">
        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Location, Source & Date */}
          <div className="flex items-center gap-3 text-sm text-stone-400 mb-2">
            {job.location && (
              <>
                <div className="flex items-center gap-1">
                  <MapPin size={14} weight="fill" className="text-lime-400" />
                  <span className="font-medium">{job.location}</span>
                </div>
                <span>•</span>
              </>
            )}
            <span className="text-stone-500">{job.source}</span>
            <span>•</span>
            <time dateTime={publishedDate.toISOString()}>{timeAgo}</time>
            {job.category && (
              <>
                <span>•</span>
                <span className="px-2 py-0.5 bg-stone-700 rounded text-xs">{job.category}</span>
              </>
            )}
          </div>

          {/* Job Title */}
          <h2 className="text-xl font-semibold text-stone-100 mb-2 line-clamp-2">
            <RouterLink
              to={`/remote-jobs/job/${jobSlug}`}
              className="hover:text-lime-400 hover:underline transition-colors"
            >
              {job.title}
            </RouterLink>
          </h2>

          {/* Company Name */}
          {job.company && (
            <div className="flex items-center gap-2 text-stone-300 mb-3">
              <Briefcase size={16} weight="fill" className="text-lime-400" />
              <span className="font-medium">{job.company}</span>
            </div>
          )}

          {/* Description */}
          {job.description && (
            <p className="text-stone-300 text-sm line-clamp-3 mb-4">
              {job.description}
            </p>
          )}

          {/* Action Links */}
          <div className="flex items-center gap-4">
            <RouterLink
              to={`/remote-jobs/job/${jobSlug}`}
              className="inline-flex items-center gap-2 text-lime-400 hover:text-lime-300 text-sm font-medium transition-colors"
            >
              View Details
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </RouterLink>
            <span className="text-stone-600">•</span>
            <a
              href={job.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-lime-500 hover:bg-lime-600 text-stone-900 text-sm font-semibold rounded transition-colors"
            >
              Apply Now
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
};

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

export default function RemoteJobsPage() {
  const { location: locationSlug, page: pageParam } = useParams();
  const navigate = useNavigate();

  // Convert slug to location ID
  const selectedLocation = LOCATIONS.find(l => l.slug === locationSlug)?.id || 'all';
  const currentPage = parseInt(pageParam || '1', 10);

  const [jobs, setJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [lastVisible, setLastVisible] = useState(null);
  const [firstVisible, setFirstVisible] = useState(null);
  const [pageCache, setPageCache] = useState({});

  // Fetch jobs
  useEffect(() => {
    const fetchJobs = async () => {
      setIsLoading(true);

      try {
        // Check cache first
        const cacheKey = `${selectedLocation}-${currentPage}`;

        if (pageCache[cacheKey]) {
          setJobs(pageCache[cacheKey].jobs);
          setLastVisible(pageCache[cacheKey].lastVisible);
          setFirstVisible(pageCache[cacheKey].firstVisible);
          setTotalPages(pageCache[cacheKey].totalPages);
          setIsLoading(false);
          return;
        }

        const jobsRef = collection(db, 'remoteJobs');

        // Build query with all constraints at once
        const queryConstraints = [];

        // Add where clause if filtering by location
        if (selectedLocation !== 'all') {
          queryConstraints.push(where('locationSlug', '==', selectedLocation));
        }

        // Always order by publishedAt
        queryConstraints.push(orderBy('publishedAt', 'desc'));

        // Handle pagination - get cursor from cache for previous page
        if (currentPage > 1) {
          const prevPageKey = `${selectedLocation}-${currentPage - 1}`;
          if (pageCache[prevPageKey] && pageCache[prevPageKey].lastVisible) {
            queryConstraints.push(startAfter(pageCache[prevPageKey].lastVisible));
          }
        }

        // Add limit
        queryConstraints.push(limit(ITEMS_PER_PAGE));

        const q = query(jobsRef, ...queryConstraints);
        const snapshot = await getDocs(q);

        const jobsData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        console.log('💼 Fetched jobs:', jobsData.length);

        const newFirstVisible = snapshot.docs.length > 0 ? snapshot.docs[0] : null;
        const newLastVisible = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
        const newTotalPages = jobsData.length === ITEMS_PER_PAGE ? currentPage + 1 : currentPage;

        // Cache the results with pagination cursors
        setPageCache(prev => ({
          ...prev,
          [cacheKey]: {
            jobs: jobsData,
            lastVisible: newLastVisible,
            firstVisible: newFirstVisible,
            totalPages: newTotalPages
          }
        }));

        setJobs(jobsData);
        setFirstVisible(newFirstVisible);
        setLastVisible(newLastVisible);
        setTotalPages(newTotalPages);

      } catch (error) {
        console.error('Error fetching jobs:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchJobs();
  }, [locationSlug, pageParam, currentPage, selectedLocation]);

  // Handle location filter change
  const handleLocationChange = (locationId) => {
    const location = LOCATIONS.find(l => l.id === locationId);

    if (locationId === 'all') {
      navigate('/remote-jobs');
    } else {
      navigate(`/remote-jobs/${location.slug}`);
    }
  };

  // Handle page change
  const goToPage = (page) => {
    const location = LOCATIONS.find(l => l.id === selectedLocation);

    if (selectedLocation === 'all') {
      navigate(page === 1 ? '/remote-jobs' : `/remote-jobs/all/${page}`);
    } else {
      navigate(page === 1 ? `/remote-jobs/${location.slug}` : `/remote-jobs/${location.slug}/${page}`);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // SEO data
  const locationObj = LOCATIONS.find(l => l.id === selectedLocation);
  const pageTitle = selectedLocation === 'all'
    ? `Remote Jobs${currentPage > 1 ? ` - Page ${currentPage}` : ''} - ToolSlash`
    : `Remote Jobs in ${locationObj?.name}${currentPage > 1 ? ` - Page ${currentPage}` : ''} - ToolSlash`;

  const pageDescription = selectedLocation === 'all'
    ? 'Browse the latest remote job opportunities from top job boards. Find your next remote position in tech, programming, and more.'
    : `Latest remote job listings in ${locationObj?.name}. Find remote opportunities in programming and tech.`;

  // Build canonical URL
  let canonicalUrl = 'https://toolslash.com/remote-jobs';
  if (selectedLocation !== 'all') {
    canonicalUrl += `/${locationObj.slug}`;
  }
  if (currentPage > 1) {
    canonicalUrl += selectedLocation === 'all' ? `/all/${currentPage}` : `/${currentPage}`;
  }

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonicalUrl} />
        <link rel="canonical" href={canonicalUrl} />

        {/* Pagination SEO Tags */}
        {currentPage > 1 && (
          <link rel="prev" href={currentPage === 2
            ? (selectedLocation === 'all' ? 'https://toolslash.com/remote-jobs' : `https://toolslash.com/remote-jobs/${locationObj.slug}`)
            : `${canonicalUrl.replace(`/${currentPage}`, `/${currentPage - 1}`)}`}
          />
        )}
        {jobs.length === ITEMS_PER_PAGE && (
          <link rel="next" href={selectedLocation === 'all'
            ? `https://toolslash.com/remote-jobs/all/${currentPage + 1}`
            : `https://toolslash.com/remote-jobs/${locationObj.slug}/${currentPage + 1}`}
          />
        )}

        {/* JSON-LD Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": pageTitle,
            "description": pageDescription,
            "url": canonicalUrl,
            "breadcrumb": {
              "@type": "BreadcrumbList",
              "itemListElement": [
                {
                  "@type": "ListItem",
                  "position": 1,
                  "name": "Home",
                  "item": "https://toolslash.com"
                },
                {
                  "@type": "ListItem",
                  "position": 2,
                  "name": "Remote Jobs",
                  "item": "https://toolslash.com/remote-jobs"
                },
                ...(selectedLocation !== 'all' ? [{
                  "@type": "ListItem",
                  "position": 3,
                  "name": locationObj?.name,
                  "item": `https://toolslash.com/remote-jobs/${locationObj.slug}`
                }] : [])
              ]
            }
          })}
        </script>
      </Helmet>

      <div className="container mx-auto px-4 py-12 max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          {/* Breadcrumbs */}
          <nav className="mb-4 text-sm text-stone-500">
            <ol className="flex items-center space-x-2">
              <li>
                <RouterLink to="/" className="hover:text-lime-400 transition-colors">Home</RouterLink>
              </li>
              <li><span className="mx-2">/</span></li>
              <li>
                <RouterLink to="/remote-jobs" className="hover:text-lime-400 transition-colors">Remote Jobs</RouterLink>
              </li>
              {selectedLocation !== 'all' && (
                <>
                  <li><span className="mx-2">/</span></li>
                  <li className="text-stone-400">{locationObj?.name}</li>
                </>
              )}
              {currentPage > 1 && (
                <>
                  <li><span className="mx-2">/</span></li>
                  <li className="text-stone-400">Page {currentPage}</li>
                </>
              )}
            </ol>
          </nav>

          {/* Title */}
          <div className="flex items-center gap-3 mb-4">
            <Briefcase size={40} className="text-lime-400" weight="duotone" />
            <div>
              <h1 className="text-4xl font-bold text-stone-100">
                {selectedLocation === 'all' ? 'Remote Jobs' : `Remote Jobs in ${locationObj?.name}`}
              </h1>
              <p className="text-stone-400 mt-2">
                {selectedLocation === 'all'
                  ? 'Browse remote opportunities from top job boards'
                  : `Find remote positions available in ${locationObj?.name}`}
              </p>
            </div>
          </div>

          {/* Location Filter */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-stone-400">
              <MapPin size={20} weight="fill" />
              <span className="text-sm font-medium">Filter by location:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {LOCATIONS.map(location => (
                <button
                  key={location.id}
                  onClick={() => handleLocationChange(location.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedLocation === location.id
                      ? 'bg-lime-500 text-stone-900'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {location.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-lime-400"></div>
          </div>
        ) : jobs.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20">
            <Briefcase size={64} className="text-stone-600 mx-auto mb-4" weight="duotone" />
            <h2 className="text-2xl font-semibold text-stone-300 mb-2">No jobs found</h2>
            <p className="text-stone-500">Check back soon for new remote opportunities.</p>
          </div>
        ) : (
          <>
            {/* Jobs Grid */}
            <div className="space-y-6 mb-8">
              {jobs.map(job => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-800 text-stone-300 rounded-lg hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <CaretLeft size={20} weight="bold" />
                  Previous
                </button>

                <div className="flex items-center gap-2">
                  {[...Array(Math.min(5, totalPages))].map((_, i) => {
                    const pageNum = currentPage <= 3
                      ? i + 1
                      : currentPage + i - 2;

                    if (pageNum < 1 || pageNum > totalPages) return null;

                    return (
                      <button
                        key={pageNum}
                        onClick={() => goToPage(pageNum)}
                        className={`w-10 h-10 rounded-lg font-medium transition-colors ${
                          currentPage === pageNum
                            ? 'bg-lime-500 text-stone-900'
                            : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={jobs.length < ITEMS_PER_PAGE}
                  className="flex items-center gap-2 px-4 py-2 bg-stone-800 text-stone-300 rounded-lg hover:bg-stone-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                  <CaretRight size={20} weight="bold" />
                </button>
              </div>
            )}

            {/* Page Info */}
            <div className="text-center mt-4 text-stone-500 text-sm">
              Page {currentPage} of {totalPages}
            </div>
          </>
        )}
      </div>
    </>
  );
}

import { useState, useEffect } from 'react';
import { Link as RouterLink, useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, query, orderBy, limit, startAfter, getDocs, where } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { Newspaper, CaretLeft, CaretRight, Funnel } from 'phosphor-react';

const ITEMS_PER_PAGE = 20;

const NEWS_SOURCES = [
  { id: 'all', name: 'All Sources', slug: 'all' },
  { id: 'TechCrunch', name: 'TechCrunch', slug: 'techcrunch' },
  { id: 'The Verge', name: 'The Verge', slug: 'the-verge' },
  { id: 'Ars Technica', name: 'Ars Technica', slug: 'ars-technica' },
  { id: 'Wired', name: 'Wired', slug: 'wired' },
  { id: 'VentureBeat', name: 'VentureBeat', slug: 'venturebeat' },
  { id: 'TechRadar', name: 'TechRadar', slug: 'techradar' },
  { id: 'Engadget', name: 'Engadget', slug: 'engadget' }
];

// Helper to generate article slug from title
const generateArticleSlug = (title, articleId) => {
  // Just use the article ID - SEO comes from <title> tag
  // URL would be: /tech-news/article/aHR0cHM6Ly9...
  return articleId;
};

// Article Card Component
const ArticleCard = ({ article }) => {
  const publishedDate = article.publishedAt?.toDate?.() || new Date(article.publishedAt);
  const timeAgo = getTimeAgo(publishedDate);
  const articleSlug = generateArticleSlug(article.title, article.id);

  return (
    <article className="bg-stone-800 border border-stone-700 rounded-lg p-6 hover:border-lime-500 transition-colors">
      <div className="flex items-start gap-4">
        {/* Image */}
        {article.imageUrl && (
          <RouterLink to={`/tech-news/article/${articleSlug}`} className="hidden sm:block flex-shrink-0 w-32 h-32 overflow-hidden rounded-lg bg-stone-700">
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-full object-cover hover:scale-105 transition-transform"
              loading="lazy"
              onError={(e) => e.target.style.display = 'none'}
            />
          </RouterLink>
        )}

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Source & Date */}
          <div className="flex items-center gap-3 text-sm text-stone-400 mb-2">
            <span className="font-medium text-lime-400">{article.source}</span>
            <span>•</span>
            <time dateTime={publishedDate.toISOString()}>{timeAgo}</time>
            {article.author && (
              <>
                <span>•</span>
                <span>{article.author}</span>
              </>
            )}
          </div>

          {/* Title */}
          <h2 className="text-xl font-semibold text-stone-100 mb-3 line-clamp-2">
            <RouterLink
              to={`/tech-news/article/${articleSlug}`}
              className="hover:text-lime-400 hover:underline transition-colors"
            >
              {article.title}
            </RouterLink>
          </h2>

          {/* Description */}
          {article.description && (
            <p className="text-stone-300 text-sm line-clamp-3 mb-4">
              {article.description}
            </p>
          )}

          {/* Read More Links */}
          <div className="flex items-center gap-4">
            <RouterLink
              to={`/tech-news/article/${articleSlug}`}
              className="inline-flex items-center gap-2 text-lime-400 hover:text-lime-300 text-sm font-medium transition-colors"
            >
              Read on ToolSlash
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </RouterLink>
            <span className="text-stone-600">•</span>
            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-stone-400 hover:text-stone-300 text-sm font-medium transition-colors"
            >
              View original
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

export default function TechNewsPage() {
  const { source: sourceSlug, page: pageParam } = useParams();
  const navigate = useNavigate();

  // Convert slug to source ID
  const selectedSource = NEWS_SOURCES.find(s => s.slug === sourceSlug)?.id || 'all';
  const currentPage = parseInt(pageParam || '1', 10);

  const [articles, setArticles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [lastVisible, setLastVisible] = useState(null);
  const [firstVisible, setFirstVisible] = useState(null);
  const [pageCache, setPageCache] = useState({});

  // Fetch articles
  useEffect(() => {
    const fetchArticles = async () => {
      setIsLoading(true);

      try {
        // Check cache first
        const cacheKey = `${selectedSource}-${currentPage}`;

        if (pageCache[cacheKey]) {
          setArticles(pageCache[cacheKey].articles);
          setLastVisible(pageCache[cacheKey].lastVisible);
          setFirstVisible(pageCache[cacheKey].firstVisible);
          setTotalPages(pageCache[cacheKey].totalPages);
          setIsLoading(false);
          return;
        }

        const articlesRef = collection(db, 'rssArticles');

        // Build query with all constraints at once
        const queryConstraints = [];

        // Add where clause if filtering by source
        if (selectedSource !== 'all') {
          queryConstraints.push(where('source', '==', selectedSource));
        }

        // Always order by publishedAt
        queryConstraints.push(orderBy('publishedAt', 'desc'));

        // Handle pagination - get cursor from cache for previous page
        if (currentPage > 1) {
          const prevPageKey = `${selectedSource}-${currentPage - 1}`;
          if (pageCache[prevPageKey] && pageCache[prevPageKey].lastVisible) {
            queryConstraints.push(startAfter(pageCache[prevPageKey].lastVisible));
          }
        }

        // Add limit
        queryConstraints.push(limit(ITEMS_PER_PAGE));

        const q = query(articlesRef, ...queryConstraints);
        const snapshot = await getDocs(q);

        const articlesData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));

        console.log('📰 Fetched articles:', articlesData.length);
        if (articlesData.length > 0) {
          console.log('📌 First article source:', articlesData[0].source);
        }

        const newFirstVisible = snapshot.docs.length > 0 ? snapshot.docs[0] : null;
        const newLastVisible = snapshot.docs.length > 0 ? snapshot.docs[snapshot.docs.length - 1] : null;
        const newTotalPages = articlesData.length === ITEMS_PER_PAGE ? currentPage + 1 : currentPage;

        // Cache the results with pagination cursors
        setPageCache(prev => ({
          ...prev,
          [cacheKey]: {
            articles: articlesData,
            lastVisible: newLastVisible,
            firstVisible: newFirstVisible,
            totalPages: newTotalPages
          }
        }));

        setArticles(articlesData);
        setFirstVisible(newFirstVisible);
        setLastVisible(newLastVisible);
        setTotalPages(newTotalPages);

      } catch (error) {
        console.error('Error fetching articles:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchArticles();
  }, [sourceSlug, pageParam, currentPage, selectedSource]); // Added sourceSlug and pageParam to trigger on URL change

  // Handle source filter change
  const handleSourceChange = (sourceId) => {
    const source = NEWS_SOURCES.find(s => s.id === sourceId);

    if (sourceId === 'all') {
      navigate('/tech-news');
    } else {
      navigate(`/tech-news/${source.slug}`);
    }
  };

  // Handle page change
  const goToPage = (page) => {
    const source = NEWS_SOURCES.find(s => s.id === selectedSource);

    if (selectedSource === 'all') {
      navigate(page === 1 ? '/tech-news' : `/tech-news/all/${page}`);
    } else {
      navigate(page === 1 ? `/tech-news/${source.slug}` : `/tech-news/${source.slug}/${page}`);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // SEO data
  const pageTitle = selectedSource === 'all'
    ? `Latest Tech News${currentPage > 1 ? ` - Page ${currentPage}` : ''} - ToolSlash`
    : `${selectedSource} News${currentPage > 1 ? ` - Page ${currentPage}` : ''} - ToolSlash`;

  const pageDescription = selectedSource === 'all'
    ? 'Stay updated with the latest technology news from top tech publications including TechCrunch, The Verge, Wired, and more.'
    : `Latest news and articles from ${selectedSource}. Stay informed about technology trends and innovations.`;

  // Build canonical URL
  const source = NEWS_SOURCES.find(s => s.id === selectedSource);
  let canonicalUrl = 'https://toolslash.com/tech-news';
  if (selectedSource !== 'all') {
    canonicalUrl += `/${source.slug}`;
  }
  if (currentPage > 1) {
    canonicalUrl += selectedSource === 'all' ? `/all/${currentPage}` : `/${currentPage}`;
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
            ? (selectedSource === 'all' ? 'https://toolslash.com/tech-news' : `https://toolslash.com/tech-news/${source.slug}`)
            : `${canonicalUrl.replace(`/${currentPage}`, `/${currentPage - 1}`)}`}
          />
        )}
        {articles.length === ITEMS_PER_PAGE && (
          <link rel="next" href={selectedSource === 'all'
            ? `https://toolslash.com/tech-news/all/${currentPage + 1}`
            : `https://toolslash.com/tech-news/${source.slug}/${currentPage + 1}`}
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
                  "name": "Tech News",
                  "item": "https://toolslash.com/tech-news"
                },
                ...(selectedSource !== 'all' ? [{
                  "@type": "ListItem",
                  "position": 3,
                  "name": selectedSource,
                  "item": `https://toolslash.com/tech-news/${source.slug}`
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
                <RouterLink to="/tech-news" className="hover:text-lime-400 transition-colors">Tech News</RouterLink>
              </li>
              {selectedSource !== 'all' && (
                <>
                  <li><span className="mx-2">/</span></li>
                  <li className="text-stone-400">{selectedSource}</li>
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
            <Newspaper size={40} className="text-lime-400" weight="duotone" />
            <div>
              <h1 className="text-4xl font-bold text-stone-100">
                {selectedSource === 'all' ? 'Latest Tech News' : `${selectedSource} News`}
              </h1>
              <p className="text-stone-400 mt-2">
                {selectedSource === 'all'
                  ? 'Stay updated with the latest from top tech publications'
                  : `Latest articles from ${selectedSource}`}
              </p>
            </div>
          </div>

          {/* Source Filter */}
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-stone-400">
              <Funnel size={20} />
              <span className="text-sm font-medium">Filter by source:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {NEWS_SOURCES.map(source => (
                <button
                  key={source.id}
                  onClick={() => handleSourceChange(source.id)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedSource === source.id
                      ? 'bg-lime-500 text-stone-900'
                      : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {source.name}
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
        ) : articles.length === 0 ? (
          /* Empty State */
          <div className="text-center py-20">
            <Newspaper size={64} className="text-stone-600 mx-auto mb-4" weight="duotone" />
            <h2 className="text-2xl font-semibold text-stone-300 mb-2">No articles found</h2>
            <p className="text-stone-500">Check back soon for the latest tech news updates.</p>
          </div>
        ) : (
          <>
            {/* Articles Grid */}
            <div className="space-y-6 mb-8">
              {articles.map(article => (
                <ArticleCard key={article.id} article={article} />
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
                  disabled={articles.length < ITEMS_PER_PAGE}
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

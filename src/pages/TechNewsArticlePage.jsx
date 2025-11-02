import { useState, useEffect } from 'react';
import { Link as RouterLink, useParams, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import { Newspaper, ArrowLeft, ArrowSquareOut, Clock, User } from 'phosphor-react';

// Helper to extract article ID from slug
const getArticleIdFromSlug = (slug) => {
  // Slug IS the article ID (base64 encoded)
  // URL format: /tech-news/article/aHR0cHM6Ly90ZWNoY3J1bmNoLmNvbS8yMDI1...
  return slug;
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

export default function TechNewsArticlePage() {
  const { articleSlug } = useParams();
  const navigate = useNavigate();

  const [article, setArticle] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const fetchArticle = async () => {
      setIsLoading(true);
      setNotFound(false);

      try {
        // Extract article ID from slug
        const articleId = getArticleIdFromSlug(articleSlug);

        // Get article directly by document ID
        const articleRef = doc(db, 'rssArticles', articleId);
        const articleDoc = await getDoc(articleRef);

        if (!articleDoc.exists()) {
          setNotFound(true);
          setArticle(null);
        } else {
          const articleData = {
            id: articleDoc.id,
            ...articleDoc.data()
          };
          setArticle(articleData);
        }

      } catch (error) {
        console.error('Error fetching article:', error);
        setNotFound(true);
      } finally {
        setIsLoading(false);
      }
    };

    fetchArticle();
  }, [articleSlug]);

  // Loading state
  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="flex items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-lime-400"></div>
        </div>
      </div>
    );
  }

  // Not found state
  if (notFound || !article) {
    return (
      <>
        <Helmet>
          <title>Article Not Found - ToolSlash</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>

        <div className="container mx-auto px-4 py-20 max-w-4xl">
          <div className="text-center">
            <Newspaper size={64} className="text-stone-600 mx-auto mb-4" weight="duotone" />
            <h1 className="text-3xl font-bold text-stone-100 mb-2">Article Not Found</h1>
            <p className="text-stone-400 mb-6">This article may have been removed or doesn't exist.</p>
            <RouterLink
              to="/tech-news"
              className="inline-flex items-center gap-2 px-6 py-3 bg-lime-500 text-stone-900 rounded-lg hover:bg-lime-400 font-medium transition-colors"
            >
              <ArrowLeft size={20} weight="bold" />
              Back to Tech News
            </RouterLink>
          </div>
        </div>
      </>
    );
  }

  const publishedDate = article.publishedAt?.toDate?.() || new Date(article.publishedAt);
  const timeAgo = getTimeAgo(publishedDate);

  // SEO data
  const pageTitle = `${article.title} - ${article.source} - ToolSlash`;
  const pageDescription = article.description || `Read ${article.title} from ${article.source} on ToolSlash.`;
  const canonicalUrl = `https://toolslash.com/tech-news/article/${articleSlug}`;

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta property="og:title" content={article.title} />
        <meta property="og:description" content={pageDescription} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={article.imageUrl || 'https://toolslash.com/og-image.png'} />
        <meta property="article:published_time" content={publishedDate.toISOString()} />
        <meta property="article:author" content={article.author || article.source} />

        {/* Canonical points to OUR page - we want to rank this! */}
        <link rel="canonical" href={canonicalUrl} />

        {/* JSON-LD Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            "headline": article.title,
            "description": pageDescription,
            "image": article.imageUrl || 'https://toolslash.com/og-image.png',
            "datePublished": publishedDate.toISOString(),
            "author": {
              "@type": "Organization",
              "name": article.author || article.source
            },
            "publisher": {
              "@type": "Organization",
              "name": article.source,
              "url": article.sourceUrl || article.link
            },
            "mainEntityOfPage": {
              "@type": "WebPage",
              "@id": article.link
            }
          })}
        </script>
      </Helmet>

      <article className="container mx-auto px-4 py-12 max-w-4xl">
        {/* Breadcrumbs */}
        <nav className="mb-6 text-sm text-stone-500">
          <ol className="flex items-center space-x-2 flex-wrap">
            <li>
              <RouterLink to="/" className="hover:text-lime-400 transition-colors">Home</RouterLink>
            </li>
            <li><span className="mx-2">/</span></li>
            <li>
              <RouterLink to="/tech-news" className="hover:text-lime-400 transition-colors">Tech News</RouterLink>
            </li>
            <li><span className="mx-2">/</span></li>
            <li className="text-stone-400 truncate max-w-xs">{article.title.substring(0, 50)}...</li>
          </ol>
        </nav>

        {/* Back Button */}
        <RouterLink
          to="/tech-news"
          className="inline-flex items-center gap-2 text-stone-400 hover:text-lime-400 mb-6 transition-colors"
        >
          <ArrowLeft size={20} weight="bold" />
          Back to Tech News
        </RouterLink>

        {/* Article Header */}
        <header className="mb-8">
          {/* Source Badge */}
          <div className="flex items-center gap-3 mb-4">
            <span className="px-3 py-1 bg-lime-500/10 text-lime-400 rounded-full text-sm font-medium">
              {article.source}
            </span>
            <span className="text-stone-500">•</span>
            <span className="text-stone-400 text-sm">{article.category || 'Tech News'}</span>
          </div>

          {/* Title */}
          <h1 className="text-4xl md:text-5xl font-bold text-stone-100 mb-6 leading-tight">
            {article.title}
          </h1>

          {/* Meta Info */}
          <div className="flex items-center gap-4 text-sm text-stone-400 flex-wrap">
            <div className="flex items-center gap-2">
              <Clock size={16} />
              <time dateTime={publishedDate.toISOString()}>{timeAgo}</time>
            </div>
            {article.author && (
              <>
                <span>•</span>
                <div className="flex items-center gap-2">
                  <User size={16} />
                  <span>{article.author}</span>
                </div>
              </>
            )}
          </div>
        </header>

        {/* Featured Image */}
        {article.imageUrl && (
          <div className="mb-8 rounded-xl overflow-hidden bg-stone-800">
            <img
              src={article.imageUrl}
              alt={article.title}
              className="w-full h-auto max-h-[500px] object-cover"
              onError={(e) => e.target.style.display = 'none'}
            />
          </div>
        )}

        {/* Article Content */}
        <div className="prose prose-invert prose-lg max-w-none mb-8">
          {/* Description */}
          {article.description && (
            <p className="text-xl text-stone-300 leading-relaxed mb-6">
              {article.description}
            </p>
          )}

          {/* Content */}
          {article.content && (
            <div
              className="text-stone-300 leading-relaxed space-y-4"
              dangerouslySetInnerHTML={{ __html: article.content }}
            />
          )}

          {!article.content && (
            <p className="text-stone-400 italic">
              Full article content is available on the original source.
            </p>
          )}
        </div>

        {/* CTA to Original Article */}
        <div className="bg-stone-800 border border-stone-700 rounded-lg p-6 mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-stone-100 mb-2">
                Read the Full Article
              </h2>
              <p className="text-stone-400 text-sm mb-4">
                Continue reading this article on {article.source}
              </p>
            </div>
            <ArrowSquareOut size={32} className="text-lime-400 flex-shrink-0" weight="duotone" />
          </div>
          <a
            href={article.link}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-lime-500 text-stone-900 rounded-lg hover:bg-lime-400 font-medium transition-colors"
          >
            View Original Article
            <ArrowSquareOut size={20} weight="bold" />
          </a>
        </div>

        {/* Attribution */}
        <div className="text-sm text-stone-500 border-t border-stone-800 pt-6">
          <p>
            This article was originally published on{' '}
            <a
              href={article.link}
              target="_blank"
              rel="noopener noreferrer"
              className="text-lime-400 hover:text-lime-300 underline"
            >
              {article.source}
            </a>
            . All rights reserved to the original publisher.
          </p>
        </div>
      </article>
    </>
  );
}

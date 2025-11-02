import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { db } from '../firebase';
import { collection, query, where, getDocs, limit, orderBy, doc, getDoc, updateDoc, increment } from 'firebase/firestore';
import { Helmet } from 'react-helmet-async';
import Breadcrumbs from '../components/Breadcrumbs';
import {
    ArrowSquareOut, Check, Link as LinkIconPhosphor,
    Heart
} from 'phosphor-react';

// Machine ID'yi al (localStorage'da sakla)
const getMachineId = () => {
  let machineId = localStorage.getItem('machineId');
  if (!machineId) {
    machineId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('machineId', machineId);
  }
  return machineId;
};

export default function ToolDetailPage() {
  const { slug } = useParams();
  const [tool, setTool] = useState(null);
  const [relatedTools, setRelatedTools] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isLiked, setIsLiked] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [localUpvotes, setLocalUpvotes] = useState(0);

  useEffect(() => {
    const fetchToolData = async () => {
      if (!slug) return;
      setIsLoading(true);
      setError(null);
      try {
        const toolsRef = collection(db, 'tools');

        // First try to find by slug
        let q = query(toolsRef, where('slug', '==', slug), limit(1));
        let snapshot = await getDocs(q);

        // If not found by slug, try to find by id using doc() method
        if (snapshot.empty) {
          try {
            const docRef = doc(db, 'tools', slug);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
              const toolData = { id: docSnap.id, ...docSnap.data() };
              setTool(toolData);
              setLocalUpvotes(toolData.upvotesCount || 0);

              // Like durumunu kontrol et
              const machineId = getMachineId();
              const likedTools = JSON.parse(localStorage.getItem('likedTools') || '[]');
              setIsLiked(likedTools.includes(toolData.id));
              
              // Fetch related tools
              if (toolData.categories && toolData.categories.length > 0) {
                const primaryCategory = toolData.categories[0];
                const relatedQuery = query(
                  toolsRef,
                  where('categories', 'array-contains', primaryCategory),
                  orderBy('createdAt', 'desc'),
                  limit(4)
                );
                const relatedSnapshot = await getDocs(relatedQuery);
                setRelatedTools(
                  relatedSnapshot.docs
                    .map(doc => ({ id: doc.id, ...doc.data() }))
                    .filter(t => t.id !== toolData.id)
                    .slice(0, 3)
                );
              }
              setIsLoading(false);
              return;
            }
          } catch (idError) {
            console.log('Error searching by ID:', idError);
          }
        } else {
          const toolData = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
          setTool(toolData);
          setLocalUpvotes(toolData.upvotesCount || 0);

          // Like durumunu kontrol et
          const machineId = getMachineId();
          const likedTools = JSON.parse(localStorage.getItem('likedTools') || '[]');
          setIsLiked(likedTools.includes(toolData.id));

          // Fetch related tools
          if (toolData.categories && toolData.categories.length > 0) {
            const primaryCategory = toolData.categories[0];
            const relatedQuery = query(
              toolsRef,
              where('categories', 'array-contains', primaryCategory),
              orderBy('createdAt', 'desc'),
              limit(4)
            );
            const relatedSnapshot = await getDocs(relatedQuery);
            setRelatedTools(
              relatedSnapshot.docs
                .map(doc => ({ id: doc.id, ...doc.data() }))
                .filter(t => t.id !== toolData.id)
                .slice(0, 3)
            );
          }
          setIsLoading(false);
          return;
        }

        setError('Tool not found.');
        setTool(null);
      } catch (err) {
        console.error("Error fetching tool data:", err);
        setError('Failed to load tool details. Please try again.');
      }
      setIsLoading(false);
    };

    fetchToolData();
  }, [slug]);

  // Like/Unlike fonksiyonu
  const handleLike = async () => {
    if (!tool || isLiking) return;

    setIsLiking(true);
    const machineId = getMachineId();
    
    try {
      const toolRef = doc(db, 'tools', tool.id);
      const likedTools = JSON.parse(localStorage.getItem('likedTools') || '[]');
      
      if (isLiked) {
        // Unlike
        await updateDoc(toolRef, {
          upvotesCount: increment(-1)
        });
        
        // localStorage'dan kaldır
        const updatedLikes = likedTools.filter(id => id !== tool.id);
        localStorage.setItem('likedTools', JSON.stringify(updatedLikes));
        
        setIsLiked(false);
        setLocalUpvotes(prev => prev - 1);
      } else {
        // Like
        await updateDoc(toolRef, {
          upvotesCount: increment(1)
        });
        
        // localStorage'a ekle
        const updatedLikes = [...likedTools, tool.id];
        localStorage.setItem('likedTools', JSON.stringify(updatedLikes));
        
        setIsLiked(true);
        setLocalUpvotes(prev => prev + 1);
      }
    } catch (error) {
      console.error('Like işlemi başarısız:', error);
      // Hata durumunda geri al
      setIsLiked(!isLiked);
      setLocalUpvotes(prev => isLiked ? prev + 1 : prev - 1);
    }
    
    // 2 saniye sonra enabled yap
    setTimeout(() => {
      setIsLiking(false);
    }, 2000);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-12 h-12 border-4 border-stone-700 border-t-lime-400 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-2xl mx-auto text-center py-12 px-4">
        <Helmet>
          <title>Error | tool/</title>
        </Helmet>
        <Breadcrumbs items={[{ label: 'Home', path: '/' }, { label: 'Error' }]} />
        <h1 className="text-3xl font-bold text-red-400 mb-4">Something went wrong</h1>
        <p className="text-stone-300 text-lg">{error}</p>
        <Link to="/" className="mt-8 inline-block bg-lime-500 hover:bg-lime-600 text-stone-900 px-6 py-2.5 rounded-md font-medium transition-colors">
          Go to Homepage
        </Link>
      </div>
    );
  }

  if (!tool) {
    // This case should ideally be handled by the error state if a slug is present but tool not found.
    // If slug is somehow undefined, this could be a fallback.
    return (
        <div className="max-w-2xl mx-auto text-center py-12 px-4">
            <Helmet><title>Tool Not Found | tool/</title></Helmet>
            <Breadcrumbs items={[{ label: 'Home', path: '/' }, {label: 'Browse', path: '/browse/all'}, { label: 'Not Found' }]} />
            <h1 className="text-3xl font-bold text-stone-100 mb-4">Tool Not Found</h1>
            <p className="text-stone-300 text-lg">The tool you are looking for does not exist or is no longer available.</p>
            <Link to="/browse/all" className="mt-8 inline-block bg-lime-500 hover:bg-lime-600 text-stone-900 px-6 py-2.5 rounded-md font-medium transition-colors">
                Browse All Tools
            </Link>
        </div>
    );
  }

  const breadcrumbItems = [
    { label: 'Home', path: '/' },
    { label: 'Browse', path: '/browse/all' },
    // Optionally add category breadcrumb if desired
    // { label: tool.categories[0], path: `/browse/c_${tool.categories[0].replace(/\s+/g, '-')}` },
    { label: tool.name }
  ];

  // Generate rich SEO meta description
  const generateMetaDescription = () => {
    const parts = [];

    // Start with tagline or description
    if (tool.description) {
      parts.push(tool.description.substring(0, 100));
    } else if (tool.tagline) {
      parts.push(tool.tagline);
    }

    // Add key features if available
    if (tool.features && tool.features.length > 0) {
      const topFeatures = tool.features.slice(0, 2).join(', ');
      parts.push(`Features: ${topFeatures}`);
    }

    // Add pricing info
    if (tool.pricingModel) {
      parts.push(tool.pricingModel);
    }

    // Add category context
    if (tool.categories && tool.categories.length > 0) {
      parts.push(`${tool.categories[0]} tool`);
    }

    const fullDescription = parts.join(' | ');
    return fullDescription.length > 160 ? fullDescription.substring(0, 157) + '...' : fullDescription;
  };

  const metaDescription = generateMetaDescription();

  // Clean JSON-LD data - remove undefined values
  const generateStructuredData = () => {
    const structuredData = {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      "name": tool.name,
      "description": tool.description || tool.tagline,
      "url": `https://toolslash.com/tool/${tool.slug}`,
      "image": tool.screenshotUrl || tool.logoUrl || `https://toolslash.com/logo.png`
    };

    // Only add applicationCategory if it exists
    if (tool.categories && tool.categories.length > 0) {
      structuredData.applicationCategory = tool.categories[0];
    }

    // Only add operatingSystem if platforms exist
    if (tool.platforms && tool.platforms.length > 0) {
      structuredData.operatingSystem = tool.platforms.join(", ");
    }

    // Only add offers if pricing exists and is valid
    if (tool.pricingModel) {
      const offer = {
        "@type": "Offer",
        "priceCurrency": "USD",
        "availability": "https://schema.org/InStock"
      };

      // Add price only for Free or if we have explicit price
      if (tool.pricingModel === "Free") {
        offer.price = "0";
      } else if (tool.pricingModel.match(/\d+/)) {
        // Extract numeric price if available
        const priceMatch = tool.pricingModel.match(/\d+/);
        if (priceMatch) {
          offer.price = priceMatch[0];
        }
      }

      structuredData.offers = offer;
    }

    // Only add rating if we have upvotes
    if (tool.upvotesCount && tool.upvotesCount > 0) {
      structuredData.aggregateRating = {
        "@type": "AggregateRating",
        "ratingValue": Math.min(5, 3 + (tool.upvotesCount / 20)).toFixed(1), // Dynamic rating based on upvotes
        "reviewCount": tool.upvotesCount,
        "bestRating": "5",
        "worstRating": "1"
      };
    }

    return structuredData;
  };

  return (
    <>
      <Helmet>
        <title>{`${tool.name} - ${tool.tagline} | tool/`}</title>
        <meta name="description" content={metaDescription} />
        <meta name="keywords" content={`${tool.name}, ${tool.categories?.join(', ')}, ${tool.tags?.join(', ')}, tools, software`} />
        <meta property="og:title" content={`${tool.name} - ${tool.tagline}`} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:image" content={tool.screenshotUrl || tool.logoUrl || `https://toolslash.com/og-${tool.slug}.png`} />
        <meta property="og:url" content={`https://toolslash.com/tool/${tool.slug}`} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${tool.name} - ${tool.tagline}`} />
        <meta name="twitter:description" content={metaDescription} />
        <meta name="twitter:image" content={tool.screenshotUrl || tool.logoUrl || `https://toolslash.com/og-${tool.slug}.png`} />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`https://toolslash.com/tool/${tool.slug}`} />
        {/* JSON-LD Structured Data */}
        <script type="application/ld+json">
          {JSON.stringify(generateStructuredData())}
        </script>
      </Helmet>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Breadcrumbs items={breadcrumbItems} />

        {/* Hero Section - Japanese Minimal Style */}
        <div className="mb-16 border-b border-stone-800 pb-12">
          <div className="flex items-start gap-8 mb-8">
            {tool.logoUrl ? (
              <img src={tool.logoUrl} alt={`${tool.name} logo`} className="w-20 h-20 rounded-none object-contain flex-shrink-0 border border-stone-800" />
            ) : (
              <div className="w-20 h-20 rounded-none bg-stone-900 border border-stone-800 flex items-center justify-center text-lime-400 text-3xl font-bold flex-shrink-0">
                {tool.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1">
                  <h1 className="text-4xl font-bold text-stone-100 mb-2 tracking-tight leading-tight">
                    {tool.name}
                  </h1>
                  {tool.categories && tool.categories.length > 0 && (
                    <div className="text-sm text-stone-500 uppercase tracking-wider mb-3">
                      {tool.categories[0]}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xl text-stone-300 mb-6 leading-relaxed">
                {tool.tagline}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={tool.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-stone-100 hover:bg-white text-stone-900 px-6 py-3 rounded-none text-sm font-medium transition-colors border border-stone-800"
                >
                  Visit Website <ArrowSquareOut className="w-4 h-4" weight="bold" />
                </a>
                <button
                  onClick={handleLike}
                  disabled={isLiking}
                  className={`inline-flex items-center gap-2 px-4 py-3 rounded-none text-sm font-medium transition-colors border ${
                    isLiked
                      ? 'bg-red-950 border-red-800 text-red-400'
                      : 'bg-stone-900 border-stone-800 text-stone-400 hover:border-stone-700'
                  } ${isLiking ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
                >
                  <Heart
                    className={`w-4 h-4 ${isLiked ? 'fill-red-400' : ''}`}
                    weight={isLiked ? 'fill' : 'regular'}
                  />
                  <span>{localUpvotes} {localUpvotes === 1 ? 'Like' : 'Likes'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Stats Bar - Japanese Minimal */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-stone-800 border border-stone-800">
            <div className="bg-stone-900 p-4">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-1">Likes</div>
              <div className="text-2xl font-bold text-stone-100">{localUpvotes}</div>
            </div>
            <div className="bg-stone-900 p-4">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-1">Added</div>
              <div className="text-base font-medium text-stone-100">
                {tool.createdAt?.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) || 'Recently'}
              </div>
            </div>
            <div className="bg-stone-900 p-4">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-1">Status</div>
              <div className={`text-base font-medium ${tool.status === 'approved' ? 'text-lime-400' : 'text-yellow-400'}`}>
                {tool.status === 'approved' ? 'Verified' : 'Pending'}
              </div>
            </div>
            <div className="bg-stone-900 p-4">
              <div className="text-xs uppercase tracking-wider text-stone-500 mb-1">Pricing</div>
              <div className="text-base font-medium text-stone-100">{tool.pricingModel || 'N/A'}</div>
            </div>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-12 gap-12">

          {/* Left: Sidebar Info */}
          <div className="lg:col-span-3 space-y-8">
            {/* Quick Info */}
            <div className="border border-stone-800">
              <div className="bg-stone-900 border-b border-stone-800 px-4 py-3">
                <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">Details</h3>
              </div>
              <div className="p-4 space-y-4">
                {tool.categories && tool.categories.length > 0 && (
                  <div className="pb-4 border-b border-stone-800">
                    <div className="text-xs text-stone-500 uppercase tracking-wider mb-2">Categories</div>
                    <div className="flex flex-wrap gap-2">
                      {tool.categories.map((cat, i) => (
                        <span key={i} className="text-xs bg-stone-900 border border-stone-800 text-stone-300 px-2.5 py-1 rounded-none">
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {tool.platforms && tool.platforms.length > 0 && (
                  <div className="pb-4 border-b border-stone-800">
                    <div className="text-xs text-stone-500 uppercase tracking-wider mb-2">Platforms</div>
                    <div className="flex flex-wrap gap-2">
                      {tool.platforms.map((platform, i) => (
                        <span key={i} className="text-xs bg-stone-900 border border-stone-800 text-stone-300 px-2.5 py-1 rounded-none">
                          {platform}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {tool.isFeatured && (
                  <div className="pb-4 border-b border-stone-800">
                    <div className="text-xs text-stone-500 uppercase tracking-wider mb-2">Badge</div>
                    <div className="inline-flex items-center gap-2 text-xs bg-lime-950 border border-lime-800 text-lime-400 px-2.5 py-1 rounded-none">
                      <Check className="w-3 h-3" weight="bold" />
                      Featured Tool
                    </div>
                  </div>
                )}
                {tool.websiteUrl && (
                  <div>
                    <div className="text-xs text-stone-500 uppercase tracking-wider mb-2">Website</div>
                    <a
                      href={tool.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-stone-300 hover:text-lime-400 transition-colors break-all"
                    >
                      {tool.websiteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Tags */}
            {tool.tags && tool.tags.length > 0 && (
              <div className="border border-stone-800">
                <div className="bg-stone-900 border-b border-stone-800 px-4 py-3">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">Tags</h3>
                </div>
                <div className="p-4">
                  <div className="flex flex-wrap gap-2">
                    {tool.tags.map((tag, i) => (
                      <span key={i} className="text-xs bg-stone-900 border border-stone-800 text-stone-400 px-2.5 py-1 rounded-none hover:border-lime-800 hover:text-lime-400 transition-colors cursor-pointer">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Center: Main Content */}
          <div className="lg:col-span-6 space-y-12">
            {/* Screenshot */}
            {tool.screenshotUrl && (
              <div>
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Preview</h2>
                <div className="border border-stone-800">
                  <img
                    src={tool.screenshotUrl}
                    alt={`${tool.name} screenshot`}
                    className="w-full h-auto"
                  />
                </div>
              </div>
            )}

            {tool.description && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">About</h2>
                <div
                  className="text-stone-300 leading-relaxed text-base space-y-4 prose prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: tool.description.replace(/\n/g, '<br />') }}
                />
              </div>
            )}

            {tool.features && tool.features.length > 0 && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Key Features</h2>
                <div className="space-y-3">
                  {tool.features.map((feature, index) => (
                    <div key={index} className="flex items-start gap-4 p-4 border border-stone-800 bg-stone-900/50">
                      <Check className="w-5 h-5 text-lime-400 flex-shrink-0 mt-0.5" weight="bold" />
                      <span className="text-stone-300 text-base">{feature}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.useCases && tool.useCases.length > 0 && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Use Cases</h2>
                <div className="grid grid-cols-2 gap-3">
                  {tool.useCases.map((useCase, i) => (
                    <div key={i} className="p-4 border border-lime-800 bg-lime-950/30 text-lime-400 text-sm">
                      {useCase}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.targetAudience && tool.targetAudience.length > 0 && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Target Audience</h2>
                <div className="grid grid-cols-2 gap-3">
                  {tool.targetAudience.map((audience, i) => (
                    <div key={i} className="p-4 border border-stone-800 bg-stone-900 text-stone-300 text-sm">
                      {audience}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.integrations && tool.integrations.length > 0 && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Integrations</h2>
                <div className="grid grid-cols-2 gap-3">
                  {tool.integrations.map((integration, i) => (
                    <div key={i} className="flex items-center gap-3 p-4 border border-stone-800 bg-stone-900">
                      <LinkIconPhosphor className="w-5 h-5 text-lime-400" weight="bold" />
                      <span className="text-sm text-stone-300">{integration}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tool.pricingDetails && (
              <div className="border-t border-stone-800 pt-12">
                <h2 className="text-sm font-semibold text-stone-400 uppercase tracking-wider mb-6">Pricing Information</h2>
                <div className="p-6 border border-stone-800 bg-stone-900">
                  <p className="text-stone-300 text-base leading-relaxed">{tool.pricingDetails}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right: Related Tools */}
          <div className="lg:col-span-3">
            {relatedTools.length > 0 && (
              <div className="border border-stone-800 sticky top-8">
                <div className="bg-stone-900 border-b border-stone-800 px-4 py-3">
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider">Related Tools</h3>
                </div>
                <div className="divide-y divide-stone-800">
                  {relatedTools.map(relatedTool => (
                    <Link
                      key={relatedTool.id}
                      to={`/tool/${relatedTool.slug}`}
                      className="block p-4 hover:bg-stone-900/50 transition-colors group"
                    >
                      <div className="flex items-start gap-3">
                        {relatedTool.logoUrl ? (
                          <img
                            src={relatedTool.logoUrl}
                            alt={`${relatedTool.name} logo`}
                            className="w-10 h-10 object-contain flex-shrink-0 border border-stone-800"
                          />
                        ) : (
                          <div className="w-10 h-10 border border-stone-800 bg-stone-900 flex items-center justify-center text-lime-400 text-sm font-bold flex-shrink-0">
                            {relatedTool.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-stone-200 group-hover:text-lime-400 transition-colors mb-1 truncate">
                            {relatedTool.name}
                          </div>
                          <div className="text-xs text-stone-500 line-clamp-2">
                            {relatedTool.tagline}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
} 
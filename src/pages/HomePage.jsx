import { useState, useEffect } from 'react';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy, limit, doc, setDoc, serverTimestamp, increment } from 'firebase/firestore';
import { MagnifyingGlass, Star } from 'phosphor-react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import ToolItem from '../components/ToolItem';
import FeaturedModal from '../components/FeaturedModal';

export default function HomePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [tools, setTools] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showFeaturedModal, setShowFeaturedModal] = useState(false);
  const [homeSearchQuery, setHomeSearchQuery] = useState('');

  useEffect(() => {
    const fetchTools = async () => {
      try {
        const toolsQuery = query(
          collection(db, 'tools'),
          orderBy("createdAt", "desc"),
          limit(50) // Increased limit to get more tools for sorting
        );
        const snapshot = await getDocs(toolsQuery);
        const toolsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        // Sort tools: Featured first (by price descending), then regular tools by creation date
        const sortedTools = toolsList.sort((a, b) => {
          // Both featured - sort by price (higher price first)
          if (a.isFeatured && b.isFeatured) {
            return (b.featuredPrice || 0) - (a.featuredPrice || 0);
          }
          // One featured, one not - featured first
          if (a.isFeatured && !b.isFeatured) return -1;
          if (!a.isFeatured && b.isFeatured) return 1;
          // Both not featured - sort by creation date (newest first)
          return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
        });
        
        setTools(sortedTools);
      } catch (error) {
        console.error("Error fetching tools: ", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTools();
  }, []);

  // Check for featured query parameter and open modal
  useEffect(() => {
    if (searchParams.get('featured') === 'true') {
      setShowFeaturedModal(true);
      // Remove the query parameter from URL after opening modal
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (homeSearchQuery.trim()) {
      // Track search term from homepage
      trackSearchFromHome(homeSearchQuery.trim());
      navigate(`/search/${encodeURIComponent(homeSearchQuery.trim())}`);
    }
  };

  // Track search terms from homepage
  const trackSearchFromHome = async (searchTerm) => {
    if (!searchTerm || searchTerm.length < 2) return;
    
    try {
      const searchTermDoc = doc(db, 'searchTerms', searchTerm.toLowerCase());
      await setDoc(searchTermDoc, {
        term: searchTerm.toLowerCase(),
        searchCount: increment(1),
        lastSearched: serverTimestamp(),
        source: 'homepage',
        createdAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.error('Error tracking search term:', error);
    }
  };

  return (
    <>
      <Helmet>
        <title>tool/ - Discover the Best Tools & Software Directory</title>
        <meta name="description" content="Discover 1000+ carefully curated tools and software. Find AI tools, productivity apps, design software, and developer tools. Free submissions, detailed reviews, and daily updates." />
        <meta name="keywords" content="tools directory, software directory, AI tools, productivity tools, design software, developer tools, app directory, SaaS tools" />
        <meta property="og:title" content="tool/ - Discover the Best Tools & Software Directory" />
        <meta property="og:description" content="Discover 1000+ carefully curated tools and software. Find AI tools, productivity apps, design software, and developer tools." />
        <meta property="og:image" content="https://toolslash.com/og-home.png" />
        <meta property="og:url" content="https://toolslash.com/" />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="tool/ - Discover the Best Tools & Software Directory" />
        <meta name="twitter:description" content="Discover 1000+ carefully curated tools and software. Find AI tools, productivity apps, design software, and developer tools." />
        <meta name="twitter:image" content="https://toolslash.com/og-home.png" />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://toolslash.com/" />
        {/* JSON-LD Structured Data for Website */}
        <script type="application/ld+json">
          {JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "name": "tool/",
            "url": "https://toolslash.com",
            "description": "Discover 1000+ carefully curated tools and software. Find AI tools, productivity apps, design software, and developer tools.",
            "potentialAction": {
              "@type": "SearchAction",
              "target": "https://toolslash.com/search/{search_term_string}",
              "query-input": "required name=search_term_string"
            }
          })}
        </script>
      </Helmet>
      <div className="min-h-screen bg-stone-900">
      <style jsx>{`
        .slider-custom::-webkit-slider-thumb {
          appearance: none;
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: rgb(132, 204, 22);
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        
        .slider-custom::-moz-range-thumb {
          height: 20px;
          width: 20px;
          border-radius: 50%;
          background: rgb(132, 204, 22);
          cursor: pointer;
          border: 2px solid #ffffff;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        
        .slider-custom:focus {
          outline: none;
        }
        
        .slider-custom:focus::-webkit-slider-thumb {
          box-shadow: 0 0 0 2px rgba(132, 204, 22, 0.5);
        }
        
        .scrollbar-hide {
          -ms-overflow-style: none;  /* Internet Explorer 10+ */
          scrollbar-width: none;  /* Firefox */
        }
        
        .scrollbar-hide::-webkit-scrollbar {
          display: none;  /* Safari and Chrome */
        }
      `}</style>
      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-16">

        {/* Hero - Japanese Minimal */}
          <div className="flex items-start gap-6 mb-8">
            <div className="w-1 h-24 bg-lime-400"></div>
            <div className="flex-1">
              <h1 className="text-4xl font-bold text-stone-100 mb-4 tracking-tight">
                Discover tools for your next project
              </h1>
              <p className="text-stone-400 text-base max-w-2xl leading-relaxed">
                A curated collection of software, AI tools, and platforms to help you build better products.
              </p>
            </div>
          </div>

        {/* Tools Grid */}
        {isLoading ? (
          <div className="text-center py-20">
            <div className="w-6 h-6 border-2 border-stone-800 border-t-lime-400 animate-spin mx-auto mb-4"></div>
            <p className="text-stone-500 text-xs uppercase tracking-wider">Loading...</p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-5 gap-8">

            {/* Featured Tools - Left Sidebar */}
            <div className="lg:col-span-2">
              <div className="border-b border-stone-800 pb-4 mb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Featured</h2>
                    <p className="text-sm text-stone-500">Premium placements</p>
                  </div>
                  <button
                    onClick={() => setShowFeaturedModal(true)}
                    className="inline-flex items-center gap-2 bg-lime-400 hover:bg-lime-500 text-black px-3 py-2 text-xs font-bold transition-colors border border-lime-400"
                  >
                    <Star className="w-3.5 h-3.5" weight="fill" />
                    GET FEATURED
                  </button>
                </div>
              </div>

              <div className="space-y-0 border border-stone-800">
                {tools.filter(tool => tool.isFeatured).slice(0, 6).map((tool, index, array) => (
                  <div key={tool.id} className={index < array.length - 1 ? "border-b border-stone-800" : ""}>
                    <ToolItem tool={tool} variant="compact" featured={true} />
                  </div>
                ))}

                {tools.filter(tool => tool.isFeatured).length === 0 && (
                  <div className="text-center py-12 text-stone-600 bg-stone-900/50">
                    <Star className="w-8 h-8 text-stone-700 mx-auto mb-3" weight="bold" />
                    <p className="text-xs uppercase tracking-wider text-stone-600 mb-3">No featured tools yet</p>
                    <button
                      onClick={() => setShowFeaturedModal(true)}
                      className="text-xs text-lime-400 hover:text-lime-300 font-medium uppercase tracking-wider"
                    >
                      Be the first →
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Recent Tools - Main Content */}
            <div className="lg:col-span-3">
              <div className="border-b border-stone-800 pb-4 mb-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Latest</h2>
                    <p className="text-sm text-stone-500">Recently added tools</p>
                  </div>
                  <Link
                    to="/submit-tool"
                    className="text-xs text-stone-500 hover:text-lime-400 transition-colors font-medium uppercase tracking-wider"
                  >
                    Submit →
                  </Link>
                </div>
              </div>

              {tools.length > 0 ? (
                <div className="border border-stone-800">
                  {tools.slice(0, 8).map((tool, index) => (
                    <div key={tool.id} className={index < 7 ? "border-b border-stone-800" : ""}>
                      <ToolItem tool={tool} variant="compact" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 border border-stone-800 bg-stone-900/50">
                  <p className="text-xs uppercase tracking-wider text-stone-600 mb-4">No tools yet</p>
                  <Link
                    to="/submit-tool"
                    className="inline-block bg-lime-400 hover:bg-lime-500 text-black px-6 py-3 text-xs font-bold transition-colors"
                  >
                    SUBMIT THE FIRST TOOL
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

      </main>

      <FeaturedModal 
        isOpen={showFeaturedModal} 
        onClose={() => setShowFeaturedModal(false)} 
      />
      </div>
    </>
  );
} 
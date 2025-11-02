import { useState, useEffect, useMemo } from 'react';
import { useParams, Link as RouterLink, useNavigate } from 'react-router-dom';
import { db } from '../firebase';
import { collection, getDocs, query, orderBy, where, limit, doc, setDoc, serverTimestamp, increment } from 'firebase/firestore';
import { MagnifyingGlass, Wrench as ToolsIcon, SquaresFour as CategoryIcon, Star, TrendUp, Lightbulb, Sparkle } from 'phosphor-react';
import ToolItem from '../components/ToolItem';
import { Helmet } from 'react-helmet-async';
import Breadcrumbs from '../components/Breadcrumbs';

export default function SearchPage() {
  const { searchTerm: urlSearchTerm } = useParams();
  const navigate = useNavigate();

  const [searchResults, setSearchResults] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [featuredTools, setFeaturedTools] = useState([]);
  const [popularTools, setPopularTools] = useState([]);
  const [relatedTools, setRelatedTools] = useState([]);

  const decodedSearchTerm = useMemo(() => urlSearchTerm ? decodeURIComponent(urlSearchTerm) : '', [urlSearchTerm]);
  const [currentSearchTermInput, setCurrentSearchTermInput] = useState(decodedSearchTerm);

  useEffect(() => {
    setCurrentSearchTermInput(decodedSearchTerm);
  }, [decodedSearchTerm]);

  // Track search terms in Firestore
  const trackSearchTerm = async (searchTerm, resultCount) => {
    if (!searchTerm || searchTerm.length < 2) return;
    
    try {
      const searchTermDoc = doc(db, 'searchTerms', searchTerm.toLowerCase());
      await setDoc(searchTermDoc, {
        term: searchTerm.toLowerCase(),
        searchCount: increment(1),
        lastSearched: serverTimestamp(),
        resultCount: resultCount,
        createdAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      console.error('Error tracking search term:', error);
    }
  };

  useEffect(() => {
    if (!decodedSearchTerm) {
      setIsLoading(false);
      setSearchResults([]);
      setFeaturedTools([]);
      setPopularTools([]);
      setRelatedTools([]);
      return;
    }

    const fetchSearchResults = async () => {
      setIsLoading(true);
      setSearchResults([]);
      setFeaturedTools([]);
      setPopularTools([]);
      setRelatedTools([]);
      
      try {
        const toolsRef = collection(db, 'tools');
        const searchTermLower = decodedSearchTerm.toLowerCase();

        // Get all approved tools for search
        const q = query(toolsRef, where('status', '==', 'approved'));
        const querySnapshot = await getDocs(q);
        
        const results = [];
        const featured = [];
        
        querySnapshot.forEach((doc) => {
          const tool = { id: doc.id, ...doc.data() };
          let score = 0;
          
          // Split search term into individual words for better matching
          const searchWords = searchTermLower.split(/\s+/).filter(word => word.length > 0);
          
          // Search in name (highest priority)
          if (tool.name) {
            const nameLower = tool.name.toLowerCase();
            // Exact phrase match gets highest score
            if (nameLower.includes(searchTermLower)) score += 5;
            // Individual word matches
            searchWords.forEach(word => {
              if (nameLower.includes(word)) score += 3;
            });
          }
          
          // Search in tagline
          if (tool.tagline) {
            const taglineLower = tool.tagline.toLowerCase();
            // Exact phrase match
            if (taglineLower.includes(searchTermLower)) score += 3;
            // Individual word matches
            searchWords.forEach(word => {
              if (taglineLower.includes(word)) score += 2;
            });
          }
          
          // Search in description
          if (tool.description) {
            const descriptionLower = tool.description.toLowerCase();
            // Exact phrase match
            if (descriptionLower.includes(searchTermLower)) score += 2;
            // Individual word matches
            searchWords.forEach(word => {
              if (descriptionLower.includes(word)) score += 1;
            });
          }
          
          // Search in categories
          if (tool.categories) {
            tool.categories.forEach(category => {
              const categoryLower = category.toLowerCase();
              if (categoryLower.includes(searchTermLower)) score += 3;
              searchWords.forEach(word => {
                if (categoryLower.includes(word)) score += 2;
              });
            });
          }
          
          // Search in tags
          if (tool.tags) {
            tool.tags.forEach(tag => {
              const tagLower = tag.toLowerCase();
              if (tagLower.includes(searchTermLower)) score += 2;
              searchWords.forEach(word => {
                if (tagLower.includes(word)) score += 1;
              });
            });
          }
          
          // Lower threshold - show results even with partial matches
          if (score > 0) {
            results.push({ ...tool, searchScore: score });
          }
          
          if (tool.isFeatured) {
            featured.push(tool);
          }
        });
        
        results.sort((a, b) => {
          if (b.searchScore !== a.searchScore) {
            return b.searchScore - a.searchScore;
          }
          if (a.isFeatured && !b.isFeatured) return -1;
          if (!a.isFeatured && b.isFeatured) return 1;
          if (a.isFeatured && b.isFeatured) {
            return (b.featuredPrice || 0) - (a.featuredPrice || 0);
          }
          return 0;
        });
        setSearchResults(results);
        
        // Track this search term
        trackSearchTerm(decodedSearchTerm, results.length);
        
        featured.sort((a, b) => (b.featuredPrice || 0) - (a.featuredPrice || 0));
        console.log('Featured tools found on SearchPage:', featured.length, featured.map(t => t.name));
        setFeaturedTools(featured);

        // Get tools for "Popular Tools" section, ordered by creation date (like HomePage)
        const popularCandidateQuery = query(
          collection(db, 'tools'),
          where('status', '==', 'approved'), // Still good to ensure only approved tools are candidates
          orderBy('createdAt', 'desc'), 
          limit(50) // Fetch a decent number of recent tools as candidates
        );
        const popularCandidateSnapshot = await getDocs(popularCandidateQuery);
        let popularCandidates = popularCandidateSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        
        // Filter out tools already in search results or featured tools (to avoid duplicates in sidebar)
        popularCandidates = popularCandidates.filter(pc => 
          !results.find(r => r.id === pc.id) && 
          !featured.find(f => f.id === pc.id)
        );

        // Now, sort these candidates by upvotesCount on the client-side
        popularCandidates.sort((a, b) => (b.upvotesCount || 0) - (a.upvotesCount || 0));
        
        setPopularTools(popularCandidates.slice(0, 5)); // Take top 5 for display
        console.log('Popular tools for SearchPage sidebar:', popularCandidates.slice(0,5).map(t=>t.name));

        // Get related tools based on first result's category
        if (results.length > 0 && results[0].categories && results[0].categories.length > 0) {
          const firstResultCategory = results[0].categories[0];
          const relatedQuery = query(
            collection(db, 'tools'), 
            where('status', '==', 'approved'),
            where('categories', 'array-contains', firstResultCategory),
            orderBy('upvotesCount', 'desc'), // Related can still be by upvotes for relevance
            limit(8)
          );
          const relatedSnapshot = await getDocs(relatedQuery);
          const related = relatedSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .filter(t => 
              !results.find(r => r.id === t.id) && 
              !featured.find(f => f.id === t.id) &&
              !popularCandidates.slice(0,5).find(p => p.id === t.id) // Exclude from current popular tools as well
            )
            .slice(0, 6);
          setRelatedTools(related);
          console.log('Related tools for SearchPage sidebar:', related.map(t=>t.name));
        }

      } catch (err) {
        console.error("Error fetching search results:", err);
      }
      setIsLoading(false);
    };

    fetchSearchResults();
  }, [decodedSearchTerm]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (currentSearchTermInput.trim()) {
      navigate(`/search/${encodeURIComponent(currentSearchTermInput.trim())}`);
    }
  };

  const pageTitle = decodedSearchTerm ? `Search results for "${decodedSearchTerm}" | tool/` : 'Search Tools | tool/';
  const metaDescription = decodedSearchTerm 
    ? `Find ${decodedSearchTerm} tools and software. Browse ${searchResults.length} tools related to "${decodedSearchTerm}" with reviews, features, and comparisons.` 
    : 'Search our comprehensive directory of tools, software, and platforms. Find the perfect solution for your needs.';

  const breadcrumbItems = [
    { label: 'Home', path: '/' },
    { label: 'Search' }
  ];
  if (decodedSearchTerm) {
    breadcrumbItems[breadcrumbItems.length - 1].path = '/search'; 
    breadcrumbItems.push({ label: `"${decodedSearchTerm}"` });
  }
  
  if (!decodedSearchTerm && !isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Helmet>
          <title>Search Tools & Software Directory | tool/</title>
          <meta name="description" content="Search our comprehensive directory of 1000+ tools and software. Find AI tools, productivity software, design tools, and more. Free submissions and reviews." />
          <meta name="keywords" content="tool search, software directory, AI tools, productivity tools, design software, developer tools" />
          <meta property="og:title" content="Search Tools & Software Directory | tool/" />
          <meta property="og:description" content="Search our comprehensive directory of 1000+ tools and software. Find the perfect tool for your needs." />
          <meta property="og:type" content="website" />
          <meta name="twitter:card" content="summary_large_image" />
          <meta name="robots" content="index, follow" />
          <link rel="canonical" href="https://toolslash.com/search" />
        </Helmet>
        <Breadcrumbs items={breadcrumbItems} />

        <div className="text-center mb-16 mt-8">
          <MagnifyingGlass className="w-16 h-16 text-lime-400 mx-auto mb-8" weight="bold" />
          <h1 className="text-4xl font-bold text-stone-100 mb-4 tracking-tight">Search Our Tools Directory</h1>
          <p className="text-base text-stone-400 mb-8 max-w-2xl mx-auto leading-relaxed">
            Find exactly what you need from our curated collection of tools and software.
          </p>

          <form onSubmit={handleSearchSubmit} className="max-w-lg mx-auto">
            <div className="relative border-2 border-stone-800 focus-within:border-lime-400 transition-colors">
              <MagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
              <input
                type="search"
                value={currentSearchTermInput}
                onChange={(e) => setCurrentSearchTermInput(e.target.value)}
                placeholder="e.g., AI writer, project management, design tools..."
                className="w-full pl-12 pr-4 py-4 bg-stone-900 border-0 text-stone-200 placeholder-stone-600 focus:outline-none text-sm"
              />
            </div>
          </form>
        </div>

        {/* Popular Search Suggestions */}
        <div className="border-2 border-stone-800 p-6 mb-8">
          <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-4">Popular Searches</h2>
          <div className="flex flex-wrap gap-2">
            {['AI tools', 'Project management', 'Design software', 'Analytics', 'Marketing automation', 'Code editors'].map((term) => (
              <RouterLink
                key={term}
                to={`/search/${encodeURIComponent(term)}`}
                className="px-3 py-2 border border-stone-800 hover:border-lime-400 bg-stone-900 text-stone-300 hover:text-lime-400 text-xs transition-colors"
              >
                {term}
              </RouterLink>
            ))}
          </div>
        </div>

        {/* Tool Categories */}
        <div className="grid md:grid-cols-2 gap-6 mb-12">
          <div className="border-2 border-stone-800 p-8">
            <CategoryIcon className="w-8 h-8 text-lime-400 mb-4" weight="bold" />
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">Browse by Category</h3>
            <p className="text-stone-500 mb-6 text-sm">Explore tools organized by categories like AI, productivity, design, and development.</p>
            <RouterLink
              to="/browse"
              className="text-lime-400 hover:text-lime-300 font-medium text-xs uppercase tracking-wider inline-flex items-center"
            >
              View Categories →
            </RouterLink>
          </div>

          <div className="border-2 border-stone-800 p-8">
            <Star className="w-8 h-8 text-lime-400 mb-4" weight="fill" />
            <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">Featured Tools</h3>
            <p className="text-stone-500 mb-6 text-sm">Discover handpicked tools that stand out in their categories.</p>
            <RouterLink
              to="/browse?featured=true"
              className="text-lime-400 hover:text-lime-300 font-medium text-xs uppercase tracking-wider inline-flex items-center"
            >
              View Featured →
            </RouterLink>
          </div>
        </div>

        {/* SEO Content */}
        <div className="border-t-2 border-stone-800 pt-12">
          <h2 className="text-2xl font-bold text-stone-100 mb-6 tracking-tight">Find the Perfect Tool for Your Needs</h2>
          <p className="text-stone-400 mb-8 leading-relaxed">
            Our comprehensive directory features over 1,000 carefully curated tools and software solutions.
            Whether you're looking for AI-powered applications, productivity software, design tools, or development utilities,
            you'll find detailed reviews, feature comparisons, and user ratings to help you make informed decisions.
          </p>

          <div className="grid md:grid-cols-3 gap-6 mt-10">
            <div className="text-center border border-stone-800 p-6">
              <ToolsIcon className="w-12 h-12 text-lime-400 mx-auto mb-4" weight="bold" />
              <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">1000+ Tools</h3>
              <p className="text-stone-500 text-sm">Comprehensive collection of software and tools</p>
            </div>
            <div className="text-center border border-stone-800 p-6">
              <TrendUp className="w-12 h-12 text-lime-400 mx-auto mb-4" weight="bold" />
              <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Daily Updates</h3>
              <p className="text-stone-500 text-sm">Fresh content and new tool discoveries</p>
            </div>
            <div className="text-center border border-stone-800 p-6">
              <Lightbulb className="w-12 h-12 text-lime-400 mx-auto mb-4" weight="bold" />
              <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Expert Reviews</h3>
              <p className="text-stone-500 text-sm">Detailed analysis and comparisons</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Generate JSON-LD SearchResultsPage schema
  const generateSearchResultsSchema = () => {
    if (searchResults.length === 0) return null;

    return {
      "@context": "https://schema.org",
      "@type": "SearchResultsPage",
      "name": pageTitle,
      "description": metaDescription,
      "url": `https://toolslash.com/search/${encodeURIComponent(decodedSearchTerm)}`,
      "mainEntity": {
        "@type": "ItemList",
        "numberOfItems": searchResults.length,
        "itemListElement": searchResults.slice(0, 20).map((tool, index) => ({
          "@type": "ListItem",
          "position": index + 1,
          "item": {
            "@type": "SoftwareApplication",
            "name": tool.name,
            "description": tool.tagline || tool.description,
            "url": `https://toolslash.com/tool/${tool.slug}`,
            "applicationCategory": tool.categories?.[0] || "Software",
            "image": tool.logoUrl || tool.screenshotUrl || "https://toolslash.com/logo.png"
          }
        }))
      }
    };
  };

  const searchSchema = generateSearchResultsSchema();

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={metaDescription} />
        <meta name="keywords" content={`${decodedSearchTerm}, tools, software, directory, reviews, ${searchResults.slice(0, 5).map(tool => tool.name).join(', ')}`} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href={`https://toolslash.com/search/${encodeURIComponent(decodedSearchTerm)}`} />
        {/* JSON-LD Structured Data for Search Results */}
        {searchSchema && (
          <script type="application/ld+json">
            {JSON.stringify(searchSchema)}
          </script>
        )}
      </Helmet>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <Breadcrumbs items={breadcrumbItems} />

        <header className="mb-12 pb-8 border-b border-stone-800">
          <div className="flex items-start gap-6 mb-6">
            <div className="w-1 h-16 bg-lime-400"></div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold tracking-tight text-stone-100 sm:text-4xl mb-3">
                Search Results for: <span className="text-lime-400">"{decodedSearchTerm}"</span>
              </h1>

              <p className="text-sm text-stone-500 uppercase tracking-wider">
                {searchResults.length > 0
                  ? `Found ${searchResults.length} tools`
                  : `No tools found`
                }
              </p>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="max-w-xl ml-7">
            <div className="relative border-2 border-stone-800 focus-within:border-lime-400 transition-colors">
              <MagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-500" />
              <input
                type="search"
                value={currentSearchTermInput}
                onChange={(e) => setCurrentSearchTermInput(e.target.value)}
                placeholder="Try different keywords..."
                className="w-full pl-12 pr-4 py-4 bg-stone-900 border-0 text-stone-200 placeholder-stone-600 focus:outline-none text-sm"
              />
            </div>
          </form>
        </header>

        {isLoading ? (
          <div className="text-center py-20">
            <div className="w-8 h-8 border-2 border-stone-800 border-t-lime-400 animate-spin mx-auto mb-4"></div>
            <p className="text-stone-500 text-xs uppercase tracking-wider">Searching for "{decodedSearchTerm}"...</p>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8">
            {/* Main Search Results - Left */}
            <div className="lg:col-span-8">
              {searchResults.length > 0 ? (
                <div className="border-2 border-stone-800">
                  {searchResults.map((tool, index) => (
                    <div key={tool.id} className={index < searchResults.length - 1 ? "border-b border-stone-800" : ""}>
                      <ToolItem tool={tool} variant="compact" featured={tool.isFeatured} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-20 border-2 border-stone-800 bg-stone-900/50">
                  <MagnifyingGlass className="w-16 h-16 text-stone-700 mx-auto mb-6" weight="bold" />
                  <h2 className="text-xl font-semibold text-stone-100 mb-3 tracking-tight">
                    No results found
                  </h2>
                  <p className="text-stone-500 mb-8 max-w-md mx-auto text-sm">
                    Try different keywords or browse our categories.
                  </p>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <RouterLink
                      to="/browse"
                      className="inline-flex items-center gap-2 bg-lime-400 hover:bg-lime-500 text-black px-6 py-3 text-xs font-bold transition-colors"
                    >
                      <CategoryIcon className="w-4 h-4" weight="bold" />
                      BROWSE ALL TOOLS
                    </RouterLink>
                    <RouterLink
                      to="/submit"
                      className="inline-flex items-center gap-2 border-2 border-stone-800 hover:border-lime-400 bg-stone-900 text-stone-300 hover:text-lime-400 px-6 py-3 text-xs font-bold transition-colors"
                    >
                      <ToolsIcon className="w-4 h-4" weight="bold" />
                      SUBMIT TOOL
                    </RouterLink>
                  </div>
                </div>
              )}

              {/* Related Tools Section */}
              {relatedTools.length > 0 && (
                <div className="mt-12 pt-12 border-t-2 border-stone-800">
                  <h2 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-6 flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-lime-400" weight="bold" />
                    Related Tools
                  </h2>
                  <div className="border-2 border-stone-800">
                    {relatedTools.map((tool, index) => (
                      <div key={tool.id} className={index < relatedTools.length - 1 ? "border-b border-stone-800" : ""}>
                        <ToolItem tool={tool} variant="compact" featured={tool.isFeatured} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Featured & Popular Tools - Right Sidebar */}
            <aside className="lg:col-span-4 space-y-8 lg:sticky lg:top-24 self-start">
              {/* Featured Tools */}
              {featuredTools.length > 0 && (
                <div className="border-2 border-stone-800">
                  <div className="bg-stone-900 border-b border-stone-800 px-4 py-3">
                    <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider flex items-center gap-2">
                      <Star className="w-4 h-4 text-lime-400" weight="fill" />
                      Featured
                    </h3>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-stone-600 mb-4">
                      Premium tools with enhanced visibility and priority placement.
                    </p>
                    <div className="space-y-0 border border-stone-800">
                      {featuredTools.slice(0, 4).map((tool, index, array) => (
                        <div key={tool.id} className={index < array.length - 1 ? "border-b border-stone-800" : ""}>
                          <ToolItem tool={tool} variant="compact" featured={true} />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Popular Tools */}
              {popularTools.length > 0 && (
                <div className="border-2 border-stone-800">
                  <div className="bg-stone-900 border-b border-stone-800 px-4 py-3">
                    <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider flex items-center gap-2">
                      <TrendUp className="w-4 h-4 text-lime-400" weight="bold" />
                      Popular
                    </h3>
                  </div>
                  <div className="p-4">
                    <p className="text-xs text-stone-600 mb-4">
                      Community favorites based on user feedback and popularity.
                    </p>
                    <div className="space-y-2">
                      {popularTools.slice(0, 5).map(tool => (
                        <div key={tool.id} className="border border-stone-800 hover:border-lime-400 transition-colors">
                          <RouterLink to={`/tool/${tool.slug}`} className="block p-3">
                            <div className="flex items-center gap-3">
                              {tool.logoUrl ? (
                                <img src={tool.logoUrl} alt={`${tool.name} logo`} className="w-10 h-10 object-contain flex-shrink-0 border border-stone-800" />
                              ) : (
                                <div className="w-10 h-10 bg-stone-900 border border-stone-800 flex items-center justify-center text-lime-400 font-bold text-sm flex-shrink-0">
                                  {tool.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <h4 className="text-sm font-semibold text-stone-100 truncate">{tool.name}</h4>
                                  <Sparkle className="w-3 h-3 text-lime-400 flex-shrink-0" weight="fill" />
                                </div>
                                <p className="text-xs text-stone-500 truncate">{tool.tagline}</p>
                              </div>
                            </div>
                          </RouterLink>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* CTA Section */}
              <div className="border-2 border-stone-800 p-6 text-center bg-stone-900/50">
                <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-3">Can't Find What You Need?</h3>
                <p className="text-sm text-stone-600 mb-6">
                  Submit your tool to help others discover it.
                </p>
                <RouterLink
                  to="/submit"
                  className="block w-full bg-lime-400 hover:bg-lime-500 text-black px-6 py-3 text-xs font-bold transition-colors"
                >
                  SUBMIT A TOOL
                </RouterLink>
              </div>
            </aside>
          </div>
        )}
      </main>
    </>
  );
} 
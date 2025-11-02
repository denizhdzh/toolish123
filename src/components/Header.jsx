import { useState, useEffect } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { Star, MagnifyingGlass, List, Newspaper, Briefcase } from 'phosphor-react';
import FeaturedModal from './FeaturedModal';

export default function Header() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFeaturedModal, setShowFeaturedModal] = useState(false);
  const location = useLocation();

  // Check for featured query parameter and open modal
  useEffect(() => {
    if (searchParams.get('featured') === 'true') {
      setShowFeaturedModal(true);
      // Remove the query parameter from URL after opening modal
      setSearchParams({});
    }
  }, [searchParams, setSearchParams]);

  const isActive = (path) => location.pathname === path;

  return (
    <>
      <header className="border-b border-stone-800 bg-stone-900/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-8 h-8 border border-stone-800 bg-stone-900 flex items-center justify-center">
                <span className="text-lime-400 font-bold text-lg">/</span>
              </div>
              <span className="text-lg font-bold text-stone-100 tracking-tight">
                ToolSlash
              </span>
            </Link>

            {/* Navigation */}
            <nav className="flex items-center gap-1">
              <Link
                to="/"
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  isActive('/')
                    ? 'text-stone-100 border-lime-400'
                    : 'text-stone-400 hover:text-stone-200 border-transparent hover:border-stone-700'
                }`}
              >
                Home
              </Link>
              <Link
                to="/browse"
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  isActive('/browse') || location.pathname.startsWith('/browse/')
                    ? 'text-stone-100 border-lime-400'
                    : 'text-stone-400 hover:text-stone-200 border-transparent hover:border-stone-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <List className="w-4 h-4" weight="bold" />
                  Browse
                </span>
              </Link>
              <Link
                to="/search"
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  isActive('/search') || location.pathname.startsWith('/search/')
                    ? 'text-stone-100 border-lime-400'
                    : 'text-stone-400 hover:text-stone-200 border-transparent hover:border-stone-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <MagnifyingGlass className="w-4 h-4" weight="bold" />
                  Search
                </span>
              </Link>
              <Link
                to="/tech-news"
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  isActive('/tech-news') || isActive('/news')
                    ? 'text-stone-100 border-lime-400'
                    : 'text-stone-400 hover:text-stone-200 border-transparent hover:border-stone-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Newspaper className="w-4 h-4" weight="bold" />
                  News
                </span>
              </Link>
              <Link
                to="/remote-jobs"
                className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
                  isActive('/remote-jobs') || isActive('/jobs') || location.pathname.startsWith('/remote-jobs/')
                    ? 'text-stone-100 border-lime-400'
                    : 'text-stone-400 hover:text-stone-200 border-transparent hover:border-stone-700'
                }`}
              >
                <span className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4" weight="bold" />
                  Jobs
                </span>
              </Link>

              {/* Divider */}
              <div className="w-px h-6 bg-stone-800 mx-2" />

              {/* CTA Buttons */}
              <button
                onClick={() => setShowFeaturedModal(true)}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium bg-lime-950 border border-lime-800 text-lime-400 hover:bg-lime-900 transition-colors rounded-none"
              >
                <Star className="w-4 h-4" weight="bold" />
                Featured
              </button>
              <Link
                to="/submit-tool"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-stone-100 hover:bg-white text-stone-900 transition-colors rounded-none border border-stone-800"
              >
                Submit Tool
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <FeaturedModal
        isOpen={showFeaturedModal}
        onClose={() => setShowFeaturedModal(false)}
      />
    </>
  );
} 
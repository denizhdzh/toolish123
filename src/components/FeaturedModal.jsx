import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Star, X, CreditCard, MagnifyingGlass } from 'phosphor-react';
import { db, functions } from '../firebase';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { loadStripe } from '@stripe/stripe-js';

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

export default function FeaturedModal({ isOpen, onClose }) {
  const [featuredPrice, setFeaturedPrice] = useState(19);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [selectedTool, setSelectedTool] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [tools, setTools] = useState([]);
  const [isLoadingTools, setIsLoadingTools] = useState(false);

  const fetchTools = async () => {
    setIsLoadingTools(true);
    try {
      const toolsQuery = query(
        collection(db, 'tools'),
        orderBy("createdAt", "desc"),
        limit(100)
      );
      const snapshot = await getDocs(toolsQuery);
      const toolsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Show only non-featured tools
      setTools(toolsList.filter(tool => !tool.isFeatured));
    } catch (error) {
      console.error("Error fetching tools: ", error);
    } finally {
      setIsLoadingTools(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchTools();
    }
  }, [isOpen]);

  const handleFeaturedPayment = async () => {
    if (!selectedTool) {
      alert('Please select a tool to feature');
      return;
    }

    setIsProcessingPayment(true);
    
    try {
      console.log('Calling createCheckoutSession with:', {
        toolId: selectedTool.id,
        amount: featuredPrice,
      });
      
      const createCheckoutSession = httpsCallable(functions, 'createCheckoutSession');
      const result = await createCheckoutSession({
        toolId: selectedTool.id,
        amount: featuredPrice,
      });

      console.log('Firebase function result:', result);
      console.log('Data from result:', result.data);
      console.log('SessionId from data:', result.data?.sessionId);

      if (!result.data?.sessionId) {
        throw new Error('No session ID received from Firebase function');
      }

      const stripe = await stripePromise;
      console.log('Stripe instance:', stripe);
      console.log('About to redirect with sessionId:', result.data.sessionId);
      
      const { error } = await stripe.redirectToCheckout({ sessionId: result.data.sessionId });

      if (error) {
        console.error("Stripe checkout error:", error);
        alert(`Payment error: ${error.message}`);
      }
    } catch (error) {
      console.error('Error calling Firebase function or redirecting to Stripe:', error);
      console.error('Error details:', {
        message: error.message,
        code: error.code,
        details: error.details
      });
      alert(`Error: ${error.message || 'Could not initiate payment.'}`);
    } finally {
      setIsProcessingPayment(false);
    }
  };


  const filteredTools = tools.filter(tool => 
    tool.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    tool.tagline?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-stone-900 max-w-4xl w-full relative border-2 border-stone-800 max-h-[90vh] overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 text-stone-500 hover:text-lime-400 z-10 p-1 transition-colors"
        >
          <X className="w-5 h-5" weight="bold" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-2 h-full">
          {/* Left Side - Tool Selection */}
          <div className="p-8 border-r border-stone-800">
            <div className="mb-8 pb-6 border-b border-stone-800">
              <div className="flex items-start gap-4 mb-3">
                <div className="w-1 h-16 bg-lime-400"></div>
                <div>
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Select Tool</h3>
                  <p className="text-stone-500 text-sm">Choose which tool to feature</p>
                </div>
              </div>
            </div>

            <div className="relative mb-6">
              <div className="border-2 border-stone-800 focus-within:border-lime-400 transition-colors">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-4 bg-stone-950 border-0 text-stone-100 text-sm focus:outline-none placeholder-stone-600"
                  placeholder="Search your tools..."
                />
                <MagnifyingGlass className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-stone-600" />
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto border-2 border-stone-800">
              {isLoadingTools ? (
                <div className="text-center py-16 bg-stone-950">
                  <div className="w-6 h-6 border-2 border-stone-800 border-t-lime-400 animate-spin mx-auto mb-4"></div>
                  <p className="text-stone-600 text-xs uppercase tracking-wider">Loading tools...</p>
                </div>
              ) : filteredTools.length > 0 ? (
                <div>
                  {filteredTools.map((tool, index) => (
                    <div
                      key={tool.id}
                      onClick={() => setSelectedTool(tool)}
                      className={`p-4 cursor-pointer transition-all ${
                        index < filteredTools.length - 1 ? 'border-b border-stone-800' : ''
                      } ${
                        selectedTool?.id === tool.id
                          ? 'bg-lime-400/10 border-l-4 border-l-lime-400'
                          : 'bg-stone-950 hover:bg-stone-900'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-stone-900 border border-stone-800 flex items-center justify-center flex-shrink-0 overflow-hidden">
                          {tool.logoUrl ? (
                            <img src={tool.logoUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-6 h-6 bg-stone-800"></div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h5 className="font-medium text-stone-100 truncate text-sm">{tool.name}</h5>
                          <p className="text-xs text-stone-600 truncate mt-1">{tool.tagline}</p>
                        </div>
                        {selectedTool?.id === tool.id && (
                          <div className="w-2 h-2 bg-lime-400"></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 text-stone-500 bg-stone-950">
                  <p className="text-xs uppercase tracking-wider text-stone-600 mb-3">No tools found</p>
                  <Link to="/submit-tool" className="text-xs text-lime-400 hover:text-lime-300 font-medium uppercase tracking-wider">
                    Submit a tool first →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right Side - Pricing & Payment */}
          <div className="p-8 bg-stone-950">
            <div className="mb-8 pb-6 border-b border-stone-800">
              <div className="flex items-start gap-4 mb-3">
                <Star className="w-5 h-5 text-lime-400 mt-0.5" weight="fill" />
                <div>
                  <h3 className="text-xs font-semibold text-stone-400 uppercase tracking-wider mb-2">Get Featured</h3>
                  <p className="text-stone-500 text-sm">Boost visibility for one year</p>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <div className="bg-stone-900 border-2 border-stone-800 p-8">
                <div className="text-center mb-8">
                  <div className="text-6xl font-bold text-lime-400 mb-3 tracking-tight">${featuredPrice}</div>
                  <div className="h-px bg-stone-800 mb-4"></div>
                  <p className="text-stone-600 text-xs uppercase tracking-widest font-semibold">Investment Amount</p>
                </div>

                <div className="relative h-2 bg-stone-800 mb-1">
                  <input
                    type="range"
                    min="19"
                    max="1000"
                    value={featuredPrice}
                    onChange={(e) => setFeaturedPrice(parseInt(e.target.value))}
                    className="absolute inset-0 w-full h-full appearance-none cursor-pointer bg-transparent"
                    style={{
                      background: `linear-gradient(to right, #84cc16 0%, #84cc16 ${((featuredPrice - 19) / (1000 - 19)) * 100}%, #292524 ${((featuredPrice - 19) / (1000 - 19)) * 100}%, #292524 100%)`
                    }}
                  />
                </div>

                <div className="flex justify-between text-xs text-stone-700 mt-3 font-semibold tracking-wider">
                  <span>$19</span>
                  <span>$1000</span>
                </div>
              </div>
            </div>

            <div className="mb-8">
              <div className="border-l-2 border-lime-400 bg-stone-900 p-5">
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 bg-lime-400 mt-1.5 flex-shrink-0"></div>
                    <span className="text-sm text-stone-400">Priority placement in all listings</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 bg-lime-400 mt-1.5 flex-shrink-0"></div>
                    <span className="text-sm text-stone-400">Featured badge and enhanced visibility</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 bg-lime-400 mt-1.5 flex-shrink-0"></div>
                    <span className="text-sm text-stone-400">365 days active period</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleFeaturedPayment}
              disabled={isProcessingPayment || !selectedTool}
              className="w-full flex items-center justify-center gap-3 bg-lime-400 hover:bg-lime-500 text-black px-8 py-5 font-bold text-sm tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed border-2 border-lime-400"
            >
              {isProcessingPayment ? (
                <>
                  <div className="w-5 h-5 border-2 border-black/30 border-t-black animate-spin"></div>
                  PROCESSING
                </>
              ) : (
                <>
                  <CreditCard className="w-5 h-5" weight="bold" />
                  PAY ${featuredPrice}
                </>
              )}
            </button>

            {!selectedTool && (
              <p className="text-xs text-stone-700 text-center mt-5 uppercase tracking-widest font-semibold">Select a tool first</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
} 
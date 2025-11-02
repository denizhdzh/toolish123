import { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { functions } from '../firebase';
import { httpsCallable } from 'firebase/functions';
import { CheckCircle, XCircle, ArrowRight, ArrowLeft, Info, X, Sparkle, Image } from 'phosphor-react';
import { useNavigate } from 'react-router-dom';

const initialFormData = {
  // Step 1: Just URL
  websiteUrl: '',
  submitterEmail: '',

  // Step 2: AI fetches these (user can edit)
  name: '',
  logoUrl: '',
  tagline: '',
  shortDescription: '',
  longDescription: '', // User writes this manually

  // Step 3: Categorization
  categories: [],
  tags: [],
  platforms: [],
  pricingModel: '',
  pricingDetails: '',

  // Step 4: Additional Info
  features: [],
  useCases: [],
  integrations: [],
  targetAudience: []
};

export default function SubmitToolPageNew() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState(initialFormData);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [submitStatus, setSubmitStatus] = useState({ message: '', type: '' });
  const [isDarkMode, setIsDarkMode] = useState(true);
  const [tagInput, setTagInput] = useState('');

  // Detect system theme preference
  useEffect(() => {
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDarkMode(darkModeQuery.matches);

    const handler = (e) => setIsDarkMode(e.matches);
    darkModeQuery.addEventListener('change', handler);
    return () => darkModeQuery.removeEventListener('change', handler);
  }, []);

  const categoryOptions = [
    'AI & Machine Learning', 'Productivity', 'Design', 'Development', 'Marketing',
    'Analytics', 'Communication', 'Project Management', 'Finance', 'E-commerce',
    'Education', 'Health', 'Entertainment', 'Security', 'Social Media',
    'Content Creation', 'Customer Support', 'Utilities'
  ];

  const platformOptions = [
    'Web', 'iOS', 'Android', 'Windows', 'macOS', 'Linux', 'API', 'Browser Extension'
  ];

  const pricingOptions = [
    'Free', 'Freemium', 'Paid', 'One-time Purchase', 'Subscription', 'Usage-based', 'Contact for Pricing'
  ];

  const steps = [
    { number: 1, title: 'Website URL', desc: 'Just paste the URL' },
    { number: 2, title: 'AI Analysis', desc: 'Review & edit details' },
    { number: 3, title: 'Categorization', desc: 'Categories & pricing' },
    { number: 4, title: 'Extra Details', desc: 'Features & use cases' }
  ];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleMultiSelectChange = (name, selectedOption) => {
    setFormData(prev => ({
      ...prev,
      [name]: prev[name].includes(selectedOption)
        ? prev[name].filter(item => item !== selectedOption)
        : [...prev[name], selectedOption]
    }));
  };

  const handleArrayInputChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value.split(',').map(item => item.trim()).filter(Boolean)
    }));
  };

  // Better tag handling with chips
  const handleAddTag = (e, fieldName) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const value = tagInput.trim();
      if (value && !formData[fieldName].includes(value)) {
        setFormData(prev => ({
          ...prev,
          [fieldName]: [...prev[fieldName], value]
        }));
        setTagInput('');
      }
    }
  };

  const handleRemoveTag = (fieldName, tagToRemove) => {
    setFormData(prev => ({
      ...prev,
      [fieldName]: prev[fieldName].filter(tag => tag !== tagToRemove)
    }));
  };

  // Step 1: AI Analysis - fetch everything from URL
  const handleAIAnalysis = async () => {
    if (!formData.websiteUrl) {
      setSubmitStatus({
        message: 'Please provide a website URL',
        type: 'error'
      });
      return;
    }

    setIsAnalyzing(true);
    setSubmitStatus({ message: 'Analyzing website and fetching details...', type: 'info' });

    try {
      const analyzeWebsite = httpsCallable(functions, 'analyzeToolWebsite');
      const result = await analyzeWebsite({
        websiteUrl: formData.websiteUrl
      });

      if (result.data && result.data.success) {
        const analysis = result.data.analysis;
        setFormData(prev => ({
          ...prev,
          name: analysis.name || '', // AI fetches name
          logoUrl: analysis.logoUrl || '', // AI fetches logo
          tagline: analysis.tagline || '',
          shortDescription: analysis.shortDescription || '',
          // longDescription user writes manually
          // AI can suggest categories too
          categories: analysis.suggestedCategories || prev.categories,
          tags: analysis.suggestedTags || prev.tags,
          features: analysis.suggestedFeatures || prev.features
        }));

        setSubmitStatus({
          message: 'Analysis complete! Review and edit if needed.',
          type: 'success'
        });
        setCurrentStep(2);
      } else {
        throw new Error('Analysis failed');
      }
    } catch (error) {
      console.error('AI Analysis error:', error);
      setSubmitStatus({
        message: 'Analysis failed. You can fill manually.',
        type: 'error'
      });
      // Allow user to proceed manually
      setCurrentStep(2);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Final submission
  const handleFinalSubmit = async () => {
    if (formData.categories.length === 0) {
      setSubmitStatus({
        message: 'Please select at least one category',
        type: 'error'
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus({ message: 'Submitting your tool...', type: 'info' });

    try {
      const submitToolBackend = httpsCallable(functions, 'submitToolBackend');
      const result = await submitToolBackend(formData);

      if (result.data && result.data.success) {
        setSubmitStatus({
          message: 'Tool submitted successfully! Redirecting...',
          type: 'success'
        });

        setTimeout(() => {
          if (result.data.toolSlug) {
            navigate(`/tool/${result.data.toolSlug}`);
          } else {
            navigate('/');
          }
        }, 2000);
      } else {
        throw new Error(result.data.message || 'Submission failed');
      }
    } catch (error) {
      console.error('Submission error:', error);
      setSubmitStatus({
        message: `Error: ${error.message}`,
        type: 'error'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => {
    if (currentStep === 1) {
      handleAIAnalysis();
    } else if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const prevStep = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const canProceed = () => {
    if (currentStep === 1) {
      return formData.websiteUrl;
    }
    if (currentStep === 2) {
      return formData.name && formData.tagline;
    }
    if (currentStep === 3) {
      return formData.categories.length > 0;
    }
    return true;
  };

  return (
    <>
      <Helmet>
        <title>Submit Your Tool - Free Software Directory Listing | tool/</title>
        <meta name="description" content="Submit your tool or software to tool/ directory for free. AI-powered analysis and optimization. Reach thousands of users." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://toolslash.com/submit-tool" />
      </Helmet>

      <div className="min-h-screen bg-stone-900 py-12">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">

          {/* Header */}
          <div className="text-center mb-12">
            <h1 className="text-4xl font-bold text-stone-100 mb-4 tracking-tight">
              Submit Your Tool
            </h1>
            <p className="text-lg text-stone-400 max-w-2xl mx-auto">
              Our AI will analyze your website and generate optimized content.
              Free submission with optional featured placement.
            </p>
          </div>

          {/* Progress Steps */}
          <div className="mb-12">
            <div className="flex items-center justify-between">
              {steps.map((step, index) => (
                <div key={step.number} className="flex-1">
                  <div className="flex items-center">
                    <div className="flex flex-col items-center flex-1">
                      <div
                        className={`w-10 h-10 border-2 flex items-center justify-center text-sm font-bold transition-colors ${
                          currentStep >= step.number
                            ? 'border-lime-400 bg-lime-950 text-lime-400'
                            : 'border-stone-800 bg-stone-900 text-stone-500'
                        }`}
                      >
                        {step.number}
                      </div>
                      <div className="mt-2 text-center">
                        <div className={`text-xs font-medium ${
                          currentStep >= step.number ? 'text-stone-200' : 'text-stone-600'
                        }`}>
                          {step.title}
                        </div>
                        <div className="text-xs text-stone-600 mt-0.5">
                          {step.desc}
                        </div>
                      </div>
                    </div>
                    {index < steps.length - 1 && (
                      <div className={`h-px flex-1 mx-2 transition-colors ${
                        currentStep > step.number ? 'bg-lime-800' : 'bg-stone-800'
                      }`} />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Status Message */}
          {submitStatus.message && (
            <div className={`mb-8 p-4 border flex items-start gap-3 ${
              submitStatus.type === 'success'
                ? 'bg-lime-950/50 border-lime-800 text-lime-200'
                : submitStatus.type === 'error'
                ? 'bg-red-950/50 border-red-800 text-red-200'
                : 'bg-blue-950/50 border-blue-800 text-blue-200'
            }`}>
              {submitStatus.type === 'success' ? (
                <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" weight="bold" />
              ) : submitStatus.type === 'error' ? (
                <XCircle className="w-5 h-5 flex-shrink-0 mt-0.5" weight="bold" />
              ) : (
                <Info className="w-5 h-5 flex-shrink-0 mt-0.5" weight="bold" />
              )}
              <span>{submitStatus.message}</span>
            </div>
          )}

          {/* Form Content */}
          <div className="border border-stone-800 bg-stone-900/50">
            {/* Step 1: Just URL */}
            {currentStep === 1 && (
              <div className="p-8 space-y-6">
                <div className="text-center">
                  <Sparkle className="w-12 h-12 text-lime-400 mx-auto mb-4" weight="duotone" />
                  <h2 className="text-2xl font-bold text-stone-100 mb-2">Let AI Do the Work</h2>
                  <p className="text-sm text-stone-400 max-w-md mx-auto">
                    Just paste your website URL. Our AI will automatically fetch your tool's name, logo, description, and other details.
                  </p>
                </div>

                <div className="space-y-4 max-w-xl mx-auto">
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Website URL <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="url"
                      name="websiteUrl"
                      value={formData.websiteUrl}
                      onChange={handleInputChange}
                      placeholder="https://your-tool.com"
                      className="w-full px-4 py-4 text-lg bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                      autoFocus
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Your Email <span className="text-stone-500">(optional)</span>
                    </label>
                    <input
                      type="email"
                      name="submitterEmail"
                      value={formData.submitterEmail}
                      onChange={handleInputChange}
                      placeholder="your@email.com"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                    <p className="text-xs text-stone-500 mt-1">
                      Get notified when your tool is approved
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: AI Generated Content */}
            {currentStep === 2 && (
              <div className="p-8 space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-stone-100 mb-2">Review Details</h2>
                  <p className="text-sm text-stone-400">
                    AI has fetched these details. Review and edit as needed.
                  </p>
                </div>

                <div className="space-y-4">
                  {/* Logo Preview */}
                  {formData.logoUrl && (
                    <div>
                      <label className="block text-sm font-medium text-stone-300 mb-2">
                        Logo
                      </label>
                      <div className="flex items-center gap-4">
                        <img
                          src={formData.logoUrl}
                          alt="Tool logo"
                          className="w-16 h-16 object-contain bg-white p-2 border border-stone-700"
                        />
                        <span className="text-xs text-stone-500">Fetched from website</span>
                      </div>
                    </div>
                  )}

                  {/* Name */}
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Tool Name <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="Tool name"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Tagline */}
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Tagline <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      name="tagline"
                      value={formData.tagline}
                      onChange={handleInputChange}
                      placeholder="A short, catchy description"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>

                  {/* Short Description */}
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Short Description <span className="text-stone-500">(for SEO)</span>
                    </label>
                    <textarea
                      name="shortDescription"
                      value={formData.shortDescription}
                      onChange={handleInputChange}
                      rows={3}
                      placeholder="160 characters max - appears in search results"
                      maxLength={160}
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors resize-none"
                    />
                    <p className="text-xs text-stone-500 mt-1">
                      {formData.shortDescription.length}/160 characters
                    </p>
                  </div>

                  {/* Long Description - USER WRITES */}
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Long Description <span className="text-stone-500">(write your own)</span>
                    </label>
                    <textarea
                      name="longDescription"
                      value={formData.longDescription}
                      onChange={handleInputChange}
                      rows={6}
                      placeholder="Write a detailed description about your tool, its features, benefits, and what makes it unique..."
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors resize-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Categorization */}
            {currentStep === 3 && (
              <div className="p-8 space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-stone-100 mb-2">Categorization</h2>
                  <p className="text-sm text-stone-400">
                    Help users find your tool by selecting relevant categories.
                  </p>
                </div>

                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-3">
                      Categories <span className="text-red-400">*</span>
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                      {categoryOptions.map((option) => (
                        <label
                          key={option}
                          className={`flex items-center gap-2 cursor-pointer p-3 border transition-colors ${
                            formData.categories.includes(option)
                              ? 'border-lime-800 bg-lime-950/30 text-lime-400'
                              : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={formData.categories.includes(option)}
                            onChange={() => handleMultiSelectChange('categories', option)}
                            className="sr-only"
                          />
                          <div className={`w-4 h-4 border flex items-center justify-center ${
                            formData.categories.includes(option)
                              ? 'border-lime-400 bg-lime-400'
                              : 'border-stone-700'
                          }`}>
                            {formData.categories.includes(option) && (
                              <CheckCircle className="w-3 h-3 text-stone-900" weight="bold" />
                            )}
                          </div>
                          <span className="text-sm">{option}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-3">
                      Platforms
                    </label>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {platformOptions.map((option) => (
                        <label
                          key={option}
                          className={`flex items-center gap-2 cursor-pointer p-3 border transition-colors ${
                            formData.platforms.includes(option)
                              ? 'border-lime-800 bg-lime-950/30 text-lime-400'
                              : 'border-stone-800 bg-stone-900 text-stone-300 hover:border-stone-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={formData.platforms.includes(option)}
                            onChange={() => handleMultiSelectChange('platforms', option)}
                            className="sr-only"
                          />
                          <span className="text-sm">{option}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-stone-300 mb-2">
                        Pricing Model
                      </label>
                      <select
                        name="pricingModel"
                        value={formData.pricingModel}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 focus:border-lime-400 focus:outline-none transition-colors"
                      >
                        <option value="">Select pricing</option>
                        {pricingOptions.map(opt => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-stone-300 mb-2">
                        Pricing Details <span className="text-stone-500">(optional)</span>
                      </label>
                      <input
                        type="text"
                        name="pricingDetails"
                        value={formData.pricingDetails}
                        onChange={handleInputChange}
                        placeholder="e.g., $10/month"
                        className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Tags <span className="text-stone-500">(press Enter or comma to add)</span>
                    </label>
                    {formData.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {formData.tags.map((tag, index) => (
                          <span
                            key={index}
                            className="inline-flex items-center gap-1 px-3 py-1 bg-lime-950/30 border border-lime-800 text-lime-400 text-sm"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() => handleRemoveTag('tags', tag)}
                              className="hover:text-lime-300 transition-colors"
                            >
                              <X className="w-3 h-3" weight="bold" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => handleAddTag(e, 'tags')}
                      placeholder="Type and press Enter..."
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Step 4: Additional Info */}
            {currentStep === 4 && (
              <div className="p-8 space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-stone-100 mb-2">Additional Details</h2>
                  <p className="text-sm text-stone-400">
                    Optional fields to make your listing more comprehensive.
                  </p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Key Features <span className="text-stone-500">(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.features.join(', ')}
                      onChange={(e) => handleArrayInputChange('features', e.target.value)}
                      placeholder="Feature 1, Feature 2, Feature 3"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Use Cases <span className="text-stone-500">(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.useCases.join(', ')}
                      onChange={(e) => handleArrayInputChange('useCases', e.target.value)}
                      placeholder="Content generation, Data analysis"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Integrations <span className="text-stone-500">(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.integrations.join(', ')}
                      onChange={(e) => handleArrayInputChange('integrations', e.target.value)}
                      placeholder="Slack, Google Workspace, Zapier"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-stone-300 mb-2">
                      Target Audience <span className="text-stone-500">(comma-separated)</span>
                    </label>
                    <input
                      type="text"
                      value={formData.targetAudience.join(', ')}
                      onChange={(e) => handleArrayInputChange('targetAudience', e.target.value)}
                      placeholder="Marketers, Developers, Small Businesses"
                      className="w-full px-4 py-3 bg-stone-800 border border-stone-700 text-stone-100 placeholder-stone-500 focus:border-lime-400 focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Navigation Buttons */}
            <div className="border-t border-stone-800 p-6 flex items-center justify-between bg-stone-900">
              <button
                onClick={prevStep}
                disabled={currentStep === 1 || isSubmitting || isAnalyzing}
                className="inline-flex items-center gap-2 px-6 py-3 border border-stone-800 text-stone-300 hover:bg-stone-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ArrowLeft className="w-4 h-4" weight="bold" />
                Back
              </button>

              <div className="flex items-center gap-3">
                {currentStep < 4 ? (
                  <button
                    onClick={nextStep}
                    disabled={!canProceed() || isSubmitting || isAnalyzing}
                    className="inline-flex items-center gap-2 px-8 py-3 bg-stone-100 hover:bg-white text-stone-900 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-stone-800"
                  >
                    {currentStep === 1 && isAnalyzing ? (
                      <>
                        <div className="w-4 h-4 border-2 border-stone-900 border-t-transparent rounded-full animate-spin" />
                        Analyzing...
                      </>
                    ) : (
                      <>
                        {currentStep === 1 ? 'Analyze & Continue' : 'Next Step'}
                        <ArrowRight className="w-4 h-4" weight="bold" />
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={handleFinalSubmit}
                    disabled={!canProceed() || isSubmitting}
                    className="inline-flex items-center gap-2 px-8 py-3 bg-lime-400 hover:bg-lime-500 text-stone-900 font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed border border-lime-800"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-stone-900 border-t-transparent rounded-full animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5" weight="bold" />
                        Submit Tool
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

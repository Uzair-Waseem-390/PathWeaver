import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform, useSpring } from 'framer-motion';
import { useRef, useState, useEffect } from 'react';
import { 
  FiSearch, 
  FiFileText, 
  FiMail, 
  FiCpu,
  FiArrowRight,
  FiStar,
  FiUsers,
  FiBriefcase,
  FiTrendingUp,
  FiClock,
  FiShield,
  FiAward,
  FiCheckCircle,
  FiPlay,
  FiMessageCircle,
  FiGithub,
  FiLinkedin,
  FiMail as FiMailIcon,
  FiGlobe,
  FiPhone,
  FiZap,
  FiHeart,
  FiCode
} from 'react-icons/fi';

const LandingPage = () => {
  const containerRef = useRef(null);
  const [activeFeature, setActiveFeature] = useState(0);
  
  // Smooth parallax effects
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });
  
  const heroOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);
  const heroScale = useTransform(scrollYProgress, [0, 0.5], [1, 0.8]);
  const heroY = useTransform(scrollYProgress, [0, 0.5], [0, 100]);
  
  const features = [
    {
      icon: FiSearch,
      title: 'Smart Job Discovery',
      description: 'AI-powered job scraping from multiple portals with intelligent filtering based on your preferences.',
      benefits: ['Real-time scraping', 'Smart filters', 'Priority alerts'],
      gradient: 'from-blue-400 to-indigo-400',
      stats: '10k+ jobs daily',
      iconBg: 'bg-blue-500/10',
      iconColor: 'text-blue-400'
    },
    {
      icon: FiFileText,
      title: 'Resume Optimization',
      description: 'Automatically tailor your resume for each job application to maximize match scores.',
      benefits: ['ATS-friendly', 'Keyword optimization', 'Format preserving'],
      gradient: 'from-purple-400 to-pink-400',
      stats: '85% match rate',
      iconBg: 'bg-purple-500/10',
      iconColor: 'text-purple-400'
    },
    {
      icon: FiCpu,
      title: 'AI Match Scoring',
      description: 'Advanced embedding-based matching to find the perfect jobs for your profile.',
      benefits: ['Deep learning', 'Semantic search', 'Profile scoring'],
      gradient: 'from-orange-400 to-red-400',
      stats: '99.9% accuracy',
      iconBg: 'bg-orange-500/10',
      iconColor: 'text-orange-400'
    },
    {
      icon: FiMail,
      title: 'Instant Notifications',
      description: 'Get email alerts with optimized resumes when high-scoring jobs are found.',
      benefits: ['Real-time alerts', 'Custom triggers', 'Mobile ready'],
      gradient: 'from-green-400 to-emerald-400',
      stats: '< 5min alerts',
      iconBg: 'bg-green-500/10',
      iconColor: 'text-green-400'
    }
  ];

  const stats = [
    { 
      label: 'Active Users', 
      value: '10,000+', 
      icon: FiUsers, 
      suffix: 'trusted',
      change: '+127%',
      positive: true 
    },
    { 
      label: 'Jobs Scraped', 
      value: '1.2M', 
      icon: FiBriefcase, 
      suffix: 'and counting',
      change: '+89%',
      positive: true 
    },
    { 
      label: 'Success Rate', 
      value: '94%', 
      icon: FiAward, 
      suffix: 'success rate',
      change: '+12%',
      positive: true 
    },
    { 
      label: 'Avg. Response', 
      value: '< 24h', 
      icon: FiClock, 
      suffix: 'response time',
      change: '-32%',
      positive: true 
    },
  ];

  const testimonials = [
    {
      name: 'Sarah Chen',
      role: 'Product Manager',
      company: 'TechCorp',
      image: 'https://randomuser.me/api/portraits/women/44.jpg',
      quote: 'PathWeaver helped me land my dream job in just 2 weeks. The AI matching is incredibly accurate.',
      rating: 5
    },
    {
      name: 'Michael Rodriguez',
      role: 'Software Engineer',
      company: 'StartupX',
      image: 'https://randomuser.me/api/portraits/men/32.jpg',
      quote: 'The resume optimization feature saved me hours of work. Highly recommended for serious job seekers.',
      rating: 5
    },
    {
      name: 'Emily Watson',
      role: 'Marketing Director',
      company: 'GrowthLabs',
      image: 'https://randomuser.me/api/portraits/women/68.jpg',
      quote: 'Game-changer for my job search. The notifications helped me apply before anyone else.',
      rating: 5
    }
  ];

  const partners = [
    'Microsoft', 'Google', 'Amazon', 'Meta', 'Salesforce', 'Adobe'
  ];

  // Pricing plans with "Coming Soon" badge
  const pricingPlans = [
    {
      name: 'Starter',
      price: '$29',
      period: '/month',
      description: 'Perfect for individual job seekers',
      features: ['5 job alerts per day', 'Basic resume optimization', 'Email support', 'Basic analytics'],
      gradient: 'from-slate-400 to-slate-500',
      popular: false
    },
    {
      name: 'Professional',
      price: '$59',
      period: '/month',
      description: 'For serious career advancement',
      features: ['Unlimited job alerts', 'Advanced AI matching', 'Priority support', 'Detailed analytics', 'Resume A/B testing'],
      gradient: 'from-indigo-400 to-purple-400',
      popular: true
    },
    {
      name: 'Enterprise',
      price: '$99',
      period: '/month',
      description: 'For teams and organizations',
      features: ['Everything in Pro', 'Team collaboration', 'API access', 'Dedicated account manager', 'Custom integration'],
      gradient: 'from-purple-400 to-pink-400',
      popular: false
    }
  ];

  const socialLinks = [
    {
      icon: FiLinkedin,
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/uzair-waseem-digital/',
      color: 'hover:text-[#0077B5]'
    },
    {
      icon: FiGithub,
      label: 'GitHub',
      href: 'https://github.com/Uzair-Waseem-390',
      color: 'hover:text-white'
    },
    {
      icon: FiMailIcon,
      label: 'Email',
      href: 'mailto:uzairwaseem390@gmail.com',
      color: 'hover:text-red-400'
    },
    {
      icon: FiGlobe,
      label: 'Portfolio',
      href: 'https://portfolio-five-opal-76.vercel.app/',
      color: 'hover:text-indigo-400'
    },
    {
      icon: FiPhone,
      label: 'Phone',
      href: 'tel:+923281525502',
      color: 'hover:text-green-400'
    }
  ];

  return (
    <div ref={containerRef} className="min-h-screen bg-slate-950 text-white font-sans antialiased">
      {/* Premium Gradient Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        {/* Base gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950" />
        
        {/* Animated orbs */}
        <motion.div 
          className="absolute top-0 -left-1/4 w-1/2 h-1/2 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 rounded-full blur-3xl"
          animate={{
            x: [0, 100, 0],
            y: [0, 50, 0],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "linear"
          }}
        />
        <motion.div 
          className="absolute bottom-0 -right-1/4 w-1/2 h-1/2 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 rounded-full blur-3xl"
          animate={{
            x: [0, -100, 0],
            y: [0, -50, 0],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "linear"
          }}
        />
        
        {/* Grid pattern */}
        <div 
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage: `linear-gradient(rgba(255, 255, 255, 0.05) 1px, transparent 1px),
                              linear-gradient(90deg, rgba(255, 255, 255, 0.05) 1px, transparent 1px)`,
            backgroundSize: '50px 50px'
          }}
        />
        
        {/* Floating particles */}
        {[...Array(20)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1 h-1 bg-white/10 rounded-full"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              y: [0, Math.random() * 100 - 50],
              opacity: [0.2, 0.5, 0.2],
            }}
            transition={{
              duration: Math.random() * 5 + 5,
              repeat: Infinity,
              repeatType: 'reverse',
            }}
          />
        ))}
      </div>

      {/* Navigation - Simplified */}
      <motion.nav 
        className="fixed top-6 left-0 right-0 z-50 px-4"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, type: 'spring' }}
      >
        <div className="max-w-7xl mx-auto">
          <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-2xl px-6 py-3">
            <div className="flex justify-between items-center">
              {/* Logo */}
              <Link to="/" className="flex items-center space-x-3 group">
                <div className="relative">
                  <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center transform group-hover:rotate-3 transition-transform">
                    <span className="text-white font-bold text-xl">P</span>
                  </div>
                  <motion.div 
                    className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl opacity-0 group-hover:opacity-30 blur"
                    animate={{
                      scale: [1, 1.2, 1],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                    }}
                  />
                </div>
                <div>
                  <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                    PathWeaver
                  </span>
                  <span className="text-xs text-slate-500 block">Enterprise AI</span>
                </div>
              </Link>

              {/* Action Buttons */}
              <div className="flex items-center space-x-4">
                <Link
                  to="/login"
                  className="text-slate-300 hover:text-white transition-colors text-sm font-medium px-4 py-2"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="relative group"
                >
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl opacity-70 group-hover:opacity-100 blur transition duration-300" />
                  <div className="relative px-6 py-2 bg-slate-900 rounded-xl text-white text-sm font-medium flex items-center space-x-2">
                    <span>Get Started</span>
                    <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-32 px-4 overflow-hidden">
        <motion.div 
          className="max-w-7xl mx-auto text-center relative z-10"
          style={{ 
            opacity: heroOpacity,
            scale: heroScale,
            y: heroY 
          }}
        >
          {/* Pre-headline */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="flex justify-center mb-6"
          >
            <div className="inline-flex items-center space-x-2 bg-slate-900/50 backdrop-blur border border-slate-800 rounded-full px-4 py-2">
              <FiTrendingUp className="w-4 h-4 text-indigo-400" />
              <span className="text-sm text-slate-300">
                <span className="text-indigo-400 font-semibold">New:</span> AI-Powered Job Matching v2.0
              </span>
            </div>
          </motion.div>

          {/* Main headline */}
          <motion.h1 
            className="text-6xl md:text-8xl font-bold mb-8 leading-tight"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Land Your Dream Job
            </span>
            <br />
            <span className="relative">
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                With AI Precision
              </span>
              <motion.div 
                className="absolute -bottom-4 left-1/2 transform -translate-x-1/2 w-24 h-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full"
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: 96, opacity: 1 }}
                transition={{ duration: 0.8, delay: 1 }}
              />
            </span>
          </motion.h1>

          {/* Description */}
          <motion.p 
            className="text-xl text-slate-400 mb-12 max-w-3xl mx-auto leading-relaxed"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
          >
            Automate your job search with enterprise-grade AI. Get personalized matches, 
            optimized resumes, and apply before anyone else.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div 
            className="flex flex-col sm:flex-row gap-4 justify-center mb-16"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
          >
            <Link
              to="/register"
              className="group relative"
            >
              <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl opacity-70 group-hover:opacity-100 blur-lg transition duration-300" />
              <div className="relative px-8 py-4 bg-slate-900 rounded-xl text-white font-semibold flex items-center space-x-2 text-lg">
                <span>Start Free Trial</span>
                <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
            
            <Link
              to="#demo"
              className="group px-8 py-4 bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl text-white font-semibold flex items-center justify-center space-x-2 text-lg hover:bg-slate-800 transition-colors"
            >
              <FiPlay className="w-5 h-5" />
              <span>Watch Demo</span>
            </Link>
          </motion.div>

          {/* Social Proof */}
          <motion.div 
            className="flex flex-col items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.8 }}
          >
            <div className="flex -space-x-2 mb-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div 
                  key={i}
                  className="w-10 h-10 rounded-full border-2 border-slate-900 bg-gradient-to-r from-indigo-500 to-purple-500 flex items-center justify-center text-white font-semibold text-sm"
                >
                  {i === 5 ? '2k+' : ''}
                </div>
              ))}
            </div>
            <p className="text-slate-400 text-sm">
              <span className="text-white font-semibold">2,000+</span> professionals already joined
            </p>
          </motion.div>
        </motion.div>

        {/* Floating Elements */}
        <div className="absolute inset-0 pointer-events-none">
          {features.map((feature, index) => (
            <motion.div
              key={index}
              className="absolute"
              style={{
                left: `${20 + index * 15}%`,
                top: `${30 + index * 10}%`,
              }}
              animate={{
                y: [0, -20, 0],
                rotate: [0, 5, 0],
              }}
              transition={{
                duration: 5,
                delay: index * 0.5,
                repeat: Infinity,
              }}
            >
              <div className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-lg p-3">
                <feature.icon className={`w-6 h-6 ${feature.iconColor}`} />
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-20 px-4 relative">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all group"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-xl ${stat.icon === FiAward ? 'bg-indigo-500/10' : 'bg-slate-800/50'}`}>
                    <stat.icon className={`w-5 h-5 ${stat.icon === FiAward ? 'text-indigo-400' : 'text-slate-400'}`} />
                  </div>
                  <span className={`text-xs font-medium ${stat.positive ? 'text-green-400' : 'text-blue-400'}`}>
                    {stat.change}
                  </span>
                </div>
                <div className="text-3xl font-bold text-white mb-1">{stat.value}</div>
                <div className="text-sm text-slate-500">{stat.label}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 relative">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
                Everything you need to
              </span>
              <br />
              <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                accelerate your career
              </span>
            </h2>
            <p className="text-xl text-slate-400 max-w-3xl mx-auto">
              Powerful features that work together to give you the competitive edge in today's job market
            </p>
          </motion.div>

          {/* Feature Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-50px' }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                whileHover={{ y: -5 }}
                className="group relative"
                onHoverStart={() => setActiveFeature(index)}
              >
                {/* Gradient Border */}
                <div className={`absolute -inset-0.5 bg-gradient-to-r ${feature.gradient} rounded-2xl opacity-0 group-hover:opacity-100 blur transition duration-500`} />
                
                {/* Card Content */}
                <div className="relative bg-slate-900/90 backdrop-blur border border-slate-800 rounded-2xl p-6 h-full">
                  {/* Icon */}
                  <div className={`w-12 h-12 ${feature.iconBg} rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <feature.icon className={`w-6 h-6 ${feature.iconColor}`} />
                  </div>

                  {/* Title */}
                  <h3 className="text-lg font-semibold text-white mb-2 group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-indigo-400 group-hover:to-purple-400 transition-all">
                    {feature.title}
                  </h3>

                  {/* Description */}
                  <p className="text-sm text-slate-400 mb-4 leading-relaxed">
                    {feature.description}
                  </p>

                  {/* Benefits */}
                  <ul className="space-y-2 mb-4">
                    {feature.benefits.map((benefit) => (
                      <li key={benefit} className="flex items-center space-x-2 text-xs text-slate-500">
                        <FiCheckCircle className="w-3 h-3 text-indigo-400" />
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Stats */}
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800">
                    <span className="text-xs text-slate-500">Performance</span>
                    <span className="text-sm font-semibold text-white">{feature.stats}</span>
                  </div>

                  {/* Hover Indicator */}
                  <motion.div 
                    className="absolute bottom-0 left-0 h-0.5 bg-gradient-to-r from-indigo-500 to-purple-500"
                    initial={{ width: 0 }}
                    whileHover={{ width: '100%' }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 px-4 relative">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl font-bold mb-4 bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Trusted by professionals
            </h2>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto">
              Join thousands of successful job seekers who accelerated their careers with PathWeaver
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((testimonial, index) => (
              <motion.div
                key={testimonial.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-all group"
              >
                {/* Quote */}
                <div className="mb-6">
                  <FiMessageCircle className="w-8 h-8 text-indigo-400/30 mb-2" />
                  <p className="text-slate-300 leading-relaxed">"{testimonial.quote}"</p>
                </div>

                {/* Author */}
                <div className="flex items-center space-x-3">
                  <img 
                    src={testimonial.image} 
                    alt={testimonial.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  <div>
                    <h4 className="font-semibold text-white">{testimonial.name}</h4>
                    <p className="text-sm text-slate-500">
                      {testimonial.role} at {testimonial.company}
                    </p>
                  </div>
                </div>

                {/* Rating */}
                <div className="flex mt-4 space-x-1">
                  {[...Array(5)].map((_, i) => (
                    <FiStar key={i} className="w-4 h-4 fill-yellow-500 text-yellow-500" />
                  ))}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Partners Section */}
      <section className="py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <p className="text-center text-sm text-slate-500 mb-8">Trusted by leading companies</p>
          <div className="flex flex-wrap justify-center items-center gap-8 opacity-50">
            {partners.map((partner) => (
              <motion.span
                key={partner}
                className="text-lg text-slate-400 font-medium"
                whileHover={{ opacity: 1, scale: 1.05 }}
                transition={{ duration: 0.2 }}
              >
                {partner}
              </motion.span>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section - Coming Soon */}
      <section className="py-20 px-4 relative">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <div className="inline-flex items-center space-x-2 bg-indigo-500/20 border border-indigo-500/30 rounded-full px-4 py-2 mb-4">
              <FiZap className="w-4 h-4 text-indigo-400" />
              <span className="text-sm text-indigo-300 font-medium">Coming Soon</span>
            </div>
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
                Simple, transparent
              </span>
              <br />
              <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                pricing plans
              </span>
            </h2>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto">
              Choose the perfect plan for your job search journey
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
            {/* Coming Soon Overlay */}
            <div className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm rounded-3xl flex items-center justify-center z-10">
              <motion.div 
                className="text-center"
                initial={{ scale: 0.9, opacity: 0 }}
                whileInView={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5 }}
              >
                <div className="w-24 h-24 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <FiZap className="w-12 h-12 text-white" />
                </div>
                <h3 className="text-4xl font-bold text-white mb-2">Coming Soon!</h3>
                <p className="text-xl text-slate-400 mb-8">We're working on something amazing</p>
                <div className="flex items-center justify-center space-x-2 text-sm text-slate-500">
                  <FiHeart className="text-red-400" />
                  <span>Stay tuned for updates</span>
                  <FiHeart className="text-red-400" />
                </div>
              </motion.div>
            </div>

            {/* Pricing Cards (Blurred) */}
            {pricingPlans.map((plan, index) => (
              <motion.div
                key={plan.name}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: index * 0.1 }}
                className="relative group"
              >
                {plan.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-10">
                    <span className="bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-semibold px-3 py-1 rounded-full">
                      Most Popular
                    </span>
                  </div>
                )}
                
                <div className={`bg-slate-900/50 backdrop-blur border border-slate-800 rounded-2xl p-8 h-full group-hover:border-slate-700 transition-all ${plan.popular ? 'ring-2 ring-indigo-500/50' : ''}`}>
                  <div className={`w-12 h-12 bg-gradient-to-r ${plan.gradient} rounded-xl flex items-center justify-center mb-6`}>
                    <FiCode className="w-6 h-6 text-white" />
                  </div>
                  
                  <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>
                  <p className="text-sm text-slate-500 mb-4">{plan.description}</p>
                  
                  <div className="flex items-end mb-6">
                    <span className="text-4xl font-bold text-white">{plan.price}</span>
                    <span className="text-sm text-slate-500 ml-1">{plan.period}</span>
                  </div>
                  
                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center space-x-2 text-sm text-slate-400">
                        <FiCheckCircle className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  
                  <button 
                    disabled
                    className="w-full py-3 bg-slate-800 text-slate-400 rounded-xl font-medium cursor-not-allowed"
                  >
                    Coming Soon
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 relative">
        <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative"
          >
            {/* Gradient Background */}
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-3xl opacity-30 blur-2xl" />
            
            {/* Content */}
            <div className="relative bg-slate-900/90 backdrop-blur border border-slate-800 rounded-3xl p-12 md:p-16 text-center overflow-hidden">
              {/* Decorative Elements */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-full blur-3xl" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-tr from-blue-500/10 to-indigo-500/10 rounded-full blur-3xl" />

              <motion.h2 
                className="text-4xl md:text-5xl font-bold mb-6"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <span className="bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
                  Ready to transform your
                </span>
                <br />
                <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  job search?
                </span>
              </motion.h2>

              <motion.p 
                className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                Join thousands of professionals who are landing their dream jobs with AI-powered precision
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex flex-col sm:flex-row gap-4 justify-center"
              >
                <Link
                  to="/register"
                  className="group relative"
                >
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl opacity-70 group-hover:opacity-100 blur-lg transition duration-300" />
                  <div className="relative px-8 py-4 bg-slate-900 rounded-xl text-white font-semibold flex items-center space-x-2 text-lg">
                    <span>Start Your Free Trial</span>
                    <FiArrowRight className="group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>

                <Link
                  to="/contact"
                  className="px-8 py-4 bg-slate-800/50 backdrop-blur border border-slate-700 rounded-xl text-white font-semibold hover:bg-slate-800 transition-colors"
                >
                  Talk to Sales
                </Link>
              </motion.div>

              {/* Guarantee */}
              <motion.p 
                className="text-sm text-slate-500 mt-8"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                transition={{ delay: 0.5 }}
              >
                No credit card required • 14-day free trial • Cancel anytime
              </motion.p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Footer with Contact Info - Moved to the very bottom */}
      <footer className="border-t border-slate-800 pt-16 pb-8 px-4 mt-20">
        <div className="max-w-7xl mx-auto">
          {/* Main Footer Content */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-12 mb-12">
            {/* Company Info */}
            <div className="col-span-1 lg:col-span-1">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
                  <span className="text-white font-bold text-xl">P</span>
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                  PathWeaver
                </span>
              </div>
              <p className="text-sm text-slate-500 mb-6">
                AI-powered job discovery platform helping professionals land their dream jobs faster with intelligent matching and resume optimization.
              </p>
              
              {/* Creator Credit */}
              <div className="bg-slate-900/50 backdrop-blur border border-slate-800 rounded-xl p-4">
                <p className="text-xs text-slate-500 mb-2">Created with</p>
                <div className="flex items-center space-x-2">
                  <FiHeart className="text-red-400" />
                  <span className="text-sm text-white">by Uzair Waseem</span>
                </div>
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Quick Links</h4>
              <ul className="space-y-2">
                {['About', 'Features', 'Testimonials', 'Contact'].map((item) => (
                  <li key={item}>
                    <Link to="#" className="text-sm text-slate-500 hover:text-slate-300 transition-colors">
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Legal</h4>
              <ul className="space-y-2">
                {['Privacy Policy', 'Terms of Service', 'Cookie Policy', 'GDPR'].map((item) => (
                  <li key={item}>
                    <Link to="#" className="text-sm text-slate-500 hover:text-slate-300 transition-colors">
                      {item}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact Info */}
            <div>
              <h4 className="text-sm font-semibold text-white mb-4">Contact Creator</h4>
              <div className="space-y-4">
                {/* Social Links */}
                <div className="flex flex-wrap gap-3">
                  {socialLinks.map((link) => (
                    <motion.a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`w-10 h-10 bg-slate-900/50 border border-slate-800 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:border-indigo-500/50 transition-all ${link.color}`}
                      whileHover={{ scale: 1.1, y: -2 }}
                      whileTap={{ scale: 0.95 }}
                      title={link.label}
                    >
                      <link.icon className="w-5 h-5" />
                    </motion.a>
                  ))}
                </div>

                {/* Contact Details */}
                <div className="space-y-2 pt-2">
                  <a 
                    href="mailto:uzairwaseem390@gmail.com"
                    className="flex items-center space-x-2 text-sm text-slate-500 hover:text-slate-300 transition-colors group"
                  >
                    <FiMailIcon className="w-4 h-4 group-hover:text-indigo-400" />
                    <span>uzairwaseem390@gmail.com</span>
                  </a>
                  <a 
                    href="tel:+923281525502"
                    className="flex items-center space-x-2 text-sm text-slate-500 hover:text-slate-300 transition-colors group"
                  >
                    <FiPhone className="w-4 h-4 group-hover:text-indigo-400" />
                    <span>+92 328 1525502</span>
                  </a>
                  <a 
                    href="https://portfolio-five-opal-76.vercel.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center space-x-2 text-sm text-slate-500 hover:text-slate-300 transition-colors group"
                  >
                    <FiGlobe className="w-4 h-4 group-hover:text-indigo-400" />
                    <span>Portfolio</span>
                  </a>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-slate-800">
            <p className="text-sm text-slate-500 mb-4 md:mb-0">
              © 2024 PathWeaver. All rights reserved. | Created by Uzair Waseem
            </p>
            <div className="flex items-center space-x-4">
              <span className="text-xs text-slate-600">v2.0.0</span>
              <span className="text-xs text-slate-600">|</span>
              <span className="text-xs text-slate-600 flex items-center">
                <FiCode className="mr-1" /> Enterprise AI
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
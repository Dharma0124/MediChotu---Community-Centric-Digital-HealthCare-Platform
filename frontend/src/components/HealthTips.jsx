import React, { useState, useMemo } from 'react';
import { Heart, Droplets, Apple, Moon, Brain, Shield, Sun, Wind, ChevronRight } from 'lucide-react';

const allTips = [
  {
    id: 1,
    icon: Heart,
    color: 'bg-rose-50 text-rose-600 border-rose-200',
    title: 'Heart Health',
    tip: '30 minutes of brisk walking daily reduces heart disease risk by up to 35%. Even short 10-minute walks count!',
    category: 'exercise',
  },
  {
    id: 2,
    icon: Droplets,
    color: 'bg-blue-50 text-blue-600 border-blue-200',
    title: 'Stay Hydrated',
    tip: 'Drink at least 8 glasses (2L) of water daily. Start your morning with a warm glass of water before anything else.',
    category: 'nutrition',
  },
  {
    id: 3,
    icon: Apple,
    color: 'bg-green-50 text-green-600 border-green-200',
    title: 'Eat Seasonal',
    tip: 'Seasonal fruits and vegetables are fresher, more nutritious, and affordable. Visit your local market for the best picks.',
    category: 'nutrition',
  },
  {
    id: 4,
    icon: Moon,
    color: 'bg-indigo-50 text-indigo-600 border-indigo-200',
    title: 'Quality Sleep',
    tip: 'Adults need 7-9 hours of sleep. Keep a consistent schedule — even on weekends — for better immune health.',
    category: 'wellness',
  },
  {
    id: 5,
    icon: Brain,
    color: 'bg-purple-50 text-purple-600 border-purple-200',
    title: 'Mental Wellness',
    tip: 'Take 5-minute breathing breaks between tasks. Deep breathing lowers cortisol and improves focus instantly.',
    category: 'wellness',
  },
  {
    id: 6,
    icon: Shield,
    color: 'bg-teal-50 text-teal-600 border-teal-200',
    title: 'Preventive Care',
    tip: 'Annual health check-ups can detect conditions early when they are most treatable. Don\'t skip routine screenings.',
    category: 'prevention',
  },
  {
    id: 7,
    icon: Sun,
    color: 'bg-amber-50 text-amber-600 border-amber-200',
    title: 'Vitamin D',
    tip: '15-20 minutes of morning sunlight (before 10 AM) boosts Vitamin D naturally, strengthening bones and immunity.',
    category: 'nutrition',
  },
  {
    id: 8,
    icon: Wind,
    color: 'bg-cyan-50 text-cyan-600 border-cyan-200',
    title: 'Clean Air',
    tip: 'On high-pollution days, wear an N95 mask outdoors. Keep indoor plants like Aloe Vera and Snake Plant for natural air filtering.',
    category: 'prevention',
  },
  {
    id: 9,
    icon: Heart,
    color: 'bg-pink-50 text-pink-600 border-pink-200',
    title: 'Blood Pressure',
    tip: 'Reduce salt intake to under 5g/day. Read labels — packaged foods often contain hidden sodium.',
    category: 'prevention',
  },
  {
    id: 10,
    icon: Apple,
    color: 'bg-lime-50 text-lime-600 border-lime-200',
    title: 'Gut Health',
    tip: 'Include curd, buttermilk or fermented foods daily. A healthy gut microbiome boosts immunity and mood.',
    category: 'nutrition',
  },
];

const categories = [
  { key: 'all', label: 'All Tips' },
  { key: 'nutrition', label: 'Nutrition' },
  { key: 'exercise', label: 'Exercise' },
  { key: 'wellness', label: 'Wellness' },
  { key: 'prevention', label: 'Prevention' },
];

export default function HealthTips() {
  const [activeCategory, setActiveCategory] = useState('all');

  // Show 3 random tips per category or 4 for "all"
  const tips = useMemo(() => {
    const filtered = activeCategory === 'all' ? allTips : allTips.filter(t => t.category === activeCategory);
    // Seeded-ish shuffle by date (changes daily)
    const today = new Date().toDateString();
    const seed = [...today].reduce((a, c) => a + c.charCodeAt(0), 0);
    const shuffled = [...filtered].sort((a, b) => {
      const ha = (a.id * seed) % 97;
      const hb = (b.id * seed) % 97;
      return ha - hb;
    });
    return shuffled.slice(0, activeCategory === 'all' ? 4 : 3);
  }, [activeCategory]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Heart className="text-rose-500" size={22} /> Daily Health Tips
        </h2>
      </div>

      <div className="flex gap-2 flex-wrap">
        {categories.map(cat => (
          <button
            key={cat.key}
            onClick={() => setActiveCategory(cat.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
              activeCategory === cat.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {tips.map(tip => {
          const Icon = tip.icon;
          return (
            <div key={tip.id} className={`p-4 rounded-xl border ${tip.color} flex gap-3 items-start transition-all hover:shadow-md`}>
              <div className="p-2 rounded-lg bg-white/60 shrink-0">
                <Icon size={20} />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-sm mb-1">{tip.title}</h3>
                <p className="text-xs leading-relaxed opacity-80">{tip.tip}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

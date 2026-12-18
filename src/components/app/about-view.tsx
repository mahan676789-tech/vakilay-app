'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ScaleMascot } from './scale-mascot';
import { ScrollReveal } from './scroll-reveal';
import { Sparkles, Target, Heart, Users, BookOpen, Trophy } from 'lucide-react';

interface AboutData {
  mission: string;
  vision: string;
  team: Array<{ name: string; role: string; bio?: string }>;
  features: string[];
  contact?: string;
  version?: string;
}

const DEFAULT_DATA: AboutData = {
  mission: 'وکیلای با هدف ساده‌سازی و گیمیفیکیشن آمادگی برای آزمون وکالت ایران ساخته شده است. ما می‌خواهیم یادگیری حقوق را برای دانشجویان و داوطلبان جذاب، اثربخش و در دسترس قرار دهیم.',
  vision: 'جا‌ای برای یادگیری حقوق که هر داوطلب آزمون وکالت، فارغ از موقعیت مکانی و زمانی، بتواند به بهترین شکل آماده شود و با انگیزه در مسیر موفقیت قدم بردارد.',
  team: [
    { name: 'تیم وکیلای', role: 'طراحی و توسعه', bio: 'گروهی از توسعه‌دهندگان و طراحان با علاقه به آموزش حقوق' },
  ],
  features: [
    'بانک سوال گسترده با سوالات واقعی آزمون‌های گذشته',
    'شبیه‌ساز آزمون وکالت با نمره منفی واقعی',
    'مرور فاصله‌دار هوشمند با الگوریتم SRS',
    'برنامه‌ریز مطالعه شخصی‌سازی شده',
    'گیمیفیکیشن با امتیاز، سطح، نشان و رقابت',
    'کتابخانه حقوقی با قوانین و مواد مرتبط',
  ],
  version: 'نسخه ۲.۰',
};

export function AboutView() {
  const [data, setData] = useState<AboutData>(DEFAULT_DATA);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/about')
      .then(r => r.json())
      .then(d => {
        if (d && !d.error) {
          setData({
            mission: d.mission || DEFAULT_DATA.mission,
            vision: d.vision || DEFAULT_DATA.vision,
            team: d.team || DEFAULT_DATA.team,
            features: d.features || DEFAULT_DATA.features,
            contact: d.contact,
            version: d.version || DEFAULT_DATA.version,
          });
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-32 rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* Hero */}
      <ScrollReveal type="fade">
        <Card className="relative overflow-hidden border-0 text-white" style={{
          background: 'linear-gradient(135deg, #1A1A1C 0%, #141416 100%)',
          border: '1px solid var(--border-gold)',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <CardContent className="relative p-6 sm:p-8 text-center">
            <div className="flex justify-center mb-4">
              <ScaleMascot size={100} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mb-2 gold-shine">درباره وکیلای</h1>
            <p className="text-sm sm:text-base text-white/80 leading-7 max-w-xl mx-auto">
              {data.mission}
            </p>
            {data.version && (
              <p className="text-xs text-[var(--gold-light)] mt-4 tracking-wider">{data.version}</p>
            )}
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Mission & Vision */}
      <div className="grid sm:grid-cols-2 gap-4">
        <ScrollReveal type="up" delay={100}>
          <Card className="glass-card h-full">
            <CardContent className="p-5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <Target className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base mb-2">ماموریت ما</h3>
              <p className="text-sm text-muted-foreground leading-7">{data.mission}</p>
            </CardContent>
          </Card>
        </ScrollReveal>
        <ScrollReveal type="up" delay={200}>
          <Card className="glass-card h-full">
            <CardContent className="p-5">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-3" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-base mb-2">چشم‌انداز</h3>
              <p className="text-sm text-muted-foreground leading-7">{data.vision}</p>
            </CardContent>
          </Card>
        </ScrollReveal>
      </div>

      {/* Features */}
      <ScrollReveal type="up" delay={300}>
        <Card className="glass-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <Trophy className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm">امکانات وکیلای</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {data.features.map((f, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-start gap-2 p-2 rounded-lg hover:bg-muted/30"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-[var(--gold)] mt-2 shrink-0" />
                  <span className="text-sm text-foreground/90 leading-6">{f}</span>
                </motion.div>
              ))}
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Team */}
      <ScrollReveal type="up" delay={400}>
        <Card className="glass-card">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--grad-gold-soft)', color: 'var(--gold)' }}>
                <Users className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm">تیم سازنده</h3>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {data.team.map((member, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-muted/30 border border-border">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg shrink-0"
                    style={{ background: 'var(--grad-gold)', color: 'var(--navy)' }}>
                    {member.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm">{member.name}</p>
                    <p className="text-xs text-[var(--gold)] font-medium">{member.role}</p>
                    {member.bio && <p className="text-[11px] text-muted-foreground mt-1 leading-5">{member.bio}</p>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </ScrollReveal>

      {/* Footer */}
      <ScrollReveal type="up" delay={500}>
        <div className="text-center py-4">
          <p className="text-xs text-muted-foreground">
            ساخته شده با <Heart className="w-3 h-3 inline text-[var(--gold)] fill-current" /> برای داوطلبان آزمون وکالت
          </p>
          {data.contact && (
            <p className="text-xs text-muted-foreground mt-1">{data.contact}</p>
          )}
        </div>
      </ScrollReveal>
    </div>
  );
}

'use client';

import dynamic from 'next/dynamic';
import { motion, useReducedMotion } from 'framer-motion';
import { useNav } from '@/store/nav';
import { useQuizStore } from '@/store/nav';
import { AppShell } from '@/components/app/shell';
import { DashboardView } from '@/components/app/dashboard-view';
import { SubjectsView } from '@/components/app/subjects-view';
import { AnnouncementsView } from '@/components/app/announcements-view';
import { SubjectDetailView } from '@/components/app/subject-detail-view';
import { LessonView } from '@/components/app/lesson-view';
import { QuizView } from '@/components/app/quiz-view';
import { QuizResultView } from '@/components/app/quiz-result-view';
import { ExamConfigView } from '@/components/app/exam-config-view';
import { ProfileView } from '@/components/app/profile-view';
import { ReviewView } from '@/components/app/review-view';
import { FlashcardsView } from '@/components/app/flashcards-view';
import { ExamPlayer } from '@/components/app/exam-player';
import { PracticePlayer } from '@/components/app/practice-player';
import { PracticeView } from '@/components/app/practice-view';
import { GamificationProvider } from '@/components/app/gamification-provider';
import { AnimationEffectsProvider } from '@/components/app/animation-effects';
import { Skeleton } from '@/components/ui/skeleton';
import { usePracticeStore } from '@/store/practice';
import { useExamStore } from '@/store/exam';

/* ─────────────────────────────────────────────────────────────
   v11 — بسته‌شکافی: نمای‌های سنگین/کم‌استفاده با next/dynamic
   فقط وقتی کاربر واقعاً واردشان شود دانلود می‌شوند → بستهٔ
   اولیهٔ سایت سبک‌تر و LCP سریع‌تر. جریان‌های اصلی (داشبورد،
   درس، آزمون، فلش‌کارت) به‌صورت استاتیک می‌مانند.
   ───────────────────────────────────────────────────────────── */
const vkDynamic = (loader: () => Promise<{ default: React.ComponentType }>) =>
  dynamic(loader, {
    loading: () => (
      <div className="space-y-3 py-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-44 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
    ),
  });

const AchievementsView = vkDynamic(() => import('@/components/app/achievements-view').then((m) => ({ default: m.AchievementsView })));
const LeagueView = vkDynamic(() => import('@/components/app/league-view').then((m) => ({ default: m.LeagueView })));
const LeaderboardView = vkDynamic(() => import('@/components/app/leaderboard-view').then((m) => ({ default: m.LeaderboardView })));
const ActivitiesView = vkDynamic(() => import('@/components/app/activities-view').then((m) => ({ default: m.ActivitiesView })));
const AnalyticsView = vkDynamic(() => import('@/components/app/analytics-view').then((m) => ({ default: m.AnalyticsView })));
const BookmarksView = vkDynamic(() => import('@/components/app/bookmarks-view').then((m) => ({ default: m.BookmarksView })));
const StudyPlanView = vkDynamic(() => import('@/components/app/study-plan-view').then((m) => ({ default: m.StudyPlanView })));
const PastExamsView = vkDynamic(() => import('@/components/app/past-exams-view').then((m) => ({ default: m.PastExamsView })));
const PastExamTrendView = vkDynamic(() => import('@/components/app/past-exam-trend-view').then((m) => ({ default: m.PastExamTrendView })));
const QuestionCreateView = vkDynamic(() => import('@/components/app/question-create-view').then((m) => ({ default: m.QuestionCreateView })));
const QuestionBankView = vkDynamic(() => import('@/components/app/question-bank-view').then((m) => ({ default: m.QuestionBankView })));
const MyQuestionsView = vkDynamic(() => import('@/components/app/my-questions-view').then((m) => ({ default: m.MyQuestionsView })));
const LegalLibraryView = vkDynamic(() => import('@/components/app/legal-library-view').then((m) => ({ default: m.LegalLibraryView })));
const BuilderView = vkDynamic(() => import('@/components/app/builder-view').then((m) => ({ default: m.BuilderView })));
const TimeAnalysisView = vkDynamic(() => import('@/components/app/time-analysis-view').then((m) => ({ default: m.TimeAnalysisView })));
const AboutView = vkDynamic(() => import('@/components/app/about-view').then((m) => ({ default: m.AboutView })));
const UserLessonsView = vkDynamic(() => import('@/components/app/user-lessons-view').then((m) => ({ default: m.UserLessonsView })));
const BattleView = vkDynamic(() => import('@/components/app/battle-view').then((m) => ({ default: m.BattleView })));

export default function Home() {
  const view = useNav((s) => s.view);
  const activeQuiz = useQuizStore((s) => s.attemptId);
  const practiceActive = usePracticeStore((s) => s.isActive || !!s.sessionResult);
  /* ═══ ۲۰۲۶-۱۲-۱۰ — رفع باگ «ادامهٔ آزمون کار نمی‌کند» ═══
     pendingResumeChoice اینجا کم بود. startExam وقتی آزمون نیمه‌تمام
     پیدا می‌کند، فقط pendingResumeChoice را پر می‌کند و isActive را
     true نمی‌کند (چون هنوز نمی‌دانیم کاربر «ادامه» را می‌خواهد یا
     «از اول»). پس این شرط false می‌شد، ExamPlayer رندر نمی‌شد و
     مودال هرگز روی صفحه نمی‌آمد — مالک کلیک می‌کرد و هیچ اتفاقی
     نمی‌افتاد. */
  const examActive = useExamStore(
    (s) => s.isActive || !!s.result || !!s.pendingResumeChoice
  );
  const reduceMotion = useReducedMotion();

  // Exam player takes priority
  if (examActive) {
    return (
      <GamificationProvider>
        <AppShell>
          <ExamPlayer />
        </AppShell>
      </GamificationProvider>
    );
  }

  // Practice player takes priority
  if (practiceActive) {
    return (
      <GamificationProvider>
        <AppShell>
          <PracticePlayer />
        </AppShell>
      </GamificationProvider>
    );
  }

  if (activeQuiz) {
    return (
      <GamificationProvider>
        <AppShell>
          <QuizView />
        </AppShell>
      </GamificationProvider>
    );
  }

  return (
    <GamificationProvider>
      <AppShell>
        {/* v11: ترنزیشن نرم میان نمای‌ها — ظهور با بالا آمدن ظریف؛ با کاهش حرکت غیرفعال */}
        <motion.div
          key={view.name}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        >
          {view.name === 'dashboard' && <DashboardView />}
          {view.name === 'subjects' && <SubjectsView />}
          {view.name === 'announcements' && <AnnouncementsView />}
          {view.name === 'subject' && <SubjectDetailView slug={view.slug} />}
          {view.name === 'lesson' && <LessonView topicId={view.topicId} focusMode={view.focusMode} />}
          {view.name === 'quiz-result' && <QuizResultView attemptId={view.attemptId} />}
          {view.name === 'achievements' && <AchievementsView />}
          {view.name === 'leaderboard' && <LeaderboardView />}
          {view.name === 'league' && <LeagueView />}
          {view.name === 'activities' && <ActivitiesView />}
          {view.name === 'analytics' && <AnalyticsView />}
          {view.name === 'exam-config' && <ExamConfigView />}
          {view.name === 'bookmarks' && <BookmarksView />}
          {view.name === 'profile' && <ProfileView />}
          {view.name === 'study-plan' && <StudyPlanView />}
          {view.name === 'past-exams' && <PastExamsView />}
          {view.name === 'past-exam-trend' && <PastExamTrendView />}
          {view.name === 'review' && <ReviewView />}
          {view.name === 'question-create' && <QuestionCreateView />}
          {view.name === 'question-bank' && <QuestionBankView />}
          {view.name === 'my-questions' && <MyQuestionsView />}
          {view.name === 'legal-library' && <LegalLibraryView />}
          {view.name === 'builder' && <BuilderView />}
          {view.name === 'time-analysis' && <TimeAnalysisView />}
          {view.name === 'flashcards' && <FlashcardsView />}
          {view.name === 'about' && <AboutView />}
          {view.name === 'user-lessons' && <UserLessonsView />}
          {view.name === 'practice' && <PracticeView />}
          {view.name === 'battle' && <BattleView />}
        </motion.div>
      </AppShell>
    </GamificationProvider>
  );
}

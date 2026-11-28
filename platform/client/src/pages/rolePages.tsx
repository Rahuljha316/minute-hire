import { AppShell } from '../components/AppShell';
import { VoiceChat, type VoiceChatConfig } from '../components/VoiceChat';

export const STUDENT_CONFIG: VoiceChatConfig = {
  heading: 'Your study tutor',
  subheading: 'Ask questions out loud. The tutor explains step by step and checks your understanding.',
  examples: [
    'Explain photosynthesis step by step',
    'Quiz me on adding fractions',
    'What is the difference between weather and climate?',
  ],
  placeholder: 'Ask your tutor anything…',
};

export const TEACHER_CONFIG: VoiceChatConfig = {
  heading: 'Your teaching assistant',
  subheading: 'Plan lessons, write quizzes and build rubrics by talking it through.',
  examples: [
    'Draft a 45-minute lesson plan on the water cycle for grade 6',
    'Write a five-question quiz on fractions for grade 5',
    'Create a simple rubric for a persuasive essay',
  ],
  placeholder: 'Ask your teaching assistant…',
};

export function StudentPage() {
  return (
    <AppShell>
      <VoiceChat config={STUDENT_CONFIG} />
    </AppShell>
  );
}

export function TeacherPage() {
  return (
    <AppShell>
      <VoiceChat config={TEACHER_CONFIG} />
    </AppShell>
  );
}

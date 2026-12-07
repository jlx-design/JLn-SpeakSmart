export const STEPS = [
  { n: "01", title: "Choose your goal", body: "Pick Interview Coach or Presentation Coach and tell us about the role, audience or occasion." },
  { n: "02", title: "Upload your materials", body: "Add your CV and job description, or your presentation outline, slides and speaking notes." },
  { n: "03", title: "Record yourself", body: "Answer tailored interview questions or deliver your presentation on camera, right in the browser." },
  { n: "04", title: "Get specific feedback", body: "Receive category scores, transcript evidence, stronger example wording and exercises to try next." },
  { n: "05", title: "Practise and improve", body: "Work through personalised exercises, retake your recordings and track progress over time." },
] as const;

export const FEATURES = [
  { icon: "FileText", title: "Built from your materials", body: "Questions and feedback use your actual CV, job description or outline, not generic templates." },
  { icon: "Video", title: "Browser recording studio", body: "Camera and microphone preview, timer, pause, playback and retake. No downloads or plugins." },
  { icon: "AudioLines", title: "Speech transcription", body: "Every answer and presentation is transcribed so feedback can quote exactly what you said." },
  { icon: "ListChecks", title: "Transparent rubrics", body: "Scores follow explicit criteria for interviews and presentations, and unassessable areas are marked as such." },
  { icon: "Target", title: "STAR coaching", body: "See where your interview answers cover Situation, Task, Action and Result, and where they fall short." },
  { icon: "LineChart", title: "Progress tracking", body: "Follow interview and presentation scores separately, by category, across every attempt." },
  { icon: "MessageSquare", title: "AI coach", body: "Ask why you received a score, how to sharpen your opening, or for another practice question." },
  { icon: "ShieldCheck", title: "Private by design", body: "Recordings and documents are stored privately and are never used to train models without separate consent." },
] as const;

export const FAQ = [
  {
    q: "Who is JLn SpeakSmart for?",
    a: "Anyone preparing to speak: students, graduates, job seekers, employees, managers, executives, entrepreneurs, teachers and professional speakers.",
  },
  {
    q: "What do the scores mean?",
    a: "Scores are coaching estimates based on explicit criteria applied to your transcript, timing and, where supported, sampled video frames. They are not objective measures of employability or presentation success.",
  },
  {
    q: "Will my accent affect my score?",
    a: "No. The rubrics assess clarity and intelligibility, not accent. Legitimate accents are never penalised, and speech fluency is not treated as professional competence.",
  },
  {
    q: "Does the AI judge my emotions or personality from my face?",
    a: "No. We don't claim to measure confidence, emotion or personality from facial appearance. Video feedback is limited to observable cues such as framing, posture and camera engagement.",
  },
  {
    q: "Who can see my recordings and documents?",
    a: "Only you. Files are kept in private storage and opened through short-lived links. Administrators cannot view your content by default.",
  },
  {
    q: "Can I delete my data?",
    a: "Yes. You can delete individual recordings and documents, set a retention period, or delete your entire account from Settings.",
  },
  {
    q: "Which file types can I upload?",
    a: "PDF, DOCX and TXT for interview materials, plus PowerPoint (PPTX) for presentations. Recordings can be made in the browser or uploaded as common video formats.",
  },
] as const;

export const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "£0",
    blurb: "Everything you need to start practising.",
    features: ["5 practice sessions per month", "Interview and presentation coaching", "AI feedback on every attempt", "Recordings up to 10 minutes", "500 MB private storage"],
    available: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: "Coming soon",
    blurb: "For regular practice and deeper feedback.",
    features: ["40 practice sessions per month", "Detailed category feedback", "Advanced interview questions", "Downloadable PDF reports", "5 GB private storage"],
    available: false,
  },
  {
    id: "premium",
    name: "Premium",
    price: "Coming soon",
    blurb: "Extended practice and advanced coaching.",
    features: ["150 practice sessions per month", "Extended recordings up to 60 minutes", "Advanced AI coaching", "Detailed attempt comparisons", "20 GB private storage"],
    available: false,
  },
] as const;

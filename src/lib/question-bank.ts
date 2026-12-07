/**
 * A standard set of common interview questions, used when AI question
 * generation is unavailable or the user prefers a general set.
 * "{role}" is replaced with the job title.
 */
const COMMON = [
  "Tell me about yourself and why you are interested in this {role} role.",
  "What do you know about our organisation, and why do you want to work here?",
  "What are your greatest strengths, and how would they help you succeed as a {role}?",
  "Tell me about an area you are working to improve.",
  "Where would you like your career to be in the next three to five years?",
  "Do you have any questions for us?",
];

const BY_TYPE: Record<string, string[]> = {
  general: [
    "Describe a recent achievement you are proud of. What was your role?",
    "How do you prioritise your work when you have several deadlines at once?",
    "Tell me about a time you worked as part of a team to reach a goal.",
  ],
  behavioural: [
    "Tell me about a time you faced a difficult problem at work or in your studies. What did you do?",
    "Describe a situation where you disagreed with a colleague. How did you handle it?",
    "Give an example of a time you made a mistake. What did you learn?",
    "Tell me about a time you had to adapt quickly to a change.",
  ],
  technical: [
    "Walk me through a technical project you worked on from start to finish. What decisions did you make?",
    "How do you keep your technical skills up to date for a {role} position?",
    "Describe how you would approach a problem you have never seen before in this field.",
    "Tell me about a time you found and fixed a difficult issue.",
  ],
  competency: [
    "Give an example of when you showed strong communication skills.",
    "Describe a time you used data or evidence to make a decision.",
    "Tell me about a time you delivered results under pressure.",
    "Give an example of how you have shown initiative.",
  ],
  leadership: [
    "Tell me about a time you led a team through a challenge.",
    "How do you support a team member who is underperforming?",
    "Describe a difficult decision you made as a leader and how you communicated it.",
    "How do you set direction and measure success for your team?",
  ],
  situational: [
    "What would you do if you were given a task with an unrealistic deadline?",
    "How would you handle a stakeholder who is unhappy with your work?",
    "What would you do in your first 90 days as a {role}?",
    "If two priorities conflicted, how would you decide what to do first?",
  ],
  graduate: [
    "Which part of your studies best prepared you for this {role} role, and why?",
    "Tell me about a group project. What was your contribution?",
    "Describe a time you balanced several commitments at once.",
    "What have you learned from any work experience, volunteering or internships?",
  ],
};

export function bankQuestions(interviewType: string, role: string, count: number) {
  const pool = [COMMON[0], ...(BY_TYPE[interviewType] ?? BY_TYPE.general), ...COMMON.slice(1)];
  return pool.slice(0, Math.max(3, count)).map((q) => q.replaceAll("{role}", role || "this"));
}

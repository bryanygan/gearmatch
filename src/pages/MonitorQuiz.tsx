import CategoryQuiz from "@/components/quiz/CategoryQuiz";
import { monitorQuestions } from "@/lib/quiz/questions";

const MonitorQuiz = () => (
  <CategoryQuiz category="monitor" title="Monitor Quiz" questions={monitorQuestions} />
);

export default MonitorQuiz;

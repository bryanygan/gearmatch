import CategoryQuiz from "@/components/quiz/CategoryQuiz";
import { mouseQuestions } from "@/lib/quiz/questions";

const MouseQuiz = () => (
  <CategoryQuiz category="mouse" title="Mouse Quiz" questions={mouseQuestions} />
);

export default MouseQuiz;

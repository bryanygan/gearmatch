import CategoryQuiz from "@/components/quiz/CategoryQuiz";
import { keyboardQuestions } from "@/lib/quiz/questions";

const KeyboardQuiz = () => (
  <CategoryQuiz category="keyboard" title="Keyboard Quiz" questions={keyboardQuestions} />
);

export default KeyboardQuiz;

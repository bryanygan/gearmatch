import CategoryQuiz from "@/components/quiz/CategoryQuiz";
import { audioQuestions } from "@/lib/quiz/questions";

const AudioQuiz = () => (
  <CategoryQuiz category="audio" title="Audio Quiz" questions={audioQuestions} />
);

export default AudioQuiz;

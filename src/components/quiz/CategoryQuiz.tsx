import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import QuizContainer from "@/components/quiz/QuizContainer";
import { usePageTitle } from "@/hooks/usePageTitle";
import { usePrefetchProducts } from "@/hooks/use-prefetch-products";
import { inferQuizMode, sanitizeAnswers } from "@/lib/quiz/answers";
import type { EnhancedQuizQuestion, QuizCategory, QuizMode } from "@/lib/quiz/types";
import { searchParamsToObject } from "@/lib/validation/quiz-schemas";

interface CategoryQuizProps<TAnswers extends object> {
  category: QuizCategory;
  title: string;
  questions: EnhancedQuizQuestion<TAnswers>[];
}

/**
 * Quiz page for one product category. Answers travel to the results page as
 * URL parameters, and come back the same way with `?edit=1`.
 */
function CategoryQuiz<TAnswers extends object>({
  category,
  title,
  questions,
}: CategoryQuizProps<TAnswers>) {
  usePageTitle(title);
  usePrefetchProducts(category);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isEdit = searchParams.get("edit") === "1";

  const edit = useMemo(() => {
    if (!isEdit) return undefined;
    const answers = sanitizeAnswers(questions, searchParamsToObject(searchParams));
    if (Object.keys(answers).length === 0) return undefined;
    return { answers, mode: inferQuizMode(questions, answers, searchParams.get("mode")) };
  }, [isEdit, questions, searchParams]);

  const handleComplete = (answers: TAnswers, mode: QuizMode) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(answers)) {
      if (value !== undefined) params.set(key, String(value));
    }
    // Not an answer: tells edit mode which questions the user was asked
    params.set("mode", mode);
    const exclude = searchParams.get("exclude");
    if (isEdit && exclude) params.set("exclude", exclude);
    navigate(`/quiz/${category}/results?${params.toString()}`);
  };

  return (
    <QuizContainer
      key={edit ? searchParams.toString() : "new"}
      questions={questions}
      category={category}
      onComplete={handleComplete}
      edit={edit}
    />
  );
}

export default CategoryQuiz;

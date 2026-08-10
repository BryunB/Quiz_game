/** 진입점 — 문제 은행 로드 후 화면을 등록하고 홈으로 이동한다. */

import * as router from './router.js';
import { loadQuestions } from './quizData.js';
import { render as home } from './screens/homeScreen.js';
import { render as category } from './screens/categoryScreen.js';
import { render as difficulty } from './screens/difficultyScreen.js';
import { render as quiz } from './screens/quizScreen.js';
import { render as result } from './screens/resultScreen.js';
import { render as ranking } from './screens/rankingScreen.js';

async function bootstrap() {
  const app = document.getElementById('app');
  router.init(app);

  router.register(router.SCREENS.HOME, home);
  router.register(router.SCREENS.CATEGORY, category);
  router.register(router.SCREENS.DIFFICULTY, difficulty);
  router.register(router.SCREENS.QUIZ, quiz);
  router.register(router.SCREENS.RESULT, result);
  router.register(router.SCREENS.RANKING, ranking);

  try {
    await loadQuestions();
  } catch (error) {
    router.renderFatalError(error.message);
    return;
  }

  router.navigate(router.SCREENS.HOME, {}, { replace: true });
}

bootstrap();

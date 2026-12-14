import { APP_INFO, NAV_ITEMS } from '../data/appConfig.js';

export const DEFAULT_PAGE = 'home';

export const VALID_PAGE_IDS = new Set([
  'home',
  'levels',
  'vocabulary',
  'expressions',
  'archive',
  'revision',
  'progress',
  'about',
  'lesson',
  'daily-practice',
  'exam',
  'placement-test',
  'sign-in',
  'create-account',
  'account',
]);

export function resolveInitialPageId(tabPage) {
  if (typeof tabPage !== 'string') {
    return DEFAULT_PAGE;
  }
  const normalized = tabPage.trim();
  return VALID_PAGE_IDS.has(normalized) ? normalized : DEFAULT_PAGE;
}

export function createInitialNavigationStack(initialPage = DEFAULT_PAGE) {
  const safePage = resolveInitialPageId(initialPage);
  return safePage === DEFAULT_PAGE ? [DEFAULT_PAGE] : [DEFAULT_PAGE, safePage];
}

export function pushPageToHistory(stack, nextPage) {
  const safeNext = resolveInitialPageId(nextPage);
  const baseStack =
    Array.isArray(stack) && stack.length > 0 ? stack : [DEFAULT_PAGE];

  if (safeNext === DEFAULT_PAGE) {
    return [DEFAULT_PAGE];
  }

  if (baseStack[baseStack.length - 1] === safeNext) {
    return baseStack;
  }

  return [...baseStack, safeNext];
}

export function popPageFromHistory(stack, currentPage = DEFAULT_PAGE) {
  const baseStack =
    Array.isArray(stack) && stack.length > 0 ? stack : [DEFAULT_PAGE];

  if (baseStack.length > 1) {
    const nextStack = baseStack.slice(0, -1);
    const nextPage = nextStack[nextStack.length - 1] || DEFAULT_PAGE;
    return {
      nextPage,
      nextStack,
      shouldExitApp: false,
    };
  }

  const safeCurrent = resolveInitialPageId(currentPage);
  if (safeCurrent !== DEFAULT_PAGE) {
    return {
      nextPage: DEFAULT_PAGE,
      nextStack: [DEFAULT_PAGE],
      shouldExitApp: false,
    };
  }

  return {
    nextPage: DEFAULT_PAGE,
    nextStack: [DEFAULT_PAGE],
    shouldExitApp: true,
  };
}

export function getPageTitle(pageId) {
  if (pageId === 'lesson') {
    return `Today's Vocabulary · ${APP_INFO.name}`;
  }
  if (pageId === 'daily-practice') {
    return `Daily Practice · ${APP_INFO.name}`;
  }
  if (pageId === 'exam') {
    return `Daily Exam · ${APP_INFO.name}`;
  }
  if (pageId === 'archive') {
    return `Vocabulary Archive · ${APP_INFO.name}`;
  }
  if (pageId === 'revision') {
    return `Revision Mode · ${APP_INFO.name}`;
  }
  if (pageId === 'progress') {
    return `Progress Dashboard · ${APP_INFO.name}`;
  }
  if (pageId === 'placement-test') {
    return `Placement Test · ${APP_INFO.name}`;
  }
  if (pageId === 'sign-in') {
    return `Sign In · ${APP_INFO.name}`;
  }
  if (pageId === 'create-account') {
    return `Create Account · ${APP_INFO.name}`;
  }
  if (pageId === 'account') {
    return `Account · ${APP_INFO.name}`;
  }

  const matchedItem = NAV_ITEMS.find((item) => item.id === pageId);
  if (!matchedItem || matchedItem.id === DEFAULT_PAGE) {
    return APP_INFO.name;
  }
  return `${matchedItem.label} · ${APP_INFO.name}`;
}

export function joinClasses(...classes) {
  return classes.filter(Boolean).join(' ');
}

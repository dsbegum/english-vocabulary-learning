import { APP_INFO, NAV_ITEMS } from '../data/appConfig.js';

export const DEFAULT_PAGE = 'home';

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

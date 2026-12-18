const storageKey = 'pageant-peanut-gallery-judge-name';

export function loadJudgeName(): string {
  if (typeof localStorage === 'undefined') return '';
  return localStorage.getItem(storageKey) ?? '';
}

export function saveJudgeName(name: string): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(storageKey, name.trim());
}

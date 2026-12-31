export type PageantEvent = {
  id: string;
  name: string;
  subtitle: string;
  venue: string;
  status: string;
  color: string;
  ownerId: string;
  categories: EventCategory[];
  contestants: Contestant[];
};

export type EventCategory = { id: string; name: string; hint: string; kind: 'score' | 'award' };
export type Contestant = { name: string; number: string; color: string };

export const defaultCategories: EventCategory[] = [
  { id: 'category-1', name: 'Good at thing', hint: '', kind: 'score' },
  { id: 'category-2', name: 'Bad at other thing', hint: '', kind: 'score' },
  { id: 'category-c', name: 'Absolutely abysmal at something else', hint: '', kind: 'score' },
  { id: 'award-1', name: 'Most likely to win something', hint: '', kind: 'award' },
];

export const defaultContestants: Contestant[] = [
  { name: 'The first one', number: '01', color: '#C7D9D1' },
  { name: 'The other one', number: '02', color: '#E8C1A8' },
  { name: 'The other other one', number: '03', color: '#C8C5E0' },
];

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
  { id: 'walk', name: 'Walk of questionable confidence', hint: 'The runway is a state of mind', kind: 'score' },
  { id: 'answer', name: 'Answer to a question nobody asked', hint: 'Bold. Unclear. Unforgettable.', kind: 'score' },
  { id: 'gown', name: 'Gown with main-character energy', hint: 'Fabric doing the absolute most', kind: 'score' },
  { id: 'crowd', name: 'Crowd control', hint: 'Did the aunties stand up?', kind: 'score' },
];

export const defaultContestants: Contestant[] = [
  { name: 'Olivia Bennett', number: '01', color: '#C7D9D1' },
  { name: 'Emma Carter', number: '02', color: '#E8C1A8' },
  { name: 'Sophia Miller', number: '03', color: '#C8C5E0' },
];

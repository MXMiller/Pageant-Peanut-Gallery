export const profileTitles = ['Audience Member', 'Judge', 'Event Organizer'] as const;
export type ProfileTitle = typeof profileTitles[number];
export function normalizeProfileTitle(title?: string): ProfileTitle {
  return profileTitles.find(value => value === title) ?? 'Audience Member';
}

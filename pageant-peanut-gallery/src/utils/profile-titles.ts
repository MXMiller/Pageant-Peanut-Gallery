export const profileTitles = ['Peanut Gallery', 'Judge', 'Event Organizer'] as const;
export type ProfileTitle = typeof profileTitles[number];
export function normalizeProfileTitle(title?: string): ProfileTitle {
  return profileTitles.find(value => value === title) ?? 'Peanut Gallery';
}

export const profileTitleDescriptions: Record<ProfileTitle, string> = {
  'Peanut Gallery': 'Audience Member',
  'Judge': 'Pageant Judge',
  'Event Organizer': 'Event Organizer',
};

/** Synthetic UI fixtures. Never import as a production inventory fallback. */
export type Localized = { en: string; el: string };
export type Category = 'hair' | 'fitness' | 'learning' | 'pets';
export type Service = { id: string; name: Localized; priceCents: number; minutes: number; staffIds: string[] };
export type Provider = {
  id: string; name: string; category: Category; city: 'limassol'; area: Localized;
  description: Localized; image: string; synthetic: true; services: Service[];
  staff: { id: string; name: string; role: Localized }[];
};
export const providers: Provider[] = [
  {
    id: 'forma', name: 'Forma Studio', category: 'hair', city: 'limassol', area: { en: 'Old town, Limassol', el: 'Παλιά πόλη, Λεμεσός' },
    description: { en: 'A considered approach to everyday hair. A calm space, personal attention, and time set aside for you.', el: 'Προσεγμένη περιποίηση μαλλιών. Ένας ήρεμος χώρος, προσωπική φροντίδα και χρόνος μόνο για εσένα.' },
    image: 'studio', synthetic: true,
    services: [
      { id: 'cut', name: { en: 'Haircut', el: 'Κούρεμα' }, priceCents: 1500, minutes: 30, staffIds: ['alex', 'mina'] },
      { id: 'colour', name: { en: 'Colour consultation & colour', el: 'Συμβουλευτική & βαφή' }, priceCents: 6500, minutes: 90, staffIds: ['mina'] },
    ],
    staff: [{ id: 'alex', name: 'Alex', role: { en: 'Stylist', el: 'Κομμωτής' } }, { id: 'mina', name: 'Mina', role: { en: 'Colour specialist', el: 'Ειδικός βαφής' } }],
  },
  {
    id: 'motion', name: 'Motion House', category: 'fitness', city: 'limassol', area: { en: 'Neapolis, Limassol', el: 'Νεάπολη, Λεμεσός' },
    description: { en: 'Move at your own pace. Personal sessions focused on strength, balance and a little room to breathe.', el: 'Κίνηση στον δικό σου ρυθμό. Ατομικές συνεδρίες για δύναμη, ισορροπία και μια ανάσα στην ημέρα σου.' },
    image: 'movement', synthetic: true,
    services: [{ id: 'pilates', name: { en: 'Personal Pilates', el: 'Ατομικό Pilates' }, priceCents: 2200, minutes: 45, staffIds: ['lea'] }, { id: 'training', name: { en: 'Personal training', el: 'Προσωπική προπόνηση' }, priceCents: 4500, minutes: 60, staffIds: ['lea'] }],
    staff: [{ id: 'lea', name: 'Lea', role: { en: 'Movement instructor', el: 'Εκπαιδεύτρια κίνησης' } }],
  },
  {
    id: 'luma', name: 'Luma Learning', category: 'learning', city: 'limassol', area: { en: 'Katholiki, Limassol', el: 'Καθολική, Λεμεσός' },
    description: { en: 'A fresh perspective, one lesson at a time. Thoughtful one-to-one language lessons for curious minds.', el: 'Μια νέα οπτική, μάθημα με μάθημα. Προσωπικά μαθήματα γλώσσας για ανήσυχα μυαλά.' },
    image: 'learning', synthetic: true,
    services: [{ id: 'english', name: { en: 'English conversation', el: 'Αγγλική συνομιλία' }, priceCents: 2500, minutes: 60, staffIds: ['sam'] }],
    staff: [{ id: 'sam', name: 'Sam', role: { en: 'Language tutor', el: 'Καθηγητής γλωσσών' } }],
  },
  {
    id: 'paws', name: 'Paws & Company', category: 'pets', city: 'limassol', area: { en: 'Agia Zoni, Limassol', el: 'Αγία Ζώνη, Λεμεσός' },
    description: { en: 'Good care for your favourite companion. Gentle grooming with time for every little personality.', el: 'Φροντίδα για τον αγαπημένο σου φίλο. Ήπιος καλλωπισμός με χρόνο για κάθε μικρή προσωπικότητα.' },
    image: 'pets', synthetic: true,
    services: [{ id: 'groom', name: { en: 'Dog grooming', el: 'Καλλωπισμός σκύλου' }, priceCents: 2800, minutes: 60, staffIds: ['jo'] }, { id: 'nails', name: { en: 'Nail trim', el: 'Κόψιμο νυχιών' }, priceCents: 1200, minutes: 15, staffIds: ['jo'] }],
    staff: [{ id: 'jo', name: 'Jo', role: { en: 'Pet groomer', el: 'Φροντιστής κατοικιδίων' } }],
  },
];

export const sampleDates = ['2026-12-02', '2026-12-03', '2026-12-04'] as const;
export const sampleTimes = ['10:00', '11:30', '14:00', '16:30'] as const;
export const previewAppointments = [
  { id: 'demo-upcoming', providerId: 'forma', serviceId: 'cut', startsAt: '2026-12-02T08:00:00Z', status: 'confirmed', customer: 'Demo customer A' },
  { id: 'demo-upcoming-2', providerId: 'motion', serviceId: 'pilates', startsAt: '2026-12-03T12:00:00Z', status: 'confirmed', customer: 'Demo customer B' },
  { id: 'demo-past', providerId: 'paws', serviceId: 'groom', startsAt: '2026-11-23T09:30:00Z', status: 'completed', customer: 'Demo customer C' },
] as const;

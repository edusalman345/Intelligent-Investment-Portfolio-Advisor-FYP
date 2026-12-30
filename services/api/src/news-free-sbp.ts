import type { FreeAnnouncement } from '@ifms/contracts';

// Manually verified metadata from BIS Central bank speeches (2025).
// Use speech dates, not the later BIS publication date (11 December).
export async function readSbpSpeeches(): Promise<FreeAnnouncement[]> {
  return [
    { symbol:'SBP', date:'2025-12-03', title:'Jameel Ahmad: Speech - Pakistan Women Entrepreneurship Day',
      url:'https://www.bis.org/review/r251211a.htm' },
    { symbol:'SBP', date:'2025-12-02', title:"Jameel Ahmad: Strengthening and modernising Pakistan's domestic payments ecosystem",
      url:'https://www.bis.org/review/r251211b.htm' },
  ];
}

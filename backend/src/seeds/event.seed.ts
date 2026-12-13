import mongoose from 'mongoose';
import { connectDatabase } from '../config/database';
import { EventModel } from '../models/event.model';

export interface SeedEventData {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: Date;
  ticketPrice: number;
  totalSeats: number;
  availableSeats: number;
}

function futureDateDaysFromNow(days: number, hourUtc = 18): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

export function buildSampleUpcomingEvents(): SeedEventData[] {
  return [
    {
      eventCode: 'EVT-2026-001',
      name: 'Midnight Jazz & Soul Live',
      venue: 'Blue Note Amphitheater, Austin',
      category: 'Music',
      dateTime: futureDateDaysFromNow(7, 20),
      ticketPrice: 45,
      totalSeats: 150,
      availableSeats: 150,
    },
    {
      eventCode: 'EVT-2026-002',
      name: 'Cloud & AI Engineering Summit',
      venue: 'Moscone West Hall, San Francisco',
      category: 'Technology',
      dateTime: futureDateDaysFromNow(14, 15),
      ticketPrice: 199,
      totalSeats: 300,
      availableSeats: 280,
    },
    {
      eventCode: 'EVT-2026-003',
      name: 'Stand-Up Comedy Showcase',
      venue: 'Laugh Factory Theater, Chicago',
      category: 'Comedy',
      dateTime: futureDateDaysFromNow(21, 21),
      ticketPrice: 25,
      totalSeats: 120,
      availableSeats: 120,
    },
    {
      eventCode: 'EVT-2026-004',
      name: 'Indie Electronic Night',
      venue: 'Warehouse Live Stage, Seattle',
      category: 'Music',
      dateTime: futureDateDaysFromNow(30, 22),
      ticketPrice: 79,
      totalSeats: 250,
      availableSeats: 250,
    },
    {
      eventCode: 'EVT-2026-005',
      name: 'Championship Finals Cup',
      venue: 'Metro National Stadium, New York',
      category: 'Sports',
      dateTime: futureDateDaysFromNow(45, 19),
      ticketPrice: 120,
      totalSeats: 500,
      availableSeats: 500,
    },
  ];
}

export async function seedUpcomingEvents(): Promise<{ inserted: number; skipped: number }> {
  const events = buildSampleUpcomingEvents();
  let inserted = 0;
  let skipped = 0;

  for (const event of events) {
    const result = await EventModel.updateOne(
      { eventCode: event.eventCode },
      { $setOnInsert: event },
      { upsert: true },
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else {
      skipped += 1;
    }
  }

  return { inserted, skipped };
}

async function runSeed(): Promise<void> {
  await connectDatabase();
  try {
    const { inserted, skipped } = await seedUpcomingEvents();
    const total = await EventModel.countDocuments({});
    console.log(
      `Event seed complete: ${inserted} inserted, ${skipped} already existed (${total} total events in DB).`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  runSeed().catch((error: unknown) => {
    console.error('Event seed failed:', error);
    process.exit(1);
  });
}

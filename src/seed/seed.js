import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Event } from '../models/Event.model.js';
import { Follow } from '../models/Follow.model.js';
import { User } from '../models/User.model.js';

function daysFromNow(days, hour = 18, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date;
}

async function seed() {
  await connectDB();

  const passwordHash = await bcrypt.hash('Password123!', 12);

  const demoUsers = [
    {
      name: 'Ayesha Siddiqui',
      email: 'attendee@mehfil.dev',
      role: 'attendee',
      city: 'Lahore',
      organizationName: '',
    },
    {
      name: 'Hamza Tariq',
      email: 'gdglahore@mehfil.dev',
      role: 'organizer',
      organizationName: 'GDG Lahore',
      city: 'Lahore',
    },
    {
      name: 'Zainab Raza',
      email: 'karachitech@mehfil.dev',
      role: 'organizer',
      organizationName: 'Karachi Tech Guild',
      city: 'Karachi',
    },
    {
      name: 'Bilal Ahmed',
      email: 'islamabad@mehfil.dev',
      role: 'organizer',
      organizationName: 'Margalla Makers',
      city: 'Islamabad',
    },
    {
      name: 'Omar Farooq',
      email: 'global@mehfil.dev',
      role: 'organizer',
      organizationName: 'OpenSource Global',
      city: 'London',
    },
  ];

  const userMap = {};
  for (const userData of demoUsers) {
    const user = await User.findOneAndUpdate(
      { email: userData.email },
      { ...userData, passwordHash },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    userMap[userData.email] = user;
  }

  const demoOrganizerIds = Object.values(userMap)
    .filter((u) => u.role === 'organizer')
    .map((u) => u._id);

  // Replace previous demo events by these demo organizers so re-seeding stays idempotent
  await Event.deleteMany({ organizer: { $in: demoOrganizerIds } });

  const sampleEvents = [
    {
      title: 'Flutter Lahore Dev Meetup 2027',
      description:
        'Hands-on talks on Flutter 3.50, Riverpod architecture, offline-first QR apps, and networking with mobile engineers over chai.',
      category: 'tech',
      mode: 'in_person',
      city: 'Lahore',
      venue: 'Arfa Software Technology Park, Auditorium 2',
      startDate: daysFromNow(3, 17, 30),
      endDate: daysFromNow(3, 20, 30),
      capacity: 150,
      bookedSeats: 42,
      pricingType: 'free',
      price: 0,
      currency: 'PKR',
      organizer: userMap['gdglahore@mehfil.dev']._id,
    },
    {
      title: 'FAST NUCES Annual CodeFest & Hackathon',
      description:
        '12-hour university programming and product-building hackathon. Teams of 2 to 4 compete across Web, Mobile, and AI tracks.',
      category: 'university',
      mode: 'in_person',
      city: 'Lahore',
      venue: 'FAST NUCES Faisal Town Campus',
      startDate: daysFromNow(7, 9, 0),
      endDate: daysFromNow(7, 21, 0),
      capacity: 200,
      bookedSeats: 88,
      pricingType: 'pay_at_venue',
      price: 500,
      currency: 'PKR',
      organizer: userMap['gdglahore@mehfil.dev']._id,
    },
    {
      title: 'Karachi Founders & Builders Chai Night',
      description:
        'An informal evening for indie hackers, freelancers, and startup founders in Karachi to demo side projects and share growth lessons.',
      category: 'community',
      mode: 'in_person',
      city: 'Karachi',
      venue: 'NIC Karachi, NED University',
      startDate: daysFromNow(4, 19, 0),
      endDate: daysFromNow(4, 21, 30),
      capacity: 80,
      bookedSeats: 31,
      pricingType: 'pay_at_venue',
      price: 300,
      currency: 'PKR',
      organizer: userMap['karachitech@mehfil.dev']._id,
    },
    {
      title: 'Node.js & MongoDB Production Workshop',
      description:
        'Deep dive into Mongoose indexing, atomic updates for ticket booking, JWT refresh rotation, and Docker deployments.',
      category: 'workshop',
      mode: 'in_person',
      city: 'Karachi',
      venue: 'The Hive, Clifton Block 5',
      startDate: daysFromNow(10, 14, 0),
      endDate: daysFromNow(10, 18, 0),
      capacity: 60,
      bookedSeats: 19,
      pricingType: 'pay_at_venue',
      price: 1200,
      currency: 'PKR',
      organizer: userMap['karachitech@mehfil.dev']._id,
    },
    {
      title: 'Islamabad Weekend Cricket Screening & BBQ',
      description:
        'Watch the big match on an outdoor giant screen with community members, live commentary vibes, and snacks at the venue.',
      category: 'sports',
      mode: 'in_person',
      city: 'Islamabad',
      venue: 'F-9 Park Amphitheatre Lawn',
      startDate: daysFromNow(5, 18, 30),
      endDate: daysFromNow(5, 23, 0),
      capacity: 250,
      bookedSeats: 120,
      pricingType: 'pay_at_venue',
      price: 800,
      currency: 'PKR',
      organizer: userMap['islamabad@mehfil.dev']._id,
    },
    {
      title: 'Sufi Acoustic & Qawwali Mehfil',
      description:
        'An unplugged cultural evening celebrating classical melodies, poetry, and local acoustic artists under the stars.',
      category: 'cultural',
      mode: 'in_person',
      city: 'Islamabad',
      venue: 'Lok Virsa Open Air Theatre',
      startDate: daysFromNow(12, 19, 30),
      endDate: daysFromNow(12, 22, 30),
      capacity: 180,
      bookedSeats: 54,
      pricingType: 'pay_at_venue',
      price: 1500,
      currency: 'PKR',
      organizer: userMap['islamabad@mehfil.dev']._id,
    },
    {
      title: 'Global Open-Source Contribution Sprint',
      description:
        'Remote weekend sprint welcoming first-time contributors to Flutter, Express, and documentation issues worldwide.',
      category: 'tech',
      mode: 'online',
      city: 'Online',
      meetingLink: 'https://meet.google.com/mehfil-oss-sprint',
      startDate: daysFromNow(2, 16, 0),
      endDate: daysFromNow(2, 19, 0),
      capacity: 500,
      bookedSeats: 76,
      pricingType: 'free',
      price: 0,
      currency: 'USD',
      organizer: userMap['global@mehfil.dev']._id,
    },
    {
      title: 'London South Asian Tech & Product Mixer',
      description:
        'Evening networking mixer for diaspora engineers, designers, and founders building consumer products in the UK and Pakistan.',
      category: 'community',
      mode: 'in_person',
      city: 'London',
      venue: 'TechHub Moorgate, Shoreditch',
      startDate: daysFromNow(9, 18, 0),
      endDate: daysFromNow(9, 21, 0),
      capacity: 90,
      bookedSeats: 25,
      pricingType: 'pay_at_venue',
      price: 10,
      currency: 'GBP',
      organizer: userMap['global@mehfil.dev']._id,
    },
    {
      title: 'Dubai AI & Mobile Founders Roundtable',
      description:
        'Panel discussion and Q&A on scaling mobile startups across MENA and South Asia with practical monetization tips.',
      category: 'tech',
      mode: 'in_person',
      city: 'Dubai',
      venue: 'Area 2071, Emirates Towers',
      startDate: daysFromNow(14, 18, 30),
      endDate: daysFromNow(14, 21, 0),
      capacity: 75,
      bookedSeats: 18,
      pricingType: 'free',
      price: 0,
      currency: 'AED',
      organizer: userMap['global@mehfil.dev']._id,
    },
  ];

  await Event.insertMany(sampleEvents);

  // Seed one default follow for the demo attendee
  await Follow.findOneAndUpdate(
    {
      follower: userMap['attendee@mehfil.dev']._id,
      organizer: userMap['gdglahore@mehfil.dev']._id,
    },
    {
      follower: userMap['attendee@mehfil.dev']._id,
      organizer: userMap['gdglahore@mehfil.dev']._id,
    },
    { upsert: true }
  );

  console.log('Seeded demo accounts & events successfully:');
  console.log('  Attendee : attendee@mehfil.dev / Password123!');
  console.log('  Organizer: gdglahore@mehfil.dev / Password123!');
  console.log('  Organizer: karachitech@mehfil.dev / Password123!');
  console.log('  Organizer: islamabad@mehfil.dev / Password123!');
  console.log('  Organizer: global@mehfil.dev / Password123!');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
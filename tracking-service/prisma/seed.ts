import 'dotenv/config'
import { PrismaClient } from '../generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({
    connectionString: process.env.TRACKING_DATABASE_URL ?? process.env.DATABASE_URL,
})

const prisma = new PrismaClient({ adapter })

const stations = [
    { province: 'Tehran', city: 'Tehran' },
    { province: 'Fars', city: 'Shiraz' },
    { province: 'Isfahan', city: 'Isfahan' },
    { province: 'Khorasan Razavi', city: 'Mashhad' },
    { province: 'Alborz', city: 'Karaj' },
    { province: 'East Azerbaijan', city: 'Tabriz' },
];

async function main() {
    for (const s of stations) {
        await prisma.station.upsert({
            where: { province_city: s },
            update: {},
            create: s,
        });
    }
    console.log('Seeded stations');
}

main().finally(() => prisma.$disconnect());
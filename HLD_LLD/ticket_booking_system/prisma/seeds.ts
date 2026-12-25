import { prisma } from '../src/db/index.js'

async function main() {
    const existingShows = await prisma.show.count();
    if (existingShows > 0) {
        console.log("Database already seeded. Skipping.");
        return;
    }

    await prisma.user.createMany({
        data: [{ name: "Priya" }, { name: "Rahul" }, { name: "Aisha" }],
    });

    await prisma.seat.createMany({
        data: ["A1", "A2", "A3", "A4", "A5", "B1", "B2", "B3", "B4", "B5"].map(
            (name) => ({
                name,
                price: name.startsWith("A") ? 200 : 300,
            })
        ),
    });

    await prisma.show.createMany({
        data: [{ name: "Inception 6PM" }, { name: "Interstellar 9PM" }],
    });

    const allShows = await prisma.show.findMany();
    const allSeats = await prisma.seat.findMany();

    const showSeatRows: { showId: number; seatId: number }[] = [];
    for (const show of allShows) {
        for (const seat of allSeats) {
            showSeatRows.push({ showId: show.id, seatId: seat.id });
        }
    }

    await prisma.showseat.createMany({
        data: showSeatRows,
        skipDuplicates: true,
    });

    console.log(
        `Seeded ${allShows.length} shows, ${allSeats.length} seats, ${showSeatRows.length} showseats.`
    );
}

main()
    .catch((err) => {
        console.error("Seed failed:", err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
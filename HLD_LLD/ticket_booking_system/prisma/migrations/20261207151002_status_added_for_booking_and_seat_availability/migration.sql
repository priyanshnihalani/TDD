-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('NOTSTARTED', 'PENDING', 'CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "SeatStatus" AS ENUM ('AVAILABLE', 'LOCKED', 'BOOKED');

-- AlterTable
ALTER TABLE "Bookings" ADD COLUMN     "status" "BookingStatus" NOT NULL DEFAULT 'NOTSTARTED';

-- AlterTable
ALTER TABLE "Showseat" ADD COLUMN     "status" "SeatStatus" NOT NULL DEFAULT 'AVAILABLE';

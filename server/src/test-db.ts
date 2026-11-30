import prisma from './lib/prisma';

async function testConnection() {
  console.log('🧪 Testing v6.1 database connection...\n');

  try {
    await prisma.$connect();
    console.log('✅ Database connected successfully!\n');

    const [
      userCount,
      invitationCount,
      eventCount,
      guestPartyCount,
      rsvpCount,
      themeCount,
      orderCount,
      paymentCount,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.invitation.count(),
      prisma.event.count(),
      prisma.guestParty.count(),
      prisma.rsvpResponse.count(),
      prisma.theme.count(),
      prisma.order.count(),
      prisma.payment.count(),
    ]);

    console.log(`   Users:         ${userCount}`);
    console.log(`   Themes:        ${themeCount}`);
    console.log(`   Invitations:   ${invitationCount}`);
    console.log(`   Events:        ${eventCount}`);
    console.log(`   Guest Parties: ${guestPartyCount}`);
    console.log(`   RSVPs:         ${rsvpCount}`);
    console.log(`   Orders:        ${orderCount}`);
    console.log(`   Payments:      ${paymentCount}`);
  } catch (error) {
    console.error('❌ Database connection test failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void testConnection();
